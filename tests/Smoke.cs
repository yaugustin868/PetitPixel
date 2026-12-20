using System;
using System.IO;
using System.Threading.Tasks;
using System.Drawing;
using Microsoft.Web.WebView2.Core;

// Built only with tools/build.ps1 -Smoke. No test hooks are compiled into releases.
internal sealed partial class Studio
{
    private async Task WaitFor(string predicate)
    {
        for(int attempt=0; attempt<120; ++attempt)
        {
            if (await view.ExecuteScriptAsync("!!("+predicate+")") == "true") return;
            await Task.Delay(100);
        }
        throw new Exception("Timeout: "+predicate+" / "+await view.ExecuteScriptAsync(
            "[document.title,typeof plan,document.body.innerText.slice(0,160),window.testError]"));
    }
    private async void RunSmoke()
    {
        string folder = AppDomain.CurrentDomain.BaseDirectory;
        try
        {
            await WaitFor("typeof plan!=='undefined' && plan?.length===1280 && !$('export').disabled");
            await view.ExecuteScriptAsync("window.onerror=m=>window.testError=m;window.onunhandledrejection=e=>window.testError=String(e.reason);");
            await Task.Delay(320);
            using (var f=File.Create(Path.Combine(folder,"preview.png")))
                await view.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
            await WaitFor("document.documentElement.scrollWidth<=innerWidth && $('stage').clientHeight>150");
            await view.ExecuteScriptAsync("$('snow').click();$('cols').value=52;$('rows').value=52;document.querySelector('[value=jump]').click();");
            await WaitFor("w===52 && h===52 && inkMode==='jump' && plan.every(c=>!c||!c[1]||opaque(c[1]))");
            await view.ExecuteScriptAsync("$('flipX').click();$('merge').value=30;$('flatFill').checked=true;applyMerge()");
            await WaitFor("!$('export').disabled && edit.flipX && !$('flatSettings').hidden");
            await view.ExecuteScriptAsync("window.smaller=Array.from(pixels(21,17));window.testPlan=JSON.stringify(plan); window.testFile=new File([serializeProject()],'test.ppix');$('saveProject').click();");
            await Task.Delay(550);
            await view.ExecuteScriptAsync("$('demo').click();");
            await WaitFor("w===40 && !edit.flipX");
            await view.ExecuteScriptAsync("loadProject(window.testFile);void 0");
            await WaitFor("w===52 && edit.flipX && surface.name==='雪地'");

            await WaitFor("JSON.stringify(plan)===window.testPlan && pixels(21,17).every((v,i)=>v===window.smaller[i])");
            await view.ExecuteScriptAsync("$('csv').click()");
            await Task.Delay(550);
            await view.ExecuteScriptAsync("$('ground').click()");
            await Task.Delay(700);
            await view.ExecuteScriptAsync("$('compare').click()");
            await WaitFor("$('variants').children.length===6 && !$('saveComparison').disabled");
            await view.ExecuteScriptAsync("$('comparison').close();$('library').click()");
            await WaitFor("$('lib').open && document.querySelectorAll('.checks input').length===58");
            await view.ExecuteScriptAsync("$('lib').close();$('focusBoard').click();$('grid').click();");
            await WaitFor("document.body.classList.contains('focus-board') && grid && !window.testError");
            await view.ExecuteScriptAsync("$('focusBoard').click();$('settingTabs').lastElementChild.click();");
            WindowState=System.Windows.Forms.FormWindowState.Normal;
            ClientSize=new Size(1024,650);
            await Task.Delay(350);
            await WaitFor("!$('advanced').hidden && document.documentElement.scrollWidth<=innerWidth && $('stage').clientHeight>150");
            using (var f=File.Create(Path.Combine(folder,"compact.png")))
                await view.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
            foreach (string ext in new [] {"*.csv","*.ppix","*.png"})
            {
                int min = ext=="*.png" ? 3 : 1;
                if(Directory.GetFiles(folder,ext).Length<min)throw new Exception("Missing "+ext);
            }
            File.WriteAllText(Path.Combine(folder,"ok.txt"),"Desktop smoke passed. "+await view.ExecuteScriptAsync("[innerWidth,innerHeight,plan.length,document.title]"));
        }
        catch(Exception e){Program.Fail(e);}
        finally{Close();}
    }
}
