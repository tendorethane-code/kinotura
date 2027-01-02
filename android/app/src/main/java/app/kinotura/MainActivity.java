package app.kinotura;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.database.Cursor;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import com.google.android.gms.auth.api.identity.AuthorizationClient;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.ClearTokenRequest;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.CommonStatusCodes;
import com.google.android.gms.common.api.Scope;
import com.google.android.gms.tasks.Task;
import com.google.android.gms.tasks.Tasks;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Collections;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The Kinotura site in a window of its own. It updates itself like the site does; what is added here is what a web page
 * in Android cannot do: open a script from the file manager, save back into the same file, read aloud. The page's side
 * is src/native.ts.
 */
public class MainActivity extends Activity {
    static final String HOST = "tendorethane-code.github.io";
    static final String BASE = "/kinotura/";
    static final String HOME = "https://" + HOST + BASE;
    /** Google keeps this name free for apps: it never leads to a real place. */
    static final String FILES = "appassets.androidplatform.net";
    private static final int OPEN = 1;
    private static final int SAVE = 2;
    private static final int GOOGLE = 3;
    /** Only the files Kinotura makes itself. */
    private static final String DRIVE = "https://www.googleapis.com/auth/drive.file";

    private FrameLayout root;
    private WebView web;
    private String waiting;
    private String waitingGoogle;
    private Uri opened;
    private boolean pageReady;
    /** The site could not be reached although there seems to be a network. */
    private volatile boolean unreachable;
    private final Map<String, Uri> files = new ConcurrentHashMap<>();
    private final Map<String, ByteArrayOutputStream> parts = new HashMap<>();
    private final AtomicInteger count = new AtomicInteger();
    private TextToSpeech tts;
    private volatile boolean ttsReady;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.chrome));
        // Android 15 draws apps under the bars: keep the page between them, and above the keyboard.
        root.setOnApplyWindowInsetsListener((v, in) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            }
            v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
            return in.consumeSystemWindowInsets();
        });
        setContentView(root);
        ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebResourceRequest r) { return answer(r.getUrl()); }
        });
        tts = new TextToSpeech(this, s -> ttsReady = s == TextToSpeech.SUCCESS);
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) {}
            @Override public void onDone(String id) { tell(id, "\"done\""); }
            @Override public void onError(String id) { tell(id, "\"error\""); }
        });
        take(getIntent());
        show();
    }

    private void show() {
        pageReady = false;
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.chrome));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100); // the app has its own text size
        s.setSupportZoom(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        web.addJavascriptInterface(new Bridge(), "KinoturaNative");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return answer(r.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost()) && u.getPath() != null && u.getPath().startsWith(BASE) && "https".equals(u.getScheme())) return false;
                // Everything else belongs in the browser: no other page ever gets at the bridge.
                try {
                    if (r.hasGesture()) startActivity(new Intent(Intent.ACTION_VIEW, u));
                } catch (ActivityNotFoundException ignored) {
                }
                return true;
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (!r.isForMainFrame() || unreachable) return;
                unreachable = true;
                v.post(() -> v.loadUrl(HOME));
            }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                // Android took the page's memory away: begin again. What was written is stored.
                root.removeView(v);
                v.destroy();
                show();
                return true;
            }
        });
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        web.requestFocus();
        web.loadUrl(HOME);
    }

    /** Files the page asked for, and without internet the site as it came with the app. Null = from the network. */
    private WebResourceResponse answer(Uri u) {
        if (!"https".equals(u.getScheme())) return null;
        if (FILES.equals(u.getHost())) {
            Uri file = files.get(String.valueOf(u.getLastPathSegment()));
            Map<String, String> head = new HashMap<>();
            head.put("Access-Control-Allow-Origin", "https://" + HOST);
            head.put("Cache-Control", "no-store");
            try {
                if (file == null) throw new IOException();
                return new WebResourceResponse("application/octet-stream", null, 200, "OK", head, getContentResolver().openInputStream(file));
            } catch (IOException | SecurityException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", head, new ByteArrayInputStream(new byte[0]));
            }
        }
        if (!HOST.equals(u.getHost()) || u.getPath() == null || !u.getPath().startsWith(BASE) || (online() && !unreachable)) return null;
        String path = u.getPath().substring(BASE.length());
        if (path.isEmpty()) path = "index.html";
        try {
            InputStream in = getAssets().open("www/" + path);
            return new WebResourceResponse(typeOf(path), path.matches(".*\\.(html|js|mjs|css|svg|json|webmanifest)$") ? "utf-8" : null, in);
        } catch (IOException e) {
            return null;
        }
    }

    private boolean online() {
        ConnectivityManager cm = getSystemService(ConnectivityManager.class);
        NetworkCapabilities c = cm.getNetworkCapabilities(cm.getActiveNetwork());
        return c != null && c.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
    }

    static String typeOf(String name) {
        String n = name == null ? "" : name.toLowerCase(Locale.ROOT);
        String[][] known = {{".html", "text/html"}, {".js", "text/javascript"}, {".mjs", "text/javascript"}, {".css", "text/css"}, {".svg", "image/svg+xml"}, {".png", "image/png"}, {".woff2", "font/woff2"}, {".woff", "font/woff"}, {".json", "application/json"}, {".webmanifest", "application/manifest+json"}, {".pdf", "application/pdf"}, {".docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"}, {".txt", "text/plain"}, {".csv", "text/csv"}, {".ics", "text/calendar"}};
        for (String[] k : known) if (n.endsWith(k[0])) return k[1];
        return "application/octet-stream";
    }

    // ---------- files it was opened with ----------

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        take(i);
    }

    @SuppressWarnings("deprecation")
    private void take(Intent i) {
        Uri u = Intent.ACTION_VIEW.equals(i.getAction()) ? i.getData() : Intent.ACTION_SEND.equals(i.getAction()) ? (Uri) i.getParcelableExtra(Intent.EXTRA_STREAM) : null;
        // Only what another app hands over: never a path of our own.
        if (u == null || !"content".equals(u.getScheme()) || (getPackageName() + ".share").equals(u.getAuthority())) return;
        opened = u;
        if (pageReady) deliver();
    }

    private void deliver() {
        if (opened == null) return;
        Uri u = opened;
        opened = null;
        tell("open", describe(u));
    }

    private String describe(Uri u) {
        String id = String.valueOf(count.incrementAndGet());
        files.put(id, u);
        String name = null;
        try (Cursor c = getContentResolver().query(u, new String[] {OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst()) name = c.getString(0);
        } catch (RuntimeException ignored) {
        }
        try {
            return new JSONObject().put("uri", u.toString()).put("name", name != null ? name : "naskah").put("url", "https://" + FILES + "/file/" + id).toString();
        } catch (JSONException e) {
            return "null";
        }
    }

    private void keep(Uri u) {
        try {
            getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        } catch (SecurityException ignored) {
            // Good until the app closes.
        }
    }

    /** `json` is a finished JavaScript value. */
    private void tell(String cb, String json) {
        runOnUiThread(() -> web.evaluateJavascript("window.__kinotura && __kinotura(" + JSONObject.quote(cb) + "," + json.replace("\u2028", "\\u2028").replace("\u2029", "\\u2029") + ")", null));
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == GOOGLE) {
            String to = waitingGoogle;
            waitingGoogle = null;
            if (to == null) return;
            try {
                tell(to, result == RESULT_OK && data != null ? key(Identity.getAuthorizationClient(this).getAuthorizationResultFromIntent(data)) : why("cancel"));
            } catch (ApiException e) {
                tell(to, why(e));
            }
            return;
        }
        String cb = waiting;
        waiting = null;
        if (cb == null) return;
        Uri u = result == RESULT_OK && data != null ? data.getData() : null;
        if (u != null) keep(u);
        tell(cb, u == null ? "null" : describe(u));
    }

    @Override @SuppressWarnings("deprecation") public void onBackPressed() {
        web.evaluateJavascript("!!(window.__kinoturaBack && __kinoturaBack())", r -> {
            if (!"true".equals(r)) moveTaskToBack(true);
        });
    }

    @Override protected void onDestroy() {
        tts.shutdown();
        root.removeAllViews();
        web.destroy();
        super.onDestroy();
    }

    // ---------- Google Drive ----------

    private static String why(String error) {
        try {
            return new JSONObject().put("error", error).toString();
        } catch (JSONException e) {
            return "{}";
        }
    }

    private static String why(Exception e) {
        int code = e instanceof ApiException ? ((ApiException) e).getStatusCode() : -1;
        if (code == CommonStatusCodes.NETWORK_ERROR || code == CommonStatusCodes.TIMEOUT) return why("offline");
        return why(code == CommonStatusCodes.CANCELED ? "cancel" : "Android " + code);
    }

    private static String key(AuthorizationResult r) {
        if (r.getAccessToken() == null || !r.getGrantedScopes().contains(DRIVE)) return why("denied");
        try {
            // Google does not say how long the key still lasts. Asked again after half an hour, it gives the same or a new one.
            return new JSONObject().put("key", r.getAccessToken()).put("seconds", 1800).toString();
        } catch (JSONException e) {
            return "{}";
        }
    }

    private byte[] whole(String id) {
        synchronized (parts) {
            ByteArrayOutputStream b = parts.remove(id);
            return b == null ? new byte[0] : b.toByteArray();
        }
    }

    /** Everything the page can ask for. Called on a thread of the page. */
    private final class Bridge {
        private void pick(String cb, int request, Intent i) {
            runOnUiThread(() -> {
                if (waiting != null) tell(waiting, "null");
                waiting = cb;
                try {
                    startActivityForResult(i, request);
                } catch (ActivityNotFoundException e) {
                    waiting = null;
                    tell(cb, "null");
                }
            });
        }
        @JavascriptInterface public void pickOpen(String cb) {
            pick(cb, OPEN, new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"));
        }
        @JavascriptInterface public void pickSave(String cb, String name, String mime) {
            pick(cb, SAVE, new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE, name));
        }
        @JavascriptInterface public void put(String id, String piece) {
            byte[] b = Base64.decode(piece, Base64.DEFAULT);
            synchronized (parts) {
                ByteArrayOutputStream all = parts.get(id);
                if (all == null) parts.put(id, all = new ByteArrayOutputStream());
                all.write(b, 0, b.length);
            }
        }
        @JavascriptInterface public void write(String cb, String uri, String id) {
            byte[] data = whole(id);
            String error = "";
            // "wt": a shorter text must not leave the end of a longer one behind.
            try (ParcelFileDescriptor fd = getContentResolver().openFileDescriptor(Uri.parse(uri), "wt"); OutputStream out = new FileOutputStream(fd.getFileDescriptor())) {
                out.write(data);
                out.flush();
                fd.getFileDescriptor().sync();
            } catch (IOException | RuntimeException e) {
                error = "write";
            }
            tell(cb, JSONObject.quote(error));
        }
        @JavascriptInterface public void share(String cb, String name, String mime, String id) {
            byte[] data = whole(id);
            File dir = new File(getCacheDir(), "share");
            try {
                dir.mkdirs();
                File[] old = dir.listFiles();
                if (old != null) for (File f : old) f.delete();
                File f = new File(dir, name.replaceAll("[\\\\/]", "-"));
                try (OutputStream out = new FileOutputStream(f)) {
                    out.write(data);
                }
                Uri u = new Uri.Builder().scheme("content").authority(getPackageName() + ".share").appendPath(f.getName()).build();
                Intent send = new Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                send.setClipData(android.content.ClipData.newRawUri(name, u));
                runOnUiThread(() -> startActivity(Intent.createChooser(send, name)));
                tell(cb, "\"\"");
            } catch (IOException e) {
                tell(cb, "\"share\"");
            }
        }
        @JavascriptInterface public String voices() {
            JSONArray out = new JSONArray();
            try {
                if (ttsReady && tts.getVoices() != null)
                    for (Voice v : tts.getVoices())
                        if (!v.isNetworkConnectionRequired()) out.put(new JSONObject().put("name", v.getName()).put("lang", v.getLocale().toLanguageTag()));
            } catch (JSONException | RuntimeException ignored) {
            }
            return out.toString();
        }
        @JavascriptInterface public void speak(String id, String text, String voice, float rate, float pitch) {
            boolean found = false;
            try {
                if (!voice.isEmpty() && tts.getVoices() != null)
                    for (Voice v : tts.getVoices()) if (v.getName().equals(voice)) found = tts.setVoice(v) == TextToSpeech.SUCCESS;
            } catch (RuntimeException ignored) {
            }
            if (!found) tts.setLanguage(new Locale("id", "ID"));
            tts.setSpeechRate(rate);
            tts.setPitch(pitch);
            String t = text.length() > TextToSpeech.getMaxSpeechInputLength() ? text.substring(0, TextToSpeech.getMaxSpeechInputLength()) : text;
            if (tts.speak(t, TextToSpeech.QUEUE_FLUSH, null, id) != TextToSpeech.SUCCESS) tell(id, "\"error\"");
        }
        /** A key to the writer's Drive. Without `ask` nothing is ever shown. `stale`: a key that Drive no longer takes. */
        @JavascriptInterface public void google(String cb, boolean ask, String stale) {
            AuthorizationClient client = Identity.getAuthorizationClient(MainActivity.this);
            AuthorizationRequest wish = AuthorizationRequest.builder().setRequestedScopes(Collections.singletonList(new Scope(DRIVE))).build();
            Task<Void> first = stale.isEmpty() ? Tasks.forResult(null) : client.clearToken(ClearTokenRequest.builder().setToken(stale).build());
            first.continueWithTask(done -> client.authorize(wish)).addOnSuccessListener(r -> {
                if (!r.hasResolution()) tell(cb, key(r));
                else if (!ask || r.getPendingIntent() == null) tell(cb, why("needs"));
                else runOnUiThread(() -> {
                    if (waitingGoogle != null) tell(waitingGoogle, why("cancel"));
                    waitingGoogle = cb;
                    try {
                        startIntentSenderForResult(r.getPendingIntent().getIntentSender(), GOOGLE, null, 0, 0, 0);
                    } catch (android.content.IntentSender.SendIntentException e) {
                        waitingGoogle = null;
                        tell(cb, why("window"));
                    }
                });
            }).addOnFailureListener(e -> tell(cb, why(e)));
        }
        @JavascriptInterface public void hush() { tts.stop(); }
        @JavascriptInterface public void ready() {
            runOnUiThread(() -> {
                pageReady = true;
                deliver();
            });
        }
    }
}
