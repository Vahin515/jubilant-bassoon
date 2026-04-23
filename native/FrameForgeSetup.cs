using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Windows.Forms;

namespace FrameForgeInstaller
{
    internal static class Program
    {
        [STAThread]
        private static void Main(string[] args)
        {
            try
            {
                if (args.Length > 0 && string.Equals(args[0], "--self-test", StringComparison.OrdinalIgnoreCase))
                {
                    ValidatePayload();
                    Environment.Exit(0);
                    return;
                }

                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);

                string installPath = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "FrameForge");

                Directory.CreateDirectory(installPath);
                ExtractPayload(installPath);
                CreateShortcut(Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),
                    "FrameForge Studio.lnk"), installPath);
                CreateShortcut(Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.StartMenu),
                    "Programs",
                    "FrameForge Studio.lnk"), installPath);

                Process.Start(Path.Combine(installPath, "FrameForge.exe"));

                MessageBox.Show(
                    "FrameForge Studio was installed to:\r\n\r\n" + installPath,
                    "FrameForge Setup",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Information);
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "FrameForge Setup could not finish.\r\n\r\n" + ex.Message,
                    "FrameForge Setup",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error);
                Environment.Exit(1);
            }
        }

        private static void ValidatePayload()
        {
            string[] requiredResources = new[]
            {
                "Package.FrameForge.exe",
                "Package.Microsoft.Web.WebView2.Core.dll",
                "Package.Microsoft.Web.WebView2.WinForms.dll",
                "Package.WebView2Loader.dll",
                "Package.index.html",
                "Package.styles.css",
                "Package.app.js",
                "Package.app-icon.ico",
                "Package.app-icon.png"
            };

            string[] resourceNames = Assembly.GetExecutingAssembly().GetManifestResourceNames();
            foreach (string requiredResource in requiredResources)
            {
                if (resourceNames.All(name => !string.Equals(name, requiredResource, StringComparison.Ordinal)))
                {
                    throw new InvalidOperationException("Missing payload resource: " + requiredResource);
                }
            }
        }

        private static void ExtractPayload(string installPath)
        {
            Assembly assembly = Assembly.GetExecutingAssembly();
            string[] resourceNames = assembly
                .GetManifestResourceNames()
                .Where(name => name.StartsWith("Package.", StringComparison.Ordinal))
                .ToArray();

            foreach (string resourceName in resourceNames)
            {
                string fileName = resourceName.Substring("Package.".Length);
                string outputPath = Path.Combine(installPath, fileName);

                using (Stream input = assembly.GetManifestResourceStream(resourceName))
                using (FileStream output = File.Create(outputPath))
                {
                    input.CopyTo(output);
                }
            }
        }

        private static void CreateShortcut(string shortcutPath, string installPath)
        {
            Type shellType = Type.GetTypeFromProgID("WScript.Shell");
            object shell = Activator.CreateInstance(shellType);
            object shortcut = shellType.InvokeMember(
                "CreateShortcut",
                BindingFlags.InvokeMethod,
                null,
                shell,
                new object[] { shortcutPath });

            Type shortcutType = shortcut.GetType();
            string targetPath = Path.Combine(installPath, "FrameForge.exe");

            shortcutType.InvokeMember("TargetPath", BindingFlags.SetProperty, null, shortcut, new object[] { targetPath });
            shortcutType.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, shortcut, new object[] { installPath });
            shortcutType.InvokeMember("IconLocation", BindingFlags.SetProperty, null, shortcut, new object[] { targetPath + ",0" });
            shortcutType.InvokeMember("Save", BindingFlags.InvokeMethod, null, shortcut, null);
        }
    }
}
