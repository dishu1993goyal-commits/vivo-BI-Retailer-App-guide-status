package com.vivo.bidashboard;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.util.Calendar;
import java.util.TimeZone;

/**
 * ⏱ AI Watch — the hours set in BI (e.g. 12:00–16:00). During those hours the app keeps a log on this phone of
 *  · every notification from the watched apps (vChat, Outlook, WhatsApp, Gmail, Teams… — read even when the app is closed)
 *  · the screens you open in those apps (read by the ✨ BI AI bubble's accessibility service, only if it is on)
 * WatchWorker sends the new lines to the BI AI, which keeps the day's action plan, pending items and reply drafts,
 * and pops a notification for anything that needs you. Nothing is ever sent or replied by the app.
 */
final class WatchStore {
    private WatchStore() { }

    static final String PREFS = "ai_watch";
    static final String DEFAULT_APPS = "[\"vchat\",\"com.microsoft.office.outlook\",\"com.whatsapp\",\"com.whatsapp.w4b\",\"com.google.android.gm\",\"com.microsoft.teams\"]";
    private static final Object LOCK = new Object();

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    static boolean on(Context c) { return !BuildConfig.STATE_APP && prefs(c).getBoolean("on", false); }

    static Calendar ist() { return Calendar.getInstance(TimeZone.getTimeZone("Asia/Kolkata")); }

    static String today() {
        Calendar k = ist();
        return String.format(java.util.Locale.US, "%04d-%02d-%02d", k.get(Calendar.YEAR), k.get(Calendar.MONTH) + 1, k.get(Calendar.DAY_OF_MONTH));
    }

    /** Inside the set hours on a set day (IST). "from" / "to" are minutes of the day; to < from runs past midnight. */
    static boolean inWindow(Context c) {
        if (!on(c)) return false;
        SharedPreferences p = prefs(c);
        Calendar k = ist();
        int now = k.get(Calendar.HOUR_OF_DAY) * 60 + k.get(Calendar.MINUTE), from = p.getInt("from", 720), to = p.getInt("to", 960);
        String days = "," + p.getString("days", "1,2,3,4,5,6") + ",";
        if (!days.contains("," + (k.get(Calendar.DAY_OF_WEEK) - 1) + ",")) return false;
        return from <= to ? now >= from && now < to : now >= from || now < to;
    }

    /** vChat (any app whose package or name says vChat) and the apps ticked in BI. */
    static boolean watched(Context c, String pkg) {
        if (pkg == null || pkg.isEmpty() || pkg.startsWith(c.getPackageName()) || pkg.equals("android") || pkg.equals("com.android.systemui")) return false;
        String lp = pkg.toLowerCase();
        try {
            JSONArray a = new JSONArray(prefs(c).getString("apps", DEFAULT_APPS));
            for (int i = 0; i < a.length(); i++) {
                String x = a.optString(i).toLowerCase();
                if (x.isEmpty()) continue;
                if (x.equals("vchat") ? lp.contains("vchat") || label(c, pkg).toLowerCase().replace(" ", "").contains("vchat") : lp.equals(x)) return true;
            }
        } catch (Throwable ignored) { }
        return false;
    }

    static String label(Context c, String pkg) {
        try { return String.valueOf(c.getPackageManager().getApplicationLabel(c.getPackageManager().getApplicationInfo(pkg, 0))); } catch (Throwable t) { return pkg; }
    }

    private static File file(Context c) { return new File(c.getFilesDir(), "ai_watch_log.jsonl"); }

    /** Adds one line to the log (same text from the same app within the last ~300 lines is skipped). */
    static void add(Context c, String pkg, String kind, String who, String title, String text) {
        if (text == null) text = "";
        text = text.trim();
        if (text.length() < 2 && (title == null || title.trim().isEmpty())) return;
        if (text.length() > 6000) text = text.substring(0, 6000);
        String sig = Integer.toHexString((pkg + "|" + kind + "|" + who + "|" + title + "|" + text).hashCode());
        synchronized (LOCK) {
            SharedPreferences p = prefs(c);
            String seen = p.getString("seen", "");
            if (seen.contains("," + sig + ",")) return;
            String[] s = seen.split(",");
            StringBuilder ns = new StringBuilder(",");
            for (int i = Math.max(0, s.length - 300); i < s.length; i++) if (!s[i].isEmpty()) ns.append(s[i]).append(',');
            ns.append(sig).append(',');
            p.edit().putString("seen", ns.toString()).putInt("count_" + today(), p.getInt("count_" + today(), 0) + 1).apply();
            try {
                JSONObject o = new JSONObject().put("id", sig + Long.toString(System.currentTimeMillis() % 100000, 36)).put("t", System.currentTimeMillis())
                        .put("pkg", pkg).put("app", label(c, pkg)).put("kind", kind).put("who", who == null ? "" : who).put("title", title == null ? "" : title).put("text", text);
                File f = file(c);
                if (f.exists() && f.length() > 4_000_000) { f.delete(); p.edit().putLong("sent", 0).apply(); }
                try (java.io.FileOutputStream o2 = new java.io.FileOutputStream(f, true)) { o2.write((o.toString() + "\n").getBytes(StandardCharsets.UTF_8)); }
            } catch (Throwable ignored) { }
        }
    }

    /** Lines not yet sent to the BI AI (at most n), and the file offset after them. */
    static Object[] pending(Context c, int n) {
        synchronized (LOCK) {
            JSONArray out = new JSONArray();
            long off = prefs(c).getLong("sent", 0), end = off;
            File f = file(c);
            if (!f.exists() || f.length() <= off) return new Object[]{out, off};
            try (java.io.RandomAccessFile rf = new java.io.RandomAccessFile(f, "r")) {
                rf.seek(off);
                String ln;
                while (out.length() < n && (ln = rf.readLine()) != null) {
                    end = rf.getFilePointer();
                    try { out.put(new JSONObject(new String(ln.getBytes(StandardCharsets.ISO_8859_1), StandardCharsets.UTF_8))); } catch (Throwable ignored) { }
                }
            } catch (Throwable ignored) { }
            return new Object[]{out, end};
        }
    }

    static void markSent(Context c, long off) { synchronized (LOCK) { prefs(c).edit().putLong("sent", off).apply(); } }

    static int countToday(Context c) { return prefs(c).getInt("count_" + today(), 0); }
}
