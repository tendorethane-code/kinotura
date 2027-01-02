// The writer's Google Drive for the Windows app. Google allows no sign-in in a page inside an app, so it happens in the
// real browser, which comes back to an address on this computer (RFC 8252, with PKCE). What lasts is kept encrypted for
// this Windows account; the page only ever gets keys of about an hour, for the files Kinotura makes itself.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Sockets;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

sealed class Google
{
    const string Scope = "https://www.googleapis.com/auth/drive.file";
    static readonly string Test =
#if DEBUG
        Environment.GetEnvironmentVariable("KINOTURA_GOOGLE");
#else
        null;
#endif
    static readonly string Id = Test != null ? "uji" : Built("GoogleId");
    static readonly string Secret = Test != null ? "" : Built("GoogleSecret");
    static readonly string AuthAt = Test != null ? Test + "/auth" : "https://accounts.google.com/o/oauth2/v2/auth";
    static readonly string TokenAt = Test != null ? Test + "/token" : "https://oauth2.googleapis.com/token";
    static readonly HttpClient Http = new HttpClient { Timeout = TimeSpan.FromSeconds(30) };

    readonly string store;
    readonly Action<string> browser;
    CancellationTokenSource asking;

    public Google(string folder, Action<string> openBrowser)
    {
        store = Path.Combine(folder, "google.dat");
        browser = openBrowser;
    }

    /// <summary>The client ID is put in when the app is built for release; without it there is no Google Drive in the app.</summary>
    public static bool Ready => Id != "";

    static string Built(string name) => typeof(Google).Assembly.GetCustomAttributes<AssemblyMetadataAttribute>().FirstOrDefault(a => a.Key == name)?.Value?.Trim() ?? "";

    public void Forget()
    {
        asking?.Cancel();
        try { File.Delete(store); } catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { }
    }

    /// <summary>{key, seconds} or {error}. Without `ask` nothing is ever shown.</summary>
    public async Task<Dictionary<string, object>> Key(bool ask)
    {
        try
        {
            var lasting = Read();
            if (lasting != null)
            {
                var a = await Post(new Dictionary<string, string> { ["grant_type"] = "refresh_token", ["refresh_token"] = lasting });
                if (a.ContainsKey("access_token")) return Good(a);
                // Taken back by the writer at Google, or too old: only then it is thrown away.
                if (a.TryGetValue("error", out var why) && (string)why == "invalid_grant") Forget();
                else return Bad("Windows " + why);
            }
            return ask ? await SignIn() : Bad("needs");
        }
        catch (Exception e) when (e is HttpRequestException || e is WebException || (e is TaskCanceledException && !(asking?.IsCancellationRequested ?? false))) { return Bad("offline"); }
        catch (OperationCanceledException) { return Bad("cancel"); }
        catch (Exception e) when (e is SocketException || e is IOException || e is ArgumentException || e is InvalidOperationException) { return Bad("Windows " + e.GetType().Name); }
    }

    async Task<Dictionary<string, object>> SignIn()
    {
        asking?.Cancel();
        var mine = asking = new CancellationTokenSource(TimeSpan.FromMinutes(5));
        var verifier = Random();
        var state = Random();
        string challenge;
        using (var sha = SHA256.Create()) challenge = Url(sha.ComputeHash(Encoding.ASCII.GetBytes(verifier)));
        var door = new TcpListener(IPAddress.Loopback, 0);
        door.Start();
        try
        {
            var back = "http://127.0.0.1:" + ((IPEndPoint)door.LocalEndpoint).Port + "/";
            var at = AuthAt + "?" + Form(new Dictionary<string, string> { ["client_id"] = Id, ["redirect_uri"] = back, ["response_type"] = "code", ["scope"] = Scope, ["state"] = state, ["code_challenge"] = challenge, ["code_challenge_method"] = "S256" });
            if (Test != null) _ = Http.GetAsync(at); else browser(at);
            using (mine.Token.Register(door.Stop))
                while (true)
                {
                    TcpClient one;
                    try { one = await door.AcceptTcpClientAsync(); }
                    catch (Exception e) when (e is ObjectDisposedException || e is SocketException || e is InvalidOperationException) { return Bad("cancel"); }
                    var q = await Answer(one, state);
                    if (q == null) continue;
                    if (!q.TryGetValue("code", out var code)) return Bad("denied");
                    var a = await Post(new Dictionary<string, string> { ["grant_type"] = "authorization_code", ["code"] = code, ["code_verifier"] = verifier, ["redirect_uri"] = back });
                    if (!a.ContainsKey("access_token")) return Bad("Windows " + (a.TryGetValue("error", out var why) ? why : "?"));
                    if (!(a.TryGetValue("scope", out var got) ? (string)got : Scope).Split(' ').Contains(Scope)) return Bad("denied");
                    if (a.TryGetValue("refresh_token", out var lasting)) Write((string)lasting);
                    return Good(a);
                }
        }
        finally { door.Stop(); }
    }

    /// <summary>Reads one request. Null when it is not Google coming back: a browser also asks for an icon, and anybody can knock.</summary>
    static async Task<Dictionary<string, string>> Answer(TcpClient client, string state)
    {
        using (client)
        using (var s = client.GetStream())
        {
            var buf = new byte[16384];
            var n = 0;
            var late = Task.Delay(5000);
            while (n < buf.Length && Encoding.ASCII.GetString(buf, 0, n).IndexOf("\r\n", StringComparison.Ordinal) < 0)
            {
                var read = s.ReadAsync(buf, n, buf.Length - n);
                if (await Task.WhenAny(read, late) == late) return null;
                try { if (read.Result == 0) return null; } catch (AggregateException) { return null; }
                n += read.Result;
            }
            var line = Encoding.ASCII.GetString(buf, 0, n).Split('\r')[0].Split(' ');
            var mark = line.Length > 1 ? line[1].IndexOf('?') : -1;
            var q = new Dictionary<string, string>();
            if (mark >= 0) foreach (var kv in line[1].Substring(mark + 1).Split('&').Select(x => x.Split(new[] { '=' }, 2)).Where(x => x.Length == 2)) q[WebUtility.UrlDecode(kv[0])] = WebUtility.UrlDecode(kv[1]);
            var ours = line[0] == "GET" && q.TryGetValue("state", out var got) && got == state;
            var body = ours ? Encoding.UTF8.GetBytes(Done) : new byte[0];
            var head = Encoding.ASCII.GetBytes("HTTP/1.1 " + (ours ? "200 OK" : "404 Not Found") + "\r\nContent-Type: text/html; charset=utf-8\r\nReferrer-Policy: no-referrer\r\nCache-Control: no-store\r\nConnection: close\r\nContent-Length: " + body.Length + "\r\n\r\n");
            try
            {
                await s.WriteAsync(head, 0, head.Length);
                await s.WriteAsync(body, 0, body.Length);
            }
            catch (IOException) { }
            return ours ? q : null;
        }
    }

    static async Task<Dictionary<string, object>> Post(Dictionary<string, string> form)
    {
        form["client_id"] = Id;
        if (Secret != "") form["client_secret"] = Secret;
        using (var r = await Http.PostAsync(TokenAt, new FormUrlEncodedContent(form)))
        {
            var text = await r.Content.ReadAsStringAsync();
            if ((int)r.StatusCode >= 500) throw new HttpRequestException();
            return new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(text) ?? new Dictionary<string, object>();
        }
    }

    static Dictionary<string, object> Good(Dictionary<string, object> a) => new Dictionary<string, object> { ["key"] = a["access_token"], ["seconds"] = a.TryGetValue("expires_in", out var s) ? Convert.ToInt32(s) : 1800 };
    static Dictionary<string, object> Bad(string why) => new Dictionary<string, object> { ["error"] = why };
    static string Form(Dictionary<string, string> q) => string.Join("&", q.Select(x => x.Key + "=" + Uri.EscapeDataString(x.Value)));
    static string Url(byte[] b) => Convert.ToBase64String(b).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    static string Random()
    {
        var b = new byte[32];
        using (var r = RandomNumberGenerator.Create()) r.GetBytes(b);
        return Url(b);
    }

    string Read()
    {
        try { return Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(store), null, DataProtectionScope.CurrentUser)); }
        catch (Exception e) when (e is IOException || e is UnauthorizedAccessException || e is CryptographicException) { return null; }
    }

    void Write(string lasting)
    {
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(store));
            File.WriteAllBytes(store, ProtectedData.Protect(Encoding.UTF8.GetBytes(lasting), null, DataProtectionScope.CurrentUser));
        }
        catch (Exception e) when (e is IOException || e is UnauthorizedAccessException || e is CryptographicException) { }
    }

    const string Done = "<!doctype html><meta charset=utf-8><title>Kinotura</title><body style='margin:0;height:100vh;display:grid;place-content:center;text-align:center;background:#16161c;color:#f3f1ec;font:16px/1.5 Segoe UI,sans-serif'><h2 style='margin:0 0 8px'>Kembali ke Kinotura</h2><p style='margin:0;color:#b7b3aa'>Halaman ini boleh ditutup.<br>You can close this page and go back to Kinotura.</p>";
}
