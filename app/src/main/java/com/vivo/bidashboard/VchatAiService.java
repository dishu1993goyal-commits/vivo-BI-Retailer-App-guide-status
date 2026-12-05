package com.vivo.bidashboard;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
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
 * ✨ AI bubble for vChat. Shows a small floating ✨ button while vChat is on screen. Tapping it reads the text that is on the
 * screen at that moment (only then, and never password fields) and opens the BI AI sheet. "Put in reply box" types the AI's reply
 * into vChat's message box — the person checks it and presses Send themselves; this service never sends anything.
 */
public class VchatAiService extends AccessibilityService {
    static VchatAiService instance;
    static String lastText = "", lastApp = "";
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
        boolean extra = getSharedPreferences("vchat_ai", MODE_PRIVATE).getBoolean("all_apps", false) && !pkg.contains("launcher") && !pkg.contains("inputmethod");
        isChat.put(pkg, r || extra);
        return r || extra;
    }

    @Override public void onAccessibilityEvent(AccessibilityEvent e) {
        if (e == null || e.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED || e.getPackageName() == null) return;
        String pkg = e.getPackageName().toString();
        if (pkg.equals("com.android.systemui") || pkg.contains("inputmethod") || pkg.contains("keyboard")) return;   // shade / keyboard: keep as is
        fgPkg = pkg;
        if (chatApp(pkg)) show(); else hide();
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
            float sy, oy; boolean moved;
            @Override public boolean onTouch(View v, MotionEvent ev) {
                switch (ev.getAction()) {
                    case MotionEvent.ACTION_DOWN: sy = ev.getRawY(); oy = lp.y; moved = false; return true;
                    case MotionEvent.ACTION_MOVE:
                        if (Math.abs(ev.getRawY() - sy) > dp(6)) moved = true;
                        if (moved) { lp.y = Math.max(0, (int) (oy + ev.getRawY() - sy)); try { wm.updateViewLayout(bubble, lp); } catch (Throwable ignored) { } }
                        return true;
                    case MotionEvent.ACTION_UP:
                        if (moved) getSharedPreferences("vchat_ai", MODE_PRIVATE).edit().putInt("y", lp.y).apply();
                        else open();
                        return true;
                }
                return false;
            }
        });
        try { wm.addView(bubble, lp); } catch (Throwable t) { bubble = null; }
    }

    private void hide() {
        if (bubble != null && wm != null) { try { wm.removeView(bubble); } catch (Throwable ignored) { } }
        bubble = null;
    }

    /** Text on the screen right now, in reading order; password fields are skipped. */
    private String screenText() {
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return "";
        StringBuilder sb = new StringBuilder();
        walk(root, sb, 0);
        String s = sb.toString();
        return s.length() > 15000 ? s.substring(s.length() - 15000) : s;   // keep the latest part of a long chat
    }
    private String lastLine = "";
    private void walk(AccessibilityNodeInfo n, StringBuilder sb, int depth) {
        if (n == null || depth > 60) return;
        if (!n.isPassword() && n.isVisibleToUser()) {
            CharSequence t = n.getText();
            if (t == null || t.length() == 0) t = n.getContentDescription();
            if (t != null) {
                String line = t.toString().trim();
                if (!line.isEmpty() && !line.equals(lastLine) && line.length() < 4000) { sb.append(line).append('\n'); lastLine = line; }
            }
        }
        for (int i = 0; i < n.getChildCount(); i++) { AccessibilityNodeInfo c = n.getChild(i); walk(c, sb, depth + 1); }
    }

    private void open() {
        lastLine = "";
        lastText = screenText();
        lastApp = fgPkg;
        try {
            PackageManager pm = getPackageManager();
            lastApp = String.valueOf(pm.getApplicationLabel(pm.getApplicationInfo(fgPkg, 0)));
        } catch (Throwable ignored) { }
        Intent i = new Intent(this, VchatAiActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP).putExtra("from", "bubble");
        startActivity(i);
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
