package com.vivo.bidashboard;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.concurrent.TimeUnit;

/**
 * Checks every ~30 minutes (while the phone allows background work) for new surveys,
 * new survey answers (admins), support desk replies and app updates, and shows phone notifications.
 */
public class NotifyWorker extends Worker {
    static final String CHANNEL = "bi_updates";
    static final String CHANNEL_LINKS = "bi_link_activity";   // pop-up (heads-up) notifications: someone used a shared tool link
    private static final String WORK = "bi-notify";

    public NotifyWorker(@NonNull Context c, @NonNull WorkerParameters p) { super(c, p); }

    static void schedule(Context c) {
        Constraints cons = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        PeriodicWorkRequest req = new PeriodicWorkRequest.Builder(NotifyWorker.class, 15, TimeUnit.MINUTES)
                .setConstraints(cons).setInitialDelay(10, TimeUnit.MINUTES).build();
        WorkManager.getInstance(c).enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.UPDATE, req);
    }

    static void cancel(Context c) {
        WorkManager.getInstance(c).cancelUniqueWork(WORK);
    }

    static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, L.t(c, "notif_channel"), NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription(L.t(c, "notif_channel_desc"));
            c.getSystemService(NotificationManager.class).createNotificationChannel(ch);
        }
    }

    // Shared tool links: new steps by the people using links this HO user sent → one pop-up notification.
    // Returns the new items (for the in-app pop-up), or null when there is nothing new. The first call only remembers where we are.
    static JSONArray linkNews(Context c, JSONObject res) {
        JSONObject tl = res == null ? null : res.optJSONObject("tlk");
        if (tl == null) return null;
        SharedPreferences n = c.getSharedPreferences("notify", Context.MODE_PRIVATE);
        long seq = tl.optLong("seq"), seen = n.getLong("tlk_seq", -1);
        n.edit().putLong("tlk_seq", seq).apply();
        if (seen < 0 || seq <= seen) return null;
        JSONArray items = tl.optJSONArray("items"), out = new JSONArray();
        for (int i = 0; items != null && i < items.length(); i++) { JSONObject x = items.optJSONObject(i); if (x != null && x.optLong("seq") > seen) out.put(x); }
        if (out.length() == 0) return null;
        JSONObject last = out.optJSONObject(out.length() - 1);
        StringBuilder sb = new StringBuilder();
        for (int i = Math.max(0, out.length() - 4); i < out.length(); i++) {
            JSONObject x = out.optJSONObject(i);
            if (sb.length() > 0) sb.append("\n");
            sb.append(x.optString("who")).append(": ").append(x.optString("what")).append(" (").append(x.optString("label")).append(")");
        }
        String title = "🔗 " + (out.length() == 1 ? last.optString("who") + " used your link" : out.length() + " new actions on your shared links");
        postHigh(c, 2600, title, sb.toString(), "toollinks:" + last.optString("id"));
        return out;
    }

    // 🌅 Autopilot / workflow results ready → pop-up notification that opens the 📬 Inbox
    static void vaiNews(Context c, JSONObject res) {
        JSONObject v = res == null ? null : res.optJSONObject("vai");
        if (v == null) return;
        SharedPreferences n = c.getSharedPreferences("notify", Context.MODE_PRIVATE);
        long seq = v.optLong("seq"), seen = n.getLong("vai_seq", -1);
        n.edit().putLong("vai_seq", seq).apply();
        if (seen < 0 || seq <= seen) return;
        JSONArray items = v.optJSONArray("items");
        java.util.ArrayList<JSONObject> agent = new java.util.ArrayList<>(); JSONObject last = null; long old = System.currentTimeMillis() - 12 * 3600000L;
        for (int i = 0; items != null && i < items.length(); i++) {   // every new item, not only the last one: agents, approvals, Counter Rescue …
            JSONObject x = items.optJSONObject(i); if (x == null || x.optLong("seq") <= seen || x.optLong("at") < old) continue;
            if (!x.optString("open").isEmpty()) agent.add(x); else last = x;
        }
        int from = Math.max(0, agent.size() - 4);
        for (int i = from; i < agent.size(); i++) { JSONObject x = agent.get(i); String op = x.optString("open");
            postHigh(c, 3500 + (int) (x.optLong("seq") % 40), x.optString("title", "BI agent"), x.optString("text", ""), "tool:" + (op.matches("[a-z\\-]+\\.html(#[\\w=.&-]*)?") ? op : "agents.html")); }
        if (from > 0) postHigh(c, 3499, from + (from == 1 ? " more message" : " more messages") + " from your agents", "Tap to see everything in the Agent Control Room", "tool:agents.html");
        if (last == null) return;
        if ("task".equals(last.optString("kind"))) {   // 🤖 BI Agent reminder: skip it if it already rang on this phone
            if (c.getSharedPreferences("agent_rem", Context.MODE_PRIVATE).getLong("fired_" + last.optString("id"), 0) > 0) return;
            postHigh(c, 3000 + (last.optString("id").hashCode() & 0xfff), last.optString("title", "⏰ Reminder"), last.optString("text", ""), "autopilot:todo"); return;
        }
        postHigh(c, 2700, last.optString("title", "🌅 Morning Autopilot is ready"), last.optString("text", "Tap to see it"), "autopilot:inbox");
    }
    // 🌅 the daily reminder to read today's vWork reports (time set in ✨ vWork AI → 🌅 Autopilot)
    static void autopilotReminder(Context c) {
        SharedPreferences a = c.getSharedPreferences("vai_auto", Context.MODE_PRIVATE);
        int hour = a.getInt("hour", -1); String days = a.getString("days", "1,2,3,4,5,6");
        if (hour < 0) return;
        java.util.Calendar k = java.util.Calendar.getInstance(java.util.TimeZone.getTimeZone("Asia/Kolkata"));
        String day = k.get(java.util.Calendar.YEAR) + "-" + k.get(java.util.Calendar.DAY_OF_YEAR);
        int dow = k.get(java.util.Calendar.DAY_OF_WEEK) - 1;
        if (k.get(java.util.Calendar.HOUR_OF_DAY) < hour || day.equals(a.getString("last", "")) || !("," + days + ",").contains("," + dow + ",")) return;
        a.edit().putString("last", day).apply();
        postHigh(c, 2701, "🌅 Morning Autopilot", "Tap to read today's vWork reports — the app opens each saved report, presses Query and reads all pages. Then the brief, dashboard and state messages come to you.", "autopilot:run");
    }

    static void postHigh(Context c, int id, String title, String text, String open) {
        boolean watch = open != null && open.startsWith("watch:");   // ⏱ AI Watch alerts get their own pop-up channel
        boolean agent = open != null && open.startsWith("tool:");      // 🎛 the AI agents: approvals, prepared requests, Counter Rescue
        String chId = watch ? "bi_ai_watch" : agent ? "bi_agents" : CHANNEL_LINKS;
        if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = watch ? new NotificationChannel(chId, "AI Watch alerts", NotificationManager.IMPORTANCE_HIGH) : agent ? new NotificationChannel(chId, "AI agents", NotificationManager.IMPORTANCE_HIGH) : new NotificationChannel(CHANNEL_LINKS, "Shared link activity", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription(watch ? "Pop-up for messages and mails that need you, read during your AI Watch hours" : agent ? "Pop-up when an agent needs you: approvals, prepared requests, customers at the counter" : "Pop-up when someone opens or uses a tool link you shared");
            ch.enableVibration(true);
            c.getSystemService(NotificationManager.class).createNotificationChannel(ch);
        }
        Intent i = new Intent(c, MainActivity.class).putExtra("open", open)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, id, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, chId)
                .setSmallIcon(R.drawable.ic_stat_bi)
                .setColor(0xFF4D5BF9)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
                .setAutoCancel(true)
                .setContentIntent(pi)
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setDefaults(NotificationCompat.DEFAULT_ALL)
                .setPriority(NotificationCompat.PRIORITY_HIGH);
        try { NotificationManagerCompat.from(c).notify(id, b.build()); } catch (SecurityException ignored) { }
    }

    static void post(Context c, int id, String title, String text, String open) {
        if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        ensureChannel(c);
        Intent i = new Intent(c, MainActivity.class).putExtra("open", open)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, id, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_bi)
                .setColor(0xFF4D5BF9)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
                .setAutoCancel(true)
                .setContentIntent(pi)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT);
        try { NotificationManagerCompat.from(c).notify(id, b.build()); } catch (SecurityException ignored) { }
    }

    @NonNull
    @Override
    public Result doWork() {
        Context c = getApplicationContext();
        check(c);
        if (!BuildConfig.STATE_APP) { try { autopilotReminder(c); } catch (Throwable ignored) { } try { AutoReply.sync(c); } catch (Throwable ignored) { } }   // 📨 scheduled replies set on the web
        checkUpdate(c, c.getSharedPreferences("notify", Context.MODE_PRIVATE));
        return Result.success();
    }

    /** One look at the server: new surveys, messages, agent alerts … Returns true when the server answered. Also called by FastCheck. */
    static synchronized boolean check(Context c) {
        SharedPreferences auth = c.getSharedPreferences("auth", Context.MODE_PRIVATE);
        SharedPreferences n = c.getSharedPreferences("notify", Context.MODE_PRIVATE);
        String user = auth.getString("session_user", null), token = auth.getString("session_token", null);
        if (user != null && token != null) {
            try {
                JSONObject body = new JSONObject().put("action", "notify").put("app", BuildConfig.STATE_APP ? "state" : "admin")
                        .put("username", user).put("token", token).put("device", (Build.MANUFACTURER + " " + Build.MODEL).trim())
                        .put("ver", BuildConfig.VERSION_NAME);
                JSONObject res = Net.postAuth(body);
                if (res != null && res.optBoolean("ok")) { handle(c, n, auth, res); FastCheck.set(c, res.optInt("fast")); if (!BuildConfig.STATE_APP && res.has("ivr")) InvSched.keep(c, res.optJSONArray("ivr")); return true; }   // 📦 automatic fetches planned on the web portal
                if (res != null) { FastCheck.set(c, 0); if (!BuildConfig.STATE_APP) InvSched.keep(c, null); return true; }   // logged out: no more quick looks
            } catch (Exception ignored) { }
            return false;
        }
        FastCheck.set(c, 0); if (!BuildConfig.STATE_APP) InvSched.keep(c, null);
        return true;
    }

    private static void handle(Context c, SharedPreferences n, SharedPreferences auth, JSONObject res) throws Exception {
        JSONObject sv = res.optJSONObject("surveys");
        if (sv == null) sv = new JSONObject();
        if (BuildConfig.STATE_APP) {
            JSONObject done = new JSONObject(n.getString("surveys", "{}"));
            JSONArray list = sv.optJSONArray("surveys");
            for (int i = 0; list != null && i < list.length(); i++) {
                JSONObject s = list.getJSONObject(i);
                String id = s.optString("id");
                long at = s.optLong("announcedAt");
                if (!s.optBoolean("isNew") || done.optLong(id) == at) continue;
                done.put(id, at);
                post(c, 2000 + (id.hashCode() & 0xfff), L.t(c, "notif_survey_title"), s.optString("title"), "survey:" + id);
            }
            n.edit().putString("surveys", done.toString()).apply();
            auth.edit().putInt("survey_badge", sv.optInt("pending")).apply();
        } else {
            int nr = sv.optInt("newResponses");
            if (nr > 0 && nr != n.getInt("resp", 0)) post(c, 1900, L.t(c, "notif_resp_title"), L.f(c, "notif_resp_msg", nr), "surveys");
            n.edit().putInt("resp", nr).apply();
            auth.edit().putInt("survey_badge", nr).apply();
        }
        JSONObject chat = res.optJSONObject("chat");
        if (chat != null) {
            auth.edit().putInt("chat_unread", chat.optInt("unread")).apply();
            JSONObject last = chat.optJSONObject("latest");
            if (last != null && last.optLong("ts") > n.getLong("chat_ts", 0)) {
                n.edit().putLong("chat_ts", last.optLong("ts")).apply();
                JSONObject peer = last.optJSONObject("peer");
                String who = peer == null ? "" : peer.optString("fullName");
                String topic = last.optString("topic", "");
                post(c, 1600, "✉️ " + L.f(c, "notif_chat_title", who), ("General".equals(topic) || topic.isEmpty() ? "" : topic + " · ") + last.optString("text"),
                        peer == null ? "chat" : "chat:" + peer.optString("id"));
            }
        }
        JSONObject mx = res.optJSONObject("matrix");
        if (mx != null && mx.optBoolean("pending") && n.getLong("mx_" + mx.optString("id"), 0) != mx.optLong("announcedAt")) {
            n.edit().putLong("mx_" + mx.optString("id"), mx.optLong("announcedAt")).apply();
            post(c, 1500, "🧩 " + L.t(c, "feature_matrix"), L.t(c, "matrix_popup"), "matrix");
        }
        if (!BuildConfig.STATE_APP) {
            int pr = res.optInt("pwreq");
            if (pr > n.getInt("pwreq", 0)) post(c, 1400, "🛡️ " + L.t(c, "account_security"), L.f(c, "n_reset_requests", pr), "security");
            n.edit().putInt("pwreq", pr).apply();
            auth.edit().putInt("pwreq_pending", pr).apply();
        }
        if (!BuildConfig.STATE_APP) linkNews(c, res);
        vaiNews(c, res);
        JSONObject dp = res.optJSONObject("disputes");
        if (dp != null) {
            int du = dp.optInt("unread") + dp.optInt("assigned");
            if (du > n.getInt("disp", 0)) post(c, 1300, "⚖️ " + L.t(c, "disputes"), L.f(c, "notif_disp_msg", du), "disputes");
            n.edit().putInt("disp", du).apply();
        }
        int hy = res.optInt("hygiene");
        if (BuildConfig.STATE_APP && hy > n.getInt("hyg", 0)) post(c, 1200, "🧼 " + L.t(c, "hygiene"), L.f(c, "notif_hyg_msg", hy), "hygiene");
        n.edit().putInt("hyg", hy).apply();
        int qn = res.optInt("quizNew");
        if (qn > n.getInt("quiz", 0)) post(c, 1100, "🎓 " + L.t(c, "quizzes"), L.t(c, "notif_quiz_msg"), "quiz");
        n.edit().putInt("quiz", qn).apply();
        int pn = res.optInt("pollNew");
        if (pn > n.getInt("poll", 0)) post(c, 1000, "🗳️ " + L.t(c, "polls"), L.t(c, "notif_poll_msg"), "polls");
        n.edit().putInt("poll", pn).apply();
        int ar = res.optInt("autorep");
        if (ar > 0 && n.getInt("autorep", 0) == 0) post(c, 950, "🗓️ " + L.t(c, "auto_reports"), L.t(c, "notif_autorep_msg"), "autoreports");
        n.edit().putInt("autorep", ar).apply();
        int su = res.optInt("supportUnread");
        if (su > n.getInt("support", 0)) post(c, 1800, L.t(c, "support_desk"), L.f(c, "notif_support_msg", su), "support");
        n.edit().putInt("support", su).apply();
        auth.edit().putInt("support_unread", su).apply();
    }

    private void checkUpdate(Context c, SharedPreferences n) {
        JSONObject v = Net.getJson(Net.SITE + "version.json?t=" + System.currentTimeMillis());
        if (v == null) return;
        int code = v.optInt("versionCode");
        if (code > BuildConfig.VERSION_CODE && n.getInt("update", 0) != code) {
            n.edit().putInt("update", code).apply();
            post(c, 1700, L.t(c, "notif_update_title"), L.f(c, "notif_update_msg", v.optString("versionName")), "update");
        }
    }
}
