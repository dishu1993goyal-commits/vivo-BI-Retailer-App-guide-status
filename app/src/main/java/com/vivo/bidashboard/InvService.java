package com.vivo.bidashboard;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Environment;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.core.app.NotificationCompat;

import org.json.JSONArray;
import org.json.JSONObject;
import org.json.JSONTokener;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 📦 Fetches an inventory report in the background: a hidden page of the BI site (portalbot-inventory.html#bg=1) decides what is due,
 * works out the results and shares them with the web portal; a second hidden window reads vWork with the person's own login.
 * Runs as a foreground service with a small notification, so Android keeps it alive while the screen is off or other apps are used.
 * It only reads in vWork. A captcha is never solved: the person gets a notification and types it.
 */
public class InvService extends Service {
    static final String STOP = "com.vivo.bidashboard.INV_STOP";
    static volatile boolean running, reading, waits;      // reading = vWork is open in here right now · waits = it shows its login and the person was told
    static volatile long loginAt;                  // the person logged in to vWork in the app's own window at this time
    private static final int NOTE = 7820;
    private static final String CH = "bi_fetch", CH2 = "bi_fetch_done", PAGE = "portalbot-inventory.html";
    private static final long MAX = 100 * 60000L;

    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ConcurrentHashMap<String, String> ended = new ConcurrentHashMap<>();
    private WebView bi, vw;
    private PowerManager.WakeLock wl;
    private WifiManager.WifiLock wf;
    private String wantId, nextId, script = "", hv = "", say = "Starting…";
    private JSONObject job, cred;
    private boolean vwDone, vwStop, asked, over, alive;
    private long t0, beat, loginT, loadT, youT;
    private int crash, opens;
    private long openT;

    /** id = one plan, at once ("▶ Now"); null = whatever is due */
    static void start(Context c, String id) {
        Intent i = new Intent(c, InvService.class); if (id != null) i.putExtra("id", id);
        try { if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i); }
        catch (Throwable e) { done(c, 7811, "⏰ An automatic fetch is due", "Android didn't let the app start it by itself. Tap to open it; it starts at once. Allow the app to run in the background, then it works without you.", "#sch"); }
    }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent i, int flags, int sid) {
        front(say);
        if (i != null && STOP.equals(i.getAction())) { finish("Stopped"); return START_NOT_STICKY; }
        String id = i == null ? null : i.getStringExtra("id"); if (id != null && !id.matches("[A-Za-z0-9]{4,24}")) id = null;
        if (BuildConfig.STATE_APP || session("session_token") == null) { finish("Not signed in"); return START_NOT_STICKY; }
        if (running) { if (id != null) nextId = id; return START_NOT_STICKY; }
        running = true; over = false; alive = false; wantId = id; t0 = beat = System.currentTimeMillis();
        try { wl = ((PowerManager) getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "vivoBI:fetch"); wl.setReferenceCounted(false); wl.acquire(MAX + 60000L); } catch (Throwable ignored) { }
        try { wf = ((WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE)).createWifiLock(Build.VERSION.SDK_INT >= 34 ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY : WifiManager.WIFI_MODE_FULL_HIGH_PERF, "vivoBI:fetch"); wf.setReferenceCounted(false); wf.acquire(); } catch (Throwable ignored) { }
        ui.post(this::begin); ui.postDelayed(this::pulse, 1000);
        return START_NOT_STICKY;
    }
    /** the app's own vWork window is in use: vWork can only be on one state company at a time, so wait for it */
    private void begin() {
        if (over) return;
        if (MainActivity.robotBusy) { front("Waiting until the vWork window of the app is closed…"); beat = System.currentTimeMillis(); if (System.currentTimeMillis() - t0 > 40 * 60000L) { InvSched.later(this, 10); finish("vWork was in use"); return; } ui.postDelayed(this::begin, 8000); return; }
        try { openBi(); } catch (Throwable e) { InvSched.later(this, 15); finish("The web view of this phone couldn't start"); }
    }
    private void pulse() {   // the page's own timers run slowly while nobody looks at it; this keeps them going. It also ends what hangs
        if (over) return; long now = System.currentTimeMillis();
        if (bi != null) bi.evaluateJavascript("window.__biTick&&window.__biTick()", null);
        if (bi != null && !alive && now - openT > 90000) { if (opens++ < 1) { try { bi.destroy(); } catch (Throwable ignored) { } bi = null; begin(); } else { InvSched.later(this, 10); finish("The BI page didn't open"); return; } }
        if (now - t0 > MAX || now - beat > 25 * 60000L) { tell("⏰ An automatic fetch was ended", "It took too long. The next planned one runs as usual.", "#sch"); InvSched.arm(this); finish("Too long"); return; }
        ui.postDelayed(this::pulse, 250);
    }

    // ---------- the two hidden windows
    private static final String SHIM = "(function(){if(window.__biShim)return;window.__biShim=1;try{Object.defineProperty(document,'hidden',{get:function(){return false}});Object.defineProperty(document,'visibilityState',{get:function(){return 'visible'}})}catch(e){}"
            + "var st=window.setTimeout,ct=window.clearTimeout,si=window.setInterval,ci=window.clearInterval,M={},I={},q=1e7;"
            + "window.setTimeout=function(f,ms){var a=[].slice.call(arguments,2),h,d=0,r=function(){if(d)return;d=1;delete M[h];ct(h);if(typeof f==='function')f.apply(window,a);else (0,eval)(String(f))};h=st(r,ms);M[h]={t:Date.now()+(+ms||0),r:r};return h};"
            + "window.clearInterval=window.clearTimeout=function(h){if(I[h]){var k=I[h];delete I[h];delete M[k];ct(k);return}delete M[h];ct(h);ci(h)};"
            + "window.setInterval=function(f,ms){var a=[].slice.call(arguments,2),k=++q,g=function(){I[k]=window.setTimeout(function(){if(!I[k])return;g();if(typeof f==='function')f.apply(window,a);else (0,eval)(String(f))},Math.max(10,+ms||0))};g();return k};"
            + "window.requestAnimationFrame=function(f){return window.setTimeout(function(){f(performance.now())},16)};window.cancelAnimationFrame=function(h){window.clearTimeout(h)};"
            + "window.__biTick=function(){var t=Date.now(),L=[],k;for(k in M)if(M[k].t<=t)L.push(M[k]);L.sort(function(a,b){return a.t-b.t});for(k=0;k<L.length&&k<500;k++)try{L[k].r()}catch(e){(function(x){st(function(){throw x},0)})(e)}};})();";

    @SuppressLint("SetJavaScriptEnabled")
    private WebView web() {
        WebView w = new WebView(this); WebSettings s = w.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
        if (Build.VERSION.SDK_INT >= 26) w.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);   // never ended because it isn't on the screen
        w.setWebChromeClient(new WebChromeClient() { @Override public boolean onJsAlert(WebView v, String u, String m, JsResult r) { r.confirm(); return true; } @Override public boolean onJsConfirm(WebView v, String u, String m, JsResult r) { r.cancel(); return true; } });
        w.measure(View.MeasureSpec.makeMeasureSpec(1280, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(2400, View.MeasureSpec.EXACTLY)); w.layout(0, 0, 1280, 2400);
        return w;
    }
    private void atStart(WebView w, String js, Set<String> where) { try { if (androidx.webkit.WebViewFeature.isFeatureSupported(androidx.webkit.WebViewFeature.DOCUMENT_START_SCRIPT)) androidx.webkit.WebViewCompat.addDocumentStartJavaScript(w, js, where); } catch (Throwable ignored) { } }

    private void openBi() {
        openT = System.currentTimeMillis(); bi = web(); bi.addJavascriptInterface(new Auth(), "BIApp"); bi.addJavascriptInterface(new Files(), "AndroidDL"); bi.addJavascriptInterface(new Bot(), "BIBot");
        atStart(bi, SHIM, Collections.singleton(Net.SITE.substring(0, Net.SITE.length() - 1)));
        bi.setWebViewClient(new WebViewClient() {
            @Override public void onReceivedError(WebView v, WebResourceRequest q, WebResourceError e) { if (q.isForMainFrame() && !over) { InvSched.later(InvService.this, 5); finish("No internet"); } }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { gone(v); return true; }
        });
        bi.loadUrl(Net.SITE + PAGE + "?v=" + System.currentTimeMillis() + "#bg=1" + (wantId == null ? "" : "&id=" + wantId));
    }
    private void gone(WebView v) {   // Android ended the web view (memory): once more from the beginning, then give up
        try { v.destroy(); } catch (Throwable ignored) { } if (v == vw) vw = null; if (v == bi) bi = null; if (over) return;
        closeVw(); if (bi != null) { try { bi.destroy(); } catch (Throwable ignored) { } bi = null; } ended.clear(); beat = System.currentTimeMillis();
        if (crash++ < 1) { ui.postDelayed(this::begin, 4000); return; } tell("⏰ An automatic fetch couldn't finish", "This phone ran out of memory for it. Fetch fewer state companies at once, or let the computer do it.", "#sch"); InvSched.arm(this); finish("Memory");
    }
    private void openVw(String url) {
        vwDone = false; vwStop = false; asked = waits = false; loginT = youT = 0; reading = true; cred = vault("vwork_login"); loadT = System.currentTimeMillis();
        vw = web(); WebSettings s = vw.getSettings(); s.setLoadWithOverviewMode(true); s.setUseWideViewPort(true); s.setJavaScriptCanOpenWindowsAutomatically(true); s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE); s.setUserAgentString(s.getUserAgentString().replace("; wv", "").replace("Mobile ", ""));
        CookieManager.getInstance().setAcceptCookie(true); CookieManager.getInstance().setAcceptThirdPartyCookies(vw, true); cookies(url);
        Set<String> where = new HashSet<>(Arrays.asList("https://*.vivo.xyz", "https://*.vivo.com", "https://*.vivo.in")); atStart(vw, SHIM, where); if (!script.isEmpty()) atStart(vw, "(function(){if(window.__biInvRun)return;" + script + "\n;window.__biHv='" + hv + "';})();", where);
        vw.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) { String x = q.getUrl().getScheme(); return !("http".equals(x) || "https".equals(x)); }
            @Override public void onPageFinished(WebView v, String u) { CookieManager.getInstance().flush(); }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { gone(v); return true; }
        });
        vw.loadUrl(url); ui.postDelayed(this::tick, 1500);
    }
    private void closeVw() { reading = waits = false; vwDone = true; if (vw != null) { CookieManager.getInstance().flush(); try { vw.stopLoading(); vw.destroy(); } catch (Throwable ignored) { } vw = null; } }

    // ---------- the reader inside vWork, looked at a few times a second
    private void tick() {
        final WebView w = vw; if (w == null || vwDone || over) return;
        try {
            JSONObject o = new JSONObject(); if (vwStop) o.put("stop", true); if (cred != null && hostOk(w)) o.put("fill", new JSONObject().put("u", cred.optString("u")).put("p", cred.optString("p")));
            w.evaluateJavascript("(function(){try{window.__biTick&&window.__biTick();if(!window.__biInvRun||window.__biHv!=='" + hv + "'||!window.__biJob)return '{\"s\":\"need\"}';return window.__biInvRun(Object.assign(window.__biJob," + o + "))}catch(e){return JSON.stringify({s:'wait',msg:String(e&&e.message||e)})}})()", v -> { if (w == vw && !vwDone) try { got(w, v); } catch (Throwable ignored) { } });
        } catch (Throwable ignored) { }
        ui.postDelayed(this::tick, 400);
    }
    private void got(WebView w, String v) throws Exception {
        if (v == null || "null".equals(v)) return; String raw = new JSONTokener(v).nextValue().toString(); JSONObject r = new JSONObject(raw); String s = r.optString("s"), id = job.optString("id"); long now = System.currentTimeMillis();
        switch (s) {
            case "need": w.evaluateJavascript("(function(){window.__biJob=" + job + ";" + SHIM + "if(!window.__biInvRun||window.__biHv!=='" + hv + "'){" + script + "\n;window.__biHv='" + hv + "';}})()", null); return;
            case "part": beat = now; page("window.__biBotPart&&window.__biBotPart(" + JSONObject.quote(id) + "," + JSONObject.quote(r.optString("msg")) + ")"); return;
            case "login": login(w, r.optBoolean("cap"), now); return;
            case "wait": case "": return;
            case "you": if (youT == 0) youT = now; if (now - youT > 120000) end(new JSONObject().put("s", "err").put("mode", "inv").put("id", id).put("msg", "vWork needs you once: " + r.optString("msg") + " Open the report tool and press Query.").toString()); return;
            case "done": case "err": case "stopped": end(raw); return;
            default: beat = now; loginT = youT = 0; waits = false; page("window.postMessage({biXStatus:" + new JSONObject().put("id", id).put("s", s).put("msg", r.optString("msg")).put("pct", r.optInt("pct")) + "},'*')");
        }
    }
    /** vWork shows its login: with the saved login the reader signs in by itself. If a captcha is asked for, or nothing is saved, the person is told once and the fetch waits */
    private void login(WebView w, boolean cap, long now) throws Exception {
        if (loginT == 0) { loginT = now; page("window.postMessage({biXStatus:" + new JSONObject().put("id", job.optString("id")).put("s", "login") + "},'*')"); }
        if (loginAt > loadT) { loadT = now; loginT = now; asked = waits = false; front("Logged in, going on…"); w.loadUrl(job.optString("url")); return; }
        if (!asked && (cred == null || cap || now - loginT > 45000)) { asked = waits = true; front("vWork asks for " + (cred == null ? "your login" : "its captcha")); tell("🔑 vWork asks for " + (cred == null ? "your login" : "the captcha"), "Tap here and log in to vWork once. The automatic fetch goes on by itself afterwards.", "#login"); }
        if (asked && now - loadT > 90000) { loadT = now; w.loadUrl(job.optString("url")); }   // perhaps the session is there again
        beat = now; if (now - loginT > 45 * 60000L) end(new JSONObject().put("s", "err").put("mode", "inv").put("id", job.optString("id")).put("msg", "vWork asked for a login and nobody was there").toString());
    }
    private void end(String status) throws Exception {
        String id = job.optString("id"); beat = System.currentTimeMillis(); ended.put(id, new JSONObject().put("id", id).put("state", "done").put("status", status).put("at", System.currentTimeMillis()).toString()); keepCookies(); closeVw(); page("window.__biBotDone&&window.__biBotDone()");
    }
    private void page(String js) { if (bi != null) bi.evaluateJavascript(js, null); }

    // ---------- what the hidden BI page can use
    private class Auth { @JavascriptInterface public String getAuth() { try { return new JSONObject().put("app", "admin").put("username", session("session_user")).put("token", session("session_token")).toString(); } catch (Throwable e) { return "{}"; } } }
    private class Bot {
        @JavascriptInterface public String version() { return BuildConfig.VERSION_NAME; }
        @JavascriptInterface public boolean stream() { return true; }
        @JavascriptInterface public String run(String j, String url) {
            try {
                if (vw != null) return "busy"; JSONObject o = new JSONObject(j); String h = String.valueOf(Uri.parse(url).getHost()).toLowerCase(); if (!"inv".equals(o.optString("mode")) || !o.optString("id").matches("[A-Za-z0-9_-]{4,30}") || !url.startsWith("https://") || !h.matches("([a-z0-9-]+\\.)*vivo\\.(xyz|com|com\\.cn|in)")) return "bad";
                script = newest(); if (script.isEmpty()) return "bad"; hv = "h" + Integer.toHexString(script.hashCode()); o.put("url", url).put("start", url).put("quiet", 1); job = o; ui.post(() -> { if (!over) openVw(url); }); return "ok";
            } catch (Throwable e) { return "bad"; }
        }
        @JavascriptInterface public String pending() { JSONArray a = new JSONArray(); for (String s : ended.values()) try { a.put(new JSONObject(s)); } catch (Throwable ignored) { } return a.toString(); }
        @JavascriptInterface public void ack(String id) { if (id != null) ended.remove(id); }
        @JavascriptInterface public String part(String id, int i) { return ""; }
        @JavascriptInterface public void stop(String id) { vwStop = true; }
        @JavascriptInterface public void bgSay(String t) { beat = System.currentTimeMillis(); alive = true; String x = t == null ? "" : t; ui.post(() -> { if (!over) front(x); }); }
        /** one plan is finished: its result as a notification */
        @JavascriptInterface public void bgNote(String j) {
            try { JSONObject o = new JSONObject(j); beat = System.currentTimeMillis(); if (o.optInt("note", 1) == 0) return; boolean ok = o.optInt("ok") == 1; String sum = o.optString("sum");
                done(InvService.this, 7830 + (o.optString("name").hashCode() & 0x3f), (ok ? "📦 " : "⚠ ") + o.optString("name", "Automatic fetch"), o.optString("head") + (sum.isEmpty() ? "" : "\n" + sum), ok && o.optString("id").matches("[A-Za-z0-9]{6,24}") ? "#r=" + o.optString("id") + "~tab=dash" : "#sch"); } catch (Throwable ignored) { }
        }
        /** everything that was due is done: the next alarm, then the service ends */
        @JavascriptInterface public void bgEnd(String j) {
            try { JSONObject o = new JSONObject(j); JSONArray L = o.optJSONArray("out"); boolean again = false; for (int i = 0; L != null && i < L.length(); i++) { JSONObject x = L.optJSONObject(i); if (x != null && x.optInt("retry") == 1) again = true; }
                JSONArray n = o.optJSONArray("next"); if (n != null && n.length() > 0) InvSched.keep(InvService.this, n); else if (!again) InvSched.sync(InvService.this, false); if (again) InvSched.later(InvService.this, 5); } catch (Throwable ignored) { }
            ui.post(() -> { if (over) return; if (nextId == null) { finish("Done"); return; }   // “▶ Now” was tapped meanwhile: that one follows
                wantId = nextId; nextId = null; if (bi != null) { try { bi.destroy(); } catch (Throwable ignored) { } bi = null; } closeVw(); ended.clear(); alive = false; opens = crash = 0; t0 = beat = System.currentTimeMillis(); begin(); });
        }
    }
    private class Files {   // “Save it as Excel on this device”
        @JavascriptInterface public boolean isNight() { return false; }
        @JavascriptInterface public void fail(String why) { }
        @JavascriptInterface public String begin(String raw, String mime) { String n = raw == null ? "" : raw; return BigSave.begin(InvService.this, n, n.endsWith(".zip") ? "application/zip" : n.endsWith(".csv") ? "text/csv" : mime == null || mime.isEmpty() ? "application/octet-stream" : mime); }
        @JavascriptInterface public boolean add(String id, String b64) { beat = System.currentTimeMillis(); return BigSave.add(id, b64); }
        @JavascriptInterface public void end(String id, boolean ok) { BigSave.end(id, ok); }
        @JavascriptInterface public void endQuiet(String id) { BigSave.end(id, true); }
        @JavascriptInterface public void save(String b64, String raw, String mime) {
            try {
                String n = raw == null ? "" : raw.replaceAll("[\\\\/:*?\"<>|]", "_").trim(); if (n.isEmpty()) n = "Inventory.xlsx"; byte[] b = Base64.decode(b64, Base64.DEFAULT);
                if (Build.VERSION.SDK_INT >= 29) { ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.DISPLAY_NAME, n); v.put(MediaStore.MediaColumns.MIME_TYPE, n.endsWith(".csv") ? "text/csv" : mime == null || mime.isEmpty() ? "application/octet-stream" : mime); v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS); Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v); if (u != null) try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(b); } }
                else { File d = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS); if (d != null && !d.exists()) d.mkdirs(); try (FileOutputStream o = new FileOutputStream(new File(d, n))) { o.write(b); } }
            } catch (Throwable ignored) { }
        }
    }

    // ---------- the newest reader comes from the BI site (fixes ship with the website); the last good copy is the fallback
    private String newest() {
        File f = new File(getFilesDir(), "vivo_inv.js"); HttpURLConnection c = null;
        try { c = (HttpURLConnection) new URL(Net.SITE + "vivo_inv.js?v=" + System.currentTimeMillis()).openConnection(); c.setConnectTimeout(8000); c.setReadTimeout(15000);
            if (c.getResponseCode() == 200) { String s = all(c.getInputStream()); if (s.length() < 900_000 && s.contains("__biInvRun")) { try (FileOutputStream o = new FileOutputStream(f)) { o.write(s.getBytes(StandardCharsets.UTF_8)); } catch (Throwable ignored) { } return s; } } } catch (Throwable ignored) { } finally { if (c != null) c.disconnect(); }
        try { return f.exists() ? all(new FileInputStream(f)) : ""; } catch (Throwable e) { return ""; }
    }
    private static String all(InputStream in) throws Exception { try (InputStream x = in) { ByteArrayOutputStream b = new ByteArrayOutputStream(); byte[] q = new byte[16384]; int n; while ((n = x.read(q)) > 0 && b.size() < 1_000_000) b.write(q, 0, n); return b.toString("UTF-8"); } }

    // ---------- the vWork login saved on this phone (encrypted with the Android Keystore; written by MainActivity), and vWork's session cookies
    private String session(String k) { return getSharedPreferences("auth", MODE_PRIVATE).getString(k, null); }
    private String vkey(String id) { return String.valueOf(session("session_user")).toLowerCase() + "|admin|" + id; }
    private JSONObject vault(String id) { return vault(this, id); }
    static JSONObject vault(Context x, String id) {
        try {
            String s = x.getSharedPreferences("portal_creds", MODE_PRIVATE).getString(String.valueOf(x.getSharedPreferences("auth", MODE_PRIVATE).getString("session_user", null)).toLowerCase() + "|admin|" + id, null); if (s == null || !s.contains(":")) return null; String[] p = s.split(":", 2);
            java.security.KeyStore ks = java.security.KeyStore.getInstance("AndroidKeyStore"); ks.load(null); if (!ks.containsAlias("bi_portal_v1")) return null;
            javax.crypto.Cipher c = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding"); c.init(javax.crypto.Cipher.DECRYPT_MODE, ((java.security.KeyStore.SecretKeyEntry) ks.getEntry("bi_portal_v1", null)).getSecretKey(), new javax.crypto.spec.GCMParameterSpec(128, Base64.decode(p[0], Base64.NO_WRAP)));
            return new JSONObject(new String(c.doFinal(Base64.decode(p[1], Base64.NO_WRAP)), StandardCharsets.UTF_8));
        } catch (Throwable e) { return null; }
    }
    /** the login is typed only on the vivo host where it was saved */
    private boolean hostOk(WebView w) { try { String h = String.valueOf(Uri.parse(w.getUrl()).getHost()).toLowerCase(), sh = cred.optString("h", ""); return sh.isEmpty() ? h.matches("([a-z0-9-]+\\.)*vivo\\.xyz") : h.equals(sh); } catch (Throwable e) { return false; } }
    private void cookies(String url) {
        try { CookieManager cm = CookieManager.getInstance(); String host = String.valueOf(Uri.parse(url).getHost()).toLowerCase(), now = cm.getCookie(url); JSONObject k = vault("vivo_unblock_ck|" + host); if (k == null || (now != null && !now.trim().isEmpty())) return; String at = k.optString("p", url); if (!host.equalsIgnoreCase(Uri.parse(at).getHost())) return;
            for (String kv : k.optString("u").split(";\\s*")) if (kv.contains("=")) cm.setCookie(at, kv.trim() + "; Max-Age=1209600; Secure"); cm.flush(); } catch (Throwable ignored) { }
    }
    private void keepCookies() {
        try { String u = vw == null ? null : vw.getUrl(); if (u == null || !String.valueOf(Uri.parse(u).getHost()).equalsIgnoreCase(Uri.parse(job.optString("url")).getHost())) return; String ck = CookieManager.getInstance().getCookie(u); if (ck == null || ck.trim().isEmpty()) return;
            java.security.KeyStore ks = java.security.KeyStore.getInstance("AndroidKeyStore"); ks.load(null); if (!ks.containsAlias("bi_portal_v1")) return; javax.crypto.Cipher c = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding"); c.init(javax.crypto.Cipher.ENCRYPT_MODE, ((java.security.KeyStore.SecretKeyEntry) ks.getEntry("bi_portal_v1", null)).getSecretKey()); byte[] ct = c.doFinal(new JSONObject().put("u", ck).put("p", u).toString().getBytes(StandardCharsets.UTF_8));
            getSharedPreferences("portal_creds", MODE_PRIVATE).edit().putString(vkey("vivo_unblock_ck|" + String.valueOf(Uri.parse(u).getHost()).toLowerCase()), Base64.encodeToString(c.getIV(), Base64.NO_WRAP) + ":" + Base64.encodeToString(ct, Base64.NO_WRAP)).apply(); } catch (Throwable ignored) { }
    }

    // ---------- notifications
    private void front(String t) {
        say = t == null || t.isEmpty() ? say : t; NotificationManager m = getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26) { NotificationChannel ch = new NotificationChannel(CH, "Automatic fetches, while they run", NotificationManager.IMPORTANCE_LOW); ch.setShowBadge(false); m.createNotificationChannel(ch); }
        PendingIntent open = PendingIntent.getActivity(this, 7821, new Intent(this, MainActivity.class).putExtra("open", "tool:" + PAGE + "#sch").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT), stop = PendingIntent.getService(this, 7822, new Intent(this, InvService.class).setAction(STOP), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n = new NotificationCompat.Builder(this, CH).setSmallIcon(R.drawable.ic_stat_bi).setColor(0xFF4D5BF9).setContentTitle("📦 Fetching the inventory report").setContentText(say).setStyle(new NotificationCompat.BigTextStyle().bigText(say)).setOngoing(true).setOnlyAlertOnce(true).setPriority(NotificationCompat.PRIORITY_LOW).setContentIntent(open).addAction(0, "Stop", stop).build();
        try { if (Build.VERSION.SDK_INT >= 29) startForeground(NOTE, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC); else startForeground(NOTE, n); } catch (Throwable e) { try { m.notify(NOTE, n); } catch (Throwable ignored) { } }
    }
    private void tell(String title, String text, String hash) { done(this, 7812, title, text, hash); }
    static void done(Context c, int id, String title, String text, String hash) {
        try {
            if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) return; NotificationManager m = c.getSystemService(NotificationManager.class);
            if (Build.VERSION.SDK_INT >= 26) { NotificationChannel ch = new NotificationChannel(CH2, "Automatic fetches, results", NotificationManager.IMPORTANCE_HIGH); ch.enableVibration(true); m.createNotificationChannel(ch); }
            PendingIntent p = PendingIntent.getActivity(c, id, new Intent(c, MainActivity.class).putExtra("open", "tool:" + PAGE + hash).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            m.notify(id, new NotificationCompat.Builder(c, CH2).setSmallIcon(R.drawable.ic_stat_bi).setColor(0xFF4D5BF9).setContentTitle(title).setContentText(text).setStyle(new NotificationCompat.BigTextStyle().bigText(text)).setAutoCancel(true).setContentIntent(p).setPriority(NotificationCompat.PRIORITY_HIGH).setDefaults(NotificationCompat.DEFAULT_ALL).build());
        } catch (Throwable ignored) { }
    }

    private void finish(String why) {
        if (over && !running) { stopSelf(); return; } over = true; ui.removeCallbacksAndMessages(null); closeVw(); if (bi != null) { try { bi.stopLoading(); bi.destroy(); } catch (Throwable ignored) { } bi = null; }
        running = false; reading = false; crash = 0; try { if (wl != null && wl.isHeld()) wl.release(); } catch (Throwable ignored) { } try { if (wf != null && wf.isHeld()) wf.release(); } catch (Throwable ignored) { }
        getSharedPreferences("inv_sched", MODE_PRIVATE).edit().putString("last", why).putLong("last_at", System.currentTimeMillis()).apply(); try { if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); } catch (Throwable ignored) { } stopSelf();
    }
    @Override public void onDestroy() { over = true; running = false; reading = false; ui.removeCallbacksAndMessages(null); closeVw(); if (bi != null) { try { bi.destroy(); } catch (Throwable ignored) { } bi = null; } try { if (wl != null && wl.isHeld()) wl.release(); } catch (Throwable ignored) { } try { if (wf != null && wf.isHeld()) wf.release(); } catch (Throwable ignored) { } super.onDestroy(); }
}
