package com.vivo.bidashboard;

import android.accessibilityservice.AccessibilityService;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.Point;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Parcelable;
import android.text.TextPaint;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;

/**
 * 🀄 English on the screen (Mandarin Bridge). While it is on, the Chinese words of the app in front are covered with their English, in place,
 * and follow the screen as it changes. It sees what the ✨ bubble sees — text the app shows; never password boxes and never what is being
 * typed. Words BI doesn't know yet go to the BI server for translation. Taps go straight through to the app underneath; nothing is pressed,
 * typed or changed. ❓ makes the next tap explain a word instead of pressing it.
 */
final class LiveEnglish {
    private final VchatAiService s;
    private final WindowManager wm;
    private final Handler ui, bg;
    private final HandlerThread th;
    private final LiveFit.Words words = new LiveFit.Words();
    private final HashMap<String, Long> wait = new HashMap<>();   // asked for, or failed: not again before this time
    private Lens lens;
    private WindowManager.LayoutParams lp;
    private LinearLayout menu, card;
    private boolean paused, loaded, warned;
    boolean on, raw, explain;
    private volatile int gen = 0;
    private final java.util.concurrent.atomic.AtomicInteger asking = new java.util.concurrent.atomic.AtomicInteger();
    private volatile boolean retint, busy;   // busy: a screen is being worked on, let it finish first
    private volatile long firstAt = 0, shotAt = 0, busyAt = 0;
    private volatile String sig = "";   // what is on show now: words + places
    private volatile List<LiveFit.Item> cur = new ArrayList<>();
    private volatile Read curR;
    private volatile int curGen = 0, defBg = 0xFFF7F7FA, defFg = 0xFF1A1D36;

    LiveEnglish(VchatAiService s, WindowManager wm, Handler ui) { this.s = s; this.wm = wm; this.ui = ui; th = new HandlerThread("live-en"); th.start(); bg = new Handler(th.getLooper()); }
    private int dp(float v) { return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, s.getResources().getDisplayMetrics())); }
    private void toast(String t) { ui.post(() -> Toast.makeText(s, t, Toast.LENGTH_LONG).show()); }

    // ------------------------------------------------------------ on / off
    void start() {
        if (on) { hideMenu(); raw(false); return; }
        on = true; raw = false; explain = false; paused = false; warned = false; sig = ""; if (!loaded) { loaded = true; bg.post(this::load); }
        try {
            lens = new Lens(); lp = new WindowManager.LayoutParams(-1, -1, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED, PixelFormat.TRANSLUCENT);
            lp.gravity = Gravity.TOP | Gravity.START; if (Build.VERSION.SDK_INT >= 28) lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES; if (Build.VERSION.SDK_INT >= 30) lp.setFitInsetsTypes(0);
            lens.setVisibility(View.INVISIBLE); wm.addView(lens, lp);
        } catch (Throwable t) { lens = null; on = false; toast("English on the screen couldn't start on this phone"); return; }
        s.liveBubble(); later(80); toast("🀄 English on the screen is on. Tap the EN bubble for ❓ explain, the original, War Room, or to switch it off.");
    }
    void stop() {
        on = false; explain = false; raw = false; gen++; ui.removeCallbacks(go); hideMenu(); hideCard(); if (lens != null) { try { wm.removeView(lens); } catch (Throwable ignored) { } } lens = null; cur = new ArrayList<>(); sig = ""; s.liveBubble(); bg.post(this::save);
    }
    void destroy() { if (on) stop(); th.quitSafely(); }
    /** another app is in front: nothing may stay on top of it */
    void pause() { if (!on || paused) return; paused = true; gen++; ui.removeCallbacks(go); explain(false); hideMenu(); hideCard(); blank(); }
    void resume() { if (!on || !paused) return; paused = false; sig = ""; later(150); }
    void raw(boolean v) { if (!on) return; raw = v; if (v) { gen++; explain(false); blank(); } else { sig = ""; later(40); } s.liveBubble(); }
    private void blank() { gen++; busy = false; if (lens != null) lens.setVisibility(View.INVISIBLE); sig = ""; }   // what is being worked on no longer fits the screen

    void event(int type) {
        if (!on || paused || raw || explain) return;
        if (type == AccessibilityEvent.TYPE_VIEW_SCROLLED || type == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) blank();   // the words moved: take the English away until it is still
        later(type == AccessibilityEvent.TYPE_VIEW_SCROLLED ? 230 : 300);
    }
    private final Runnable go = this::look;
    private void look() {
        if (on && busy && System.currentTimeMillis() - busyAt < 1800) { ui.removeCallbacks(go); ui.postDelayed(go, 180); return; }
        firstAt = 0; if (!on || paused || raw || explain) return; final int g = ++gen; busy = true; busyAt = System.currentTimeMillis(); bg.post(() -> { try { scan(g); } catch (Throwable e) { busy = false; } });
    }
    private void later(long ms) { long n = System.currentTimeMillis(); if (firstAt == 0) firstAt = n; ui.removeCallbacks(go); ui.postDelayed(go, n - firstAt > 1200 ? 10 : ms); }   // a page that never rests is read anyway

    // ------------------------------------------------------------ reading the screen
    private Point size() { Point p = new Point(); if (Build.VERSION.SDK_INT >= 30) { Rect r = wm.getCurrentWindowMetrics().getBounds(); p.set(r.width(), r.height()); } else wm.getDefaultDisplay().getRealSize(p); return p; }
    private static final class Read { final List<LiveFit.Item> L = new ArrayList<>(); final List<LiveFit.Box> O = new ArrayList<>(), I = new ArrayList<>(); final List<Rect> above = new ArrayList<>(); Rect screen; long until; }
    private Read read() {
        Read R = new Read(); Point z = size(); R.screen = new Rect(0, 0, z.x, z.y); R.until = System.currentTimeMillis() + 1100; boolean any = false;
        List<AccessibilityWindowInfo> ws = null; try { ws = s.getWindows(); } catch (Throwable ignored) { }
        if (ws != null) for (AccessibilityWindowInfo w : ws) {   // top window first
            Rect b = new Rect(); w.getBoundsInScreen(b); int t = w.getType();
            if (t == AccessibilityWindowInfo.TYPE_INPUT_METHOD) { R.above.add(b); continue; }
            if (t == AccessibilityWindowInfo.TYPE_SYSTEM) { if (b.height() < z.y * 0.4f || w.isActive()) R.above.add(b); continue; }
            if (t != AccessibilityWindowInfo.TYPE_APPLICATION) continue;
            AccessibilityNodeInfo r = w.getRoot(); if (r == null) continue; any = true;
            if (!s.getPackageName().contentEquals(r.getPackageName() == null ? "" : r.getPackageName())) walk(r, R, null, false, new Rect[0], new Rect[0], 0);
            R.above.add(b);
        }
        if (!any) { AccessibilityNodeInfo r = s.getRootInActiveWindow(); if (r != null) walk(r, R, null, false, new Rect[0], new Rect[0], 0); }
        for (LiveFit.Item it : R.L) if (!it.center && it.lines == 1) {   // a label right under its icon, or a title in the middle of the screen, stays in the middle
            if (Math.abs(it.box.cx() - z.x / 2f) < 4 && it.box.w() < z.x * 0.8f) it.center = true; else for (LiveFit.Box i : R.I) if (i.w() < z.x * 0.3f && i.b <= it.box.t + it.px * 0.4f && it.box.t - i.b < it.px * 1.6f && Math.abs(i.cx() - it.box.cx()) < Math.max(4, i.w() * 0.06f)) { it.center = true; break; }
        }
        return R;
    }
    /** clip / button: the button or row the words sit in · solo: boxes around them that hold nothing else (chat bubbles, custom buttons), outermost first */
    private void walk(AccessibilityNodeInfo n, Read R, Rect clip, boolean button, Rect[] solo, Rect[] up, int depth) {
        if (n == null || depth > 90 || R.L.size() > 350 || !n.isVisibleToUser()) return; int W = R.screen.width(), H = R.screen.height(), kids = n.getChildCount();
        Rect b = new Rect(); n.getBoundsInScreen(b); if (!b.intersect(R.screen) || b.width() < 3 || b.height() < 3) { if (kids == 0) return; b = new Rect(); }
        String cls = String.valueOf(n.getClassName()); boolean img = cls.contains("Image"), btn = cls.endsWith("Button") && !img;
        if (!b.isEmpty() && (n.isClickable() || n.isLongClickable() || btn) && b.height() < H * 0.4f) { clip = b; button = btn || (n.isClickable() && small(b, W)); }
        Rect[] in = solo; if (kids != 1) in = new Rect[0]; else if (!b.isEmpty() && b.height() < H * 0.4f) { in = Arrays.copyOf(solo, solo.length + 1); in[solo.length] = b; }
        Rect[] u = up; if (kids > 0 && !b.isEmpty()) { int k = Math.min(3, up.length); u = new Rect[k + 1]; System.arraycopy(up, 0, u, 1, k); u[0] = b; }   // the boxes around, nearest first
        int before = R.L.size(); for (int i = 0; i < kids; i++) walk(n.getChild(i), R, clip, button, in, u, depth + 1);
        if (b.isEmpty() || n.isPassword()) return;
        CharSequence t = n.getText(); boolean desc = false; if (t == null || t.toString().trim().isEmpty()) { t = n.getContentDescription(); desc = true; }
        boolean typed = n.isEditable() && !(Build.VERSION.SDK_INT >= 26 && n.isShowingHintText()), leaf = kids == 0;
        if (LiveFit.zh(t) && !typed && !img && !(desc && !leaf) && R.L.size() == before) {   // the words themselves, not the container that repeats them
            if (desc && b.width() <= dp(60) && b.height() >= dp(30) && Math.abs(b.width() - b.height()) < 0.35f * Math.max(b.width(), b.height())) return;   // an icon that only has a name: leave the icon
            String z = t.toString().replace("\uFFFC", ""); if (z.length() > 1500) z = z.substring(0, 1500); LiveFit.Item it = new LiveFit.Item(); it.z = z; it.key = LiveFit.key(z); boolean exact = !desc && chars(n, t.toString(), it, b, R.until);
            if (!exact) { it.box = box(b); it.px = LiveFit.guess(z, b.width(), b.height(), dp(18)); it.lines = LiveFit.linesAt(z, b.width(), it.px); }
            Rect c = clip != null && clip.contains(Math.round(it.box.cx()), Math.round(it.box.cy())) ? clip : null; for (int k = solo.length - 1; k >= 0; k--) if (solo[k].width() > it.box.w() + it.px * 0.5f) { if (c == null || solo[k].width() <= c.width()) { c = solo[k]; button = small(c, W); } break; }
            if (c != null && c != clip && c.height() < dp(25)) c = null;   // a small badge may grow with its words
            it.clip = c == null ? null : box(c); it.button = button && c != null; it.center = !exact ? it.button : centred(it.box, box(b), false) || (c != null && centred(it.box, it.clip, it.button));
            if (exact && !it.center) for (Rect q : up) if (q.width() > it.box.w() * 1.08f + 4) { it.center = q.width() < W * 0.45f && centred(it.box, box(q), true); break; }   // a label in the middle of its tile
            if (it.box.w() >= 6 && it.box.h() >= 6 && !under(it.box, R.above)) R.L.add(it);
        } else if (leaf && (img || cls.contains("Check") || cls.contains("Switch") || cls.contains("Radio") || n.isEditable() || (t != null && t.toString().trim().length() > 0)) && b.width() * (long) b.height() < W * (long) H / 4) { R.O.add(box(b)); if (img) R.I.add(box(b)); }
    }
    private boolean small(Rect b, int W) { return b.height() < dp(64) && b.width() < W * 0.62f; }
    private static LiveFit.Box box(Rect r) { return new LiveFit.Box(r.left, r.top, r.right, r.bottom); }
    private static boolean centred(LiveFit.Box a, LiveFit.Box o, boolean full) { return (full || a.w() < o.w() * 0.88f) && Math.abs(a.cx() - o.cx()) < Math.max(3, o.w() * 0.015f); }   // full: the words of a button may fill it
    private static boolean under(LiveFit.Box b, List<Rect> above) { for (Rect r : above) if (r.contains(Math.round(b.cx()), Math.round(b.cy()))) return true; return false; }
    /** where the letters really are: Android tells the place of every character (Android 8+, also inside web pages) */
    private boolean chars(AccessibilityNodeInfo n, String z, LiveFit.Item it, Rect vis, long until) {
        if (Build.VERSION.SDK_INT < 26 || System.currentTimeMillis() > until) return false;
        try {
            List<String> has = n.getAvailableExtraData(); String K = AccessibilityNodeInfo.EXTRA_DATA_TEXT_CHARACTER_LOCATION_KEY; if (has == null || !has.contains(K)) return false; int len = Math.min(z.length(), 600);
            Bundle a = new Bundle(); a.putInt(AccessibilityNodeInfo.EXTRA_DATA_TEXT_CHARACTER_LOCATION_ARG_START_INDEX, 0); a.putInt(AccessibilityNodeInfo.EXTRA_DATA_TEXT_CHARACTER_LOCATION_ARG_LENGTH, len); if (!n.refreshWithExtraData(K, a)) return false;
            Parcelable[] p = n.getExtras().getParcelableArray(K); if (p == null || p.length == 0) return false; float l = 1e9f, t = 1e9f, r = -1, b = -1; int c = 0; List<Float> tops = new ArrayList<>(), ws = new ArrayList<>();
            for (int i = 0; i < p.length && i < len; i++) { if (!(p[i] instanceof RectF)) continue; RectF q = (RectF) p[i]; if (q.width() < 1 || q.height() < 4 || Character.isWhitespace(z.charAt(i))) continue; c++; l = Math.min(l, q.left); r = Math.max(r, q.right); t = Math.min(t, q.top); b = Math.max(b, q.bottom); if (LiveFit.zh(z.substring(i, i + 1))) ws.add(q.width()); boolean seen = false; for (float y : tops) if (Math.abs(y - q.top) < q.height() * 0.4f) { seen = true; break; } if (!seen) tops.add(q.top); }
            if (c == 0 || ws.isEmpty()) return false; java.util.Collections.sort(ws); it.px = ws.get(ws.size() / 2); it.lines = tops.size(); if (it.px < 8 || it.px > 200) return false;
            if (it.lines == 1 && b - t > it.px * 1.36f) { float m = (t + b) / 2; t = m - it.px * 0.68f; b = m + it.px * 0.68f; }
            l = Math.max(l, vis.left); t = Math.max(t, vis.top); r = Math.min(r, vis.right); b = Math.min(b, vis.bottom); if (r - l < 6 || b - t < it.px * 0.6f) return false; it.box = new LiveFit.Box(l, t, r, b); return true;
        } catch (Throwable e) { return false; }
    }

    // ------------------------------------------------------------ screen → words → picture → draw
    private void scan(int g) {
        Read R = read(); if (g != gen) return; List<LiveFit.Item> L = R.L; StringBuilder sb = new StringBuilder(); for (LiveFit.Item it : L) sb.append(it.sig()).append('\n'); String now = sb.toString();
        if (now.equals(sig) && !retint && allHave(cur)) { curGen = g; busy = false; return; } final List<String> miss = new ArrayList<>(); boolean colours = Build.VERSION.SDK_INT >= 30; HashMap<String, LiveFit.Item> old = new HashMap<>(); for (LiveFit.Item it : cur) if (it.tinted) old.put(it.sig(), it);
        boolean need = retint; for (LiveFit.Item it : L) { it.bg = defBg; it.fg = defFg; fillWord(it, miss); LiveFit.Item o = old.get(it.sig()); if (o == null) for (LiveFit.Item q : old.values()) if (Math.abs(q.box.l - it.box.l) < 6 && Math.abs(q.box.t - it.box.t) < 6) { o = q; break; } if (o != null && !retint) { it.bg = o.bg; it.fg = o.fg; it.tinted = true; } else need = true; }
        if (L.isEmpty()) { ui.post(() -> { if (g == gen && lens != null) { cur = L; curR = R; curGen = g; sig = now; busy = false; lens.set(L); lens.setVisibility(View.INVISIBLE); } }); return; }
        long since = System.currentTimeMillis() - shotAt; if (need && colours && since < 1050 && !retint) { retint = true; ui.postDelayed(go, 1080 - since); need = false; }   // the phone gives one picture a second: colours follow
        if (need && colours) { retint = false; shoot(g, L, R, now); } else show(g, L, R, now); if (!miss.isEmpty()) ask(miss, L);
    }
    private boolean allHave(List<LiveFit.Item> L) { long n = System.currentTimeMillis(); synchronized (wait) { for (LiveFit.Item it : L) if (it.e.isEmpty()) { Long w = wait.get(it.key); if (w == null || w < n) return false; } } return true; }
    private void fillWord(LiveFit.Item it, List<String> miss) { String[] v = words.get(it.key); if (v != null) it.e = LiveFit.shown(it.z, it.key, v[0]); else if (miss != null && !miss.contains(it.key)) miss.add(it.key); }
    private void show(int g, List<LiveFit.Item> L, Read R, String now) {
        for (LiveFit.Item it : L) if (it.e.isEmpty()) fillWord(it, null);   // words that arrived while the picture was taken
        TextPaint tp = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG); LiveFit.fit(L, R.O, R.screen.width(), R.screen.height(), TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, 8, s.getResources().getDisplayMetrics()), (x, px) -> { tp.setTextSize(px); return tp.measureText(x); });
        ui.post(() -> { if (g != gen) return; busy = false; if (lens == null || !on || raw || paused) return; cur = L; curR = R; curGen = g; sig = now; lens.set(L); lens.setVisibility(View.VISIBLE); s.liveBubble(); });
    }
    /** one picture of the screen (without our own English on it) for the background and letter colours; protected screens keep the plain look */
    private void shoot(int g, List<LiveFit.Item> L, Read R, String now) {
        ui.post(() -> {
            boolean was = lens != null && lens.getVisibility() == View.VISIBLE; if (was) lens.setVisibility(View.INVISIBLE);
            ui.postDelayed(() -> {
                if (g != gen || !on) return; shotAt = System.currentTimeMillis();
                try {
                    s.takeScreenshot(android.view.Display.DEFAULT_DISPLAY, bg::post, new AccessibilityService.TakeScreenshotCallback() {
                        @Override public void onSuccess(AccessibilityService.ScreenshotResult r) {
                            try {
                                Bitmap hb = Bitmap.wrapHardwareBuffer(r.getHardwareBuffer(), r.getColorSpace()), b = hb == null ? null : hb.copy(Bitmap.Config.ARGB_8888, false); r.getHardwareBuffer().close();
                                if (b != null) { LiveFit.Pix p = new LiveFit.Pix() { public int w() { return b.getWidth(); } public int h() { return b.getHeight(); } public int at(int x, int y) { return b.getPixel(Math.max(0, Math.min(b.getWidth() - 1, x)), Math.max(0, Math.min(b.getHeight() - 1, y))); } }; if (!LiveFit.black(p)) { for (LiveFit.Item it : L) LiveFit.tint(p, it); common(L); } else plain(L); b.recycle(); }
                            } catch (Throwable ignored) { }
                            if (g == gen) show(g, L, R, now);
                        }
                        @Override public void onFailure(int code) { if (g != gen) return; if (code == 3) { retint = true; ui.postDelayed(go, 1080); } else plain(L); show(g, L, R, now); }
                    });
                } catch (Throwable t) { bg.post(() -> show(g, L, R, now)); }
            }, was ? 90 : 0);
        });
    }
    private void plain(List<LiveFit.Item> L) { defBg = 0xFFF7F7FA; defFg = 0xFF1A1D36; for (LiveFit.Item it : L) { it.bg = defBg; it.fg = defFg; it.tinted = true; } }   // no picture allowed here: dark words on white
    private void common(List<LiveFit.Item> L) { HashMap<Integer, Integer> c = new HashMap<>(); int best = 0; for (LiveFit.Item it : L) if (it.tinted) { int n = c.merge(it.bg, 1, Integer::sum); if (n > best) { best = n; defBg = it.bg; defFg = it.fg; } } }

    // ------------------------------------------------------------ words BI doesn't have on this phone yet
    private JSONObject post(JSONObject b) throws Exception { SharedPreferences p = s.getSharedPreferences("auth", AccessibilityService.MODE_PRIVATE); b.put("app", BuildConfig.STATE_APP ? "state" : "admin").put("username", p.getString("session_user", "")).put("token", p.getString("session_token", "")); return Net.postAuth(b); }
    private void ask(List<String> miss, List<LiveFit.Item> L) {
        long n = System.currentTimeMillis(); List<String> ks = new ArrayList<>(); synchronized (wait) { for (String k : miss) { Long w = wait.get(k); if ((w == null || w < n) && ks.size() < 120) { wait.put(k, n + 45000); ks.add(k); } } } if (ks.isEmpty()) return;
        HashMap<String, String> z = new HashMap<>(); for (LiveFit.Item it : L) z.put(it.key, it.z.trim()); asking.incrementAndGet(); ui.post(s::liveBubble);
        new Thread(() -> {   // dictionary and known words first (at once), then the AI for new ones
            List<String> left = new ArrayList<>(), lab = new ArrayList<>(), txt = new ArrayList<>(); for (List<String> c : chunks(ks, z, 120, 11000)) left.addAll(batch(c, z, true, false)); if (left.size() < ks.size()) again(); for (String k : left) (k.length() <= 16 ? lab : txt).add(k);
            for (List<String> c : chunks(lab, z, 34, 1200)) { batch(c, z, false, true); again(); } for (List<String> c : chunks(txt, z, 12, 3000)) { batch(c, z, false, false); again(); }
            asking.decrementAndGet(); ui.post(s::liveBubble); bg.post(this::save);
        }, "live-en-ask").start();
    }
    private static List<List<String>> chunks(List<String> ks, HashMap<String, String> z, int max, int chars) { List<List<String>> out = new ArrayList<>(); List<String> c = new ArrayList<>(); int n = 0; for (String k : ks) { int l = z.get(k).length(); if (!c.isEmpty() && (c.size() >= max || n + l > chars)) { out.add(c); c = new ArrayList<>(); n = 0; } c.add(k); n += l; } if (!c.isEmpty()) out.add(c); return out; }
    /** asks the BI server; returns the keys that are still without English */
    private List<String> batch(List<String> ks, HashMap<String, String> z, boolean quick, boolean explain) {
        List<String> left = new ArrayList<>(ks); if (ks.isEmpty()) return left;
        try {
            JSONArray a = new JSONArray(); for (int i = 0; i < ks.size(); i++) a.put(new JSONObject().put("i", String.valueOf(i)).put("z", z.get(ks.get(i)))); JSONObject b = new JSONObject().put("action", "mb-t").put("items", a).put("title", s.lastAppName()).put("src", s.lastAppName()); if (quick) b.put("quick", 1); else b.put("explain", explain);
            JSONObject r = post(b); if (r == null) { warn("No connection to the BI server — the English comes back when the phone is online."); return left; } if (!r.optBoolean("ok")) { warn(r.optString("error", "Open the BI app once and log in, then try again.")); return left; }
            JSONObject o = r.optJSONObject("out"); JSONArray ms = r.optJSONArray("miss"); List<String> drafts = new ArrayList<>(); if (ms != null) for (int i = 0; i < ms.length(); i++) drafts.add(String.valueOf(ms.opt(i)));
            if (o != null) for (int i = 0; i < ks.size(); i++) { JSONObject x = o.optJSONObject(String.valueOf(i)); if (x == null || x.optString("e").trim().isEmpty()) continue; String k = ks.get(i); words.put(k, new String[]{x.optString("e").trim(), x.optString("k", "text"), x.optString("d"), String.valueOf(x.optInt("r")), drafts.contains(String.valueOf(i)) ? "draft" : x.optString("src", "ai")}); synchronized (wait) { wait.remove(k); } left.remove(k); }
        } catch (Throwable ignored) { }
        return left;
    }
    private void warn(String t) { if (!warned) { warned = true; toast(t); } }
    /** new words arrived: put them on the screen that is showing now */
    private void again() { bg.post(() -> { final List<LiveFit.Item> L = cur; final Read R = curR; final int g = curGen; if (g != gen || R == null) return; boolean ch = false; List<LiveFit.Item> N = new ArrayList<>(); for (LiveFit.Item it : L) { LiveFit.Item c = it.copy(); if (c.e.isEmpty()) { fillWord(c, null); ch |= !c.e.isEmpty(); } N.add(c); } if (ch) show(g, N, R, sig); }); }
    private void load() {
        try { JSONObject j = new JSONObject(s.getSharedPreferences("live_en", AccessibilityService.MODE_PRIVATE).getString("w", "{}")); if (System.currentTimeMillis() - j.optLong("at") > 7 * 86400000L) return; JSONObject m = j.optJSONObject("m"); if (m == null) return; for (Iterator<String> i = m.keys(); i.hasNext(); ) { String k = i.next(); JSONArray v = m.getJSONArray(k); words.put(k, new String[]{v.optString(0), v.optString(1), v.optString(2), v.optString(3), v.optString(4)}); } } catch (Throwable ignored) { }
    }
    private void save() {
        try { LinkedHashMap<String, String[]> c; synchronized (words) { c = new LinkedHashMap<>(words.mem); } JSONObject m = new JSONObject(); int skip = Math.max(0, c.size() - 2500), i = 0; for (java.util.Map.Entry<String, String[]> e : c.entrySet()) { if (i++ < skip || e.getKey().length() > 40 || e.getKey().matches(".*\\d{8}.*") || "draft".equals(e.getValue()[4])) continue; m.put(e.getKey(), new JSONArray(Arrays.asList(e.getValue()))); } SharedPreferences p = s.getSharedPreferences("live_en", AccessibilityService.MODE_PRIVATE); long at = System.currentTimeMillis(); try { long a0 = new JSONObject(p.getString("w", "{}")).optLong("at"); if (at - a0 < 7 * 86400000L) at = a0; } catch (Throwable ignored) { } p.edit().putString("w", new JSONObject().put("at", at).put("m", m).toString()).apply(); } catch (Throwable ignored) { }
    }
    /** "EN" · "中" while the original is shown · "…" while new words are on their way */
    String label() { return raw ? "中" : explain ? "❓" : asking.get() > 0 ? "EN…" : "EN"; }

    // ------------------------------------------------------------ the English layer
    private final class Lens extends View {
        private List<LiveFit.Item> L = new ArrayList<>(); private final TextPaint tp = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG); private final Paint bp = new Paint(Paint.ANTI_ALIAS_FLAG); private final int[] at = new int[2];
        Lens() { super(s); if (Build.VERSION.SDK_INT >= 29) setForceDarkAllowed(false); setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS); }
        void set(List<LiveFit.Item> l) { L = l; invalidate(); }
        @Override protected void onDraw(Canvas c) {
            getLocationOnScreen(at); c.save(); c.translate(-at[0], -at[1]); float rd = dp(2.5f);
            for (LiveFit.Item it : L) { LiveFit.Box b = it.cover; if (it.e.isEmpty() || b == null || it.out == null) continue; bp.setStyle(Paint.Style.FILL); bp.setColor(it.bg); c.drawRoundRect(b.l, b.t, b.r, b.b, rd, rd, bp); }
            for (LiveFit.Item it : L) { String[] o = it.out; if (it.e.isEmpty() || it.cover == null || o == null) continue; tp.setColor(it.fg); tp.setTextSize(it.size); tp.setTextAlign(it.center ? Paint.Align.CENTER : it.right ? Paint.Align.RIGHT : Paint.Align.LEFT); for (int k = 0; k < o.length; k++) c.drawText(o[k], it.x, it.top + k * it.lead + it.size * 0.93f, tp); }
            if (explain) { bp.setStyle(Paint.Style.STROKE); bp.setStrokeWidth(dp(1.2f)); bp.setColor(0xCC4B3FD1); for (LiveFit.Item it : L) { LiveFit.Box b = it.cover != null && !it.e.isEmpty() ? it.cover : it.box; c.drawRoundRect(b.l - dp(2), b.t - dp(1), b.r + dp(2), b.b + dp(1), dp(4), dp(4), bp); } }
            c.restore();
        }
        @Override public boolean onTouchEvent(MotionEvent e) { if (!explain) return false; if (e.getAction() == MotionEvent.ACTION_UP) pick(e.getRawX(), e.getRawY()); return true; }
    }

    // ------------------------------------------------------------ ❓ tap a word: what is it, what happens when it is pressed
    void explain(boolean v) {
        if (explain == v || lens == null) return; explain = v; if (v) { gen++; ui.removeCallbacks(go); } else hideCard();
        try { if (v) lp.flags &= ~WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE; else lp.flags |= WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE; wm.updateViewLayout(lens, lp); } catch (Throwable ignored) { } lens.invalidate(); if (v) { lens.setVisibility(View.VISIBLE); s.bubbleOnTop(); } else { sig = ""; later(60); } s.liveBubble();
        if (v) toast("❓ Tap any word or button on the screen — it is explained, not pressed. Tap the ❓ bubble when you are done.");
    }
    private void pick(float x, float y) {
        LiveFit.Item hit = null; for (float pad : new float[]{dp(4), dp(14), dp(26)}) { for (LiveFit.Item it : cur) { LiveFit.Box b = it.cover == null ? it.box : it.cover, c = it.button && it.clip != null ? it.clip : b; if ((b.has(x, y, pad) || c.has(x, y, 0)) && (hit == null || b.w() * b.h() < hit.box.w() * hit.box.h())) hit = it; } if (hit != null) break; }
        if (hit == null) { toast("There is no Chinese word here. Tap one with a frame around it."); return; } card(hit);
    }
    private static String kind(String k) { switch (k == null ? "" : k) { case "btn": return "🔘 Button"; case "menu": return "📂 Menu"; case "tab": return "🗂 Tab"; case "field": return "✏️ Field"; case "col": return "📊 Column"; case "status": return "🏷 Status"; case "msg": return "💬 Message"; case "title": return "🔤 Title"; case "unit": return "🔢 Counter"; default: return ""; } }
    private TextView text(String t, float sp, int color, boolean bold) { TextView v = new TextView(s); v.setText(t); v.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp); v.setTextColor(color); if (bold) v.setTypeface(null, Typeface.BOLD); return v; }
    private TextView pill(String t, String back, int color, View.OnClickListener f) { TextView v = text(t, 14, color, true); v.setPadding(dp(14), dp(8), dp(14), dp(8)); GradientDrawable g = new GradientDrawable(); g.setColor(Color.parseColor(back)); g.setCornerRadius(dp(99)); v.setBackground(g); v.setOnClickListener(f); LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(-2, -2); l.setMarginEnd(dp(8)); v.setLayoutParams(l); return v; }
    private void hideCard() { if (card != null) { try { wm.removeView(card); } catch (Throwable ignored) { } } card = null; }
    private void card(final LiveFit.Item it) {
        hideCard(); final String[] v = words.get(it.key); final String en = v == null ? it.e : v[0]; int risk = 0; try { risk = v == null ? 0 : Integer.parseInt(v[3]); } catch (Throwable ignored) { }
        LinearLayout b = new LinearLayout(s); b.setOrientation(LinearLayout.VERTICAL); b.setPadding(dp(16), dp(13), dp(16), dp(13)); GradientDrawable g = new GradientDrawable(); g.setColor(Color.WHITE); g.setCornerRadius(dp(18)); g.setStroke(dp(1.5f), Color.parseColor("#4B3FD1")); b.setBackground(g); b.setElevation(dp(12));
        b.addView(text(en.isEmpty() ? it.z.trim() : en, 18, Color.parseColor("#151833"), true)); if (!en.isEmpty()) b.addView(text(it.z.trim(), 13.5f, Color.parseColor("#6A6F8F"), false));
        String kd = kind(v == null ? "" : v[1]); if (kd.isEmpty() && it.button) kd = "🔘 Button"; String line = (kd.isEmpty() ? "" : kd + "   ") + (risk == 1 ? "⚠️ Changes or sends data" : risk == 2 ? "⛔ Deletes, or can't be undone" : it.button && v != null ? "✅ Safe to press" : ""); if (!line.trim().isEmpty()) { TextView k = text(line.trim(), 13, risk == 2 ? Color.parseColor("#B42318") : risk == 1 ? Color.parseColor("#8A5200") : Color.parseColor("#12703A"), true); k.setPadding(0, dp(6), 0, 0); b.addView(k); }
        final TextView d = text(v == null || v[2].isEmpty() ? "" : v[2], 14.5f, Color.parseColor("#33385C"), false); d.setPadding(0, dp(6), 0, dp(4)); ScrollView sv = new ScrollView(s); sv.addView(d); b.addView(sv, new LinearLayout.LayoutParams(-1, -2));
        LinearLayout row = new LinearLayout(s); row.setPadding(0, dp(8), 0, 0); final TextView more = pill("✨ Tell me more", "#EEF0FF", Color.parseColor("#3C3CD6"), null); more.setOnClickListener(x -> more(it, en, d, more)); row.addView(more); row.addView(pill("Close", "#F1F2F9", Color.parseColor("#2B2F6A"), x -> hideCard())); b.addView(row);
        WindowManager.LayoutParams p = new WindowManager.LayoutParams(-1, -2, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE, PixelFormat.TRANSLUCENT); p.gravity = it.box.cy() > size().y * 0.55f ? Gravity.TOP : Gravity.BOTTOM; p.y = dp(70); p.horizontalMargin = 0.03f;
        try { wm.addView(b, p); card = b; } catch (Throwable ignored) { return; } if (v == null || v[2].isEmpty()) more(it, en, d, more);
    }
    private void more(LiveFit.Item it, String en, TextView d, TextView btn) {
        final CharSequence was = d.getText(); d.setText((was.length() > 0 ? was + "\n" : "") + "⏳ Asking…"); btn.setEnabled(false); final List<String> near = new ArrayList<>(); for (LiveFit.Item q : cur) if (q != it && q.e.length() > 0 && q.e.length() < 30 && near.size() < 30) near.add(q.e);
        new Thread(() -> { String out; try { JSONObject r = post(new JSONObject().put("action", "mb-x").put("z", it.z.trim()).put("e", en).put("title", s.lastAppName()).put("near", new JSONArray(near))); if (r == null) out = "No connection to the BI server."; else if (!r.optBoolean("ok")) out = r.optString("error", "No answer — try again."); else { StringBuilder b = new StringBuilder(r.optString("does")); for (String[] f : new String[][]{{"when", "When: "}, {"example", "Example: "}, {"careful", "⚠️ "}}) { String x = r.optString(f[0]).trim(); if (!x.isEmpty()) b.append("\n\n").append(f[1]).append(x); } out = b.toString(); } } catch (Throwable t) { out = "No answer — try again."; } final String o = out; ui.post(() -> { d.setText(o); btn.setVisibility(View.GONE); }); }, "live-en-more").start();
    }

    // ------------------------------------------------------------ the EN bubble's menu
    void hideMenu() { if (menu != null) { try { wm.removeView(menu); } catch (Throwable ignored) { } } menu = null; }
    void menu(int y) {
        if (explain) { explain(false); return; } if (menu != null) { hideMenu(); return; }
        LinearLayout b = new LinearLayout(s); b.setOrientation(LinearLayout.VERTICAL); b.setPadding(dp(6), dp(6), dp(6), dp(6)); GradientDrawable g = new GradientDrawable(); g.setColor(Color.parseColor("#1F2347")); g.setCornerRadius(dp(18)); b.setBackground(g); b.setElevation(dp(12));
        String[][] M = {{"❓  What does a button do?", "ex"}, {raw ? "EN  Back to English" : "中  Show the original", "raw"}, {"🛟  Something wrong? War Room", "wr"}, {"📷  This screen in detail", "mb"}, {"✨  BI AI", "ai"}, {"✕  Switch off English", "off"}};
        for (String[] m : M) { TextView t = text(m[0], 15, Color.WHITE, true); t.setPadding(dp(14), dp(11), dp(18), dp(11)); t.setOnClickListener(v -> { hideMenu(); switch (m[1]) { case "ex": if (raw) raw(false); ui.postDelayed(() -> explain(true), raw ? 700 : 60); break; case "raw": raw(!raw); break; case "wr": s.openFrom("warroom"); break; case "mb": s.openFrom("mandarin"); break; case "ai": s.openFrom(""); break; default: stop(); toast("🀄 English on the screen is off"); } }); b.addView(t); }
        b.setOnTouchListener((v, e) -> { if (e.getAction() == MotionEvent.ACTION_OUTSIDE) { hideMenu(); return true; } return false; });
        WindowManager.LayoutParams p = new WindowManager.LayoutParams(-2, -2, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH, PixelFormat.TRANSLUCENT); p.gravity = Gravity.END | Gravity.TOP; p.x = dp(62); p.y = Math.max(dp(40), Math.min(y - dp(40), size().y - dp(330)));
        try { wm.addView(b, p); menu = b; } catch (Throwable ignored) { }
    }
    /** our own layers must not be in a screenshot taken for the ✨ sheet */
    void veil(boolean v) { hideMenu(); hideCard(); if (lens != null && !raw) lens.setVisibility(v ? View.INVISIBLE : View.VISIBLE); }
}
