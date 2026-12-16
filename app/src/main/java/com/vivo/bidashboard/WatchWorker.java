package com.vivo.bidashboard;

import android.content.Context;
import android.content.SharedPreferences;

import androidx.annotation.NonNull;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.concurrent.TimeUnit;

/**
 * ⏱ AI Watch: sends the new log lines to the BI AI (every 15 minutes, and ~1 minute after a new message arrives),
 * pops a notification for every message / mail that needs you, and asks for the day's summary when the hours end.
 */
public class WatchWorker extends Worker {
    private static final String WORK = "bi-watch", SOON = "bi-watch-soon";

    public WatchWorker(@NonNull Context c, @NonNull WorkerParameters p) { super(c, p); }

    private static Constraints net() { return new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build(); }

    static void schedule(Context c) {
        try {
            if (!WatchStore.on(c)) { WorkManager.getInstance(c).cancelUniqueWork(WORK); return; }
            PeriodicWorkRequest req = new PeriodicWorkRequest.Builder(WatchWorker.class, 15, TimeUnit.MINUTES).setConstraints(net()).build();
            WorkManager.getInstance(c).enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.UPDATE, req);
        } catch (Throwable ignored) { }
    }

    /** a new message arrived: check it in about a minute (several messages in that minute go together) */
    static void soon(Context c) {
        try {
            OneTimeWorkRequest r = new OneTimeWorkRequest.Builder(WatchWorker.class).setConstraints(net()).setInitialDelay(60, TimeUnit.SECONDS).build();
            WorkManager.getInstance(c).enqueueUniqueWork(SOON, ExistingWorkPolicy.KEEP, r);
        } catch (Throwable ignored) { }
    }

    /** "Run now" from the BI page */
    static void now(Context c) {
        try {
            OneTimeWorkRequest r = new OneTimeWorkRequest.Builder(WatchWorker.class).setConstraints(net()).build();
            WorkManager.getInstance(c).enqueueUniqueWork(SOON, ExistingWorkPolicy.REPLACE, r);
        } catch (Throwable ignored) { }
    }

    @NonNull
    @Override
    public Result doWork() {
        Context c = getApplicationContext();
        if (!WatchStore.on(c)) return Result.success();
        SharedPreferences auth = c.getSharedPreferences("auth", Context.MODE_PRIVATE), p = WatchStore.prefs(c);
        String user = auth.getString("session_user", null), token = auth.getString("session_token", null);
        if (user == null || token == null) return Result.success();
        String day = WatchStore.today();
        try {
            for (int round = 0; round < 6; round++) {   // at most ~360 lines per run; the rest goes next time
                Object[] pr = WatchStore.pending(c, 60);
                JSONArray items = (JSONArray) pr[0];
                long off = (Long) pr[1];
                if (items.length() == 0) { if (off > p.getLong("sent", 0)) WatchStore.markSent(c, off); break; }
                JSONObject body = new JSONObject().put("action", "vai-watch-push").put("app", "admin").put("username", user).put("token", token)
                        .put("day", day).put("items", items).put("me", p.getString("me", ""));
                JSONObject res = Net.postAuth(body);
                if (res == null) return Result.retry();
                if (!res.optBoolean("ok")) break;
                WatchStore.markSent(c, off);
                p.edit().putString("had_" + day, "1").apply();
                alerts(c, res.optJSONArray("alerts"), day);
            }
            // the hours are over: the day's summary (action plan, pending items, what was read and when)
            if (!WatchStore.inWindow(c) && "1".equals(p.getString("had_" + day, "")) && !"1".equals(p.getString("closed_" + day, ""))) {
                java.util.Calendar k = WatchStore.ist();
                int now = k.get(java.util.Calendar.HOUR_OF_DAY) * 60 + k.get(java.util.Calendar.MINUTE);
                if (now >= p.getInt("to", 960) || p.getInt("to", 960) < p.getInt("from", 720)) {
                    JSONObject res = Net.postAuth(new JSONObject().put("action", "vai-watch-close").put("app", "admin").put("username", user).put("token", token).put("day", day).put("me", p.getString("me", "")));
                    if (res != null && res.optBoolean("ok")) {
                        p.edit().putString("closed_" + day, "1").apply();
                        NotifyWorker.postHigh(c, 3099, "⏱ AI Watch — today's summary is ready", res.optString("headline", "Action plan, pending replies and everything read during the hours — tap to open."), "watch:" + day);
                    }
                }
            }
        } catch (Throwable e) { return Result.retry(); }
        return Result.success();
    }

    private static void alerts(Context c, JSONArray a, String day) {
        if (a == null) return;
        for (int i = 0; i < a.length() && i < 8; i++) {
            JSONObject x = a.optJSONObject(i);
            if (x == null) continue;
            int id = 3100 + Math.abs(x.optString("id").hashCode() % 800);
            NotifyWorker.postHigh(c, id, x.optString("title", "⏱ Needs you"), x.optString("text", ""), "watch:" + day + ":" + x.optString("id"));
        }
    }
}
