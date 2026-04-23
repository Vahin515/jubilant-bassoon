using System;
using System.Drawing;
using System.IO;
using System.Net.Sockets;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace FrameForgeNative
{
    internal static class Program
    {
        [STAThread]
        private static void Main(string[] args)
        {
            if (args.Length > 0 && string.Equals(args[0], "--smoke-test", StringComparison.OrdinalIgnoreCase))
            {
                SmokeTest.Run();
                return;
            }

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            using (var server = new LocalServer(AppDomain.CurrentDomain.BaseDirectory))
            using (var form = new MainForm(server))
            {
                server.Start();
                Application.Run(form);
            }
        }
    }

    internal sealed class MainForm : Form
    {
        private readonly LocalServer server;
        private readonly WebView2 webView;
        private readonly Label splashLabel;

        public MainForm(LocalServer server)
        {
            this.server = server;

            Text = "FrameForge Studio";
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            StartPosition = FormStartPosition.CenterScreen;
            MinimumSize = new Size(960, 640);
            ClientSize = new Size(1440, 900);
            BackColor = Color.FromArgb(15, 16, 33);

            splashLabel = new Label();
            splashLabel.Dock = DockStyle.Fill;
            splashLabel.Text = "Loading FrameForge...";
            splashLabel.TextAlign = ContentAlignment.MiddleCenter;
            splashLabel.Font = new Font("Segoe UI", 18.0f, FontStyle.Bold);
            splashLabel.ForeColor = Color.FromArgb(246, 239, 232);

            webView = new WebView2();
            webView.Dock = DockStyle.Fill;
            webView.Visible = false;

            Controls.Add(webView);
            Controls.Add(splashLabel);

            Load += OnLoad;
            FormClosed += OnFormClosed;
        }

        private async void OnLoad(object sender, EventArgs e)
        {
            try
            {
                string userDataFolder = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "FrameForge",
                    "WebView2");

                Directory.CreateDirectory(userDataFolder);

                CoreWebView2Environment environment = await CoreWebView2Environment.CreateAsync(null, userDataFolder);
                await webView.EnsureCoreWebView2Async(environment);

                webView.CoreWebView2.Settings.AreDevToolsEnabled = true;
                webView.CoreWebView2.Settings.IsStatusBarEnabled = false;
                webView.Source = new Uri(server.BaseUrl + "index.html");
                webView.Visible = true;
                splashLabel.Visible = false;
            }
            catch (WebView2RuntimeNotFoundException)
            {
                MessageBox.Show(
                    "Microsoft Edge WebView2 Runtime is required to run FrameForge.",
                    "FrameForge Studio",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error);
                Close();
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "FrameForge could not start.\r\n\r\n" + ex.Message,
                    "FrameForge Studio",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error);
                Close();
            }
        }

        private void OnFormClosed(object sender, FormClosedEventArgs e)
        {
            server.Stop();
        }
    }

    internal sealed class LocalServer : IDisposable
    {
        private const int PreferredPort = 43123;
        private readonly string rootDirectory;
        private TcpListener listener;
        private Thread listenerThread;
        private bool running;

        public LocalServer(string rootDirectory)
        {
            string fullRoot = Path.GetFullPath(rootDirectory);
            if (!fullRoot.EndsWith(Path.DirectorySeparatorChar.ToString(), StringComparison.Ordinal))
            {
                fullRoot += Path.DirectorySeparatorChar;
            }

            this.rootDirectory = fullRoot;
        }

        public string BaseUrl { get; private set; }

        public void Start()
        {
            int port = TryBindPreferredPort();
            BaseUrl = "http://127.0.0.1:" + port.ToString() + "/";

            listener = new TcpListener(System.Net.IPAddress.Loopback, port);
            listener.Start();

            running = true;
            listenerThread = new Thread(ListenLoop);
            listenerThread.IsBackground = true;
            listenerThread.Start();
        }

        public void Stop()
        {
            running = false;

            if (listener != null)
            {
                try
                {
                    listener.Stop();
                }
                catch
                {
                }

                listener = null;
            }
        }

        public void Dispose()
        {
            Stop();
        }

        private void ListenLoop()
        {
            while (running)
            {
                TcpClient client = null;

                try
                {
                    client = listener.AcceptTcpClient();
                }
                catch (SocketException)
                {
                    break;
                }
                catch (ObjectDisposedException)
                {
                    break;
                }

                if (client != null)
                {
                    ThreadPool.QueueUserWorkItem(HandleClient, client);
                }
            }
        }

        private void HandleClient(object state)
        {
            TcpClient client = (TcpClient)state;

            try
            {
                using (client)
                using (NetworkStream stream = client.GetStream())
                using (StreamReader reader = new StreamReader(stream, System.Text.Encoding.ASCII, false, 4096, true))
                {
                    string requestLine = reader.ReadLine();
                    if (string.IsNullOrEmpty(requestLine))
                    {
                        return;
                    }

                    string[] requestParts = requestLine.Split(' ');
                    if (requestParts.Length < 2)
                    {
                        WriteTextResponse(stream, 400, "Bad request");
                        return;
                    }

                    string method = requestParts[0];
                    if (!string.Equals(method, "GET", StringComparison.OrdinalIgnoreCase) &&
                        !string.Equals(method, "HEAD", StringComparison.OrdinalIgnoreCase))
                    {
                        WriteTextResponse(stream, 405, "Method not allowed");
                        return;
                    }

                    string headerLine;
                    do
                    {
                        headerLine = reader.ReadLine();
                    }
                    while (!string.IsNullOrEmpty(headerLine));

                    string relativePath = requestParts[1];
                    int queryIndex = relativePath.IndexOf('?');
                    if (queryIndex >= 0)
                    {
                        relativePath = relativePath.Substring(0, queryIndex);
                    }

                    if (string.IsNullOrEmpty(relativePath) || relativePath == "/")
                    {
                        relativePath = "/index.html";
                    }

                    relativePath = Uri.UnescapeDataString(relativePath.TrimStart('/'));
                    relativePath = relativePath.Replace('/', Path.DirectorySeparatorChar);

                    string fullPath = Path.GetFullPath(Path.Combine(rootDirectory, relativePath));
                    if (!fullPath.StartsWith(rootDirectory, StringComparison.OrdinalIgnoreCase) || !File.Exists(fullPath))
                    {
                        WriteTextResponse(stream, 404, "Not found");
                        return;
                    }

                    byte[] bytes = File.ReadAllBytes(fullPath);
                    WriteFileResponse(stream, fullPath, bytes, string.Equals(method, "HEAD", StringComparison.OrdinalIgnoreCase));
                }
            }
            catch
            {
            }
        }

        private static void WriteTextResponse(Stream stream, int statusCode, string text)
        {
            byte[] bytes = System.Text.Encoding.UTF8.GetBytes(text);
            WriteHeaders(stream, statusCode, "text/plain; charset=utf-8", bytes.LongLength);
            stream.Write(bytes, 0, bytes.Length);
            stream.Flush();
        }

        private static void WriteFileResponse(Stream stream, string path, byte[] bytes, bool headOnly)
        {
            WriteHeaders(stream, 200, GetContentType(path), bytes.LongLength);
            if (!headOnly)
            {
                stream.Write(bytes, 0, bytes.Length);
            }
            stream.Flush();
        }

        private static void WriteHeaders(Stream stream, int statusCode, string contentType, long length)
        {
            string statusText = "OK";
            if (statusCode == 400)
            {
                statusText = "Bad Request";
            }
            else if (statusCode == 404)
            {
                statusText = "Not Found";
            }
            else if (statusCode == 405)
            {
                statusText = "Method Not Allowed";
            }

            string headers =
                "HTTP/1.1 " + statusCode.ToString() + " " + statusText + "\r\n" +
                "Content-Type: " + contentType + "\r\n" +
                "Content-Length: " + length.ToString() + "\r\n" +
                "Cache-Control: no-store\r\n" +
                "Connection: close\r\n" +
                "\r\n";

            byte[] headerBytes = System.Text.Encoding.ASCII.GetBytes(headers);
            stream.Write(headerBytes, 0, headerBytes.Length);
        }

        private static string GetContentType(string path)
        {
            string extension = Path.GetExtension(path);

            switch (extension.ToLowerInvariant())
            {
                case ".html":
                    return "text/html; charset=utf-8";
                case ".css":
                    return "text/css; charset=utf-8";
                case ".js":
                    return "application/javascript; charset=utf-8";
                case ".json":
                    return "application/json; charset=utf-8";
                case ".webmanifest":
                    return "application/manifest+json; charset=utf-8";
                case ".svg":
                    return "image/svg+xml";
                case ".png":
                    return "image/png";
                default:
                    return "application/octet-stream";
            }
        }

        private static int TryBindPreferredPort()
        {
            if (PortAvailable(PreferredPort))
            {
                return PreferredPort;
            }

            return GetEphemeralPort();
        }

        private static bool PortAvailable(int port)
        {
            TcpListener tcpListener = null;

            try
            {
                tcpListener = new TcpListener(System.Net.IPAddress.Loopback, port);
                tcpListener.Start();
                return true;
            }
            catch
            {
                return false;
            }
            finally
            {
                if (tcpListener != null)
                {
                    tcpListener.Stop();
                }
            }
        }

        private static int GetEphemeralPort()
        {
            TcpListener listener = new TcpListener(System.Net.IPAddress.Loopback, 0);
            listener.Start();
            int port = ((System.Net.IPEndPoint)listener.LocalEndpoint).Port;
            listener.Stop();
            return port;
        }
    }

    internal static class SmokeTest
    {
        public static void Run()
        {
            using (var server = new LocalServer(AppDomain.CurrentDomain.BaseDirectory))
            {
                server.Start();

                using (var client = new System.Net.WebClient())
                {
                    string html = client.DownloadString(server.BaseUrl + "index.html");
                    if (html.IndexOf("FrameForge Studio", StringComparison.OrdinalIgnoreCase) < 0)
                    {
                        throw new InvalidOperationException("Smoke test failed to load FrameForge.");
                    }
                }

                server.Stop();
                Console.WriteLine("SMOKE_OK");
            }
        }
    }
}
