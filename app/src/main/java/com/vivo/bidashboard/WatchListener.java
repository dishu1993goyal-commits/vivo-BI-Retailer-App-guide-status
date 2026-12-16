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
    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        try {
            if (sbn == null || !WatchStore.inWindow(this)) return;
            String pkg = sbn.getPackageName();
            if (!WatchStore.watched(this, pkg)) return;
            Notification n = sbn.getNotification();
            if (n == null || (n.flags & Notification.FLAG_GROUP_SUMMARY) != 0 || (n.flags & Notification.FLAG_ONGOING_EVENT) != 0) return;
            Bundle x = n.extras;
            if (x == null) return;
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
            if (body.isEmpty() && title.isEmpty()) return;
            String who = conv.isEmpty() ? title : conv;
            WatchStore.add(this, pkg, "notif", who, title + (sub.isEmpty() ? "" : " · " + sub), body);
            WatchWorker.soon(this);
        } catch (Throwable ignored) { }
    }

    private static String cs(CharSequence c) { return c == null ? "" : c.toString().trim(); }
}
