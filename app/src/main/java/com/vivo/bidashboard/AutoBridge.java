package com.vivo.bidashboard;

import android.Manifest;
import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.webkit.JavascriptInterface;

import org.json.JSONObject;

/** 📨 AI Auto Reply in the BI page (window.BIAuto): what the phone can do, settings, chats seen lately, schedule / cancel / send now. */
public class AutoBridge {
    private final Activity a;
    public AutoBridge(Activity a) { this.a = a; }

    @JavascriptInterface public String version() { return "1"; }
    /** {listener, bubble, exact, sms, battery, notify} */
    @JavascriptInterface public String status() {
        try {
            String en = Settings.Secure.getString(a.getContentResolver(), "enabled_notification_listeners");
            boolean listener = en != null && en.contains(new ComponentName(a, WatchListener.class).flattenToString());
            boolean battery = true; try { battery = ((android.os.PowerManager) a.getSystemService(Activity.POWER_SERVICE)).isIgnoringBatteryOptimizations(a.getPackageName()); } catch (Throwable ignored) { }
            boolean notify = Build.VERSION.SDK_INT < 33 || a.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
            return new JSONObject().put("listener", listener).put("live", WatchListener.live != null).put("bubble", VchatAiService.instance != null).put("exact", AutoReply.exactOk(a))
                    .put("sms", a.checkSelfPermission(Manifest.permission.SEND_SMS) == PackageManager.PERMISSION_GRANTED).put("battery", battery).put("notify", notify).put("queue", AutoReply.queue(a).length()).toString();
        } catch (Throwable t) { return "{}"; }
    }
    /** open the right settings page: notif · bubble · exact · battery · sms · notify */
    @JavascriptInterface public void open(String what) {
        a.runOnUiThread(() -> {
            try {
                switch (what == null ? "" : what) {
                    case "notif": a.startActivity(new Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS")); break;
                    case "bubble": a.startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)); break;
                    case "exact": if (Build.VERSION.SDK_INT >= 31) a.startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + a.getPackageName()))); break;
                    case "battery": a.startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + a.getPackageName()))); break;
                    case "sms": a.requestPermissions(new String[]{Manifest.permission.SEND_SMS}, 2311); break;
                    case "notify": if (Build.VERSION.SDK_INT >= 33) a.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 2312); break;
                    case "app": a.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + a.getPackageName()))); break;
                }
            } catch (Throwable t) { try { a.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + a.getPackageName()))); } catch (Throwable ignored) { } }
        });
    }
    @JavascriptInterface public void setCfg(String json) { try { new JSONObject(json); AutoReply.p(a).edit().putString("cfg", json).apply(); } catch (Throwable ignored) { } }
    @JavascriptInterface public String recent() { return AutoReply.p(a).getString("recent", "[]"); }
    @JavascriptInterface public String queue() { return AutoReply.queue(a).toString(); }
    /** {id, at, text, app, pkg, thread, who, to, subj, phone} */
    @JavascriptInterface public String schedule(String json) { try { AutoReply.schedule(a, new JSONObject(json)); return "ok"; } catch (Throwable t) { return "error"; } }
    @JavascriptInterface public void cancel(String id) { AutoReply.cancel(a, id); }
    @JavascriptInterface public String sendNow(String json) {
        try { JSONObject j = new JSONObject(json); j.put("at", System.currentTimeMillis()); AutoReply.putQ(a, j.optString("id"), j); AutoReply.send(a, j); return "ok"; } catch (Throwable t) { return "error"; }
    }
    /** settings + scheduled messages from BI now (also those set on the web) */
    @JavascriptInterface public void sync() { new Thread(() -> AutoReply.sync(a.getApplicationContext())).start(); }
}
