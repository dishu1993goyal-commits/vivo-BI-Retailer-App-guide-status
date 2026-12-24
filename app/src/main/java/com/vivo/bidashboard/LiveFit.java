package com.vivo.bidashboard;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** 🀄 Live English, the part without Android: which words, how the English fits over the Chinese, and in which colours.
 *  Kept free of Android classes so it can be tried on a computer with real screens. */
final class LiveFit {
    interface Measure { float width(String s, float px); }
    interface Pix { int w(); int h(); int at(int x, int y); }   // 0xAARRGGBB

    static final class Box {
        float l, t, r, b;
        Box(float l, float t, float r, float b) { this.l = l; this.t = t; this.r = r; this.b = b; }
        float w() { return r - l; } float h() { return b - t; } float cx() { return (l + r) / 2; } float cy() { return (t + b) / 2; }
        boolean sameRow(Box o) { return Math.min(b, o.b) - Math.max(t, o.t) > 0.35f * Math.min(h(), o.h()); }
        boolean sameCol(float l2, float r2) { return Math.min(r, r2) - Math.max(l, l2) > 1; }
        boolean has(float x, float y, float pad) { return x >= l - pad && x <= r + pad && y >= t - pad && y <= b + pad; }
        boolean inside(Box o) { return l >= o.l - 1 && t >= o.t - 1 && r <= o.r + 1 && b <= o.b + 1; }
    }
    static final class Item {
        String z = "", key = "", e = ""; Box box, clip; int lines = 1; float px = 40; boolean center, right, button;
        // worked out by fit()
        Box cover; String[] out = {}; float size, lead, x, top; int bg = 0xFFF7F7FA, fg = 0xFF1A1D36; boolean tinted;
        Item copy() { Item i = new Item(); i.z = z; i.key = key; i.e = e; i.box = box; i.clip = clip; i.lines = lines; i.px = px; i.center = center; i.button = button; i.bg = bg; i.fg = fg; i.tinted = tinted; return i; }
        String sig() { return key + "@" + Math.round(box.l) + "," + Math.round(box.t) + "," + Math.round(box.r) + "," + Math.round(box.b); }
    }

    // ------------------------------------------------------------ words
    static boolean zh(CharSequence s) { if (s == null) return false; for (int i = 0; i < s.length(); i++) { char c = s.charAt(i); if ((c >= 0x3400 && c <= 0x9fff) || (c >= 0xf900 && c <= 0xfaff)) return true; } return false; }
    private static final Pattern GAP = Pattern.compile("([\\u3400-\\u9fff，。！？；：、（）])\\s+(?=[\\u3400-\\u9fff，。！？；：、（）])"), NUM = Pattern.compile("\\d[\\d,.:/\\-]*\\d|\\d");
    static String key(String s) { return GAP.matcher(s.replaceAll("[\\u200b-\\u200d\\ufeff\\u00a0]", " ").replaceAll("\\s+", " ").trim()).replaceAll("$1"); }

    /** Words already translated: { english, kind, what it does, risk 0-2, source }. The same sentence with other numbers is known too. */
    static final class Words {
        final LinkedHashMap<String, String[]> mem = new LinkedHashMap<>(); private final HashMap<String, Object[]> shape = new HashMap<>();
        synchronized String[] get(String k) {
            String[] v = mem.get(k); if (v != null) return v; List<String> n = new ArrayList<>(); Object[] s = shape.get(cut(k, n)); if (n.isEmpty() || s == null) return null; int[] map = (int[]) s[1]; if (map.length != n.size()) return null;
            StringBuilder b = new StringBuilder(); int q = 0; for (char c : ((String) s[0]).toCharArray()) { if (c == '\u0001') b.append(n.get(map[q++])); else b.append(c); } String[] w = ((String[]) s[2]).clone(); w[0] = b.toString(); return w;
        }
        synchronized void put(String k, String[] v) {
            mem.put(k, v); List<String> a = new ArrayList<>(), b = new ArrayList<>(); String ks = cut(k, a), es = cut(v[0], b); if (a.isEmpty() || a.size() != b.size() || a.size() > 8) return;
            for (int i = 0; i < a.size(); i++) if (a.indexOf(a.get(i)) != i) return;   // the same number twice: which is which isn't sure
            int[] map = new int[b.size()]; boolean[] used = new boolean[a.size()]; for (int i = 0; i < b.size(); i++) { int x = a.indexOf(b.get(i)); if (x < 0 || used[x]) return; used[x] = true; map[i] = x; } shape.put(ks, new Object[]{es, map, v});
        }
        synchronized int size() { return mem.size(); }
    }
    private static String cut(String s, List<String> n) { Matcher m = NUM.matcher(s); StringBuffer b = new StringBuffer(); while (m.find()) { n.add(m.group()); m.appendReplacement(b, "\u0001"); } m.appendTail(b); return b.toString(); }
    /** short on the screen: the note in brackets is only in the explanation; "*" and ":" stay as they were */
    static String shown(String z, String key, String e) {
        if (key.length() <= 14 && key.indexOf('(') < 0 && key.indexOf('（') < 0) e = e.replaceFirst("^(\\S.{1,40}?)\\s*\\([^()]*\\)$", "$1");
        String s = z.trim(); if (s.matches("^[*＊].*") && !e.startsWith("*")) e = "* " + e; if (s.matches("(?s).*[：:]$") && !e.matches("(?s).*[:：.]$")) e = e + ":"; return e;
    }

    // ------------------------------------------------------------ fitting
    static List<String> wrap(String s, float px, float w, Measure m) {
        List<String> out = new ArrayList<>();
        for (String par : s.split("\n")) {
            StringBuilder cur = new StringBuilder();
            for (String word : par.trim().split("\\s+")) {
                String next = cur.length() == 0 ? word : cur + " " + word;
                if (m.width(next, px) <= w) { cur.setLength(0); cur.append(next); continue; }
                if (cur.length() > 0) { out.add(cur.toString()); cur.setLength(0); }
                while (m.width(word, px) > w && word.length() > 1) { int k = word.length() - 1; while (k > 1 && m.width(word.substring(0, k), px) > w) k--; out.add(word.substring(0, k)); word = word.substring(k); }
                cur.append(word);
            }
            out.add(cur.toString());
        }
        return out;
    }
    private static String[] cutTo(List<String> L, int n, float px, float w, Measure m) {
        String[] o = new String[Math.min(n, L.size())]; for (int i = 0; i < o.length; i++) o[i] = L.get(i); if (L.size() > n && n > 0) { String s = o[n - 1] + " " + L.get(n); while (s.length() > 1 && m.width(s + "…", px) > w) s = s.substring(0, s.length() - 1).trim(); o[n - 1] = s + "…"; } return o;
    }
    private static final float LEAD = 1.17f;

    /** Finds a place and a letter size for every item. all = every Chinese text on the screen, obst = everything that must stay visible. */
    static void fit(List<Item> all, List<Box> obst, float W, float H, float minPx, Measure m) {
        float ml = W * 0.08f; for (Item q : all) ml = Math.min(ml, q.box.l); for (Box o : obst) if (o.w() < W * 0.9f) ml = Math.min(ml, o.l); ml = Math.max(W * 0.012f, ml);   // the page's own side margin: the English stays inside it on the right too
        for (Item it : all) it.right = !it.center && it.lines == 1 && it.box.l > W * 0.5f && W - it.box.r < W * 0.16f && !(it.clip != null && it.clip.l > it.box.l - it.px * 1.2f);   // a value at the right end of a line grows to the left
        for (Item it : all) {
            if (it.e.isEmpty()) continue; Box b = it.box, c = it.clip == null ? new Box(0, 0, W, H) : it.clip; float gap = Math.max(3, it.px * 0.18f), pad = it.button ? it.px * 0.2f : 2;
            float left = Math.max(0, Math.min(b.l, Math.max(ml, c.l + pad))), right = Math.min(W, Math.max(b.r, Math.min(W - ml, c.r - pad))); if (it.lines > 1) right = Math.min(right, b.r + it.px * 0.35f);   // a paragraph already used its full width
            for (Box o : obst) if (o.sameRow(b)) { if (o.r <= b.l + 2) left = Math.max(left, Math.min(b.l, o.r + gap)); else if (o.l >= b.r - 2) right = Math.min(right, Math.max(b.r, o.l - gap)); }
            for (Item q : all) if (q != it && q.box.sameRow(b)) {   // neighbours that also need more room share the gap
                if (q.box.r <= b.l + 2) left = Math.max(left, Math.min(b.l, border(q, it, m) + gap / 2)); else if (q.box.l >= b.r - 2) right = Math.min(right, Math.max(b.r, border(it, q, m) - gap / 2)); }
            float half = Math.min(b.cx() - left, right - b.cx()), availW = it.center ? 2 * half : it.right ? b.r - left : right - b.l;
            // free height above and below (a label under an icon may use two lines)
            float xl = it.center ? b.cx() - half : it.right ? left : b.l, xr = it.center ? b.cx() + half : it.right ? b.r : right, top = Math.max(c.t, b.t - it.px * 0.9f), bot = Math.min(c.b, b.b + it.px * 1.3f);
            for (Box o : obst) if (o.sameCol(xl, xr) && !o.sameRow(b)) { if (o.b <= b.t + 2) top = Math.max(top, Math.min(b.t, o.b + 1)); else if (o.t >= b.b - 2) bot = Math.min(bot, Math.max(b.b, o.t - 1)); }
            for (Item q : all) if (q != it && q.box.sameCol(xl, xr) && !q.box.sameRow(b)) { if (q.box.b <= b.t + 2) top = Math.max(top, Math.min(b.t, q.box.b + 1)); else if (q.box.t >= b.b - 2) bot = Math.min(bot, Math.max(b.b, q.box.t - 1)); }
            top = Math.min(top, b.t); bot = Math.max(bot, b.b); it.out = null;
            if (it.lines <= 1) {
                one(it, 0.97f, 0.82f, availW, minPx, m); if (it.out == null) many(it, 2, 0.92f, 0.72f, availW, bot - top, minPx, m); if (it.out == null) one(it, 0.82f, 0.62f, availW, minPx, m); if (it.out == null) many(it, 3, 0.85f, 0.6f, availW, bot - top, minPx, m);
                if (it.out == null) { it.size = Math.max(minPx, it.px * 0.62f); it.out = cutTo(wrap(it.e, it.size, availW, m), Math.max(1, (int) ((bot - top) / (it.size * LEAD))), it.size, availW, m); }
            } else {
                float hh = Math.max(b.h(), Math.min(bot, b.b + it.px * 0.8f) - b.t); many(it, 99, 0.95f, 0.62f, availW, hh, minPx, m);
                if (it.out == null) { it.size = Math.max(minPx, it.px * 0.62f); it.out = cutTo(wrap(it.e, it.size, availW, m), Math.max(1, (int) (hh / (it.size * LEAD))), it.size, availW, m); }
            }
            it.lead = it.size * LEAD; float tw = 0; for (String s : it.out) tw = Math.max(tw, m.width(s, it.size)); float th = it.out.length * it.lead, ty = it.lines > 1 ? b.t : b.cy() - th / 2; if (ty < top) ty = top; if (ty + th > bot) ty = Math.max(top, bot - th);
            it.x = it.center ? b.cx() : it.right ? b.r : b.l; float x0 = it.center ? b.cx() - tw / 2 : it.right ? b.r - tw : b.l; it.cover = new Box(Math.min(b.l - 1, x0 - 2), Math.min(b.t - 1, ty), Math.max(b.r + 1, x0 + tw + 2), Math.max(b.b + 1, ty + th));
            // the cover may be higher than the text: remember where the first line starts
            it.top = ty;
        }
    }
    private static float need(Item q, boolean toRight, Measure m) { if (q.e.isEmpty() || q.lines > 1) return 0; float w = m.width(q.e, q.px * 0.92f) - q.box.w(); return w <= 0 ? 0 : q.center ? w / 2 : q.right == !toRight ? w : 0; }
    private static float border(Item a, Item b, Measure m) {   // where the room between two neighbours is divided
        float g = b.box.l - a.box.r, x = Math.min(need(a, true, m), g), y = Math.min(need(b, false, m), g); if (x + y > g && x + y > 0) { float k = g / (x + y); x *= k; y *= k; } return a.box.r + x + (g - x - y) / 2;
    }
    private static void one(Item it, float from, float to, float w, float minPx, Measure m) { for (float k = from; k >= to - 0.001f; k -= 0.03f) { float s = it.px * k; if (s < minPx) return; if (m.width(it.e, s) <= w) { it.size = s; it.out = new String[]{it.e}; return; } } }
    private static void many(Item it, int max, float from, float to, float w, float h, float minPx, Measure m) { for (float k = from; k >= to - 0.001f; k -= 0.03f) { float s = it.px * k; if (s < minPx) return; List<String> L = wrap(it.e, s, w, m); if (L.size() <= max && L.size() * s * LEAD <= h + 1 && !broken(it.e, L)) { it.size = s; it.out = L.toArray(new String[0]); return; } } }
    private static boolean broken(String e, List<String> L) { int n = 0; for (String s : L) n += s.split("\\s+").length; return n > e.trim().split("\\s+").length; }   // a word was cut in two

    // ------------------------------------------------------------ colours from the picture of the screen
    static boolean black(Pix p) { int n = 0, k = 0; for (int y = p.h() / 9; y < p.h(); y += p.h() / 9) for (int x = p.w() / 7; x < p.w(); x += p.w() / 7) { n++; if ((p.at(x, y) & 0xFFFFFF) == 0) k++; } return n > 0 && k >= n - 1; }   // a protected screen comes back black
    static void tint(Pix p, Item it) {
        Box b = it.box; int x0 = cl(b.l - 3, p.w()), x1 = cl(b.r + 3, p.w()), y0 = cl(b.t - 2, p.h()), y1 = cl(b.b + 2, p.h()); if (x1 - x0 < 4 || y1 - y0 < 4) return;
        HashMap<Integer, long[]> h = new HashMap<>(); int n = 48;
        for (int i = 0; i < n; i++) { float f = (i + 0.5f) / n; add(h, p.at(x0 + Math.round(f * (x1 - x0 - 1)), y0)); add(h, p.at(x0 + Math.round(f * (x1 - x0 - 1)), y1 - 1)); if (i % 4 == 0) { add(h, p.at(x0, y0 + Math.round(f * (y1 - y0 - 1)))); add(h, p.at(x1 - 1, y0 + Math.round(f * (y1 - y0 - 1)))); } }
        long[] best = null; for (long[] v : h.values()) if (best == null || v[3] > best[3]) best = v; if (best == null) return; int br = (int) (best[0] / best[3]), bg = (int) (best[1] / best[3]), bb = (int) (best[2] / best[3]);
        List<int[]> px = new ArrayList<>(); int sx = Math.max(1, (x1 - x0) / 60), sy = Math.max(1, (y1 - y0) / 24); for (int y = y0 + 2; y < y1 - 2; y += sy) for (int x = x0 + 3; x < x1 - 3; x += sx) { int c = p.at(x, y), r = c >> 16 & 255, g = c >> 8 & 255, u = c & 255; px.add(new int[]{Math.abs(r - br) + Math.abs(g - bg) + Math.abs(u - bb), r, g, u}); }
        px.sort((a, c) -> c[0] - a[0]); int k = Math.max(1, px.size() / 14), fr = 0, fg = 0, fb = 0, cnt = 0; for (int i = 0; i < k && i < px.size(); i++) { fr += px.get(i)[1]; fg += px.get(i)[2]; fb += px.get(i)[3]; cnt++; }
        it.bg = 0xFF000000 | br << 16 | bg << 8 | bb; int f = cnt == 0 ? 0 : 0xFF000000 | fr / cnt << 16 | fg / cnt << 8 | fb / cnt; it.fg = cnt > 0 && contrast(f, it.bg) >= 2.2 ? f : contrast(0xFF15182E, it.bg) > contrast(0xFFFFFFFF, it.bg) ? 0xFF15182E : 0xFFFFFFFF; it.tinted = true;
    }
    private static int cl(float v, int max) { return Math.max(0, Math.min(max, Math.round(v))); }
    private static void add(HashMap<Integer, long[]> h, int c) { int r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255, k = (r >> 4) << 8 | (g >> 4) << 4 | b >> 4; long[] v = h.get(k); if (v == null) h.put(k, v = new long[4]); v[0] += r; v[1] += g; v[2] += b; v[3]++; }
    private static double lum(int c) { double[] v = {(c >> 16 & 255) / 255.0, (c >> 8 & 255) / 255.0, (c & 255) / 255.0}; for (int i = 0; i < 3; i++) v[i] = v[i] <= 0.03928 ? v[i] / 12.92 : Math.pow((v[i] + 0.055) / 1.055, 2.4); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }
    static double contrast(int a, int b) { double x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }

    /** Letter size when the phone doesn't tell: the largest size at which the text still fits its box. */
    static float guess(String z, float w, float h, float max) {
        float n = 0; for (char c : z.toCharArray()) n += c >= 0x2E80 ? 1 : 0.55f; float best = 8; for (float f = max; f >= 8; f -= 0.5f) { int L = (int) Math.ceil(n * f / Math.max(f, w)); if (L * f * 1.35f <= h * 1.03f) { best = f; break; } } return best;
    }
    static int linesAt(String z, float w, float px) { float n = 0; for (char c : z.toCharArray()) n += c >= 0x2E80 ? 1 : 0.55f; return Math.max(1, (int) Math.ceil(n * px / Math.max(px, w) - 0.05f)); }
}
