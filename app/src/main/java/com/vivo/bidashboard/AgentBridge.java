package com.vivo.bidashboard;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.AlarmClock;
import android.provider.CalendarContract;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.List;
import java.util.Locale;

/**
 * 🤖 BI Agent on the phone (window.BIAgent): the agent's device actions — open apps, work a screen through the ✨ bubble,
 * dial, SMS, WhatsApp, mail (Outlook), share, alarm, timer, calendar, clipboard — and reminders that ring at their time.
 * Sending, calling and saving always stay with the person: these only open the app / composer ready to go.
 * In the bubble sheet the same object is also BISpeech (voice in) and BITTS (spoken answers).
 */
public class AgentBridge {
    private final Activity a;
    private final WebView w;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private SpeechRecognizer speech;
    private TextToSpeech tts;

    public AgentBridge(Activity a, WebView w) { this.a = a; this.w = w; }

    @JavascriptInterface public String version() { return "1"; }

    /** apps with an icon in the app drawer: [{name, pkg}] */
    @JavascriptInterface public String apps() {
        try {
            PackageManager pm = a.getPackageManager();
            List<ResolveInfo> l = pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0);
            java.util.TreeMap<String, String> m = new java.util.TreeMap<>(String.CASE_INSENSITIVE_ORDER);
            for (ResolveInfo r : l) { String pk = r.activityInfo.packageName; if (pk.equals(a.getPackageName())) continue; m.put(r.loadLabel(pm) + "\u0000" + pk, pk); }
            JSONArray out = new JSONArray();
            for (java.util.Map.Entry<String, String> e : m.entrySet()) out.put(new JSONObject().put("name", e.getKey().split("\u0000")[0]).put("pkg", e.getValue()));
            return out.toString();
        } catch (Throwable t) { return "[]"; }
    }

    private static final String[][] ALIAS = { {"vchat", "vchat"}, {"whatsapp business", "com.whatsapp.w4b"}, {"whatsapp", "com.whatsapp"}, {"outlook", "com.microsoft.office.outlook"}, {"mail", "com.microsoft.office.outlook"},
            {"chrome", "com.android.chrome"}, {"youtube", "com.google.android.youtube"}, {"maps", "com.google.android.apps.maps"}, {"gmail", "com.google.android.gm"}, {"teams", "com.microsoft.teams"} };

    /** an installed app's package from a name the AI gave ("vChat", "WhatsApp", "com.x.y") */
    String findPkg(String name) {
        if (name == null) return null; String n = name.trim().toLowerCase(Locale.ROOT); if (n.isEmpty()) return null;
        PackageManager pm = a.getPackageManager();
        if (n.contains(".") && pm.getLaunchIntentForPackage(n) != null) return n;
        try {
            JSONArray L = new JSONArray(apps()); String best = null; int bs = 0;
            for (int i = 0; i < L.length(); i++) {
                JSONObject o = L.getJSONObject(i); String lb = o.optString("name").toLowerCase(Locale.ROOT), pk = o.optString("pkg");
                int sc = lb.equals(n) ? 100 : lb.startsWith(n) ? 60 : lb.contains(n) ? 40 : n.contains(lb) && lb.length() > 2 ? 30 : pk.toLowerCase(Locale.ROOT).contains(n.replace(" ", "")) ? 20 : 0;
                if (sc > bs) { bs = sc; best = pk; }
            }
            if (best != null) return best;
        } catch (Throwable ignored) { }
        for (String[] al : ALIAS) if (n.contains(al[0]) && pm.getLaunchIntentForPackage(al[1]) != null) return al[1];
        return null;
    }
    private boolean has(String pkg) { try { a.getPackageManager().getPackageInfo(pkg, 0); return true; } catch (Throwable t) { return false; } }
    private void start(Intent i) { i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); ui.post(() -> { try { a.startActivity(i); } catch (Throwable t) { android.widget.Toast.makeText(a, "Couldn't open: " + t.getMessage(), android.widget.Toast.LENGTH_LONG).show(); } }); }
    private static String num(String s) { String d = s == null ? "" : s.replaceAll("[^0-9+]", ""); if (d.startsWith("+")) d = d.substring(1); if (d.length() == 10) d = "91" + d; return d; }
    /** "YYYY-MM-DD HH:MM" in IST → epoch ms */
    static long ist(String v) {
        try { java.util.regex.Matcher m = java.util.regex.Pattern.compile("(\\d{4})-(\\d{2})-(\\d{2})[ T](\\d{1,2}):(\\d{2})").matcher(v == null ? "" : v); if (!m.find()) return 0;
            java.util.Calendar c = java.util.Calendar.getInstance(java.util.TimeZone.getTimeZone("Asia/Kolkata")); c.clear();
            c.set(Integer.parseInt(m.group(1)), Integer.parseInt(m.group(2)) - 1, Integer.parseInt(m.group(3)), Integer.parseInt(m.group(4)), Integer.parseInt(m.group(5)), 0); return c.getTimeInMillis(); } catch (Throwable t) { return 0; }
    }

    /** one device action from the agent: {do:"open_app"|"screen"|…, …} → a short result line */
    @JavascriptInterface public String run(String json) {
        try {
            JSONObject o = new JSONObject(json == null ? "{}" : json); String d = o.optString("do");
            switch (d) {
                case "open_app": {
                    String pk = findPkg(o.optString("app")); if (pk == null) return "⚠ No app called " + o.optString("app") + " on this phone";
                    Intent i = a.getPackageManager().getLaunchIntentForPackage(pk); if (i == null) return "⚠ Can't open " + pk; start(i); return "Opened " + o.optString("app");
                }
                case "screen": {
                    if (VchatAiService.instance == null) {
                        start(new Intent(android.provider.Settings.ACTION_ACCESSIBILITY_SETTINGS));
                        return "⚠ Turn on “BI dashboard” (✨ bubble) in Accessibility first, then ask again";
                    }
                    final String cmd = o.optString("cmd"), app = o.optString("app"); String pk = app.isEmpty() ? null : findPkg(app);
                    if (!app.isEmpty() && pk == null) return "⚠ No app called " + app + " on this phone";
                    final String fpk = pk;
                    ui.post(() -> {
                        if (a instanceof VchatAiActivity) a.finish(); else a.moveTaskToBack(true);
                        if (fpk != null) { Intent i = a.getPackageManager().getLaunchIntentForPackage(fpk); if (i != null) { i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); try { a.startActivity(i); } catch (Throwable ignored) { } } }
                        ui.postDelayed(() -> { if (VchatAiService.instance != null) VchatAiService.instance.startAgent(cmd); }, fpk != null ? 2800 : 700);
                    });
                    return "🤖 Working on the screen" + (app.isEmpty() ? "" : " in " + app) + " — tap the bubble to stop";
                }
                case "open_url": { String u = o.optString("url"); if (!u.startsWith("http")) return "⚠ Not a web link"; start(new Intent(Intent.ACTION_VIEW, Uri.parse(u))); return "Opened the link"; }
                case "open_tool": {
                    String pg = o.optString("page").replaceAll("^/+", "");
                    start(new Intent(a, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra("open", "tool:" + pg));
                    if (a instanceof VchatAiActivity) ui.post(a::finish);
                    return "Opening the BI tool";
                }
                case "call": { String n = o.optString("number").replaceAll("[^0-9+]", ""); if (n.isEmpty()) return "⚠ No number"; start(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + n))); return "Dialer opened — tap call"; }
                case "sms": { Intent i = new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:" + o.optString("number").replaceAll("[^0-9+]", ""))); i.putExtra("sms_body", o.optString("text")); start(i); return "SMS ready — tap send"; }
                case "whatsapp": {
                    String n = num(o.optString("number")), txt = o.optString("text"), pk = has("com.whatsapp") ? "com.whatsapp" : has("com.whatsapp.w4b") ? "com.whatsapp.w4b" : null;
                    Intent i;
                    if (!n.isEmpty()) { i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/" + n + "?text=" + Uri.encode(txt))); }
                    else { i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, txt); }
                    if (pk != null) i.setPackage(pk);
                    start(i); return "WhatsApp opened" + (n.isEmpty() ? " — pick the chat" : "") + ", tap send";
                }
                case "email": {
                    String to = o.optString("to");
                    Intent i = new Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:")).putExtra(Intent.EXTRA_EMAIL, to.isEmpty() ? new String[0] : to.split("[,; ]+"))
                            .putExtra(Intent.EXTRA_SUBJECT, o.optString("subject")).putExtra(Intent.EXTRA_TEXT, o.optString("text"));
                    if (has("com.microsoft.office.outlook")) i.setPackage("com.microsoft.office.outlook");
                    start(i); return "Mail ready — check and send";
                }
                case "share": { Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, o.optString("text")); start(Intent.createChooser(i, "Share")); return "Pick where to share"; }
                case "alarm": {
                    java.util.regex.Matcher m = java.util.regex.Pattern.compile("(\\d{1,2}):(\\d{2})").matcher(o.optString("time")); if (!m.find()) return "⚠ Time like 06:30 needed";
                    Intent i = new Intent(AlarmClock.ACTION_SET_ALARM).putExtra(AlarmClock.EXTRA_HOUR, Integer.parseInt(m.group(1))).putExtra(AlarmClock.EXTRA_MINUTES, Integer.parseInt(m.group(2)))
                            .putExtra(AlarmClock.EXTRA_MESSAGE, o.optString("label", "BI Agent")).putExtra(AlarmClock.EXTRA_SKIP_UI, false);
                    start(i); return "Alarm " + m.group(1) + ":" + m.group(2);
                }
                case "timer": {
                    int sec = (int) Math.max(1, Math.round(o.optDouble("minutes", 5) * 60));
                    start(new Intent(AlarmClock.ACTION_SET_TIMER).putExtra(AlarmClock.EXTRA_LENGTH, sec).putExtra(AlarmClock.EXTRA_MESSAGE, o.optString("label", "BI Agent")).putExtra(AlarmClock.EXTRA_SKIP_UI, true));
                    return "Timer " + (sec / 60) + " min";
                }
                case "calendar": {
                    long b = ist(o.optString("start")), e = ist(o.optString("end")); if (b == 0) return "⚠ Start time needed"; if (e <= b) e = b + 3600000L;
                    Intent i = new Intent(Intent.ACTION_INSERT).setData(CalendarContract.Events.CONTENT_URI).putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, b).putExtra(CalendarContract.EXTRA_EVENT_END_TIME, e)
                            .putExtra(CalendarContract.Events.TITLE, o.optString("title")).putExtra(CalendarContract.Events.EVENT_LOCATION, o.optString("place")).putExtra(CalendarContract.Events.DESCRIPTION, o.optString("note"));
                    start(i); return "Calendar event ready — tap save";
                }
                case "copy": { final String t = o.optString("text"); ui.post(() -> { try { ((ClipboardManager) a.getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("BI Agent", t)); } catch (Throwable ignored) { } }); return "Copied"; }
            }
            return "⚠ Unknown action " + d;
        } catch (Throwable t) { return "⚠ " + t.getMessage(); }
    }

    // ---------------- ⏰ reminders that ring on this phone (also when offline)
    @JavascriptInterface public void remind(String id, double at, String title, String text) { schedule(a, id, (long) at, title, text); }
    @JavascriptInterface public void unremind(String id) { cancel(a, id); }
    static PendingIntent pi(Context c, String id, String title, String text) {
        Intent i = new Intent(c, AgentReminder.class).putExtra("id", id).putExtra("title", title).putExtra("text", text);
        return PendingIntent.getBroadcast(c, ("ag" + id).hashCode(), i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }
    static void schedule(Context c, String id, long at, String title, String text) {
        if (id == null || at < System.currentTimeMillis()) return;
        try {
            SharedPreferences p = c.getSharedPreferences("agent_rem", Context.MODE_PRIVATE);
            if (p.getLong("at_" + id, 0) == at) return;   // already set
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi(c, id, title, text));
            p.edit().putLong("at_" + id, at).putString("t_" + id, title).putString("x_" + id, text).apply();
        } catch (Throwable ignored) { }
    }
    static void cancel(Context c, String id) {
        try { ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).cancel(pi(c, id, "", "")); c.getSharedPreferences("agent_rem", Context.MODE_PRIVATE).edit().remove("at_" + id).remove("t_" + id).remove("x_" + id).apply(); } catch (Throwable ignored) { }
    }

    // ---------------- 🎤 voice in / 🔊 voice out (bubble sheet; the main app has its own)
    private void js(String type, String v) { final String s = "window.__bisp&&window.__bisp(" + JSONObject.quote(type) + "," + JSONObject.quote(v == null ? "" : v) + ")"; ui.post(() -> { try { w.evaluateJavascript(s, null); } catch (Throwable ignored) { } }); }
    @JavascriptInterface public void start(String lang, boolean partial) {
        ui.post(() -> {
            if (a.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) { a.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 2207); js("error", "not-allowed"); js("end", ""); return; }
            try {
                if (speech == null) {
                    speech = SpeechRecognizer.createSpeechRecognizer(a);
                    speech.setRecognitionListener(new RecognitionListener() {
                        @Override public void onReadyForSpeech(Bundle b) { js("start", ""); }
                        @Override public void onBeginningOfSpeech() { }
                        @Override public void onRmsChanged(float v) { }
                        @Override public void onBufferReceived(byte[] b) { }
                        @Override public void onEndOfSpeech() { }
                        @Override public void onEvent(int i, Bundle b) { }
                        @Override public void onPartialResults(Bundle b) { java.util.ArrayList<String> r = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION); if (r != null && !r.isEmpty()) js("partial", r.get(0)); }
                        @Override public void onResults(Bundle b) { java.util.ArrayList<String> r = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION); if (r != null && !r.isEmpty()) js("final", r.get(0)); js("end", ""); }
                        @Override public void onError(int e) { js("error", e == SpeechRecognizer.ERROR_NO_MATCH || e == SpeechRecognizer.ERROR_SPEECH_TIMEOUT ? "no-speech" : e == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "not-allowed" : "aborted"); js("end", ""); }
                    });
                }
                Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                        .putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang == null || lang.isEmpty() ? "en-IN" : lang).putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, partial).putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
                speech.startListening(i);
            } catch (Throwable t) { js("error", "aborted"); js("end", ""); }
        });
    }
    @JavascriptInterface public void stop() { ui.post(() -> { try { if (speech != null) speech.stopListening(); if (tts != null) tts.stop(); } catch (Throwable ignored) { } }); }
    @JavascriptInterface public void speak(final String text, final String lang, float rate) {
        ui.post(() -> {
            try {
                if (tts == null) { tts = new TextToSpeech(a, st -> { if (st == TextToSpeech.SUCCESS) say(text, lang); }); return; }
                say(text, lang);
            } catch (Throwable ignored) { }
        });
    }
    private void say(String text, String lang) { try { tts.setLanguage(lang != null && lang.startsWith("hi") ? new Locale("hi", "IN") : new Locale("en", "IN")); tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "ag"); } catch (Throwable ignored) { } }
    public void destroy() { try { if (speech != null) speech.destroy(); if (tts != null) tts.shutdown(); } catch (Throwable ignored) { } }
}
