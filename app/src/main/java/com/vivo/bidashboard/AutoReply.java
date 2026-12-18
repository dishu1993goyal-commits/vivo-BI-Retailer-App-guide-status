package com.vivo.bidashboard;

import android.Manifest;
import android.app.AlarmManager;
import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.RemoteInput;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.service.notification.StatusBarNotification;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;
import java.util.HashMap;
import java.util.Locale;
import java.util.TimeZone;

/**
 * 📨 AI Auto Reply & Scheduler (Admin app).
 *  1. Reads the notifications of SMS, WhatsApp, WhatsApp Business, vChat and Outlook — but acts ONLY on the contacts, groups, chats,
 *     senders and subjects set in BI (✨ vWork AI → 📨 Auto reply), and only in the set hours.
 *  2. A matching message → a pop-up notification at once; the BI AI writes a reply from the chat history / mail trail.
 *  3. The person edits it and picks a day + exact time (or "send now"); at that time the phone sends it:
 *     direct reply from the chat's own notification (works with the phone locked) → SMS (if allowed) → working the app's screen
 *     through the ✨ bubble (needs the phone unlocked: if it is locked it waits and sends as soon as it is unlocked).
 */
final class AutoReply {
    private AutoReply() { }
    static final String PREFS = "auto_reply", CH = "bi_auto_reply";
    static final String OUTLOOK = "com.microsoft.office.outlook";
    /** live reply actions / chat openers from the chats' notifications (they can't be saved to disk) */
    static final HashMap<String, Notification.Action> REPLY = new HashMap<>();
    static final HashMap<String, PendingIntent> OPEN = new HashMap<>();

    static SharedPreferences p(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
    static JSONObject cfg(Context c) { try { return new JSONObject(p(c).getString("cfg", "{}")); } catch (Throwable t) { return new JSONObject(); } }
    static String key(String pkg, String thread) { return pkg + "|" + norm(thread); }
    static String norm(String s) { return s == null ? "" : s.replaceAll("[\\u200e\\u200f\\u202a-\\u202e\\u2066-\\u2069]", "").replaceAll("\\s*\\(\\d+ (new )?messages?\\)\\s*$", "").replaceAll("\\s+", " ").trim(); }
    private static String cs(CharSequence c) { return c == null ? "" : c.toString().trim(); }

    static String appOf(Context c, String pkg) {
        if (pkg == null) return null;
        if (pkg.equals("com.whatsapp")) return "whatsapp";
        if (pkg.equals("com.whatsapp.w4b")) return "w4b";
        if (pkg.equals(OUTLOOK)) return "outlook";
        String lp = pkg.toLowerCase(Locale.ROOT);
        if (lp.contains("vchat") || WatchStore.label(c, pkg).toLowerCase(Locale.ROOT).replace(" ", "").contains("vchat")) return "vchat";
        String def = null; try { def = android.provider.Telephony.Sms.getDefaultSmsPackage(c); } catch (Throwable ignored) { }
        if (pkg.equals(def) || pkg.equals("com.google.android.apps.messaging") || pkg.equals("com.android.mms") || pkg.equals("com.android.messaging") || pkg.equals("com.samsung.android.messaging") || lp.contains(".mms") || lp.endsWith(".message") || lp.endsWith(".messaging")) return "sms";
        return null;
    }

    static boolean inHours(JSONObject cfg) {
        if (!cfg.optBoolean("on")) return false;
        Calendar k = Calendar.getInstance(TimeZone.getTimeZone("Asia/Kolkata"));
        JSONArray days = cfg.optJSONArray("days"); boolean dok = days == null;
        for (int i = 0; days != null && i < days.length(); i++) if (days.optInt(i) == k.get(Calendar.DAY_OF_WEEK) - 1) dok = true;
        if (!dok) return false;
        if (cfg.optBoolean("allDay", true)) return true;
        int now = k.get(Calendar.HOUR_OF_DAY) * 60 + k.get(Calendar.MINUTE), from = cfg.optInt("from", 540), to = cfg.optInt("to", 1260);
        return from <= to ? now >= from && now < to : now >= from || now < to;
    }
    private static boolean nameHit(String list, String name, String email, String phone) {
        String n = norm(name).toLowerCase(Locale.ROOT), dn = phone == null ? "" : phone.replaceAll("\\D", "");
        for (String t0 : list.split("[,;\\n]")) {
            String t = t0.trim().toLowerCase(Locale.ROOT); if (t.isEmpty()) continue;
            String td = t.replaceAll("\\D", "");
            if (td.length() >= 8 && (n.replaceAll("\\D", "").endsWith(td.substring(Math.max(0, td.length() - 10))) || (!dn.isEmpty() && dn.endsWith(td.substring(Math.max(0, td.length() - 10)))))) return true;
            if (n.equals(t) || n.contains(t) || (t.length() > 2 && t.contains(n) && n.length() > 2)) return true;
            if (email != null && !email.isEmpty() && email.toLowerCase(Locale.ROOT).contains(t)) return true;
        }
        return false;
    }
    static JSONObject ruleFor(JSONObject cfg, String app, String thread, boolean group, String who, String email, String phone, String subject) {
        JSONArray R = cfg.optJSONArray("rules");
        for (int i = 0; R != null && i < R.length(); i++) {
            JSONObject r = R.optJSONObject(i); if (r == null || !r.optBoolean("on", true) || !app.equals(r.optString("app"))) continue;
            String k = r.optString("kind"), m = r.optString("match");
            boolean ok = "any".equals(k) || ("contact".equals(k) && !group && nameHit(m, thread, email, phone)) || ("group".equals(k) && group && nameHit(m, thread, null, null))
                    || ("chat".equals(k) && nameHit(m, thread, email, phone)) || ("sender".equals(k) && (nameHit(m, who, email, phone) || nameHit(m, thread, email, phone)));
            if ("subject".equals(k)) for (String w : m.split("[,;\\n]")) if (!w.trim().isEmpty() && subject.toLowerCase(Locale.ROOT).contains(w.trim().toLowerCase(Locale.ROOT))) ok = true;
            if (ok) return r;
        }
        return null;
    }

    // ---------------------------------------------------------------- 1 · a notification came in
    static void onPosted(Context c, StatusBarNotification sbn) {
        try {
            if (BuildConfig.STATE_APP || sbn == null) return;
            String pkg = sbn.getPackageName(), app = appOf(c, pkg); if (app == null) return;
            Notification n = sbn.getNotification();
            if (n == null || (n.flags & Notification.FLAG_GROUP_SUMMARY) != 0 || (n.flags & Notification.FLAG_ONGOING_EVENT) != 0) return;
            Bundle x = n.extras; if (x == null) return;
            String title = norm(cs(x.getCharSequence(Notification.EXTRA_TITLE))), conv = norm(cs(x.getCharSequence(Notification.EXTRA_CONVERSATION_TITLE)));
            boolean group = x.getBoolean("android.isGroupConversation", false) || (!conv.isEmpty() && !conv.equals(title));
            String thread = conv.isEmpty() ? title : conv;
            if ("whatsapp".equals(app) || "w4b".equals(app)) { int ci = title.indexOf(": "); if (conv.isEmpty() && ci > 0 && title.contains(" @ ")) { thread = title.substring(title.indexOf(" @ ") + 3); group = true; } else if (conv.isEmpty() && ci > 0) { thread = title.substring(0, ci); group = true; } }
            if (thread.isEmpty() || thread.equalsIgnoreCase("whatsapp")) return;
            // the messages in the notification (messaging style: the last ones of this chat, oldest first)
            String meName = ""; try { Object mu = x.get("android.messagingUser"); if (Build.VERSION.SDK_INT >= 28 && mu instanceof android.app.Person) meName = cs(((android.app.Person) mu).getName()); else meName = cs(x.getCharSequence("android.selfDisplayName")); } catch (Throwable ignored) { }
            JSONArray hist = new JSONArray(); String last = "", lastWho = ""; long lastT = 0; boolean lastMine = false;
            android.os.Parcelable[] msgs = x.getParcelableArray(Notification.EXTRA_MESSAGES);
            if (msgs != null) for (android.os.Parcelable pa : msgs) {
                if (!(pa instanceof Bundle)) continue; Bundle m = (Bundle) pa;
                String who = cs(m.getCharSequence("sender")), t = cs(m.getCharSequence("text")); long tm = m.getLong("time");
                if (who.isEmpty() && Build.VERSION.SDK_INT >= 28) { try { Object sp = m.get("sender_person"); if (sp instanceof android.app.Person) who = cs(((android.app.Person) sp).getName()); } catch (Throwable ignored) { } }
                boolean mine = who.isEmpty() || who.equalsIgnoreCase(meName) || who.equalsIgnoreCase("you") || who.equalsIgnoreCase("me") || who.equals("आप");
                if (t.isEmpty()) continue;
                hist.put(new JSONObject().put("me", mine).put("who", who).put("text", t).put("at", tm));
                last = t; lastWho = who; lastT = tm; lastMine = mine;
            }
            String subject = "", body;
            CharSequence big = x.getCharSequence(Notification.EXTRA_BIG_TEXT); String text = cs(x.getCharSequence(Notification.EXTRA_TEXT));
            if ("outlook".equals(app)) { subject = text.split("\n")[0]; body = cs(big != null ? big : text); }
            else body = last.isEmpty() ? cs(big != null ? big : text) : last;
            if (lastMine && !last.isEmpty()) return;   // our own reply showing in the chat's notification
            if (body.isEmpty()) return;
            String email = "", phone = "";
            try {
                java.util.ArrayList<?> ppl = Build.VERSION.SDK_INT >= 28 ? x.getParcelableArrayList("android.people.list") : null;
                if (ppl != null && Build.VERSION.SDK_INT >= 28) for (Object o : ppl) if (o instanceof android.app.Person) { String uri = String.valueOf(((android.app.Person) o).getUri()); if (uri.startsWith("mailto:")) email = uri.substring(7); else if (uri.startsWith("tel:")) phone = uri.substring(4); }
                String[] pp = x.getStringArray(Notification.EXTRA_PEOPLE);
                if (pp != null) for (String uri : pp) { if (uri == null) continue; if (uri.startsWith("mailto:") && email.isEmpty()) email = uri.substring(7); else if (uri.startsWith("tel:") && phone.isEmpty()) phone = uri.substring(4); }
            } catch (Throwable ignored) { }
            if ("outlook".equals(app) && email.isEmpty()) { java.util.regex.Matcher em = java.util.regex.Pattern.compile("[\\w.+-]+@[\\w-]+\\.[\\w.]+").matcher(title + " " + body); if (em.find()) email = em.group(); }
            recent(c, app, thread, group);
            JSONObject cfg = cfg(c), rule = ruleFor(cfg, app, thread, group, "outlook".equals(app) ? title : lastWho, email, phone, subject);
            if (rule == null) return;
            // keep the chat's reply action + opener for sending later
            String k = key(pkg, thread);
            Notification.Action ra = replyAction(n); if (ra != null) REPLY.put(k, ra);
            if (n.contentIntent != null) OPEN.put(k, n.contentIntent);
            if (!inHours(cfg)) return;
            String sig = Integer.toHexString((k + "|" + lastT + "|" + body).hashCode());
            SharedPreferences sp = p(c); String seen = sp.getString("seen", "");
            if (seen.contains("," + sig + ",")) return;
            String[] sa = seen.split(","); StringBuilder ns = new StringBuilder(",");
            for (int i = Math.max(0, sa.length - 300); i < sa.length; i++) if (!sa[i].isEmpty()) ns.append(sa[i]).append(',');
            sp.edit().putString("seen", ns.append(sig).append(',').toString()).apply();
            final JSONObject in = new JSONObject().put("action", "vai-rx-in").put("rule", rule.optString("id")).put("app", app).put("pkg", pkg).put("thread", thread).put("who", "outlook".equals(app) ? title : thread)
                    .put("sender", lastWho).put("group", group).put("email", email).put("phone", phone).put("subject", subject).put("msg", body).put("at", lastT > 0 ? lastT : System.currentTimeMillis()).put("hist", hist).put("local", sig);
            final int nid = 4000 + (k.hashCode() & 0xfff);
            pop(c, nid, "📩 " + thread + " · " + label(app), body, "✍️ BI AI is writing a reply…", null);
            final Context ac = c.getApplicationContext();
            new Thread(() -> {
                JSONObject r = call(ac, in);
                JSONObject it = r == null ? null : r.optJSONObject("item");
                if (it == null) { pop(ac, nid, "📩 " + in.optString("thread") + " · " + label(in.optString("app")), in.optString("msg"), "⚠ Couldn't write a reply now — open BI to reply", null); return; }
                String head = (it.optString("summary").isEmpty() ? "" : "💡 " + it.optString("summary") + "\n") + "✍️ " + it.optString("draft");
                if ("scheduled".equals(it.optString("st"))) { schedule(ac, job(it)); head += "\n⏰ Will send " + when(it.optLong("sendAt")); }
                pop(ac, nid, ("high".equals(it.optString("urgency")) ? "🔴 " : "📩 ") + in.optString("thread") + " · reply ready", in.optString("msg"), head, it);
            }).start();
        } catch (Throwable ignored) { }
    }
    static Notification.Action replyAction(Notification n) {
        try {
            if (n.actions != null) for (Notification.Action a : n.actions) if (a.getRemoteInputs() != null && a.getRemoteInputs().length > 0) return a;
            Notification.WearableExtender w = new Notification.WearableExtender(n);
            for (Notification.Action a : w.getActions()) if (a.getRemoteInputs() != null && a.getRemoteInputs().length > 0) return a;
        } catch (Throwable ignored) { }
        return null;
    }
    static String label(String app) { switch (app == null ? "" : app) { case "whatsapp": return "WhatsApp"; case "w4b": return "WA Business"; case "vchat": return "vChat"; case "outlook": return "Outlook"; case "sms": return "SMS"; default: return app; } }
    static String when(long at) { return new java.text.SimpleDateFormat("EEE d MMM, h:mm a", Locale.ENGLISH).format(new java.util.Date(at)); }
    /** chats / groups / senders seen lately in these apps (on this phone only) — to pick from in BI */
    static void recent(Context c, String app, String thread, boolean group) {
        try { SharedPreferences sp = p(c); JSONArray a = new JSONArray(sp.getString("recent", "[]")), out = new JSONArray();
            out.put(new JSONObject().put("app", app).put("name", thread).put("group", group).put("at", System.currentTimeMillis()));
            for (int i = 0; i < a.length() && out.length() < 60; i++) { JSONObject o = a.optJSONObject(i); if (o != null && !(o.optString("app").equals(app) && o.optString("name").equals(thread))) out.put(o); }
            sp.edit().putString("recent", out.toString()).apply(); } catch (Throwable ignored) { }
    }

    // ---------------------------------------------------------------- pop-up notifications
    static void channel(Context c) {
        if (Build.VERSION.SDK_INT >= 26) { NotificationChannel ch = new NotificationChannel(CH, "AI Auto Reply", NotificationManager.IMPORTANCE_HIGH); ch.setDescription("New messages from the chats you set, AI reply drafts, scheduled sends"); ch.enableVibration(true); c.getSystemService(NotificationManager.class).createNotificationChannel(ch); }
    }
    static void pop(Context c, int id, String title, String msg, String extra, JSONObject item) {
        try {
            if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
            channel(c);
            Intent open = new Intent(c, MainActivity.class).putExtra("open", "autopilot:reply" + (item != null ? "=" + item.optString("id") : "")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            NotificationCompat.Builder b = new NotificationCompat.Builder(c, CH).setSmallIcon(R.drawable.ic_stat_bi).setColor(0xFF4D5BF9).setContentTitle(title)
                    .setContentText(extra == null ? msg : extra).setStyle(new NotificationCompat.BigTextStyle().bigText((msg == null || msg.isEmpty() ? "" : "“" + (msg.length() > 400 ? msg.substring(0, 400) + "…" : msg) + "”\n\n") + (extra == null ? "" : extra)))
                    .setPriority(NotificationCompat.PRIORITY_HIGH).setCategory(NotificationCompat.CATEGORY_MESSAGE).setAutoCancel(true).setOnlyAlertOnce(item != null)
                    .setContentIntent(PendingIntent.getActivity(c, id, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
            if (item != null && !item.optString("draft").isEmpty() && !"sent".equals(item.optString("st"))) {
                Intent now = new Intent(c, AutoSendReceiver.class).setAction(AutoSendReceiver.NOW).putExtra("job", job(item).toString()).putExtra("nid", id);
                b.addAction(0, "📤 Send now", PendingIntent.getBroadcast(c, id + 1, now, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
                b.addAction(0, "✏️ Edit / schedule", PendingIntent.getActivity(c, id + 2, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
            }
            NotificationManagerCompat.from(c).notify(id, b.build());
        } catch (Throwable ignored) { }
    }
    static JSONObject job(JSONObject it) {
        JSONObject j = new JSONObject();
        try { j.put("id", it.optString("id")).put("at", it.optLong("sendAt", it.optLong("at"))).put("text", it.optString("draft", it.optString("text"))).put("app", it.optString("app")).put("pkg", it.optString("pkg")).put("thread", it.optString("thread"))
                .put("who", it.optString("who")).put("to", it.optString("to", it.optString("email"))).put("subj", it.optString("subj")).put("phone", it.optString("phone")); } catch (Throwable ignored) { }
        return j;
    }

    // ---------------------------------------------------------------- 2 · server calls
    static JSONObject call(Context c, JSONObject body) {
        try {
            SharedPreferences a = c.getSharedPreferences("auth", Context.MODE_PRIVATE);
            String u = a.getString("session_user", null), t = a.getString("session_token", null); if (u == null || t == null) return null;
            body.put("app", "admin").put("username", u).put("token", t);
            JSONObject r = Net.postAuth(body); return r != null && r.optBoolean("ok") ? r : null;
        } catch (Throwable e) { return null; }
    }
    static void report(Context c, String id, String st, String how, String err) {
        final Context ac = c.getApplicationContext();
        new Thread(() -> { try { call(ac, new JSONObject().put("action", "vai-rx-done").put("id", id).put("st", st).put("how", how).put("err", err == null ? "" : err).put("at", System.currentTimeMillis())); } catch (Throwable ignored) { } }).start();
    }
    /** settings + every scheduled message from BI (also those set on the web). Call off the UI thread. */
    static int sync(Context c) {
        if (BuildConfig.STATE_APP) return 0;
        try {
            JSONObject r = call(c, new JSONObject().put("action", "vai-rx-sync")); if (r == null) return -1;
            if (r.optJSONObject("cfg") != null) p(c).edit().putString("cfg", r.optJSONObject("cfg").toString()).apply();
            JSONArray S = r.optJSONArray("sched"); JSONObject Q = queue(c); java.util.HashSet<String> keep = new java.util.HashSet<>(); int n = 0;
            for (int i = 0; S != null && i < S.length(); i++) {
                JSONObject j = S.getJSONObject(i); keep.add(j.optString("id"));
                JSONObject old = Q.optJSONObject(j.optString("id"));
                if ("waiting".equals(j.optString("st")) && old != null) continue;
                if (old == null || old.optLong("at") != j.optLong("at") || !old.optString("text").equals(j.optString("text"))) { schedule(c, j); n++; }
            }
            java.util.Iterator<String> it = Q.keys(); java.util.ArrayList<String> drop = new java.util.ArrayList<>();
            while (it.hasNext()) { String id = it.next(); if (!keep.contains(id)) drop.add(id); }
            for (String id : drop) cancel(c, id);
            return n;
        } catch (Throwable t) { return -1; }
    }

    // ---------------------------------------------------------------- 3 · schedule + send at the exact time
    static JSONObject queue(Context c) { try { return new JSONObject(p(c).getString("q", "{}")); } catch (Throwable t) { return new JSONObject(); } }
    static synchronized void putQ(Context c, String id, JSONObject j) { try { JSONObject Q = queue(c); if (j == null) Q.remove(id); else Q.put(id, j); p(c).edit().putString("q", Q.toString()).apply(); } catch (Throwable ignored) { } }
    static PendingIntent alarmPi(Context c, String id) { return PendingIntent.getBroadcast(c, ("rx" + id).hashCode(), new Intent(c, AutoSendReceiver.class).setAction(AutoSendReceiver.FIRE).putExtra("id", id), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT); }
    static boolean exactOk(Context c) { if (Build.VERSION.SDK_INT < 31) return true; try { return ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).canScheduleExactAlarms(); } catch (Throwable t) { return false; } }
    static void schedule(Context c, JSONObject j) {
        String id = j.optString("id"); long at = j.optLong("at"); if (id.isEmpty() || at <= 0) return;
        putQ(c, id, j);
        if (at <= System.currentTimeMillis() + 1500) { fire(c, id); return; }   // the time has passed (phone was off) or it's "now"
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE); PendingIntent pi = alarmPi(c, id);
        try { if (exactOk(c)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi); else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi); }
        catch (SecurityException e) { am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi); }
    }
    static void cancel(Context c, String id) { try { ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).cancel(alarmPi(c, id)); } catch (Throwable ignored) { } putQ(c, id, null); }
    /** after a restart: set every alarm again */
    static void rearm(Context c) { JSONObject Q = queue(c); java.util.Iterator<String> it = Q.keys(); java.util.ArrayList<JSONObject> L2 = new java.util.ArrayList<>(); while (it.hasNext()) { JSONObject j = Q.optJSONObject(it.next()); if (j != null) L2.add(j); } for (JSONObject j : L2) if (!j.optBoolean("waiting")) schedule(c, j); }

    static void fire(Context c, String id) { JSONObject j = queue(c).optJSONObject(id); if (j != null) send(c, j); }
    static boolean unlocked(Context c) {
        try { KeyguardManager km = (KeyguardManager) c.getSystemService(Context.KEYGUARD_SERVICE); PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE); return pm.isInteractive() && !km.isKeyguardLocked(); } catch (Throwable t) { return false; }
    }
    /** send one message now. Order: the chat's own reply button (works locked) → SMS → the app's screen (unlocked) → wait for unlock */
    static void send(Context c, JSONObject j) {
        final Context ac = c.getApplicationContext(); final String id = j.optString("id"), app = j.optString("app"), text = j.optString("text");
        final int nid = 4000 + (key(j.optString("pkg"), j.optString("thread")).hashCode() & 0xfff);
        if (text.trim().isEmpty()) { done(ac, j, nid, false, "", "The message is empty"); return; }
        Notification.Action ra = REPLY.get(key(j.optString("pkg"), j.optString("thread")));
        if (ra != null) {
            try {
                Intent fill = new Intent(); Bundle res = new Bundle();
                for (RemoteInput ri : ra.getRemoteInputs()) res.putCharSequence(ri.getResultKey(), text);
                RemoteInput.addResultsToIntent(ra.getRemoteInputs(), fill, res);
                ra.actionIntent.send(ac, 0, fill);
                done(ac, j, nid, true, "direct", null); return;
            } catch (Throwable e) { REPLY.remove(key(j.optString("pkg"), j.optString("thread"))); }
        }
        if ("sms".equals(app) && !j.optString("phone").isEmpty() && ac.checkSelfPermission(Manifest.permission.SEND_SMS) == PackageManager.PERMISSION_GRANTED) {
            try { android.telephony.SmsManager sm = Build.VERSION.SDK_INT >= 31 ? ac.getSystemService(android.telephony.SmsManager.class) : android.telephony.SmsManager.getDefault();
                sm.sendMultipartTextMessage(j.optString("phone"), null, sm.divideMessage(text), null, null); done(ac, j, nid, true, "sms", null); return; } catch (Throwable ignored) { }
        }
        if (VchatAiService.instance == null) { done(ac, j, nid, false, "", "Couldn't send by itself: the chat's notification is gone and the ✨ bubble (Accessibility) is off. Tap to send it yourself."); return; }
        if (!unlocked(ac)) {
            try { j.put("waiting", true); } catch (Throwable ignored) { } putQ(ac, id, j);
            pop(ac, nid, "🔒 Unlock to send to " + j.optString("thread"), text, "⏰ It's time — unlock the phone and BI sends it at once.", null);
            report(ac, id, "waiting", "", "Waiting for the phone to be unlocked"); return;
        }
        android.os.Handler h = new android.os.Handler(android.os.Looper.getMainLooper());
        h.post(() -> { VchatAiService s = VchatAiService.instance; if (s == null) { done(ac, j, nid, false, "", "The ✨ bubble stopped"); return; }
            s.uiSend(j, OPEN.get(key(j.optString("pkg"), j.optString("thread"))), (ok, err) -> done(ac, j, nid, ok, "screen", err)); });
    }
    /** the phone was unlocked: send everything that was waiting for it */
    static void unlockedNow(Context c) {
        JSONObject Q = queue(c); java.util.Iterator<String> it = Q.keys(); java.util.ArrayList<JSONObject> L2 = new java.util.ArrayList<>();
        while (it.hasNext()) { JSONObject j = Q.optJSONObject(it.next()); if (j != null && (j.optBoolean("waiting") || j.optLong("at") <= System.currentTimeMillis())) L2.add(j); }
        long d = 1200; android.os.Handler h = new android.os.Handler(android.os.Looper.getMainLooper());
        for (JSONObject j : L2) { h.postDelayed(() -> send(c, j), d); d += 12000; }
    }
    static void done(Context c, JSONObject j, int nid, boolean ok, String how, String err) {
        String id = j.optString("id");
        putQ(c, id, null);
        report(c, id, ok ? "sent" : "failed", how, err);
        if (ok) pop(c, nid, "✅ Sent to " + j.optString("thread") + " · " + label(j.optString("app")), "", j.optString("text"), null);
        else {
            try { ((android.content.ClipboardManager) c.getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(android.content.ClipData.newPlainText("reply", j.optString("text"))); } catch (Throwable ignored) { }
            pop(c, nid, "⚠ Not sent to " + j.optString("thread"), j.optString("text"), (err == null ? "Couldn't send" : err) + "\n(The message is copied — paste it in the chat.)", null);
        }
    }
}
