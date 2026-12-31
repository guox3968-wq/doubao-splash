using System;
using System.IO;
using System.Text;
using System.Diagnostics;
using System.Collections.Generic;
using Microsoft.Win32;

namespace DoubaoSplash {
    // Resolve only Doubao.exe. Never interpret registry values or settings as
    // command lines. Stale App Paths registrations are common after uninstall.
    internal static class Target {
        internal const string Web = "https://www.doubao.com/chat/";
        internal static readonly string Data = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "DoubaoSplash");
        static readonly string Config = Path.Combine(Data, "launch.txt");

        internal static bool Valid(string path) {
            try {
                return !String.IsNullOrWhiteSpace(path) && path.Length >= 4 &&
                    Char.IsLetter(path[0]) && path[1] == ':' && (path[2]=='\\' || path[2]=='/') &&
                    String.Equals(Path.GetFileName(path), "Doubao.exe", StringComparison.OrdinalIgnoreCase)
                    && File.Exists(path);
            } catch { return false; }
        }

        internal static string Load() {
            try {
                if (File.Exists(Config) && new FileInfo(Config).Length < 65536)
                    return File.ReadAllText(Config, Encoding.UTF8).Trim();
            } catch (IOException) {} catch (UnauthorizedAccessException) {}
            return "";
        }

        internal static void Save(string choice) {
            if (choice!="" && choice!="web" && !Valid(choice))
                throw new ArgumentException("请选择有效的本机 Doubao.exe。");
            Directory.CreateDirectory(Data);
            File.WriteAllText(Config, choice, new UTF8Encoding(false));
        }

        static string Registered(RegistryHive hive, RegistryView view) {
            try {
                using (var root=RegistryKey.OpenBaseKey(hive, view))
                using (var key=root.OpenSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\Doubao.exe")) {
                    if (key!=null)
                        return Convert.ToString(key.GetValue("")).Trim().Trim('"');
                }
            } catch (Exception) { /* Try the next standard location. */ }
            return null;
        }
        internal static string FindClient() {
            foreach (var hive in new[]{ RegistryHive.CurrentUser,RegistryHive.LocalMachine })
                foreach (var view in new[]{ RegistryView.Registry64, RegistryView.Registry32 }) {
                    string p=Registered(hive,view);
                    if (Valid(p)) return p;
                }
            foreach (var folder in new[] {Environment.SpecialFolder.LocalApplicationData,
                Environment.SpecialFolder.ProgramFiles, Environment.SpecialFolder.ProgramFilesX86}) {
                string dir=Environment.GetFolderPath(folder);
                if (String.IsNullOrEmpty(dir)) continue;
                foreach (string rel in new[]{@"Doubao\Application\app\Doubao.exe", @"Doubao\Application\Doubao.exe",
                    @"Doubao\Doubao.exe", @"Programs\Doubao\Doubao.exe", @"Programs\Doubao\Application\app\Doubao.exe"}) {
                    string p=Path.Combine(dir,rel);
                    if (Valid(p)) return p;
                }
            }
            return null;
        }
        internal static string Resolve(string value) {
            if(value=="web") return Web;
            if(Valid(value)) return value;
            return FindClient() ?? Web;
        }

        internal static void Open(string destination) {
            bool web=destination==Web;
            if(!web && !Valid(destination))
                throw new FileNotFoundException("找不到豆包客户端，请检查设置。");
            var si=new ProcessStartInfo { FileName=destination, UseShellExecute=web };
            if(!web) si.WorkingDirectory=Path.GetDirectoryName(destination);
            using (var started=Process.Start(si)) {
                // A shell-opened URL can be routed to an existing browser.
                if(!web && started==null) throw new InvalidOperationException("豆包进程未启动。");
            }
        }
    }
}
