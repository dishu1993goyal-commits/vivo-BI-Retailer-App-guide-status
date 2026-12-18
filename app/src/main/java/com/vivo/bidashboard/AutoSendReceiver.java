package com.vivo.bidashboard;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** 📨 AI Auto Reply: the scheduled time came (FIRE), "📤 Send now" in the notification (NOW), or the phone restarted (put the alarms back). */
public class AutoSendReceiver extends BroadcastReceiver {
    static final String FIRE = "com.vivo.bidashboard.RX_FIRE", NOW = "com.vivo.bidashboard.RX_NOW";
    @Override public void onReceive(Context c, Intent i) {
        String a = i.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(a) || "android.intent.action.MY_PACKAGE_REPLACED".equals(a)) { AutoReply.rearm(c); return; }
        if (FIRE.equals(a)) { AutoReply.fire(c, i.getStringExtra("id")); return; }
        if (NOW.equals(a)) {
            try { org.json.JSONObject j = new org.json.JSONObject(i.getStringExtra("job")); j.put("at", System.currentTimeMillis()); AutoReply.putQ(c, j.optString("id"), j); AutoReply.send(c, j); } catch (Throwable ignored) { }
        }
    }
}
