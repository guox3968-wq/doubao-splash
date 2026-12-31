using System;
using System.IO;

// Built as a windowless Doubao.exe only by launch.ps1. One file per process
// avoids lost increments if a regression dispatches two clients concurrently.
internal static class Probe
{
    private static int Main()
    {
        string here = AppDomain.CurrentDomain.BaseDirectory;
        string expected = Environment.GetEnvironmentVariable("DOUBAO_SPLASH_PROBE_DIR");
        if (!String.Equals(here.TrimEnd('\\'), expected, StringComparison.OrdinalIgnoreCase))
            return 2;

        string marker = "probe-" + Guid.NewGuid().ToString("N") + ".txt";
        File.WriteAllText(Path.Combine(here, marker), DateTime.UtcNow.ToString("o"));
        return 0;
    }
}
