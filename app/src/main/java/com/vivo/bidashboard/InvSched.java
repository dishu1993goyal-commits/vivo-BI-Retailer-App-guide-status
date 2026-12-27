package com.vivo.bidashboard;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * 📦 Automatic fetches of the inventory report (Admin app): remembers when the next ones are, sets an exact alarm for the earliest
 * and starts {@link InvService} at that time. Works with the screen locked, with other apps open and after a restart of the phone.
 * The plans themselves are kept on the BI server, so a plan made on the web portal reaches this phone too.
 */
public class InvSched extends BroadcastReceiver {
    static final String FIRE = "com.vivo.bidashboard.INV_FIRE";

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("inv_sched", Context.MODE_PRIVATE); }
    private static PendingIntent pi(Context c) {
        return PendingIntent.getBroadcast(c, 7810, new Intent(c, InvSched.class).setAction(FIRE), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** next = [{id, name, at}] as the server knows them; the alarm goes to the earliest one */
    static void keep(Context c, JSONArray next) {
        prefs(c).edit().putString("next", (next == null ? new JSONArray() : next).toString()).putLong("sync", System.currentTimeMillis()).apply();
        arm(c);
    }
    static JSONObject first(Context c) {
        JSONObject best = null;
        try {
            JSONArray a = new JSONArray(prefs(c).getString("next", "[]")); long now = System.currentTimeMillis();
            for (int i = 0; i < a.length(); i++) { JSONObject x = a.optJSONObject(i); if (x == null || x.optLong("at") < now - 6 * 3600000L) continue; if (best == null || x.optLong("at") < best.optLong("at")) best = x; }
        } catch (Throwable ignored) { }
        return best;
    }
    static void arm(Context c) {
        try {
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE); JSONObject x = first(c);
            if (x == null) { am.cancel(pi(c)); return; }
            at(c, Math.max(x.optLong("at"), System.currentTimeMillis() + 4000));
        } catch (Throwable ignored) { }
    }
    private static void at(Context c, long when) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        try { if (AutoReply.exactOk(c)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pi(c)); else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pi(c)); }
        catch (SecurityException e) { am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pi(c)); }
    }
    /** once more a little later: no internet, or vWork's window of the app was in use */
    static void later(Context c, int minutes) { try { at(c, System.currentTimeMillis() + minutes * 60000L); } catch (Throwable ignored) { } }

    /** Asks the BI server for the plans of this person. Not on the main thread. run = start at once what is due now. */
    static boolean sync(Context c, boolean run) {
        if (BuildConfig.STATE_APP) return false;
        SharedPreferences a = c.getSharedPreferences("auth", Context.MODE_PRIVATE); String u = a.getString("session_user", null), t = a.getString("session_token", null);
        if (u == null || t == null) return false;
        try {
            JSONObject r = Net.postAuth(new JSONObject().put("action", "ivr-s-due").put("app", "admin").put("username", u).put("token", t).put("dev", "app").put("on", "app").put("peek", 1));
            if (r == null || !r.optBoolean("ok")) return false;
            keep(c, r.optJSONArray("next")); JSONArray d = r.optJSONArray("due");
            if (run && d != null && d.length() > 0 && !InvService.running) InvService.start(c, null);
            return true;
        } catch (Throwable e) { return false; }
    }

    @Override public void onReceive(Context c, Intent i) {
        final Context x = c.getApplicationContext();
        if (BuildConfig.STATE_APP) return;
        if (FIRE.equals(i.getAction())) { InvService.start(x, null); return; }
        arm(x);   // the phone was restarted or the app updated: alarms are gone, put them back
        final PendingResult r = goAsync();
        new Thread(() -> { try { sync(x, false); } catch (Throwable ignored) { } finally { try { r.finish(); } catch (Throwable ignored) { } } }, "bi-inv-sync").start();
    }
}
