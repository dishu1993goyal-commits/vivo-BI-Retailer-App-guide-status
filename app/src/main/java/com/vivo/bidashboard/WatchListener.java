package com.vivo.bidashboard;

import android.app.Notification;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

/**
 * ⏱ AI Watch: reads the notifications of the watched apps (vChat, Outlook, WhatsApp…) during the set hours —
 * also when those apps are closed — and adds them to the day's log. Turned on by the person in
 * Settings → Notification access → vivo BI Dashboard. Never replies, never dismisses anything.
 */
public class WatchListener extends NotificationListenerService {
    static volatile WatchListener live;
    @Override public void onListenerConnected() { live = this; }
    @Override public void onListenerDisconnected() { if (live == this) live = null; }

    /** 🔄 Read now: the notifications of the watched apps that are on the phone right now (any time of day). -1 = not connected yet. */
    static int snapshot(android.content.Context c) {
        WatchListener l = live;
        if (l == null) {
            try { if (android.os.Build.VERSION.SDK_INT >= 24) requestRebind(new android.content.ComponentName(c, WatchListener.class)); } catch (Throwable ignored) { }
            return -1;
        }
        int n = 0;
        try { StatusBarNotification[] a = l.getActiveNotifications(); if (a != null) for (StatusBarNotification s : a) if (l.read(s)) n++; } catch (Throwable ignored) { }
        return n;
    }
    /** what is in the notification shade now, per app: {pkg: [name, count, watched]} — shown under 🔄 Read now */
    static org.json.JSONObject shade(android.content.Context c) {
        org.json.JSONObject o = new org.json.JSONObject();
        WatchListener l = live; if (l == null) return o;
        try { StatusBarNotification[] a = l.getActiveNotifications(); if (a != null) for (StatusBarNotification s : a) {
            String p = s.getPackageName(); org.json.JSONArray e = o.optJSONArray(p);
            if (e == null) { e = new org.json.JSONArray().put(WatchStore.label(c, p)).put(0).put(WatchStore.watched(c, p)); o.put(p, e); }
            e.put(1, e.optInt(1) + 1);
        } } catch (Throwable ignored) { }
        return o;
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        try {
            AutoReply.onPosted(this, sbn);   // 📨 AI Auto Reply (its own chats and hours)
            if (sbn == null || !WatchStore.inWindow(this)) return;
            if (read(sbn)) WatchWorker.soon(this);
        } catch (Throwable ignored) { }
    }

    private boolean read(StatusBarNotification sbn) {
        try {
            if (sbn == null) return false;
            String pkg = sbn.getPackageName();
            if (!WatchStore.watched(this, pkg)) return false;
            Notification n = sbn.getNotification();
            if (n == null || (n.flags & Notification.FLAG_GROUP_SUMMARY) != 0 || (n.flags & Notification.FLAG_ONGOING_EVENT) != 0) return false;
            Bundle x = n.extras;
            if (x == null) return false;
            String title = cs(x.getCharSequence(Notification.EXTRA_TITLE));
            String conv = cs(x.getCharSequence(Notification.EXTRA_CONVERSATION_TITLE));
            String sub = cs(x.getCharSequence(Notification.EXTRA_SUB_TEXT));
            StringBuilder text = new StringBuilder();
            CharSequence big = x.getCharSequence(Notification.EXTRA_BIG_TEXT);
            text.append(cs(big != null ? big : x.getCharSequence(Notification.EXTRA_TEXT)));
            CharSequence[] lines = x.getCharSequenceArray(Notification.EXTRA_TEXT_LINES);   // inbox style: several mails / messages
            if (lines != null) for (CharSequence l : lines) { String s = cs(l); if (!s.isEmpty() && text.indexOf(s) < 0) text.append("\n").append(s); }
            android.os.Parcelable[] msgs = x.getParcelableArray(Notification.EXTRA_MESSAGES);   // messaging style: the last messages of the chat
            if (msgs != null) {
                for (android.os.Parcelable p : msgs) {
                    if (!(p instanceof Bundle)) continue;
                    Bundle m = (Bundle) p;
                    String who = cs(m.getCharSequence("sender")), t = cs(m.getCharSequence("text"));
                    String line = (who.isEmpty() ? "" : who + ": ") + t;
                    if (!t.isEmpty() && text.indexOf(t) < 0) text.append("\n").append(line);
                }
            }
            String body = text.toString().trim();
            if (body.isEmpty() && title.isEmpty()) return false;
            String who = conv.isEmpty() ? title : conv;
            WatchStore.add(this, pkg, "notif", who, title + (sub.isEmpty() ? "" : " · " + sub), body);
            return true;
        } catch (Throwable ignored) { return false; }
    }

    private static String cs(CharSequence c) { return c == null ? "" : c.toString().trim(); }
}
