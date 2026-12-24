package com.vivo.bidashboard;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.widget.TextView;

import java.util.HashMap;

/**
 * ✨ BI AI bubble for vChat and the apps listed in BI → ✨ vWork AI → 🌐 Apps & websites (WhatsApp, Amazon, Blinkit, Zomato… ). Shows a small floating ✨ button while vChat is on screen. Tapping it reads the text that is on the
 * screen at that moment (only then, and never password fields) and opens the BI AI sheet. "Put in reply box" types the AI's reply
 * into vChat's message box — the person checks it and presses Send themselves; this service never sends anything.
 */
public class VchatAiService extends AccessibilityService {
    static VchatAiService instance;
    static String lastText = "", lastApp = "", lastPkg = "";
    /** 📱 sample apps the ✨ bubble also shows on, until the person's own list arrives from BI → ✨ vWork AI → 🌐 Apps & websites */
    static final String DEFAULT_APPS = "[{\"pkg\":\"com.whatsapp\",\"name\":\"WhatsApp\",\"on\":true},{\"pkg\":\"in.amazon.mShop.android.shopping\",\"name\":\"Amazon\",\"on\":true},{\"pkg\":\"com.grofers.customerapp\",\"name\":\"Blinkit\",\"on\":true},{\"pkg\":\"com.application.zomato\",\"name\":\"Zomato\",\"on\":true}]";
    /** the list changed (BI page saved it): decide every app again */
    static void appsChanged() { if (instance != null) instance.ui.post(() -> { instance.isChat.clear(); instance.checkFront(); }); }
    static boolean listed(android.content.Context c, String pkg) {
        try {
            org.json.JSONArray a = new org.json.JSONArray(c.getSharedPreferences("vchat_ai", MODE_PRIVATE).getString("apps", DEFAULT_APPS));
            for (int i = 0; i < a.length(); i++) { org.json.JSONObject o = a.getJSONObject(i); if (o.optBoolean("on", true) && pkg.equals(o.optString("pkg"))) return true; }
        } catch (Throwable ignored) { }
        return false;
    }
    private WindowManager wm;
    private TextView bubble;
    private WindowManager.LayoutParams lp;
    final Handler ui = new Handler(Looper.getMainLooper());
    private final HashMap<String, Boolean> isChat = new HashMap<>();
    private String fgPkg = "";

    @Override protected void onServiceConnected() { instance = this; wm = (WindowManager) getSystemService(WINDOW_SERVICE); ui.postDelayed(screenTick, 20000);
        try { registerReceiver(unlockRx, new android.content.IntentFilter(Intent.ACTION_USER_PRESENT)); } catch (Throwable ignored) { } }
    @Override public void onDestroy() { if (live != null) live.destroy(); live = null; hide(); instance = null; try { unregisterReceiver(unlockRx); } catch (Throwable ignored) { } super.onDestroy(); }
    /** 📨 Auto Reply: messages that waited for the phone to be unlocked go now */
    private final android.content.BroadcastReceiver unlockRx = new android.content.BroadcastReceiver() { @Override public void onReceive(android.content.Context c, Intent i) { AutoReply.unlockedNow(c); } };

    // ---------------- 📨 Auto Reply: send one message by working the app's screen (chat: open it, type, tap Send · Outlook: a ready mail, tap Send)
    interface SendCb { void done(boolean ok, String err); }
    private boolean uiBusy;
    void uiSend(org.json.JSONObject j, android.app.PendingIntent open, SendCb cb) {
        if (uiBusy) { ui.postDelayed(() -> uiSend(j, open, cb), 8000); return; }
        uiBusy = true; final SendCb done = (ok, err) -> { uiBusy = false; cb.done(ok, err); };
        final String app = j.optString("app"), thread = j.optString("thread"), text = j.optString("text"), pkg = j.optString("pkg");
        try {
            if ("outlook".equals(app)) {
                String to = j.optString("to"); if (!to.contains("@")) { done.done(false, "No e-mail address for " + thread + " — add it in BI and schedule again"); return; }
                Intent i = new Intent(Intent.ACTION_SENDTO, android.net.Uri.parse("mailto:" + android.net.Uri.encode(to).replace("%40", "@") + "?subject=" + android.net.Uri.encode(j.optString("subj")) + "&body=" + android.net.Uri.encode(text)))
                        .putExtra(Intent.EXTRA_EMAIL, new String[]{to}).putExtra(Intent.EXTRA_SUBJECT, j.optString("subj")).putExtra(Intent.EXTRA_TEXT, text).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                try { getPackageManager().getPackageInfo(AutoReply.OUTLOOK, 0); i.setPackage(AutoReply.OUTLOOK); } catch (Throwable ignored) { }
                startActivity(i);
                ui.postDelayed(() -> tapSend(null, 0, done, true), 4500);
                return;
            }
            if (open != null) open.send();
            else if (("whatsapp".equals(app) || "w4b".equals(app)) && j.optString("phone").replaceAll("\\D", "").length() >= 10) {
                String n = j.optString("phone").replaceAll("\\D", ""); if (n.length() == 10) n = "91" + n;
                startActivity(new Intent(Intent.ACTION_VIEW, android.net.Uri.parse("https://wa.me/" + n)).setPackage(pkg).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } else {   // open the app and search the chat by name
                Intent li = getPackageManager().getLaunchIntentForPackage(pkg); if (li == null) { done.done(false, "The app isn't on this phone"); return; }
                startActivity(li.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); ui.postDelayed(() -> searchChat(thread, 0, () -> typeAndSend(thread, text, done)), 3000); return;
            }
            ui.postDelayed(() -> typeAndSend(thread, text, done), 3000);
        } catch (Throwable t) { done.done(false, "Couldn't open the chat: " + t.getMessage()); }
    }
    private java.util.List<AccessibilityNodeInfo> allNodes() {
        java.util.ArrayList<AccessibilityNodeInfo> out = new java.util.ArrayList<>(); java.util.ArrayDeque<AccessibilityNodeInfo> q = new java.util.ArrayDeque<>();
        for (AccessibilityNodeInfo r : appRoots()) { try { r.refresh(); } catch (Throwable ignored) { } q.add(r); }
        while (!q.isEmpty() && out.size() < 3000) { AccessibilityNodeInfo n = q.poll(); if (n == null) continue; out.add(n); for (int i = 0; i < n.getChildCount(); i++) { AccessibilityNodeInfo ch = n.getChild(i); if (ch != null) q.add(ch); } }
        return out;
    }
    private static String lbl(AccessibilityNodeInfo n) { return ((n.getText() == null ? "" : n.getText().toString()) + " " + (n.getContentDescription() == null ? "" : n.getContentDescription().toString())).trim(); }
    private void searchChat(String name, int tries, Runnable then) {
        java.util.List<AccessibilityNodeInfo> N = allNodes(); AccessibilityNodeInfo ed = null;
        for (AccessibilityNodeInfo n : N) if (n.isEditable() && n.isVisibleToUser()) { ed = n; break; }
        if (ed == null) { for (AccessibilityNodeInfo n : N) { String l = lbl(n).toLowerCase(java.util.Locale.ROOT); String vid = n.getViewIdResourceName() == null ? "" : n.getViewIdResourceName(); if (n.isVisibleToUser() && (l.equals("search") || l.startsWith("search ") || l.equals("搜索") || vid.contains("search"))) { tapNode(n); break; } }
            if (tries < 3) ui.postDelayed(() -> searchChat(name, tries + 1, then), 1200); else then.run(); return; }
        android.os.Bundle a = new android.os.Bundle(); a.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, name); ed.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, a);
        ui.postDelayed(() -> {
            for (AccessibilityNodeInfo n : allNodes()) { if (n.isEditable() || !n.isVisibleToUser() || n.getText() == null) continue; if (AutoReply.norm(n.getText().toString()).equalsIgnoreCase(name)) { tapNode(n); break; } }
            ui.postDelayed(then, 2200);
        }, 1800);
    }
    /** in the open chat: check it is the right chat, type the message, tap Send, check it went */
    private void typeAndSend(String thread, String text, SendCb done) {
        java.util.List<AccessibilityNodeInfo> N = allNodes(); boolean right = false; String tl = AutoReply.norm(thread).toLowerCase(java.util.Locale.ROOT);
        for (AccessibilityNodeInfo n : N) { if (n.isEditable()) continue; String l = AutoReply.norm(n.getText() == null ? "" : n.getText().toString()).toLowerCase(java.util.Locale.ROOT); if (!l.isEmpty() && (l.equals(tl) || (l.length() > 2 && l.length() < 80 && (l.startsWith(tl) || tl.startsWith(l))))) { right = true; break; } }
        if (!right) { done.done(false, "Couldn't open the chat “" + thread + "” on screen — nothing was sent"); return; }
        AccessibilityNodeInfo ed = null; android.graphics.Rect r = new android.graphics.Rect(); int best = -1;
        for (AccessibilityNodeInfo n : N) if (n.isEditable() && n.isVisibleToUser()) { n.getBoundsInScreen(r); if (r.top > best) { best = r.top; ed = n; } }   // the message box: the lowest text field
        if (ed == null) { done.done(false, "No message box on the chat screen"); return; }
        ed.performAction(AccessibilityNodeInfo.ACTION_FOCUS);
        android.os.Bundle a = new android.os.Bundle(); a.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text);
        if (!ed.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, a)) { done.done(false, "Couldn't type in the message box"); return; }
        final AccessibilityNodeInfo box = ed;
        ui.postDelayed(() -> tapSend(box, 0, done, false), 900);
    }
    private void tapSend(AccessibilityNodeInfo box, int tries, SendCb done, boolean mail) {
        AccessibilityNodeInfo send = null; android.graphics.Rect r = new android.graphics.Rect(); int best = -1;
        for (AccessibilityNodeInfo n : allNodes()) {
            if (!n.isVisibleToUser() || n.isEditable()) continue;
            String l = lbl(n).toLowerCase(java.util.Locale.ROOT), vid = n.getViewIdResourceName() == null ? "" : n.getViewIdResourceName().toLowerCase(java.util.Locale.ROOT);
            boolean hit = l.equals("send") || l.equals("send message") || l.equals("发送") || l.equals("भेजें") || vid.endsWith("/send") || vid.endsWith(":id/send") || vid.contains("send_button") || vid.contains("sendbutton") || vid.endsWith("send_btn") || (mail && vid.contains("send"));
            if (!hit) continue; n.getBoundsInScreen(r); if (r.top > best || mail) { best = r.top; send = n; if (mail) break; }
        }
        if (send == null) { if (tries < 3) { ui.postDelayed(() -> tapSend(box, tries + 1, done, mail), 1500); return; } done.done(false, mail ? "Couldn't find Send in Outlook — the mail is open, tap Send yourself" : "Couldn't find the Send button"); return; }
        if (!tapNode(send)) { done.done(false, "Couldn't tap Send"); return; }
        ui.postDelayed(() -> {
            boolean ok = true;
            if (box != null) { try { box.refresh(); CharSequence t = box.getText(); ok = t == null || t.length() == 0 || (android.os.Build.VERSION.SDK_INT >= 26 && t.toString().equals(String.valueOf(box.getHintText()))); } catch (Throwable ignored) { } }
            if (ok) performGlobalAction(GLOBAL_ACTION_HOME);
            done.done(ok, ok ? null : "The message stayed in the box — please check the chat");
        }, 2000);
    }
    @Override public void onInterrupt() { }

    /** vChat (and any app whose name says vChat), but never this app or the phone's launcher / system UI. */
    private boolean chatApp(String pkg) {
        if (pkg == null || pkg.isEmpty() || pkg.startsWith(getPackageName()) || pkg.equals("com.android.systemui")) return false;
        Boolean c = isChat.get(pkg);
        if (c != null) return c;
        boolean r = pkg.toLowerCase().contains("vchat") || pkg.equals("com.microsoft.office.outlook");   // vChat and 📧 Outlook are built in
        try {
            PackageManager pm = getPackageManager();
            ApplicationInfo ai = pm.getApplicationInfo(pkg, 0);
            String label = String.valueOf(pm.getApplicationLabel(ai));
            r = r || label.toLowerCase().replace(" ", "").contains("vchat");
        } catch (Throwable ignored) { }
        boolean extra = (getSharedPreferences("vchat_ai", MODE_PRIVATE).getBoolean("all_apps", false) && !pkg.contains("launcher") && !pkg.contains("inputmethod")) || listed(this, pkg);
        isChat.put(pkg, r || extra);
        return r || extra;
    }

    // Decide from the app window that is really in front (not from every event: our own bubble, the keyboard, vivo's
    // system pop-ups and the status bar also send events, which made the bubble flicker). Checked a moment after things settle.
    private final Runnable check = this::checkFront;
    @Override public void onAccessibilityEvent(AccessibilityEvent e) {
        if (e == null || e.getPackageName() == null) return;
        if (e.getPackageName().toString().equals(getPackageName()) && bubble != null) return;   // our own bubble
        if (live != null && live.on && e.getEventType() != AccessibilityEvent.TYPE_VIEW_CLICKED) live.event(e.getEventType());   // 🀄 the screen changed: the English follows
        if (e.getEventType() == AccessibilityEvent.TYPE_VIEW_CLICKED) { if (pathPkg != null) pathClick(e); return; }
        ui.removeCallbacks(check);
        ui.postDelayed(check, 250);
        if (recording) { ui.removeCallbacks(recStep); ui.postDelayed(recStep, System.currentTimeMillis() - lastRecAt > 3000 ? 300 : 1100); }   // the screen changed: read it once it settles
        if (watchOn()) { ui.removeCallbacks(watchStep); ui.postDelayed(watchStep, 2500); }   // ⏱ AI Watch hours: log the screen once it settles
    }
    // ---------------- ⏱ AI Watch: during the hours set in BI, every screen you open in a watched app (vChat, Outlook, WhatsApp…) is logged —
    // only the lines that are new since the last look at that app — for the BI AI's action plan, pending items and reply drafts.
    private long watchChk = 0; private boolean watchWin = false;
    private boolean watchOn() { long n = System.currentTimeMillis(); if (n - watchChk > 30000) { watchChk = n; watchWin = WatchStore.inWindow(this); } return watchWin; }
    private final HashMap<String, java.util.LinkedHashSet<String>> watchSeen = new HashMap<>();
    private final Runnable watchStep = this::watchCapture;
    private void watchCapture() {
        try {
            String pkg = frontApp();
            if (replaying || pkg == null || !WatchStore.watched(this, pkg)) return;
            java.util.ArrayList<String> lines = new java.util.ArrayList<>();
            for (AccessibilityNodeInfo r : appRoots()) { if (r.getPackageName() != null && pkg.equals(r.getPackageName().toString())) watchWalk(r, lines, 0); }
            if (lines.isEmpty()) return;
            java.util.LinkedHashSet<String> seen = watchSeen.get(pkg);
            if (seen == null) { seen = new java.util.LinkedHashSet<>(); watchSeen.put(pkg, seen); }
            StringBuilder fresh = new StringBuilder();
            for (String l : lines) if (seen.add(l)) fresh.append(l).append('\n');
            while (seen.size() > 3000) { java.util.Iterator<String> it = seen.iterator(); it.next(); it.remove(); }
            if (fresh.length() < 3) return;
            String head = lines.get(0) + (lines.size() > 1 ? " · " + lines.get(1) : "");
            WatchStore.add(this, pkg, "screen", "", head.length() > 120 ? head.substring(0, 120) : head, fresh.toString());
            WatchWorker.soon(this);
        } catch (Throwable ignored) { }
    }

    // ---------------- 📌 AI Watch screens: a screen deep inside an app (e.g. vChat → Workplace → Reports) that the AI re-reads every N minutes in the hours.
    // ⏺ Record: the app opens, you tap your way to the screen (each tap's label is remembered), then tap the 📌 bubble to save.
    // ▶ Replay (in the hours, phone unlocked): open the app, tap the same labels, read the screen (+3 scrolls), add it to the AI Watch log, go back.
    static String pathPkg = null;
    static final java.util.ArrayList<String> pathSteps = new java.util.ArrayList<>();
    private long lastClickAt = 0;
    void startPath(String pkg) {
        pathPkg = pkg; pathSteps.clear();
        try { Intent li = getPackageManager().getLaunchIntentForPackage(pkg); if (li != null) { li.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP); startActivity(li); } } catch (Throwable ignored) { }
        android.widget.Toast.makeText(this, "📌 Tap your way to the screen, then tap the 📌 bubble to save it", android.widget.Toast.LENGTH_LONG).show();
        ui.postDelayed(() -> { checkFront(); if (bubble != null) agentBubble("📌"); }, 1500);
    }
    private void pathClick(AccessibilityEvent e) {
        if (pathPkg == null || e.getPackageName() == null || !pathPkg.equals(e.getPackageName().toString())) return;
        String l = "";
        try { AccessibilityNodeInfo n = e.getSource(); if (n != null) l = nodeLabel(n); } catch (Throwable ignored) { }
        if (l.isEmpty() && e.getText() != null && !e.getText().isEmpty()) l = String.valueOf(e.getText().get(0));
        if (l.isEmpty() && e.getContentDescription() != null) l = e.getContentDescription().toString();
        l = l.replaceAll("\\s+", " ").trim(); if (l.isEmpty() || l.length() > 60) return;
        if (System.currentTimeMillis() - lastClickAt < 400 && !pathSteps.isEmpty()) return;
        lastClickAt = System.currentTimeMillis();
        if (pathSteps.size() < 12) pathSteps.add(l);
        android.widget.Toast.makeText(this, "📌 " + pathSteps.size() + ": " + l, android.widget.Toast.LENGTH_SHORT).show();
    }
    void savePath() {
        String pkg = pathPkg; pathPkg = null;
        if (pkg == null) return;
        String title = "";
        try { java.util.ArrayList<String> L = new java.util.ArrayList<>(); for (AccessibilityNodeInfo r : appRoots()) watchWalk(r, L, 0); if (!L.isEmpty()) title = L.get(0); } catch (Throwable ignored) { }
        String name = WatchStore.label(this, pkg) + " → " + (pathSteps.isEmpty() ? (title.isEmpty() ? "home" : title) : pathSteps.get(pathSteps.size() - 1));
        try {
            org.json.JSONArray a = new org.json.JSONArray(WatchStore.prefs(this).getString("screens", "[]"));
            a.put(new org.json.JSONObject().put("id", Long.toString(System.currentTimeMillis(), 36)).put("name", name.length() > 60 ? name.substring(0, 60) : name).put("pkg", pkg).put("steps", new org.json.JSONArray(pathSteps)).put("every", 30).put("on", true));
            WatchStore.prefs(this).edit().putString("screens", a.toString()).apply();
        } catch (Throwable ignored) { }
        stopAgent("📌 Saved “" + name + "” — AI Watch reads it every 30 min in your hours");
        try { startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra("open", "watch:screens")); } catch (Throwable ignored) { }
    }
    private boolean replaying = false;
    private final Runnable screenTick = this::screenTick;
    private void screenTick() {
        ui.removeCallbacks(screenTick); ui.postDelayed(screenTick, 60000);
        try {
            if (replaying || agentOn || recording || pathPkg != null || !WatchStore.inWindow(this)) return;
            android.os.PowerManager pm = (android.os.PowerManager) getSystemService(POWER_SERVICE);
            android.app.KeyguardManager km = (android.app.KeyguardManager) getSystemService(KEYGUARD_SERVICE);
            if (pm == null || !pm.isInteractive() || (km != null && km.isKeyguardLocked())) return;   // only while you use the phone (it can't open apps on a locked screen)
            org.json.JSONArray a = new org.json.JSONArray(WatchStore.prefs(this).getString("screens", "[]"));
            long now = System.currentTimeMillis();
            for (int i = 0; i < a.length(); i++) {
                org.json.JSONObject s = a.optJSONObject(i);
                if (s == null || !s.optBoolean("on", true)) continue;
                long lastAt = WatchStore.prefs(this).getLong("scr_" + s.optString("id"), 0);
                if (now - lastAt < Math.max(15, s.optInt("every", 30)) * 60000L) continue;
                replay(s, null); return;   // one screen per minute
            }
        } catch (Throwable ignored) { }
    }
    // ---------------- 🔄 Read now: open every app ticked in AI Watch, read its first screen (chats / inbox) + 2 scrolls, then the 📌 saved screens,
    // send it all to the BI AI and come back to BI → AI Watch with the result. Any time of day.
    void readNow(final org.json.JSONArray apps) {
        if (replaying) return;
        final java.util.ArrayList<String> P = new java.util.ArrayList<>();
        try {
            java.util.List<android.content.pm.ResolveInfo> L = getPackageManager().queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0);
            for (int i = 0; i < apps.length(); i++) {
                String x = apps.optString(i);
                if (x.equals("vchat")) { for (android.content.pm.ResolveInfo r : L) { String pk = r.activityInfo.packageName; if ((pk.toLowerCase().contains("vchat") || String.valueOf(r.loadLabel(getPackageManager())).toLowerCase().replace(" ", "").contains("vchat")) && !P.contains(pk)) P.add(pk); } }
                else if (getPackageManager().getLaunchIntentForPackage(x) != null && !P.contains(x)) P.add(x);
            }
        } catch (Throwable ignored) { }
        rnState(0, P.size(), "", false);
        replaying = true;
        readApp(P, 0);
    }
    private void rnState(int i, int n, String app, boolean done) {
        try { android.content.SharedPreferences p = WatchStore.prefs(this); org.json.JSONObject o = new org.json.JSONObject(p.getString("rn", "{}"));
            if (i == 0 && !done) o = new org.json.JSONObject().put("start", System.currentTimeMillis());
            o.put("i", i).put("n", n).put("app", app).put("done", done); if (done) o.put("doneAt", System.currentTimeMillis());
            p.edit().putString("rn", o.toString()).apply(); } catch (Throwable ignored) { }
    }
    private void readApp(final java.util.ArrayList<String> P, final int i) {
        if (i >= P.size()) {   // then the 📌 saved screens, then send + back to BI
            try { org.json.JSONArray a = new org.json.JSONArray(WatchStore.prefs(this).getString("screens", "[]")); rnState(i, P.size(), "📌 saved screens", false); readScreens(a, 0, this::readDone); } catch (Throwable t) { readDone(); }
            return;
        }
        final String pkg = P.get(i), name = WatchStore.label(this, pkg);
        rnState(i + 1, P.size(), name, false);
        Intent li = getPackageManager().getLaunchIntentForPackage(pkg);
        if (li == null) { readApp(P, i + 1); return; }
        android.widget.Toast.makeText(this, "🔄 AI Watch is reading " + name + " (" + (i + 1) + "/" + P.size() + ")…", android.widget.Toast.LENGTH_SHORT).show();
        li.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { startActivity(li); } catch (Throwable t) { readApp(P, i + 1); return; }
        final java.util.ArrayList<String> L = new java.util.ArrayList<>();
        ui.postDelayed(() -> readAppScreen(P, i, pkg, name, L, 0), 3500);
    }
    private void readAppScreen(java.util.ArrayList<String> P, int i, String pkg, String name, java.util.ArrayList<String> L, int sc) {
        try { java.util.ArrayList<String> now = new java.util.ArrayList<>(); for (AccessibilityNodeInfo r : appRoots()) { if (r.getPackageName() != null && !pkg.equals(String.valueOf(r.getPackageName()))) continue; watchWalk(r, now, 0); } for (String x : now) if (!L.contains(x)) L.add(x); } catch (Throwable ignored) { }
        if (sc < 2) {
            AccessibilityNodeInfo big = null; for (AccessibilityNodeInfo r : appRoots()) big = biggestScroller(r, big);
            if (big != null && big.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)) { ui.postDelayed(() -> readAppScreen(P, i, pkg, name, L, sc + 1), 1300); return; }
        }
        StringBuilder sb = new StringBuilder(); for (String x : L) { if (sb.length() > 5800) break; sb.append(x).append('\n'); }
        if (sb.length() > 0) WatchStore.add(this, pkg, "screen", "🔄 " + name, "🔄 " + name + " (Read now)", sb.toString());
        ui.postDelayed(() -> readApp(P, i + 1), 600);
    }
    private void readScreens(org.json.JSONArray a, int i, Runnable then) {
        if (i >= a.length()) { then.run(); return; }
        org.json.JSONObject s = a.optJSONObject(i);
        if (s == null || !s.optBoolean("on", true)) { readScreens(a, i + 1, then); return; }
        replay(s, () -> { replaying = true; ui.postDelayed(() -> readScreens(a, i + 1, then), 1200); });
    }
    private void readDone() {
        final android.content.Context c = getApplicationContext();
        android.widget.Toast.makeText(this, "🔄 AI Watch: sending to the BI AI…", android.widget.Toast.LENGTH_SHORT).show();
        new Thread(() -> {
            WatchWorker.runOnce(c, true);
            ui.post(() -> {
                replaying = false; rnState(0, 0, "", true);
                try { startActivity(new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra("open", "watch:" + WatchStore.today())); } catch (Throwable ignored) { }
            });
        }).start();
    }
    /** ▶ Read now from BI: every saved screen one after another, any time of day */
    void replayAll() {
        try { org.json.JSONArray a = new org.json.JSONArray(WatchStore.prefs(this).getString("screens", "[]")); replayFrom(a, 0); } catch (Throwable ignored) { }
    }
    private void replayFrom(org.json.JSONArray a, int i) {
        if (i >= a.length()) { WatchWorker.soon(this); return; }
        org.json.JSONObject s = a.optJSONObject(i);
        if (s == null || !s.optBoolean("on", true)) { replayFrom(a, i + 1); return; }
        replay(s, () -> ui.postDelayed(() -> replayFrom(a, i + 1), 1500));
    }
    private void replay(org.json.JSONObject s, Runnable then) {
        final String pkg = s.optString("pkg"), back = fgPkg;
        Intent li = getPackageManager().getLaunchIntentForPackage(pkg);
        if (li == null) { if (then != null) then.run(); return; }
        replaying = true;
        WatchStore.prefs(this).edit().putLong("scr_" + s.optString("id"), System.currentTimeMillis()).apply();
        android.widget.Toast.makeText(this, "📌 AI Watch is reading “" + s.optString("name") + "”…", android.widget.Toast.LENGTH_SHORT).show();
        li.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { startActivity(li); } catch (Throwable t) { replaying = false; if (then != null) then.run(); return; }
        final org.json.JSONArray st = s.optJSONArray("steps");
        ui.postDelayed(() -> replayStep(s, st, 0, pkg, back, then), 3000);
    }
    private AccessibilityNodeInfo findLabel(AccessibilityNodeInfo n, String want, boolean exact, int d) {
        if (n == null || d > 50) return null;
        String l = n.isVisibleToUser() ? nodeLabel(n) : "";
        if (!l.isEmpty() && (exact ? l.equalsIgnoreCase(want) : l.toLowerCase().contains(want.toLowerCase()))) return n;
        for (int i = 0; i < n.getChildCount(); i++) { AccessibilityNodeInfo r = findLabel(n.getChild(i), want, exact, d + 1); if (r != null) return r; }
        return null;
    }
    private void replayStep(org.json.JSONObject s, org.json.JSONArray st, int k, String pkg, String back, Runnable then) {
        if (st != null && k < st.length()) {
            String want = st.optString(k); AccessibilityNodeInfo hit = null;
            for (AccessibilityNodeInfo r : appRoots()) { hit = findLabel(r, want, true, 0); if (hit != null) break; }
            if (hit == null) for (AccessibilityNodeInfo r : appRoots()) { hit = findLabel(r, want, false, 0); if (hit != null) break; }
            if (hit != null) tapNode(hit);
            ui.postDelayed(() -> replayStep(s, st, k + 1, pkg, back, then), 2200);
            return;
        }
        final java.util.ArrayList<String> L = new java.util.ArrayList<>();
        replayRead(s, pkg, back, then, L, 0);
    }
    private void replayRead(org.json.JSONObject s, String pkg, String back, Runnable then, java.util.ArrayList<String> L, int sc) {
        try { java.util.ArrayList<String> now = new java.util.ArrayList<>(); for (AccessibilityNodeInfo r : appRoots()) watchWalk(r, now, 0); for (String x : now) if (!L.contains(x)) L.add(x); } catch (Throwable ignored) { }
        if (sc < 3) {
            AccessibilityNodeInfo big = null; for (AccessibilityNodeInfo r : appRoots()) big = biggestScroller(r, big);
            if (big != null && big.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)) { ui.postDelayed(() -> replayRead(s, pkg, back, then, L, sc + 1), 1300); return; }
        }
        StringBuilder sb = new StringBuilder(); for (String x : L) { if (sb.length() > 5800) break; sb.append(x).append('\n'); }
        WatchStore.add(this, pkg, "screen", "📌 " + s.optString("name"), "📌 " + s.optString("name"), sb.toString());
        WatchWorker.soon(this);
        if (!WatchStore.prefs(this).getString("rn", "{}").contains("\"done\":false")) try {
            Intent bi = back == null || back.equals(pkg) ? null : getPackageManager().getLaunchIntentForPackage(back);
            if (bi != null) { bi.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); startActivity(bi); } else performGlobalAction(GLOBAL_ACTION_HOME);
        } catch (Throwable ignored) { performGlobalAction(GLOBAL_ACTION_HOME); }
        replaying = false;
        if (then != null) then.run();
    }

    // ---------------- 📝 form filler: fields the AI couldn't fill — what to put and where to find it — on a card over the app
    private String agentGuide = "";
    private android.widget.LinearLayout guideBox;
    private void showGuide(String text) {
        try { if (guideBox != null) wm.removeView(guideBox); } catch (Throwable ignored) { }
        android.widget.LinearLayout box = new android.widget.LinearLayout(this); box.setOrientation(android.widget.LinearLayout.VERTICAL); box.setPadding(dp(14), dp(12), dp(14), dp(12));
        GradientDrawable bg = new GradientDrawable(); bg.setColor(Color.WHITE); bg.setCornerRadius(dp(16)); bg.setStroke(dp(2), Color.parseColor("#F59E0B")); box.setBackground(bg); box.setElevation(dp(10));
        TextView h = new TextView(this); h.setText("📝 Fill these yourself"); h.setTextColor(Color.parseColor("#151833")); h.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15); h.setTypeface(null, android.graphics.Typeface.BOLD); box.addView(h);
        android.widget.ScrollView sv = new android.widget.ScrollView(this);
        TextView t = new TextView(this); t.setText(text); t.setTextColor(Color.parseColor("#33385C")); t.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f); t.setTextIsSelectable(false); sv.addView(t);
        box.addView(sv, new android.widget.LinearLayout.LayoutParams(-1, Math.min(dp(320), getResources().getDisplayMetrics().heightPixels / 3)));
        TextView ok = new TextView(this); ok.setText("OK"); ok.setTextColor(Color.WHITE); ok.setPadding(dp(18), dp(8), dp(18), dp(8));
        GradientDrawable g = new GradientDrawable(); g.setColor(Color.parseColor("#4B3FD1")); g.setCornerRadius(dp(99)); ok.setBackground(g);
        android.widget.LinearLayout.LayoutParams ol = new android.widget.LinearLayout.LayoutParams(-2, -2); ol.topMargin = dp(8); box.addView(ok, ol);
        WindowManager.LayoutParams p = new WindowManager.LayoutParams(-1, -2, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE, PixelFormat.TRANSLUCENT);
        p.gravity = Gravity.BOTTOM; p.y = dp(80); p.horizontalMargin = 0.03f;
        ok.setOnClickListener(v -> { try { wm.removeView(box); } catch (Throwable ignored) { } guideBox = null; });
        try { wm.addView(box, p); guideBox = box; } catch (Throwable ignored) { }
    }
    private void watchWalk(AccessibilityNodeInfo n, java.util.ArrayList<String> out, int depth) {
        if (n == null || depth > 60 || out.size() > 400) return;
        CharSequence t = n.getText(), d = n.getContentDescription();
        String s = t != null && t.length() > 0 ? t.toString() : d != null ? d.toString() : "";
        s = s.replace('\n', ' ').trim();
        if (s.length() > 1 && !n.isPassword() && (out.isEmpty() || !out.get(out.size() - 1).equals(s))) out.add(s.length() > 1500 ? s.substring(0, 1500) : s);
        for (int i = 0; i < n.getChildCount(); i++) { try { watchWalk(n.getChild(i), out, depth + 1); } catch (Throwable ignored) { } }
    }
    // ---------------- ⏺ reading several screens: every screen you open or scroll to is read until you tap the bubble again
    static boolean recording = false;
    private long lastShotAt = 0;
    private final Runnable recStep = this::recCapture;
    void startRecording() {
        liveOff();
        lastText = ""; lastShots.clear(); lastPages = 0; seenLines.clear(); appLabel();
        recording = true;
        ui.postDelayed(() -> { recBubble(); recCapture(); }, 400);
        android.widget.Toast.makeText(this, "⏺ Reading screens — open the chats, reports and pages you want, scroll through them. Tap the red bubble to stop.", android.widget.Toast.LENGTH_LONG).show();
    }
    private void recBubble() {
        if (bubble == null) return;
        GradientDrawable g = new GradientDrawable(); g.setShape(GradientDrawable.OVAL); g.setColor(Color.parseColor("#E53935"));
        bubble.setBackground(g);
        bubble.setTextSize(TypedValue.COMPLEX_UNIT_SP, lastPages > 9 ? 13 : 15);
        bubble.setText("■ " + lastPages);
    }
    private long lastRecAt = 0;
    private void recCapture() {
        if (!recording) return;
        lastRecAt = System.currentTimeMillis();
        String pkg = frontApp();
        if (pkg == null || !chatApp(pkg)) return;   // only the chat app's screens
        int before = lastText.length();
        String add = screenText();
        lastText = (lastText + add);
        if (lastText.length() > 150000) lastText = lastText.substring(lastText.length() - 150000);
        boolean newText = add.trim().length() > 20, longAgo = System.currentTimeMillis() - lastShotAt > 2500;
        if ((newText || longAgo) && lastShots.size() < 20) {
            lastShotAt = System.currentTimeMillis();
            screenshot(u -> { if (u != null && lastShots.size() < 20) lastShots.add(u); if (newText || u != null) lastPages++; recBubble(); });
        } else if (newText) { lastPages++; recBubble(); }
    }
    void stopRecording() {
        recording = false;
        ui.removeCallbacks(recStep);
        if (bubble != null) { GradientDrawable g = new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{Color.parseColor("#5B5BF7"), Color.parseColor("#A84BF5")}); g.setShape(GradientDrawable.OVAL); bubble.setBackground(g); bubble.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22); bubble.setText("✨"); }
        if (lastPages < 1) lastPages = 1;
        openSheet(true);
    }
    private String frontApp() {
        try {
            for (android.view.accessibility.AccessibilityWindowInfo w : getWindows()) {
                if (w.getType() != android.view.accessibility.AccessibilityWindowInfo.TYPE_APPLICATION) continue;
                if (!w.isActive() && !w.isFocused()) continue;
                AccessibilityNodeInfo r = w.getRoot();
                if (r != null && r.getPackageName() != null) return r.getPackageName().toString();
            }
        } catch (Throwable ignored) { }
        try { AccessibilityNodeInfo r = getRootInActiveWindow(); if (r != null && r.getPackageName() != null) return r.getPackageName().toString(); } catch (Throwable ignored) { }
        return null;
    }
    private int miss = 0;
    private void checkFront() {
        String pkg = frontApp();
        if (pkg == null || pkg.equals("com.android.systemui") || pkg.contains("inputmethod") || pkg.contains("keyboard")) return;   // unknown / shade / keyboard: keep as is
        fgPkg = pkg.equals(getPackageName()) ? fgPkg : pkg;
        if (chatApp(pkg) || (pathPkg != null && pkg.equals(pathPkg))) { miss = 0; show(); if (pathPkg != null) agentBubble("📌"); return; }
        if (pkg.equals(getPackageName())) { hide(); return; }   // our ✨ sheet is open
        if (bubble != null && ++miss < 2) { ui.postDelayed(check, 400); return; }   // make sure before hiding
        miss = 0; hide();
    }

    private int dp(float v) { return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics())); }

    private void show() {
        if (bubble != null || wm == null) return;
        bubble = new TextView(this);
        bubble.setText("✨");
        bubble.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22);
        bubble.setGravity(Gravity.CENTER);
        bubble.setTextColor(Color.WHITE);
        GradientDrawable g = new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{Color.parseColor("#5B5BF7"), Color.parseColor("#A84BF5")});
        g.setShape(GradientDrawable.OVAL);
        bubble.setBackground(g);
        bubble.setElevation(dp(6));
        bubble.setContentDescription("BI AI");
        lp = new WindowManager.LayoutParams(dp(50), dp(50), WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.END | Gravity.TOP;
        lp.x = dp(6);
        lp.y = getSharedPreferences("vchat_ai", MODE_PRIVATE).getInt("y", dp(260));
        bubble.setOnTouchListener(new View.OnTouchListener() {
            float sy, oy; boolean moved; long downAt;
            @Override public boolean onTouch(View v, MotionEvent ev) {
                switch (ev.getAction()) {
                    case MotionEvent.ACTION_DOWN: sy = ev.getRawY(); oy = lp.y; moved = false; downAt = System.currentTimeMillis(); return true;
                    case MotionEvent.ACTION_MOVE:
                        if (Math.abs(ev.getRawY() - sy) > dp(6)) moved = true;
                        if (moved) { lp.y = Math.max(0, (int) (oy + ev.getRawY() - sy)); try { wm.updateViewLayout(bubble, lp); } catch (Throwable ignored) { } }
                        return true;
                    case MotionEvent.ACTION_UP:
                        if (moved) getSharedPreferences("vchat_ai", MODE_PRIVATE).edit().putInt("y", lp.y).apply();
                        else if (pathPkg != null) savePath();
                        else if (uiRec) stopUi();
                        else if (pagesOn) stopPages();
                        else if (agentOn) stopAgent("⏹ Stopped");
                        else if (recording) stopRecording();
                        else if (live != null && live.on) { if (System.currentTimeMillis() - downAt > 600) live.raw(!live.raw); else live.menu(lp.y); }   // 🀄 long-press: original ⇄ English
                        else if (System.currentTimeMillis() - downAt > 600) startRecording();   // long-press: start reading several screens
                        else open();
                        return true;
                }
                return false;
            }
        });
        try { wm.addView(bubble, lp); } catch (Throwable t) { bubble = null; }
        if (recording) recBubble(); else if (live != null && live.on) { live.resume(); liveBubble(); }
    }

    // ---------------- 🀄 English on the screen (Mandarin Bridge): see LiveEnglish
    private LiveEnglish live;
    void liveEnglish() { if (live == null) live = new LiveEnglish(this, wm, ui); live.start(); }
    /** the bubble says what is going on: EN (English is on) · 中 (original) · ❓ (tap to explain) */
    void liveBubble() {
        if (bubble == null || recording || agentOn || pagesOn || uiRec || pathPkg != null) return; boolean l = live != null && live.on; GradientDrawable g;
        if (l) { g = new GradientDrawable(); g.setColor(Color.parseColor("#1F2347")); g.setStroke(dp(2), Color.parseColor("#FFB74D")); } else g = new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{Color.parseColor("#5B5BF7"), Color.parseColor("#A84BF5")});
        g.setShape(GradientDrawable.OVAL); bubble.setBackground(g); bubble.setTextSize(TypedValue.COMPLEX_UNIT_SP, l ? 15 : 22); bubble.setText(l ? live.label() : "✨");
    }
    /** the robots (recording, 🤖 Do it, reading pages) work on the app as it is: our English goes away first */
    private void liveOff() { if (live != null && live.on) live.stop(); }
    void bubbleOnTop() { if (bubble != null) try { wm.removeView(bubble); wm.addView(bubble, lp); } catch (Throwable ignored) { } }
    String lastAppName() { try { PackageManager pm = getPackageManager(); return String.valueOf(pm.getApplicationLabel(pm.getApplicationInfo(fgPkg, 0))); } catch (Throwable t) { return fgPkg; } }
    /** the ✨ sheet, or straight 🛟 War Room ("warroom") / 🀄 Mandarin Bridge ("mandarin"), with the screen as it is now */
    void openFrom(String page) { sheetPage = page == null ? "" : page; open(); }
    private String sheetPage = "";

    private void hide() {
        if (live != null) live.pause();   // nothing stays on top of another app
        if (bubble != null && wm != null) { try { wm.removeView(bubble); } catch (Throwable ignored) { } }
        bubble = null;
    }

    // ---------------- reading the screen: text of every app window (chat, Workplace modules, web reports) + a screenshot
    static java.util.ArrayList<String> lastShots = new java.util.ArrayList<>();
    static int lastPages = 1;
    private String lastLine = "";
    private java.util.LinkedHashSet<String> seenLines = new java.util.LinkedHashSet<>();
    private java.util.List<AccessibilityNodeInfo> appRoots() {
        java.util.ArrayList<AccessibilityNodeInfo> out = new java.util.ArrayList<>();
        try {
            for (android.view.accessibility.AccessibilityWindowInfo w : getWindows()) {
                if (w.getType() != android.view.accessibility.AccessibilityWindowInfo.TYPE_APPLICATION) continue;
                AccessibilityNodeInfo r = w.getRoot();
                if (r != null && r.getPackageName() != null && !r.getPackageName().toString().equals(getPackageName())) out.add(r);
            }
        } catch (Throwable ignored) { }
        if (out.isEmpty()) { AccessibilityNodeInfo r = getRootInActiveWindow(); if (r != null) out.add(r); }
        return out;
    }
    /** New lines of text on the screen (lines already read on an earlier scroll are skipped). */
    private String screenText() {
        StringBuilder sb = new StringBuilder();
        lastLine = "";
        for (AccessibilityNodeInfo r : appRoots()) { try { r.refresh(); } catch (Throwable ignored) { } walk(r, sb, 0); }
        return sb.toString();
    }
    private void walk(AccessibilityNodeInfo n, StringBuilder sb, int depth) { walk(n, sb, depth, false); }
    /** Items of a list (chat list, messages, report rows) come out as one line each: "[ROW] name | last message | time | 2". */
    private void walk(AccessibilityNodeInfo n, StringBuilder sb, int depth, boolean inList) {
        if (n == null || depth > 80) return;
        if (inList && n.getChildCount() > 0) {
            java.util.ArrayList<String> parts = new java.util.ArrayList<>();
            collect(n, parts, 0);
            String row = android.text.TextUtils.join(" | ", parts);
            if (parts.size() >= 1 && parts.size() <= 14 && row.length() <= 600) {
                if (seenLines.add("ROW:" + row)) { sb.append("[ROW] ").append(row).append('\n'); lastLine = row; }
                return;
            }
        }
        if (!n.isPassword()) {
            CharSequence t = n.getText();
            CharSequence d = n.getContentDescription();
            String line = t != null && t.length() > 0 ? t.toString().trim() : d != null ? d.toString().trim() : "";
            if (!line.isEmpty() && !line.equals(lastLine) && line.length() < 6000) {
                String key = line + "@" + depth;
                if (seenLines.add(key)) { sb.append(line).append('\n'); lastLine = line; }
            }
        }
        boolean list = n.isScrollable() || n.getCollectionInfo() != null;
        for (int i = 0; i < n.getChildCount(); i++) walk(n.getChild(i), sb, depth + 1, list);
    }
    private void collect(AccessibilityNodeInfo n, java.util.ArrayList<String> parts, int depth) {
        if (n == null || depth > 12 || parts.size() > 20 || n.isPassword()) return;
        CharSequence t = n.getText(), d = n.getContentDescription();
        String x = t != null && t.length() > 0 ? t.toString().trim() : d != null ? d.toString().trim() : "";
        if (!x.isEmpty() && (parts.isEmpty() || !parts.get(parts.size() - 1).equals(x))) parts.add(x.replace("\n", " ").replace("|", "/"));
        for (int i = 0; i < n.getChildCount(); i++) collect(n.getChild(i), parts, depth + 1);
    }
    private interface Shot { void done(String dataUrl); }
    /** Screenshot of the screen (Android 11+). Secure screens come back black or fail: then only the text is used. */
    private void screenshot(Shot cb) {
        if (Build.VERSION.SDK_INT < 30) { cb.done(null); return; }
        try {
            takeScreenshot(android.view.Display.DEFAULT_DISPLAY, getMainExecutor(), new TakeScreenshotCallback() {
                @Override public void onSuccess(ScreenshotResult r) {
                    String u = null;
                    try {
                        android.graphics.Bitmap hb = android.graphics.Bitmap.wrapHardwareBuffer(r.getHardwareBuffer(), r.getColorSpace());
                        if (hb != null) {
                            android.graphics.Bitmap b = hb.copy(android.graphics.Bitmap.Config.ARGB_8888, false);
                            int w = b.getWidth(), h = b.getHeight(); float k = Math.min(1f, 900f / w);
                            android.graphics.Bitmap sm = android.graphics.Bitmap.createScaledBitmap(b, Math.round(w * k), Math.round(h * k), true);
                            java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
                            sm.compress(android.graphics.Bitmap.CompressFormat.JPEG, 62, bo);
                            u = "data:image/jpeg;base64," + android.util.Base64.encodeToString(bo.toByteArray(), android.util.Base64.NO_WRAP);
                        }
                        r.getHardwareBuffer().close();
                    } catch (Throwable ignored) { }
                    cb.done(u);
                }
                @Override public void onFailure(int code) { cb.done(null); }
            });
        } catch (Throwable t) { cb.done(null); }
    }
    private void captureNow(Runnable then) {
        StringBuilder all = new StringBuilder(lastText);
        all.append(screenText());
        lastText = all.toString();
        screenshot(u -> { if (u != null && lastShots.size() < 8) lastShots.add(u); then.run(); });
    }
    private void appLabel() {
        lastApp = fgPkg; lastPkg = fgPkg == null ? "" : fgPkg;
        try { PackageManager pm = getPackageManager(); lastApp = String.valueOf(pm.getApplicationLabel(pm.getApplicationInfo(fgPkg, 0))); } catch (Throwable ignored) { }
    }
    private void openSheet(boolean more) {
        Intent i = new Intent(this, VchatAiActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP).putExtra("from", "bubble").putExtra("more", more).putExtra("page", sheetPage);
        sheetPage = ""; startActivity(i);
    }
    private void open() {
        lastText = ""; lastShots.clear(); lastPages = 1; seenLines.clear(); lastTable = ""; lastUi = "";
        appLabel();
        if (bubble != null) bubble.setVisibility(View.INVISIBLE);   // keep the bubble out of the screenshot
        final boolean lv = live != null && live.on; if (lv) live.veil(true);   // and our own English
        ui.postDelayed(() -> captureNow(() -> { if (bubble != null) bubble.setVisibility(View.VISIBLE); if (lv && live != null) live.veil(false); openSheet(false); }), 150);
    }
    // ---------------- 📚 whole page: scroll down step by step, reading text and taking a screenshot each time (up to 8 screens)
    private AccessibilityNodeInfo biggestScroller(AccessibilityNodeInfo n, AccessibilityNodeInfo best) {
        if (n == null) return best;
        if (n.isScrollable() && n.isVisibleToUser()) {
            android.graphics.Rect a = new android.graphics.Rect(), b = new android.graphics.Rect();
            n.getBoundsInScreen(a); if (best != null) best.getBoundsInScreen(b);
            if (best == null || a.width() * a.height() > b.width() * b.height()) best = n;
        }
        for (int i = 0; i < n.getChildCount(); i++) best = biggestScroller(n.getChild(i), best);
        return best;
    }
    private void swipeUp() {
        android.util.DisplayMetrics m = getResources().getDisplayMetrics();
        android.graphics.Path p = new android.graphics.Path();
        p.moveTo(m.widthPixels * 0.5f, m.heightPixels * 0.72f); p.lineTo(m.widthPixels * 0.5f, m.heightPixels * 0.30f);
        try { dispatchGesture(new android.accessibilityservice.GestureDescription.Builder().addStroke(new android.accessibilityservice.GestureDescription.StrokeDescription(p, 0, 350)).build(), null, null); } catch (Throwable ignored) { }
    }
    void captureMore() {
        liveOff();
        if (bubble != null) bubble.setVisibility(View.INVISIBLE);
        final int[] n = { 0 }, still = { 0 };
        Runnable[] step = new Runnable[1];
        step[0] = () -> {
            int before = lastText.length();
            AccessibilityNodeInfo sc = null;
            for (AccessibilityNodeInfo r : appRoots()) sc = biggestScroller(r, sc);
            boolean ok = sc != null && sc.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD);
            if (!ok) swipeUp();
            ui.postDelayed(() -> captureNow(() -> {
                n[0]++; lastPages++;
                still[0] = lastText.length() == before ? still[0] + 1 : 0;
                if (n[0] >= 7 || still[0] >= 2 || lastText.length() > 60000) { if (bubble != null) bubble.setVisibility(View.VISIBLE); openSheet(true); }
                else step[0].run();
            }), 600);
        };
        ui.postDelayed(step[0], 400);
    }


    // ---------------- 📥 Table → BI app / Excel: read this screen, all pages, or pages X–Y of the list / table in any app.
    // Real tables (web reports in vChat Workplace etc.) come cell by cell with their headings; other lists come one item per row.
    // "Next page" = the app's › / Next button when there is one, else one scroll of the list.
    static String lastTable = "";
    static volatile boolean pagesOn = false;
    private java.util.ArrayList<String> tHead = null;
    private final java.util.LinkedHashMap<String, java.util.List<String>> tRows = new java.util.LinkedHashMap<>();
    void readPages(String json) {
        liveOff();
        int f = 1, t = 1; String mode = "one";
        try { org.json.JSONObject o = new org.json.JSONObject(json); mode = o.optString("mode", "one"); f = Math.max(1, o.optInt("from", 1)); t = Math.max(f, o.optInt("to", f)); } catch (Throwable ignored) { }
        if ("all".equals(mode)) { f = 1; t = 300; } else if ("one".equals(mode)) { f = 1; t = 1; }
        final int from = f, to = Math.min(t, f + 299); final String md = mode;
        tHead = null; tRows.clear(); lastTable = ""; pagesOn = true;
        appLabel();
        if (bubble != null) bubble.setText("■");
        android.widget.Toast.makeText(this, "📥 Reading " + ("one".equals(md) ? "this screen" : "all".equals(md) ? "every page" : "pages " + from + "–" + to) + " — keep the phone still. Tap the bubble to stop.", android.widget.Toast.LENGTH_LONG).show();
        final int[] page = { 1 }, still = { 0 }; final String[] sig = { "" };
        final Runnable[] step = new Runnable[1];
        step[0] = () -> {
            if (!pagesOn) { finishPages(md, from, page[0] - 1, "stopped"); return; }
            if (page[0] >= from) {
                int before = tRows.size(); grabTable();
                still[0] = page[0] > from && tRows.size() == before ? still[0] + 1 : 0;   // nothing new: last page reached (or the app didn't move)
                if (bubble != null) bubble.setText(String.valueOf(Math.min(999, tRows.size())));
                if (page[0] >= to || still[0] >= 2 || tRows.size() >= 20000) { finishPages(md, from, page[0] - still[0], still[0] >= 2 ? "end" : "ok"); return; }
            } else { String s1 = pageSig(); still[0] = s1.equals(sig[0]) ? still[0] + 1 : 0; sig[0] = s1; if (still[0] >= 3) { finishPages(md, from, page[0], "short"); return; } }
            final String s0 = pageSig();
            nextPage();
            page[0]++;
            // ⚡ go on as soon as the new page is on screen (checked every 200 ms), at most 2 s
            final int[] waited = { 0 };
            final Runnable[] wait = new Runnable[1];
            wait[0] = () -> { waited[0] += 200; String s2 = pageSig(); if ((!s2.equals(s0) && waited[0] >= 400) || waited[0] >= 2000) step[0].run(); else ui.postDelayed(wait[0], 200); };
            ui.postDelayed(wait[0], 200);
        };
        ui.postDelayed(step[0], 300);
    }
    void stopPages() { pagesOn = false; }
    private void finishPages(String md, int from, int last, String why) {
        pagesOn = false;
        if (bubble != null) { bubble.setText("✨"); bubble.setVisibility(View.VISIBLE); }
        try {
            org.json.JSONObject o = new org.json.JSONObject();
            int cols = tHead != null ? tHead.size() : 0; for (java.util.List<String> r : tRows.values()) cols = Math.max(cols, r.size());
            org.json.JSONArray h = new org.json.JSONArray(); for (int i = 0; i < cols; i++) h.put(tHead != null && i < tHead.size() && !tHead.get(i).isEmpty() ? tHead.get(i) : "Column " + (i + 1));
            org.json.JSONArray rows = new org.json.JSONArray(); StringBuilder tx = new StringBuilder();
            for (int i = 0; i < h.length(); i++) tx.append(i > 0 ? " | " : "").append(h.getString(i)); tx.append('\n');
            for (java.util.List<String> r : tRows.values()) { org.json.JSONArray a = new org.json.JSONArray(); for (int i = 0; i < cols; i++) a.put(i < r.size() ? r.get(i) : ""); rows.put(a); if (tx.length() < 60000) tx.append(android.text.TextUtils.join(" | ", r)).append('\n'); }
            o.put("head", h); o.put("rows", rows); o.put("headFound", tHead != null); o.put("mode", md); o.put("from", from); o.put("to", Math.max(from, last)); o.put("why", why); o.put("at", System.currentTimeMillis()); o.put("app", lastApp == null ? "" : lastApp);
            lastTable = o.toString(); lastText = tx.toString(); lastShots.clear(); lastPages = Math.max(1, last - from + 1);
        } catch (Throwable e) { lastTable = ""; }
        tRows.clear();
        openSheet(true);
    }
    private String pageSig() { StringBuilder sb = new StringBuilder(); for (AccessibilityNodeInfo r : appRoots()) { try { r.refresh(); } catch (Throwable ignored) { } java.util.ArrayList<String> p = new java.util.ArrayList<>(); collect(r, p, 0); sb.append(android.text.TextUtils.join("|", p)); } return Integer.toHexString(sb.toString().hashCode()); }
    /** Reads the biggest table (cell by cell) or else the biggest list (item by item) on screen; returns a signature of what it saw. */
    private String grabTable() {
        AccessibilityNodeInfo grid = null; int best = 0;
        java.util.ArrayDeque<AccessibilityNodeInfo> q = new java.util.ArrayDeque<>();
        for (AccessibilityNodeInfo r : appRoots()) { try { r.refresh(); } catch (Throwable ignored) { } q.add(r); }
        int seen = 0;
        while (!q.isEmpty() && seen < 6000) { AccessibilityNodeInfo n = q.poll(); seen++; if (n == null) continue;
            AccessibilityNodeInfo.CollectionInfo ci = n.getCollectionInfo();
            if (ci != null && ci.getColumnCount() >= 2 && ci.getRowCount() * ci.getColumnCount() > best) { best = ci.getRowCount() * ci.getColumnCount(); grid = n; }
            for (int i = 0; i < n.getChildCount(); i++) q.add(n.getChild(i)); }
        StringBuilder sig = new StringBuilder();
        if (grid != null) {
            java.util.TreeMap<Integer, java.util.TreeMap<Integer, String>> M = new java.util.TreeMap<>(); java.util.TreeSet<Integer> headRows = new java.util.TreeSet<>();
            cells(grid, M, headRows, 0);
            for (java.util.Map.Entry<Integer, java.util.TreeMap<Integer, String>> e : M.entrySet()) {
                int maxC = e.getValue().isEmpty() ? -1 : e.getValue().lastKey(); java.util.ArrayList<String> row = new java.util.ArrayList<>();
                for (int c = 0; c <= maxC; c++) row.add(e.getValue().containsKey(c) ? e.getValue().get(c) : "");
                boolean empty = true; for (String x : row) if (!x.isEmpty()) { empty = false; break; } if (empty) continue;
                if (headRows.contains(e.getKey())) { if (tHead == null) tHead = row; continue; }
                if (tHead != null && row.equals(tHead)) continue;
                String k = android.text.TextUtils.join("\u0001", row); sig.append(k.hashCode()).append(',');
                if (!tRows.containsKey(k)) tRows.put(k, row);
            }
            if (tHead == null && !M.isEmpty() && tRows.isEmpty()) { }
            return sig.toString();
        }
        AccessibilityNodeInfo sc = null; for (AccessibilityNodeInfo r : appRoots()) sc = biggestScroller(r, sc);
        if (sc == null) { java.util.ArrayList<String> p = new java.util.ArrayList<>(); for (AccessibilityNodeInfo r : appRoots()) collect(r, p, 0); for (String x : p) { java.util.ArrayList<String> row = new java.util.ArrayList<>(); row.add(x); if (!tRows.containsKey(x)) tRows.put(x, row); sig.append(x.hashCode()).append(','); } return sig.toString(); }
        for (int i = 0; i < sc.getChildCount(); i++) {
            java.util.ArrayList<String> parts = new java.util.ArrayList<>(); collect(sc.getChild(i), parts, 0);
            if (parts.isEmpty()) continue;
            String k = android.text.TextUtils.join("\u0001", parts); sig.append(k.hashCode()).append(',');
            if (!tRows.containsKey(k)) tRows.put(k, parts);
        }
        return sig.toString();
    }
    private void cells(AccessibilityNodeInfo n, java.util.TreeMap<Integer, java.util.TreeMap<Integer, String>> M, java.util.TreeSet<Integer> headRows, int depth) {
        if (n == null || depth > 14) return;
        for (int i = 0; i < n.getChildCount(); i++) {
            AccessibilityNodeInfo c = n.getChild(i); if (c == null) continue;
            AccessibilityNodeInfo.CollectionItemInfo it = c.getCollectionItemInfo();
            if (it != null) {
                java.util.ArrayList<String> p = new java.util.ArrayList<>(); collect(c, p, 0);
                String v = android.text.TextUtils.join(" ", p).trim();
                M.computeIfAbsent(it.getRowIndex(), k -> new java.util.TreeMap<>()).put(it.getColumnIndex(), v);
                if (it.isHeading() || (c.getClassName() != null && c.getClassName().toString().contains("Header"))) headRows.add(it.getRowIndex());
                if (c.getCollectionInfo() == null && it.getColumnSpan() <= 1 && p.size() <= 3) continue;
            }
            cells(c, M, headRows, depth + 1);
        }
    }
    private AccessibilityNodeInfo nextBtn(AccessibilityNodeInfo n, int depth) {
        if (n == null || depth > 60) return null;
        CharSequence t = n.getText(), d = n.getContentDescription(); String x = (t != null ? t.toString() : d != null ? d.toString() : "").trim();
        if (x.matches("(?i)^(›|>|»|next|next page|下一页|go to next page|下页)$") && n.isVisibleToUser()) { AccessibilityNodeInfo c = n; while (c != null && !c.isClickable()) c = c.getParent(); if (c != null && c.isEnabled()) return c; }
        for (int i = 0; i < n.getChildCount(); i++) { AccessibilityNodeInfo r = nextBtn(n.getChild(i), depth + 1); if (r != null) return r; }
        return null;
    }
    private void nextPage() {
        AccessibilityNodeInfo nb = null; for (AccessibilityNodeInfo r : appRoots()) { nb = nextBtn(r, 0); if (nb != null) break; }
        if (nb != null && nb.performAction(AccessibilityNodeInfo.ACTION_CLICK)) return;
        AccessibilityNodeInfo sc = null; for (AccessibilityNodeInfo r : appRoots()) sc = biggestScroller(r, sc);
        boolean ok = sc != null && sc.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD);
        if (!ok) swipeUp();
    }

    // ---------------- 🎨 Screen design: every element of the app screen with its place (dp) + a screenshot → UI/UX studio · BRD / FRD studio.
    // One screen, or 🎬 a journey: each new screen the person opens is read by itself until they tap the bubble.
    static String lastUi = "";
    static volatile boolean uiRec = false;
    private final java.util.ArrayList<String> uiFlow = new java.util.ArrayList<>();
    void readUi(boolean journey) {
        liveOff();
        appLabel(); uiFlow.clear(); lastUi = "";
        if (bubble != null) bubble.setVisibility(View.INVISIBLE);
        if (!journey) { ui.postDelayed(() -> uiOne(j -> { if (j != null) uiFlow.add(j); finishUi(); }), 450); return; }
        uiRec = true; final String[] last = { "" }, cand = { "" };
        android.widget.Toast.makeText(this, "🎬 Recording the journey — open each screen; each new screen is read by itself. Tap the bubble to finish.", android.widget.Toast.LENGTH_LONG).show();
        final Runnable[] tick = new Runnable[1];
        tick[0] = () -> {
            if (!uiRec) { finishUi(); return; }
            String sg = pageSig();
            if (!sg.equals(last[0]) && sg.equals(cand[0])) {   // changed and settled: read it
                last[0] = sg; if (bubble != null) bubble.setVisibility(View.INVISIBLE);
                ui.postDelayed(() -> uiOne(j -> { if (j != null && uiFlow.size() < 20) uiFlow.add(j); if (bubble != null) { bubble.setVisibility(View.VISIBLE); bubble.setText("🎨" + uiFlow.size()); } if (uiFlow.size() >= 20) uiRec = false; ui.postDelayed(tick[0], 1100); }), 150);
                return;
            }
            cand[0] = sg; if (bubble != null) { bubble.setVisibility(View.VISIBLE); bubble.setText("🎨" + uiFlow.size()); }
            ui.postDelayed(tick[0], 900);
        };
        ui.postDelayed(tick[0], 700);
    }
    void stopUi() { uiRec = false; }
    private void finishUi() {
        uiRec = false;
        org.json.JSONArray a = new org.json.JSONArray(); for (String j : uiFlow) { try { a.put(new org.json.JSONObject(j)); } catch (Throwable ignored) { } }
        lastUi = a.toString(); uiFlow.clear();
        if (bubble != null) { bubble.setText("✨"); bubble.setVisibility(View.VISIBLE); }
        lastText = ""; lastShots.clear(); lastPages = 1;
        openSheet(true);
    }
    private interface UiCb { void done(String json); }
    private void uiOne(UiCb cb) {
        final org.json.JSONObject o = new org.json.JSONObject();
        try {
            float dn = getResources().getDisplayMetrics().density; int sw = getResources().getDisplayMetrics().widthPixels, sh = getResources().getDisplayMetrics().heightPixels;
            org.json.JSONArray els = new org.json.JSONArray(); android.graphics.Rect r0 = new android.graphics.Rect(); int top = 0, maxY = 0; String title = "";
            java.util.List<AccessibilityNodeInfo> roots = appRoots();
            for (AccessibilityNodeInfo r : roots) { try { r.refresh(); r.getBoundsInScreen(r0); if (top == 0 || r0.top < top) top = Math.max(0, r0.top); } catch (Throwable ignored) { } }
            for (AccessibilityNodeInfo r : roots) maxY = Math.max(maxY, uiWalk(r, els, dn, top, sw, 0, false));
            for (int i = 0; i < els.length() && title.isEmpty(); i++) { org.json.JSONObject e = els.getJSONObject(i); if (("heading".equals(e.optString("k")) || "text".equals(e.optString("k"))) && e.optInt("y") < 90) title = e.optString("t"); }
            o.put("src", "app"); o.put("app", lastApp == null ? "" : lastApp); o.put("url", "app://" + (fgPkg == null ? "" : fgPkg)); o.put("title", title);
            o.put("name", title.isEmpty() ? (lastApp == null ? "Screen" : lastApp) : title); o.put("w", Math.round(sw / dn)); o.put("h", Math.max(Math.round(sh / dn), maxY)); o.put("dpr", dn); o.put("els", els);
        } catch (Throwable e) { cb.done(null); return; }
        screenshot(u -> { try { if (u != null) o.put("shot", u); } catch (Throwable ignored) { } cb.done(o.toString()); });
    }
    private static String cs(CharSequence c) { return c == null ? "" : c.toString().replace('\n', ' ').trim(); }
    /** returns the lowest edge (dp) seen */
    private int uiWalk(AccessibilityNodeInfo n, org.json.JSONArray out, float dn, int top, int sw, int depth, boolean inList) {
        if (n == null || depth > 40 || out.length() >= 900) return 0;
        if (!n.isVisibleToUser()) return 0;
        android.graphics.Rect b = new android.graphics.Rect(); n.getBoundsInScreen(b);
        if (b.width() < 2 || b.height() < 2) return 0;
        String cls = cs(n.getClassName()), t = n.isPassword() ? "" : cs(n.getText()), d = cs(n.getContentDescription()), hint = Build.VERSION.SDK_INT >= 26 ? cs(n.getHintText()) : "", role = "";
        try { android.os.Bundle ex = n.getExtras(); if (ex != null) role = cs(ex.getCharSequence("AccessibilityNodeInfo.roleDescription")).toLowerCase(); } catch (Throwable ignored) { }
        int x = Math.round(b.left / dn), y = Math.round((b.top - top) / dn), w = Math.round(b.width() / dn), h = Math.round(b.height() / dn), low = y + h;
        String k = null; boolean stop = false; org.json.JSONObject e = new org.json.JSONObject();
        try {
            AccessibilityNodeInfo.CollectionInfo ci = n.getCollectionInfo();
            String c = cls.toLowerCase();
            if (ci != null && ci.getColumnCount() >= 2 && !c.contains("recycler") && !c.contains("listview")) {   // a real table
                java.util.TreeMap<Integer, java.util.TreeMap<Integer, String>> M = new java.util.TreeMap<>(); java.util.TreeSet<Integer> hr = new java.util.TreeSet<>(); cells(n, M, hr, 0);
                org.json.JSONArray cols = new org.json.JSONArray(), rows = new org.json.JSONArray(); int got = 0;
                for (java.util.Map.Entry<Integer, java.util.TreeMap<Integer, String>> en : M.entrySet()) {
                    org.json.JSONArray rw = new org.json.JSONArray(); for (String v : en.getValue().values()) rw.put(v);
                    if (cols.length() == 0 && (hr.contains(en.getKey()) || en.getKey() == M.firstKey())) cols = rw; else if (got++ < 3) rows.put(rw);
                }
                k = "table"; e.put("cols", cols); e.put("rows", rows); e.put("n", Math.max(0, ci.getRowCount() - 1)); stop = true;
            } else if (c.contains("edittext") || c.contains("autocomplete") || role.contains("text field") || role.contains("search")) {
                k = (hint + " " + d + " " + c).toLowerCase().matches(".*(search|搜索|find|खोज).*") || role.contains("search") ? "search" : "input";
                e.put("p", hint); e.put("l", d.isEmpty() ? hint : d); if (!t.equals(hint)) e.put("t", t); stop = true;
            } else if (c.contains("spinner") || role.contains("combo") || role.contains("drop") || role.contains("popup") || role.contains("list box")) { k = "select"; e.put("t", t.isEmpty() ? d : t); e.put("l", d); stop = true; }
            else if (c.contains("switch") || c.contains("togglebutton")) { k = "toggle"; e.put("t", t.isEmpty() ? d : t); if (n.isChecked()) e.put("on", 1); stop = true; }
            else if (c.contains("radiobutton")) { k = "radio"; e.put("t", t.isEmpty() ? d : t); if (n.isChecked()) e.put("on", 1); stop = true; }
            else if (c.contains("checkbox") || (n.isCheckable() && !c.contains("tab"))) { k = "check"; e.put("t", t.isEmpty() ? d : t); if (n.isChecked()) e.put("on", 1); stop = true; }
            else if (c.contains("bottomnavigation") && n.isClickable() || role.equals("tab") && y > 0 && b.top > getResources().getDisplayMetrics().heightPixels - 110 * dn) { k = "tabbar"; java.util.ArrayList<String> p = new java.util.ArrayList<>(); collect(n, p, 0); e.put("t", p.isEmpty() ? d : p.get(0)); if (n.isSelected()) e.put("on", 1); stop = true; }
            else if (c.contains("tabview") || c.endsWith("tab") || role.equals("tab")) { k = "tab"; java.util.ArrayList<String> p = new java.util.ArrayList<>(); collect(n, p, 0); e.put("t", p.isEmpty() ? d : android.text.TextUtils.join(" ", p)); if (n.isSelected()) e.put("on", 1); stop = true; }
            else if (c.contains("navigationmenuitem") || role.contains("menu item")) { k = "nav"; java.util.ArrayList<String> p = new java.util.ArrayList<>(); collect(n, p, 0); e.put("t", p.isEmpty() ? d : p.get(0)); if (n.isChecked() || n.isSelected()) e.put("on", 1); stop = true; }
            else if (c.contains("recyclerview") || c.contains("listview") || c.contains("gridview")) {
                org.json.JSONArray it = new org.json.JSONArray(); for (int i = 0; i < n.getChildCount() && it.length() < 12; i++) { java.util.ArrayList<String> p = new java.util.ArrayList<>(); collect(n.getChild(i), p, 0); if (!p.isEmpty()) it.put(p.get(0)); }
                k = "list"; e.put("o", it); e.put("n", ci != null ? ci.getRowCount() : n.getChildCount());
                out.put(new org.json.JSONObject(e.toString()).put("k", k).put("x", x).put("y", y).put("w", w).put("h", h));
                for (int i = 0; i < n.getChildCount(); i++) low = Math.max(low, uiWalk(n.getChild(i), out, dn, top, sw, depth + 1, true));
                return low;
            }
            else if (c.contains("imagebutton") || ((c.contains("button") || role.contains("button")) && !c.contains("radio"))) { k = "button"; java.util.ArrayList<String> p = new java.util.ArrayList<>(); collect(n, p, 0); String bt = p.isEmpty() ? d : android.text.TextUtils.join(" ", p); e.put("t", bt); if (t.isEmpty() && !d.isEmpty()) e.put("ic", d.length() > 30 ? d.substring(0, 30) : d); stop = true; }
            else if (c.contains("image") || role.contains("image") || role.contains("graphic")) {
                if (w > 0.8 * sw / dn && h > 110) k = "banner"; else if (w < 48 && h < 48) k = "icon"; else k = "image";
                e.put("t", d); if ("icon".equals(k)) e.put("ic", d);
            }
            else if ((Build.VERSION.SDK_INT >= 28 && n.isHeading()) || role.contains("heading")) { k = "heading"; e.put("t", t.isEmpty() ? d : t); stop = !t.isEmpty(); }
            else if (inList && n.isClickable() && depth > 0 && n.getParent() != null && cs(n.getParent().getClassName()).toLowerCase().matches(".*(recycler|listview|gridview).*")) {
                java.util.ArrayList<String> p = new java.util.ArrayList<>(); collect(n, p, 0); if (!p.isEmpty()) { k = "item"; e.put("t", p.get(0)); if (p.size() > 1) e.put("l", android.text.TextUtils.join(" · ", p.subList(1, Math.min(4, p.size())))); stop = true; }
            }
            else if (n.isClickable() && n.getChildCount() > 0 && t.isEmpty()) {   // a tappable tile / card / row: one button with its words
                java.util.ArrayList<String> p = new java.util.ArrayList<>(); collect(n, p, 0); if (!p.isEmpty() && p.size() <= 4) { k = "button"; e.put("t", android.text.TextUtils.join(" ", p)); stop = true; }
            }
            else if (!t.isEmpty()) { k = (n.isClickable() && t.length() < 40) ? "link" : "text"; e.put("t", t.length() > 300 ? t.substring(0, 300) : t); }
            if (k != null) { e.put("k", k).put("x", x).put("y", y).put("w", w).put("h", h); out.put(e); }
        } catch (Throwable ignored) { }
        if (!stop) for (int i = 0; i < n.getChildCount(); i++) low = Math.max(low, uiWalk(n.getChild(i), out, dn, top, sw, depth + 1, inList));
        return low;
    }

    // ---------------- 🤖 Do it: the AI works this app for the person (tap, type, scroll, back), step by step, until the job is done.
    // It sees the screen's buttons / fields / lists, asks the BI server for the next 1-4 steps, does them, looks again (max 15 rounds).
    // Send / pay / order / delete … are asked first on screen; passwords, OTPs and card numbers are never typed. Tap the bubble to stop.
    static volatile boolean agentOn = false;
    private String agentCmd = "";
    private int agentRound = 0;
    private final java.util.ArrayList<String> agentLog = new java.util.ArrayList<>();
    private final java.util.ArrayList<AccessibilityNodeInfo> agentEls = new java.util.ArrayList<>();
    private static final java.util.regex.Pattern RISKY = java.util.regex.Pattern.compile("(?i)save|submit|send|pay|payment|buy|order|checkout|place|delete|remove|approve|reject|confirm|transfer|cancel|log ?out|sign ?out|post|share|call|book");
    private static final String API = "https://vivo-business-innovation-dashboard-22.netlify.app/api/auth";
    void startAgent(String cmd) {
        liveOff();
        agentCmd = cmd == null ? "" : cmd.trim(); if (agentCmd.isEmpty()) return; agentGuide = "";
        agentRound = 0; agentLog.clear(); agentOn = true; recording = false;
        agentBubble("🤖");
        android.widget.Toast.makeText(this, "🤖 Working on: " + agentCmd + " — tap the bubble to stop", android.widget.Toast.LENGTH_LONG).show();
        ui.postDelayed(this::agentNext, 900);
    }
    private void agentBubble(String t) {
        if (bubble == null) return;
        GradientDrawable g = new GradientDrawable(); g.setShape(GradientDrawable.OVAL); g.setColor(Color.parseColor("#16A34A"));
        bubble.setBackground(g); bubble.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15); bubble.setText(t);
    }
    void stopAgent(String why) {
        agentOn = false; hideAsk();
        if (!agentGuide.isEmpty()) { final String g = agentGuide; agentGuide = ""; ui.postDelayed(() -> showGuide(g), 600); }
        if (bubble != null) { GradientDrawable g = new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{Color.parseColor("#5B5BF7"), Color.parseColor("#A84BF5")}); g.setShape(GradientDrawable.OVAL); bubble.setBackground(g); bubble.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22); bubble.setText("✨"); }
        android.widget.Toast.makeText(this, why, android.widget.Toast.LENGTH_LONG).show();
    }
    private String nodeLabel(AccessibilityNodeInfo n) {
        CharSequence t = n.getText(), d = n.getContentDescription(); String l = t != null && t.length() > 0 ? t.toString() : d != null ? d.toString() : "";
        if (l.isEmpty() && Build.VERSION.SDK_INT >= 26 && n.getHintText() != null) l = n.getHintText().toString();
        if (l.isEmpty()) { StringBuilder sb = new StringBuilder(); childText(n, sb, 0); l = sb.toString(); }
        if (l.isEmpty() && n.getViewIdResourceName() != null) { String id = n.getViewIdResourceName(); l = id.substring(id.lastIndexOf('/') + 1).replace('_', ' '); }
        l = l.replaceAll("\\s+", " ").trim(); return l.length() > 70 ? l.substring(0, 70) : l;
    }
    private void childText(AccessibilityNodeInfo n, StringBuilder sb, int d) {
        if (n == null || d > 3 || sb.length() > 60) return;
        for (int i = 0; i < n.getChildCount(); i++) { AccessibilityNodeInfo c = n.getChild(i); if (c == null) continue; CharSequence t = c.getText() != null ? c.getText() : c.getContentDescription(); if (t != null && t.length() > 0) sb.append(sb.length() > 0 ? " " : "").append(t); else childText(c, sb, d + 1); }
    }
    private void collect(AccessibilityNodeInfo n, org.json.JSONArray out, int depth) throws org.json.JSONException {
        if (n == null || depth > 40 || out.length() >= 150) return;
        if (n.isVisibleToUser() && (n.isClickable() || n.isEditable() || n.isScrollable() || n.isCheckable() || n.isLongClickable())) {
            String k = n.isEditable() ? (n.isPassword() ? "password" : "textbox") : n.isCheckable() ? "checkbox" : n.isScrollable() && !n.isClickable() ? "list" : "button";
            String l = nodeLabel(n);
            if (!l.isEmpty() || n.isEditable() || n.isScrollable()) {
                agentEls.add(n);
                org.json.JSONObject o = new org.json.JSONObject().put("i", agentEls.size() - 1).put("k", k).put("l", l);
                if (n.isEditable() && !n.isPassword() && n.getText() != null) o.put("v", n.getText().toString().length() > 40 ? n.getText().toString().substring(0, 40) : n.getText().toString());
                if (n.isChecked()) o.put("x", "checked"); else if (n.isSelected()) o.put("x", "selected"); else if (!n.isEnabled()) o.put("x", "disabled");
                out.put(o);
            }
        }
        for (int i = 0; i < n.getChildCount(); i++) collect(n.getChild(i), out, depth + 1);
    }
    private void agentNext() {
        if (!agentOn) return;
        if (++agentRound > 15) { stopAgent("🤖 Stopped after 15 rounds — tell me the next part"); return; }
        agentBubble("🤖" + agentRound);
        agentEls.clear();
        final org.json.JSONArray els = new org.json.JSONArray();
        String text = "", pkg = fgPkg == null ? "" : fgPkg;
        try { for (AccessibilityNodeInfo r : appRoots()) { try { r.refresh(); } catch (Throwable ignored) { } collect(r, els, 0); } } catch (Throwable ignored) { }
        try { StringBuilder sb = new StringBuilder(); for (AccessibilityNodeInfo r : appRoots()) walk(r, sb, 0); text = sb.toString(); } catch (Throwable ignored) { }
        appLabel();
        final String fText = text.length() > 4000 ? text.substring(0, 4000) : text, fPkg = pkg, fApp = lastApp;
        new Thread(() -> {
            org.json.JSONObject res = null;
            try {
                android.content.SharedPreferences a = getSharedPreferences("auth", MODE_PRIVATE);
                org.json.JSONObject body = new org.json.JSONObject().put("action", "vai-act").put("app", BuildConfig.STATE_APP ? "state" : "admin").put("username", a.getString("session_user", "")).put("token", a.getString("session_token", ""))
                        .put("cmd", agentCmd).put("round", agentRound).put("phone", 1).put("els", els).put("done", new org.json.JSONArray(agentLog))
                        .put("page", new org.json.JSONObject().put("title", fApp).put("text", fText).put("app", new org.json.JSONObject().put("name", fApp).put("pkg", fPkg)));
                java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(API).openConnection();
                c.setRequestMethod("POST"); c.setDoOutput(true); c.setConnectTimeout(15000); c.setReadTimeout(30000);
                c.setRequestProperty("content-type", "application/json"); c.setRequestProperty("x-bi-app", "1");
                c.getOutputStream().write(body.toString().getBytes("UTF-8"));
                java.io.InputStream in = c.getResponseCode() < 400 ? c.getInputStream() : c.getErrorStream();
                java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream(); byte[] buf = new byte[8192]; int n; while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
                res = new org.json.JSONObject(bo.toString("UTF-8"));
            } catch (Throwable t) { res = null; }
            final org.json.JSONObject R = res;
            ui.post(() -> agentDo(R));
        }).start();
    }
    private void agentDo(org.json.JSONObject r) {
        if (!agentOn) return;
        if (r != null && !r.optString("guide").isEmpty()) agentGuide = r.optString("guide");
        if (r == null) { stopAgent("🤖 No connection to the BI server"); return; }
        if (!r.optBoolean("ok")) { stopAgent("🤖 " + r.optString("error", "Couldn't plan that")); return; }
        org.json.JSONArray st = r.optJSONArray("steps"); final String say = r.optString("say", ""); final boolean done = r.optBoolean("done", false);
        if (st == null || st.length() == 0) { stopAgent("🤖 " + (say.isEmpty() ? "Done" : say)); return; }
        if (!say.isEmpty()) android.widget.Toast.makeText(this, "🤖 " + say, android.widget.Toast.LENGTH_SHORT).show();
        runSteps(st, 0, done, say);
    }
    private void runSteps(org.json.JSONArray st, int k, boolean done, String say) {
        if (!agentOn) return;
        if (k >= st.length()) { if (done) stopAgent("🤖 " + (say.isEmpty() ? "Done" : say) + " ✅"); else ui.postDelayed(this::agentNext, 1200); return; }
        org.json.JSONObject s = st.optJSONObject(k); if (s == null) { runSteps(st, k + 1, done, say); return; }
        String d = s.optString("do"); int i = s.optInt("i", -1);
        AccessibilityNodeInfo n = i >= 0 && i < agentEls.size() ? agentEls.get(i) : null;
        String lab = n != null ? nodeLabel(n) : "";
        Runnable go = () -> { String res = doOne(d, n, s); agentLog.add(d + (i >= 0 ? " [" + i + "] " + lab : "") + ": " + res); ui.postDelayed(() -> runSteps(st, k + 1, done, say), "wait".equals(d) ? Math.min(4000, Math.max(300, s.optInt("n", 1000))) : 900); };
        if ("click".equals(d) && n != null && RISKY.matcher(lab).find()) askFirst("Tap “" + lab + "”?", go, () -> { agentLog.add("skipped “" + lab + "” (you said no)"); runSteps(st, k + 1, done, say); });
        else go.run();
    }
    private String doOne(String d, AccessibilityNodeInfo n, org.json.JSONObject s) {
        try {
            if ("back".equals(d)) { performGlobalAction(GLOBAL_ACTION_BACK); return "back"; }
            if ("wait".equals(d)) return "waited";
            if ("scroll".equals(d)) {
                AccessibilityNodeInfo sc = n != null && n.isScrollable() ? n : null; if (sc == null) for (AccessibilityNodeInfo r : appRoots()) sc = biggestScroller(r, sc);
                boolean up = "up".equals(s.optString("dir"));
                boolean ok = sc != null && sc.performAction(up ? AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD : AccessibilityNodeInfo.ACTION_SCROLL_FORWARD);
                if (!ok && !up) swipeUp(); return "scrolled " + (up ? "up" : "down");
            }
            if (n == null) return "element not found";
            if ("type".equals(d) || "select".equals(d)) {
                String lab = nodeLabel(n) + " " + (n.getViewIdResourceName() == null ? "" : n.getViewIdResourceName());
                if (n.isPassword() || lab.toLowerCase().matches(".*(otp|pin|password|cvv|card|aadhaar|upi).*")) return "skipped — type passwords / OTP / PIN yourself";
                if ("select".equals(d)) { tapNode(n); return "opened “" + nodeLabel(n) + "”"; }
                Bundle b = new Bundle(); b.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, s.optString("text"));
                n.performAction(AccessibilityNodeInfo.ACTION_FOCUS); boolean ok = n.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, b);
                if (ok && s.optBoolean("enter") && Build.VERSION.SDK_INT >= 30) n.performAction(android.R.id.accessibilityActionImeEnter);
                return ok ? "typed “" + s.optString("text") + "”" : "couldn't type there";
            }
            if ("key".equals(d)) { if (Build.VERSION.SDK_INT >= 30) n.performAction(android.R.id.accessibilityActionImeEnter); return "pressed Enter"; }
            if ("click".equals(d)) return tapNode(n) ? "tapped “" + nodeLabel(n) + "”" : "couldn't tap";
            return "not possible on the phone (" + d + ")";
        } catch (Throwable t) { return "failed"; }
    }
    private boolean tapNode(AccessibilityNodeInfo n) {
        AccessibilityNodeInfo c = n; for (int i = 0; i < 5 && c != null && !c.isClickable(); i++) c = c.getParent();
        if (c != null && c.performAction(AccessibilityNodeInfo.ACTION_CLICK)) return true;
        android.graphics.Rect r = new android.graphics.Rect(); n.getBoundsInScreen(r); if (r.isEmpty()) return false;
        android.graphics.Path p = new android.graphics.Path(); p.moveTo(r.exactCenterX(), r.exactCenterY());
        try { return dispatchGesture(new android.accessibilityservice.GestureDescription.Builder().addStroke(new android.accessibilityservice.GestureDescription.StrokeDescription(p, 0, 60)).build(), null, null); } catch (Throwable t) { return false; }
    }
    private android.widget.LinearLayout askBox;
    private void hideAsk() { if (askBox != null && wm != null) { try { wm.removeView(askBox); } catch (Throwable ignored) { } } askBox = null; }
    /** a small card on top of the app: ✅ Yes / ⏭ Skip / ⏹ Stop — the person decides each risky tap */
    private void askFirst(String q, Runnable yes, Runnable skip) {
        hideAsk();
        android.widget.LinearLayout box = new android.widget.LinearLayout(this); box.setOrientation(android.widget.LinearLayout.VERTICAL); box.setPadding(dp(14), dp(12), dp(14), dp(12));
        GradientDrawable bg = new GradientDrawable(); bg.setColor(Color.WHITE); bg.setCornerRadius(dp(16)); bg.setStroke(dp(2), Color.parseColor("#16A34A")); box.setBackground(bg); box.setElevation(dp(10));
        TextView t = new TextView(this); t.setText("🤖 " + q); t.setTextColor(Color.parseColor("#151833")); t.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15); box.addView(t);
        android.widget.LinearLayout row = new android.widget.LinearLayout(this); row.setPadding(0, dp(8), 0, 0);
        String[][] B = {{"✅ Yes", "#16A34A"}, {"⏭ Skip", "#4B3FD1"}, {"⏹ Stop", "#DC2626"}};
        for (int i = 0; i < 3; i++) {
            TextView b = new TextView(this); b.setText(B[i][0]); b.setTextColor(Color.WHITE); b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14); b.setPadding(dp(14), dp(8), dp(14), dp(8));
            GradientDrawable g = new GradientDrawable(); g.setColor(Color.parseColor(B[i][1])); g.setCornerRadius(dp(99)); b.setBackground(g);
            android.widget.LinearLayout.LayoutParams l = new android.widget.LinearLayout.LayoutParams(-2, -2); l.setMarginEnd(dp(8)); b.setLayoutParams(l);
            final int which = i; b.setOnClickListener(v -> { hideAsk(); if (which == 0) yes.run(); else if (which == 1) skip.run(); else stopAgent("⏹ Stopped"); });
            row.addView(b);
        }
        box.addView(row);
        WindowManager.LayoutParams p = new WindowManager.LayoutParams(-1, -2, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE, PixelFormat.TRANSLUCENT);
        p.gravity = Gravity.BOTTOM; p.y = dp(90); p.x = 0; p.horizontalMargin = 0.03f;
        try { wm.addView(box, p); askBox = box; } catch (Throwable e) { skip.run(); }
    }

    /** Types the text into the chat app's message box (focused box first, else the last editable box on the screen). Never sends. */
    boolean putReply(String text) {
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return false;
        AccessibilityNodeInfo box = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT);
        if (box == null || !box.isEditable()) box = lastEditable(root, null);
        if (box == null) return false;
        Bundle b = new Bundle();
        b.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text);
        box.performAction(AccessibilityNodeInfo.ACTION_FOCUS);
        return box.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, b);
    }
    private AccessibilityNodeInfo lastEditable(AccessibilityNodeInfo n, AccessibilityNodeInfo found) {
        if (n == null) return found;
        if (n.isEditable() && !n.isPassword() && n.isVisibleToUser()) found = n;
        for (int i = 0; i < n.getChildCount(); i++) found = lastEditable(n.getChild(i), found);
        return found;
    }
}
