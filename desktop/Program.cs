using System;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
using System.Linq;
using System.Security.Cryptography;
using System.Threading.Tasks;

[assembly: AssemblyTitle("谷地绘铺")]
[assembly: AssemblyProduct("PetitPixel")]
[assembly: AssemblyDescription("星布谷地像素画生成器 · 非官方工具")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

internal static class Program
{
    internal const string Title = "谷地绘铺";
    internal static readonly string Profile = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PetitPixel");
    internal static Stream Resource(string name)
    {
        var stream = typeof(Program).Assembly.GetManifestResourceStream(name);
        if (stream == null) throw new InvalidDataException(name);
        return stream;
    }
    private static byte[] Read(string name)
    {
        using (var source = Resource(name))
        using (var data = new MemoryStream())
        {
            source.CopyTo(data);
            return data.ToArray();
        }
    }
    private static Assembly LoadManaged(object sender, ResolveEventArgs args)
    {
        var name = new AssemblyName(args.Name).Name;
        if (name != "Microsoft.Web.WebView2.Core" && name != "Microsoft.Web.WebView2.WinForms") return null;
        return Assembly.Load(Read(name + ".dll"));
    }
    // The native WebView2 loader needs a physical path. Never load a DLL from the working directory.
    internal static string PrepareLoader()
    {
        const string name = "WebView2Loader.dll";
        var bytes = Read(name);
        using (var sha = SHA256.Create())
        {
            var folder = Path.Combine(Profile, "Runtime", BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-", ""));
            Directory.CreateDirectory(folder);
            var path = Path.Combine(folder, name);
            if (!File.Exists(path))
            {
                var tmp = path + "." + Guid.NewGuid().ToString("N");
                File.WriteAllBytes(tmp, bytes);
                try { File.Move(tmp, path); }
                catch (IOException) { if (!File.Exists(path)) throw; }
                finally { if (File.Exists(tmp)) File.Delete(tmp); }
            }
            if (!File.ReadAllBytes(path).SequenceEqual(bytes)) throw new InvalidDataException("请清理损坏的运行库文件 " + path);
            return folder;
        }
    }
    [STAThread]
    internal static int Main()
    {
        AppDomain.CurrentDomain.AssemblyResolve += LoadManaged;
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        try { Run(); }
        catch (Exception e) { Fail(e); }
        return Environment.ExitCode;
    }
    [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
    private static void Run() { Application.Run(new Studio()); }
    internal static void Fail(Exception e)
    {
        Environment.ExitCode = 1;
#if SMOKE
        File.WriteAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"error.txt"),e.ToString());
#else
        MessageBox.Show("启动失败。请确认已安装 Microsoft Edge WebView2 运行时，且本机配置目录可写。\n\n" + e.Message, Title, MessageBoxButtons.OK, MessageBoxIcon.Error);
#endif
    }
}
