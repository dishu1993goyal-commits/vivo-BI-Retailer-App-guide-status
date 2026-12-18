package com.vivo.bidashboard;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

/** ⏰ a BI Agent reminder rings: a pop-up notification that opens 🤖 BI Agent → To-dos. Also puts reminders back after a restart. */
public class AgentReminder extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        SharedPreferences p = c.getSharedPreferences("agent_rem", Context.MODE_PRIVATE);
        if (Intent.ACTION_BOOT_COMPLETED.equals(i.getAction()) || "android.intent.action.MY_PACKAGE_REPLACED".equals(i.getAction())) {
            for (String k : p.getAll().keySet()) {
                if (!k.startsWith("at_")) continue; String id = k.substring(3); long at = p.getLong(k, 0);
                p.edit().remove(k).apply();   // schedule() skips ids it thinks are set
                if (at > System.currentTimeMillis()) AgentBridge.schedule(c, id, at, p.getString("t_" + id, "⏰ Reminder"), p.getString("x_" + id, ""));
            }
            return;
        }
        String id = i.getStringExtra("id");
        if (id == null) return;
        p.edit().remove("at_" + id).putLong("fired_" + id, System.currentTimeMillis()).apply();   // the server copy of this reminder is then not shown again
        NotifyWorker.postHigh(c, 3000 + (id.hashCode() & 0xfff), i.getStringExtra("title"), i.getStringExtra("text"), "autopilot:todo");
    }
}
