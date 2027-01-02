// The Kinotura site in a window of its own, for Windows. It updates itself like the site does; what is added here is
// opening scripts from Explorer and saving back into the same file. The page's side is src/native.ts.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Pipes;
using System.Linq;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

static class Program
{
    const string One = "Kinotura-satu-jendela";

    [STAThread]
    static void Main(string[] args)
    {
        var files = args.Where(File.Exists).Select(Path.GetFullPath).ToArray();
        using (var only = new Mutex(true, One, out var first))
        {
            if (!first)
            {
                // Kinotura is open already: that window takes the file. Two windows would write in the same scripts.
                try
                {
                    using (var pipe = new NamedPipeClientStream(".", One, PipeDirection.Out))
                    {
                        pipe.Connect(3000);
                        var text = Encoding.UTF8.GetBytes(string.Join("\n", files));
                        pipe.Write(text, 0, text.Length);
                    }
                }
                catch (Exception e) when (e is IOException || e is TimeoutException || e is UnauthorizedAccessException) { }
                return;
            }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new Window(files, One));
        }
    }
}

sealed class Window : Form
{
    const string Host = "tendorethane-code.github.io";
    static readonly string Home =
#if DEBUG
        Environment.GetEnvironmentVariable("KINOTURA_HOME") ??
#endif
        "https://" + Host + "/kinotura/";
    static readonly string Folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Kinotura");
    static readonly string Place = Path.Combine(Folder, "jendela.txt");

    readonly WebView2 web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(0x16, 0x16, 0x1c) };
    readonly Queue<string> files;
    readonly Google google = new Google(Folder, Browser);
    bool ready, saved;

    public Window(string[] open, string pipe)
    {
        files = new Queue<string>(open);
        Text = "Kinotura";
        BackColor = Color.FromArgb(0x16, 0x16, 0x1c);
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        MinimumSize = new Size(420, 520);
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(1280, 800);
        Restore();
        Controls.Add(web);
        Load += async (s, e) => await Begin();
        Task.Run(() => Listen(pipe));
    }

    async Task Begin()
    {
        try
        {
            var options = new CoreWebView2EnvironmentOptions();
#if DEBUG
            options.AdditionalBrowserArguments = Environment.GetEnvironmentVariable("KINOTURA_ARGS");
#endif
            var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Folder, "data"), options);
            await web.EnsureCoreWebView2Async(env);
        }
        catch (WebView2RuntimeNotFoundException)
        {
            if (MessageBox.Show(this, "Kinotura memakai WebView2 dari Microsoft, dan komputer ini belum punya. Buka halaman unduhannya? Gratis.", "Kinotura", MessageBoxButtons.YesNo, MessageBoxIcon.Information) == DialogResult.Yes)
                Browser("https://developer.microsoft.com/microsoft-edge/webview2/");
            saved = true;
            Close();
            return;
        }
        var core = web.CoreWebView2;
        core.Settings.IsStatusBarEnabled = false;
        core.Settings.AreDevToolsEnabled = false;
        core.Settings.IsPasswordAutosaveEnabled = false;
        core.Settings.IsGeneralAutofillEnabled = false;
        core.NewWindowRequested += (s, e) => { e.Handled = true; if (e.IsUserInitiated) Browser(e.Uri); };
        core.NavigationStarting += (s, e) =>
        {
            ready = false;
            if (Ours(e.Uri) || e.Uri.StartsWith("data:")) return;
            // No other page is ever shown in this window.
            e.Cancel = true;
            if (e.IsUserInitiated) Browser(e.Uri);
        };
        core.PermissionRequested += (s, e) =>
        {
            // The writer chose the file in Windows' own dialog, or opened it from Explorer.
            if (Ours(e.Uri) && (e.PermissionKind == CoreWebView2PermissionKind.FileReadWrite || e.PermissionKind == CoreWebView2PermissionKind.ClipboardRead)) e.State = CoreWebView2PermissionState.Allow;
        };
        core.WebMessageReceived += (s, e) =>
        {
            if (!Ours(e.Source)) return;
            var what = e.TryGetWebMessageAsString();
            if (what == "ready") { ready = true; Deliver(); }
            if (what == "closed") { saved = true; Close(); }
            if (what == "google:forget") google.Forget();
            if (what == "google:ask" || what == "google:quiet") Answer(google.Key(what == "google:ask"), what == "google:ask");
        };
        core.NavigationCompleted += (s, e) =>
        {
            if (!e.IsSuccess && e.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled) core.NavigateToString(Offline);
        };
        core.ProcessFailed += (s, e) => { if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) BeginInvoke((Action)(() => core.Navigate(Home))); };
        core.DocumentTitleChanged += (s, e) => Text = string.IsNullOrWhiteSpace(core.DocumentTitle) ? "Kinotura" : core.DocumentTitle;
        if (Google.Ready) await core.AddScriptToExecuteOnDocumentCreatedAsync("if(location.href.startsWith(" + new System.Web.Script.Serialization.JavaScriptSerializer().Serialize(Home) + "))window.__kinoturaGoogle=true");
        core.Navigate(Home);
    }

    Task answers = Task.CompletedTask;
    /// <summary>The page matches answers to questions by their order.</summary>
    void Answer(Task<Dictionary<string, object>> key, bool asked)
    {
        var before = answers;
        answers = Send();
        async Task Send()
        {
            var a = await key;
            await before;
            if (web.CoreWebView2 == null || !Ours(web.CoreWebView2.Source)) return;
            web.CoreWebView2.PostWebMessageAsJson(new System.Web.Script.Serialization.JavaScriptSerializer().Serialize(new Dictionary<string, object> { ["google"] = a }));
            if (!asked) return;
            if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
            Activate();
        }
    }

    static bool Ours(string uri) => uri != null && uri.StartsWith(Home, StringComparison.OrdinalIgnoreCase);

    static void Browser(string uri)
    {
        if (Uri.TryCreate(uri, UriKind.Absolute, out var u) && (u.Scheme == "https" || u.Scheme == "http" || u.Scheme == "mailto"))
            try { Process.Start(new ProcessStartInfo(u.AbsoluteUri) { UseShellExecute = true }); } catch (System.ComponentModel.Win32Exception) { }
    }

    /// <summary>Hands the files over as real handles: "Simpan" in the page then writes into the same file.</summary>
    void Deliver()
    {
        if (!ready || web.CoreWebView2 == null) return;
        while (files.Count > 0)
        {
            var path = files.Dequeue();
            try
            {
                var env = web.CoreWebView2.Environment;
                var write = (File.GetAttributes(path) & FileAttributes.ReadOnly) == 0;
                var handle = env.CreateWebFileSystemFileHandle(path, write ? CoreWebView2FileSystemHandlePermission.ReadWrite : CoreWebView2FileSystemHandlePermission.ReadOnly);
                web.CoreWebView2.PostWebMessageAsJson("\"open\"", new List<object> { handle });
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException || e is ArgumentException)
            {
                MessageBox.Show(this, "File ini tidak bisa dibuka:\n" + path, "Kinotura", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
        }
    }

    void Listen(string name)
    {
        while (true)
        {
            try
            {
                using (var pipe = new NamedPipeServerStream(name, PipeDirection.In, 1, PipeTransmissionMode.Byte))
                {
                    pipe.WaitForConnection();
                    string text;
                    using (var r = new StreamReader(pipe, Encoding.UTF8)) text = r.ReadToEnd();
                    BeginInvoke((Action)(() =>
                    {
                        foreach (var f in text.Split('\n')) if (File.Exists(f)) files.Enqueue(f);
                        if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
                        Activate();
                        Deliver();
                    }));
                }
            }
            catch (Exception e) when (e is IOException || e is InvalidOperationException) { Thread.Sleep(500); }
        }
    }

    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        // The last words first: the page stores them and answers. Never longer than three seconds.
        if (!saved && ready && web.CoreWebView2 != null)
        {
            e.Cancel = true;
            ready = false;
            web.CoreWebView2.PostWebMessageAsJson("\"close\"");
            var late = new System.Windows.Forms.Timer { Interval = 3000 };
            late.Tick += (s, a) => { late.Stop(); saved = true; Close(); };
            late.Start();
            return;
        }
        Remember();
        base.OnFormClosing(e);
    }

    void Remember()
    {
        try
        {
            Directory.CreateDirectory(Folder);
            var b = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
            File.WriteAllText(Place, $"{b.X} {b.Y} {b.Width} {b.Height} {(WindowState == FormWindowState.Maximized ? 1 : 0)}");
        }
        catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { }
    }

    void Restore()
    {
        try
        {
            var n = File.ReadAllText(Place).Split(' ').Select(int.Parse).ToArray();
            var b = new Rectangle(n[0], n[1], n[2], n[3]);
            // The screen it was on may be gone.
            if (n.Length == 5 && Screen.AllScreens.Any(s => Rectangle.Intersect(s.WorkingArea, b).Width > 200 && Rectangle.Intersect(s.WorkingArea, b).Height > 200))
            {
                StartPosition = FormStartPosition.Manual;
                Bounds = b;
                if (n[4] == 1) WindowState = FormWindowState.Maximized;
            }
        }
        catch (Exception e) when (e is IOException || e is UnauthorizedAccessException || e is FormatException || e is IndexOutOfRangeException || e is OverflowException) { }
    }

    static readonly string Offline = "<!doctype html><meta charset=utf-8><body style='margin:0;height:100vh;display:grid;place-content:center;text-align:center;background:#16161c;color:#f3f1ec;font:16px/1.5 Segoe UI,sans-serif'><h2 style='margin:0 0 8px'>Kinotura belum bisa dibuka</h2><p style='margin:0 0 20px;color:#b7b3aa;max-width:38ch'>Untuk pertama kali, Kinotura perlu internet sebentar. Sesudah itu bisa dipakai tanpa internet.</p><a href='" + Home + "' style='justify-self:center;padding:12px 26px;border-radius:12px;background:#e8a33b;color:#1b1406;font-weight:600;text-decoration:none'>Coba lagi</a>";
}
