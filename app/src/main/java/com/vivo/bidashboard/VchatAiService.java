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
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final HashMap<String, Boolean> isChat = new HashMap<>();
    private String fgPkg = "";

    @Override protected void onServiceConnected() { instance = this; wm = (WindowManager) getSystemService(WINDOW_SERVICE); }
    @Override public void onDestroy() { hide(); instance = null; super.onDestroy(); }
    @Override public void onInterrupt() { }

    /** vChat (and any app whose name says vChat), but never this app or the phone's launcher / system UI. */
    private boolean chatApp(String pkg) {
        if (pkg == null || pkg.isEmpty() || pkg.startsWith(getPackageName()) || pkg.equals("com.android.systemui")) return false;
        Boolean c = isChat.get(pkg);
        if (c != null) return c;
        boolean r = pkg.toLowerCase().contains("vchat");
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
        ui.removeCallbacks(check);
        ui.postDelayed(check, 250);
        if (recording) { ui.removeCallbacks(recStep); ui.postDelayed(recStep, System.currentTimeMillis() - lastRecAt > 3000 ? 300 : 1100); }   // the screen changed: read it once it settles
    }
    // ---------------- ⏺ reading several screens: every screen you open or scroll to is read until you tap the bubble again
    static boolean recording = false;
    private long lastShotAt = 0;
    private final Runnable recStep = this::recCapture;
    void startRecording() {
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
        if (chatApp(pkg)) { miss = 0; show(); return; }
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
                        else if (recording) stopRecording();
                        else if (System.currentTimeMillis() - downAt > 600) startRecording();   // long-press: start reading several screens
                        else open();
                        return true;
                }
                return false;
            }
        });
        try { wm.addView(bubble, lp); } catch (Throwable t) { bubble = null; }
        if (recording) recBubble();
    }

    private void hide() {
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
        Intent i = new Intent(this, VchatAiActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP).putExtra("from", "bubble").putExtra("more", more);
        startActivity(i);
    }
    private void open() {
        lastText = ""; lastShots.clear(); lastPages = 1; seenLines.clear();
        appLabel();
        if (bubble != null) bubble.setVisibility(View.INVISIBLE);   // keep the bubble out of the screenshot
        ui.postDelayed(() -> captureNow(() -> { if (bubble != null) bubble.setVisibility(View.VISIBLE); openSheet(false); }), 150);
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
            }), 900);
        };
        ui.postDelayed(step[0], 600);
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
