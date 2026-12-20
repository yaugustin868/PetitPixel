using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal sealed partial class Studio : Form
{
    private const string Home = "https://petitpixel.invalid/";
    private readonly WebView2 view = new WebView2 { Dock = DockStyle.Fill };
    private readonly HashSet<string> assets = new HashSet<string>(typeof(Studio).Assembly.GetManifestResourceNames());
    private readonly Label loading = new Label {
        Text = "谷地绘铺    ·    正在准备画布…", TextAlign = ContentAlignment.MiddleCenter,
        ForeColor = Color.FromArgb(34,95,84), Dock = DockStyle.Fill
    };
    internal Studio()
    {
        Text = Program.Title + "  ·  星布谷地像素画生成器";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(237,242,239);
        StartPosition = FormStartPosition.CenterScreen;
        AutoScaleMode = AutoScaleMode.Dpi;
        AutoScaleDimensions = new SizeF(96,96);
        var work = Screen.FromPoint(Cursor.Position).WorkingArea;
        float scale;
        using (var g = CreateGraphics()) scale = g.DpiX / 96f;
        MinimumSize = new Size(Math.Min(work.Width,(int)(820*scale)),Math.Min(work.Height,(int)(570*scale)));
        Size = new Size(Math.Min(work.Width,(int)(1480*scale)),Math.Min(work.Height,(int)(960*scale)));
        if (work.Width <= 1480*scale || work.Height <= 960*scale) WindowState = FormWindowState.Maximized;
        Controls.Add(view);
        Controls.Add(loading);
        loading.BringToFront();
        Shown += Initialize;
    }
    private async void Initialize(object sender, EventArgs args)
    {
        try
        {
            CoreWebView2Environment.SetLoaderDllFolderPath(Program.PrepareLoader());
            string profile = Path.Combine(Program.Profile, "WebView2");
#if SMOKE
            profile = Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"test-profile");
#endif
            var env = await CoreWebView2Environment.CreateAsync(null,profile);
            if (IsDisposed) return;
            await view.EnsureCoreWebView2Async(env);
            var core = view.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.AreHostObjectsAllowed = false;
            core.Settings.IsWebMessageEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.Settings.IsPinchZoomEnabled = false;
            core.Settings.IsSwipeNavigationEnabled = false;
            core.Settings.IsPasswordAutosaveEnabled = false;
            core.Settings.IsGeneralAutofillEnabled = false;
            core.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
            core.WebResourceRequested += Serve;
            core.NavigationStarting += (s,e) => e.Cancel = e.Uri != Home;
            core.PermissionRequested += (s,e) => {
                e.State = e.PermissionKind == CoreWebView2PermissionKind.MultipleAutomaticDownloads && e.Uri == Home
                    ? CoreWebView2PermissionState.Allow : CoreWebView2PermissionState.Deny;
            };
            core.NewWindowRequested += (s,e) => {
                e.Handled = true;
                if (!e.IsUserInitiated || (e.Uri != "https://www.taptap.cn/moment/880180727843389541"
                    && e.Uri != "https://xbgd.pid.im/ground-designs/")) return;
                try { Process.Start(new ProcessStartInfo(e.Uri){UseShellExecute=true}); }
                catch { MessageBox.Show(this,"无法打开资料链接。",Program.Title); }
            };
            core.DownloadStarting += Save;
            core.NavigationCompleted += (s,e) => {
                if (!e.IsSuccess) { loading.Text = "无法加载工作区，请重新打开应用。"; return; }
                loading.Hide();
                view.Focus();
#if SMOKE
                RunSmoke();
#endif
            };
            core.Navigate(Home);
        }
        catch (Exception e) { if (!IsDisposed) { Program.Fail(e); Close(); } }
    }
    private void Serve(object sender, CoreWebView2WebResourceRequestedEventArgs e)
    {
        string url = e.Request.Uri;
        if (url.StartsWith("blob:") || url.StartsWith("data:")) return;
        var env = view.CoreWebView2.Environment;
        string name = url == Home ? "index.html" :
            url.StartsWith(Home,StringComparison.Ordinal) ? url.Substring(Home.Length) : "";
        if (!assets.Contains("app." + name))
        {
            e.Response = env.CreateWebResourceResponse(Stream.Null,404,"Not Found","");
            return;
        }
        string type = name.EndsWith(".css") ? "text/css" : name.EndsWith(".js") ? "text/javascript" : "text/html";
        const string policy = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
            "img-src 'self' data: blob:; worker-src blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
        e.Response = env.CreateWebResourceResponse(Program.Resource("app."+name),200,"OK",
            "Content-Type: "+type+"; charset=utf-8\r\nCache-Control: no-store\r\nContent-Security-Policy: "+policy);
    }
    private void Save(object sender, CoreWebView2DownloadStartingEventArgs e)
    {
        e.Handled = true;
        string file = Path.GetFileName(e.ResultFilePath);
        string ext = Path.GetExtension(file).ToLowerInvariant();
        if (!e.DownloadOperation.Uri.StartsWith("blob:"+Home,StringComparison.Ordinal) ||
            (ext != ".png" && ext != ".csv" && ext != ".json" && ext != ".ppix"))
        { e.Cancel = true; return; }
#if SMOKE
        e.ResultFilePath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory,file);
#else
        var wait = e.GetDeferral();
        BeginInvoke(new Action(() => {
            try
            {
                using (var dlg = new SaveFileDialog {
                    Title = ext==".ppix" ? "保存绘铺项目" : "导出文件",
                    FileName = file, Filter = ext.Substring(1).ToUpperInvariant()+" 文件|*"+ext,
                    DefaultExt = ext.Substring(1), OverwritePrompt = true, RestoreDirectory = true
                })
                {
                    if (dlg.ShowDialog(this) != DialogResult.OK ||
                        !Path.GetExtension(dlg.FileName).Equals(ext,StringComparison.OrdinalIgnoreCase))
                    { e.Cancel = true; return; }
                    e.ResultFilePath = dlg.FileName;
                    var op = e.DownloadOperation;
                    op.StateChanged += (s,a) => {
                        if (op.State == CoreWebView2DownloadState.Completed && !IsDisposed)
                            view.ExecuteScriptAsync("toast('文件已保存')");
                        if (op.State == CoreWebView2DownloadState.Interrupted && !IsDisposed)
                            MessageBox.Show(this,"文件未写入，请检查文件权限和剩余空间。",Program.Title);
                    };
                }
            }
            catch (Exception ex) { e.Cancel=true; MessageBox.Show(this,ex.Message,Program.Title); }
            finally { wait.Complete(); }
        }));
#endif
    }
}
