using System;
using System.IO;
using System.Text;
using System.Drawing;
using System.Diagnostics;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("豆包开屏")]
[assembly: AssemblyProduct("Doubao Splash")]
[assembly: AssemblyDescription("Unofficial Doubao launcher for Windows")]
[assembly: AssemblyVersion("0.1.0.0")]
[assembly: AssemblyFileVersion("0.1.0.0")]

namespace DoubaoSplash {
    internal sealed class Session {
        internal readonly Stopwatch Clock=Stopwatch.StartNew();
        internal string Destination;
        internal bool Windowed, Trace, Successful, Started;
        internal Exception OpenError;
        internal void Note(string eventName) {
            if(!Trace) return;
            try {
                Directory.CreateDirectory(Target.Data);
                File.AppendAllText(Path.Combine(Target.Data,"last-run.log"),
                    Clock.ElapsedMilliseconds+" ms  "+eventName+Environment.NewLine, Encoding.UTF8);
            } catch(Exception) {}
        }
        // Skip, end, navigation failure and the watchdog all share this one gate.
        internal void Dispatch() {
            if(Started) return;
            Started=true;
            if(Destination==null){ Note("preview only");return; }
            try {
                Target.Open(Destination);
                Note(Destination==Target.Web?"opened web":"opened client");
            } catch(Exception e) { OpenError=e; Note("open failed: "+e.GetType().Name); }
        }
    }

    internal static class Program {
        internal const string Title="豆包开屏";
        internal static byte[] Resource() {
            using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("Splash.html")) {
                if(stream==null) throw new InvalidDataException("Missing animation");
                using(var ms=new MemoryStream()) {stream.CopyTo(ms);return ms.ToArray();}
            }
        }
        static int SelfTest() {
            string art=Encoding.UTF8.GetString(Resource());
            if(!art.Contains("send('started')") || !art.Contains("finish('ended')") ||
                !art.Contains("data:image/png;base64,") || art.Contains("db-shortcut") ||
                art.Contains("script src=") || art.Contains("handoff.js")) return 1;
            if(Target.Valid(Application.ExecutablePath) || Target.Valid(@"C:\missing\Doubao.exe --bad") ||
                Target.Resolve("web")!=Target.Web) return 2;
            foreach(string name in new[]{"Microsoft.Web.WebView2.Core.dll","Microsoft.Web.WebView2.WinForms.dll","WebView2Loader.dll"})
                if(!File.Exists(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,name)))return 3;
            return 0;
        }
        static void Warn(string text) {
            MessageBox.Show(text, Title, MessageBoxButtons.OK, MessageBoxIcon.Information);
        }

        [STAThread]
        static int Main(string[] args) {
            if(args.Length==1 && args[0]=="--self-test") {
                try { return SelfTest(); } catch { return 4; }
            }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            var session=new Session();
            bool settings=false,preview=false;
            string overrideTarget=null;
            for(int i=0;i<args.Length;i++) {
                switch (args[i]) {
                    case "--settings": settings=true;break;
                    case "--preview": preview=true;break;
                    case "--web": overrideTarget="web";break;
                    case "--trace": session.Trace=true;break;
                    case "--windowed": session.Windowed=true;break;
                    case "--client":
                        if(++i>=args.Length || !Target.Valid(args[i])) {
                            Warn("请在 --client 后指定已安装的 Doubao.exe 的完整路径。");
                            return 2;
                        }
                        overrideTarget=args[i]; break;
                    default:
                        Warn("双击直接启动。按住 Shift 双击打开设置。\n\n--preview  仅预览\n--web  打开官方网页版\n--client \"路径\"  指定 Doubao.exe\n--settings  设置\n--windowed  窗口模式\n--trace  记录本次启动时间");
                        return 2;
                }
            }
            if(settings || (args.Length==0 && (Control.ModifierKeys&Keys.Shift)!=0)) {
                using(var dialog=new Settings()) dialog.ShowDialog();
                return 0;
            }
            bool owner;
            using(var gate=new Mutex(true,@"Local\DoubaoSplash.Launch",out owner)) {
                if(!owner) return 0;
                session.Destination=preview?null:Target.Resolve(overrideTarget??Target.Load());
                session.Note("begin");
                try {
                    RunPlayer(session);
                } catch(Exception ex) {
                    session.Note("unavailable: "+ex.GetType().Name);
                } finally {
                    session.Dispatch();
                    gate.ReleaseMutex();
                }
                if(session.OpenError!=null) {
                    Warn("未能打开豆包。\n"+session.OpenError.Message+
                        "\n\n请按住 Shift 双击启动器，检查客户端路径或选择官方网页版。");
                    return 5;
                }
                if(!session.Successful && preview) {
                    Warn("动画暂时无法播放。请确认已完整解压所有文件，且 Microsoft Edge WebView2 运行时可用。");
                    return 6;
                }
                return 0;
            }
        }
        // Keep assembly loading for WebView2 out of Main so a missing runtime
        // still leaves the user with a functioning shortcut.
        [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
        static void RunPlayer(Session s) {
            using (var form=new Player(s)) Application.Run(form);
        }
    }
}
