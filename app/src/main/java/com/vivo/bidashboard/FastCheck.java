package com.vivo.bidashboard;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

/**
 * Counter Rescue: while the EMI log is being watched, a state team's phone looks for alerts every few minutes instead of every 15.
 * The server says when (notify → "fast": minutes) and when to stop (0), so nothing extra runs at night or when nobody is watching.
 */
public class FastCheck extends BroadcastReceiver {
    private static PendingIntent pi(Context c) {
        return PendingIntent.getBroadcast(c, 7700, new Intent(c, FastCheck.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }
    static void set(Context c, int min) {
        try {
            SharedPreferences p = c.getSharedPreferences("notify", Context.MODE_PRIVATE);
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            if (min <= 0) { if (p.getInt("fast", 0) != 0) am.cancel(pi(c)); p.edit().putInt("fast", 0).apply(); return; }
            p.edit().putInt("fast", min).apply();
            long at = System.currentTimeMillis() + Math.max(3, Math.min(30, min)) * 60000L;
            boolean exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
            if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi(c)); else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi(c));
        } catch (Throwable ignored) { }
    }
    @Override public void onReceive(Context c, Intent i) {
        final Context a = c.getApplicationContext(); final PendingResult r = goAsync();
        new Thread(() -> {
            try {
                SharedPreferences p = a.getSharedPreferences("notify", Context.MODE_PRIVATE);
                if (NotifyWorker.check(a)) p.edit().putInt("fast_miss", 0).apply();   // check() has set the next look from the server's answer
                else { int m = p.getInt("fast_miss", 0) + 1; p.edit().putInt("fast_miss", m).apply(); if (m <= 5) set(a, p.getInt("fast", 0)); else { p.edit().putInt("fast_miss", 0).apply(); set(a, 0); } }   // no network: try a few more times
            } catch (Throwable ignored) { }
            finally { try { r.finish(); } catch (Throwable ignored) { } }
        }, "bi-fast").start();
    }
}
