package com.vivo.bidashboard;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import android.widget.Toast;

import org.json.JSONObject;

/** ✨ BI AI sheet: opened from the vChat bubble, from "select text → ✨ BI AI", or from Share. Shows the BI page in vChat mode. */
public class VchatAiActivity extends Activity {
    private static final String SITE = "https://vivo-business-innovation-dashboard-22.netlify.app/", PAGE = SITE + "portalbot-ai.html?vchat=1";
    private String text = "", source = "", from = "";
    private boolean processText, readOnly = true;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private WebView web;

    @Override protected void onCreate(Bundle s) {
        super.onCreate(s);
        Intent i = getIntent();
        from = i.getStringExtra("from") == null ? "" : i.getStringExtra("from");
        if (Intent.ACTION_PROCESS_TEXT.equals(i.getAction())) {
            processText = true;
            CharSequence t = i.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT);
            text = t == null ? "" : t.toString();
            readOnly = i.getBooleanExtra(Intent.EXTRA_PROCESS_TEXT_READONLY, true);
            source = "selected text"; from = "select";
        } else if (Intent.ACTION_SEND.equals(i.getAction()) || Intent.ACTION_SEND_MULTIPLE.equals(i.getAction())) {
            CharSequence t = i.getCharSequenceExtra(Intent.EXTRA_TEXT);
            text = t == null ? "" : t.toString(); from = "share";
            java.util.ArrayList<android.net.Uri> us = new java.util.ArrayList<>();
            try {
                if (Intent.ACTION_SEND_MULTIPLE.equals(i.getAction())) { java.util.ArrayList<android.net.Uri> l = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM); if (l != null) us.addAll(l); }
                else { android.net.Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM); if (u != null) us.add(u); }
            } catch (Throwable ignored) { }
            for (android.net.Uri u : us) addFile(u);
            source = files.length() > 0 ? "shared file" + (files.length() > 1 ? "s" : "") : "shared text";
        } else if (Intent.ACTION_VIEW.equals(i.getAction()) && i.getData() != null) {   // "Open with → BI AI" for an Excel / CSV / PDF file
            text = ""; from = "share";
            try { addFile(i.getData()); } catch (Throwable ignored) { }
            source = "opened file";
        } else {
            text = VchatAiService.lastText == null ? "" : VchatAiService.lastText;
            source = VchatAiService.lastApp == null || VchatAiService.lastApp.isEmpty() ? "vChat" : VchatAiService.lastApp;
        }
        web = new WebView(this);
        web.setBackgroundColor(Color.WHITE);
        WebSettings ws = web.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, android.webkit.ValueCallback<android.net.Uri[]> cb, FileChooserParams p) {
                if (pick != null) pick.onReceiveValue(null);
                pick = cb;
                try { Intent it = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true); startActivityForResult(Intent.createChooser(it, "Choose a file"), 41); }
                catch (Throwable t) { pick = null; return false; }
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !"vivo-business-innovation-dashboard-22.netlify.app".equals(r.getUrl().getHost()); }
        });
        web.addJavascriptInterface(new Bridge(), "BIApp");
        web.addJavascriptInterface(new VBridge(), "BIVchat");
        web.addJavascriptInterface(new SaveBridge(), "AndroidDL");
        agent = new AgentBridge(this, web);   // 🤖 BI Agent: apps, screens, calls, WhatsApp, mail, alarms, reminders; voice in / out
        web.addJavascriptInterface(agent, "BIAgent"); web.addJavascriptInterface(agent, "BISpeech"); web.addJavascriptInterface(agent, "BITTS");
        if (!BuildConfig.STATE_APP) web.addJavascriptInterface(new AutoBridge(this), "BIAuto");   // 📨 AI Auto Reply
        setContentView(web);
        // straight into 🛟 War Room / 🀄 Mandarin Bridge: from the EN bubble's menu, or from Share / select text → "War Room" / "Mandarin Bridge"
        String pg = i.getStringExtra("page"); if (pg == null) pg = ""; String as = i.getComponent() == null ? "" : i.getComponent().getClassName();
        if (as.endsWith("ToWarRoom")) pg = "warroom"; else if (as.endsWith("ToMandarin")) pg = "mandarin";
        web.loadUrl(pg.equals("warroom") || pg.equals("mandarin") ? SITE + pg + ".html?sheet=1&v=" + System.currentTimeMillis() : PAGE);
    }

    @Override public void onBackPressed() { if (web != null && web.canGoBack()) web.goBack(); else finish(); }
    private AgentBridge agent;
    @Override protected void onDestroy() { if (agent != null) agent.destroy(); if (web != null) { try { web.destroy(); } catch (Throwable ignored) { } } super.onDestroy(); }

    private class Bridge {
        @JavascriptInterface public String getAuth() {
            SharedPreferences p = getSharedPreferences("auth", MODE_PRIVATE);
            try { return new JSONObject().put("app", BuildConfig.STATE_APP ? "state" : "admin").put("username", p.getString("session_user", "")).put("token", p.getString("session_token", "")).toString(); }
            catch (Exception e) { return "{}"; }
        }
    }
    private class VBridge {
        @JavascriptInterface public String getText() { return text; }
        @JavascriptInterface public String getSource() { return source; }
        /** 🤖 Do it: close this sheet and let the bubble work the app for the command */
        @JavascriptInterface public void doAction(String cmd) { final String c = cmd == null ? "" : cmd; ui.post(() -> { finish(); ui.postDelayed(() -> { if (VchatAiService.instance != null) VchatAiService.instance.startAgent(c); else Toast.makeText(getApplicationContext(), "Turn on the ✨ BI AI bubble in Accessibility first", Toast.LENGTH_LONG).show(); }, 600); }); }
        /** 🀄 English on the screen itself: close this sheet and lay the English over the app behind it */
        @JavascriptInterface public boolean canLive() { return "bubble".equals(from) && VchatAiService.instance != null; }
        @JavascriptInterface public void liveEnglish() { ui.post(() -> { finish(); ui.postDelayed(() -> { if (VchatAiService.instance != null) VchatAiService.instance.liveEnglish(); }, 500); }); }
        @JavascriptInterface public String getPkg() { return "bubble".equals(from) && VchatAiService.lastPkg != null ? VchatAiService.lastPkg : ""; }
        @JavascriptInterface public String getFiles() { return files.toString(); }
        @JavascriptInterface public String getShots() { try { org.json.JSONArray a = new org.json.JSONArray(); if ("bubble".equals(from)) for (String u : VchatAiService.lastShots) a.put(u); return a.toString(); } catch (Throwable t) { return "[]"; } }
        @JavascriptInterface public int pages() { return "bubble".equals(from) ? VchatAiService.lastPages : 1; }
        /** ⏺ read several screens: close this sheet; every vChat screen opened or scrolled is read until the red bubble is tapped. */
        @JavascriptInterface public boolean canRecord() { return VchatAiService.instance != null; }
        @JavascriptInterface public void startReading() { ui.post(() -> { finish(); ui.postDelayed(() -> { if (VchatAiService.instance != null) VchatAiService.instance.startRecording(); }, 400); }); }
        @JavascriptInterface public boolean canMore() { return "bubble".equals(from) && VchatAiService.instance != null; }
        /** 📚 whole page: close this sheet, scroll the vChat screen down a few times reading as it goes, then come back. */
        @JavascriptInterface public void openBI(String page) { final String pg = page == null ? "" : page; ui.post(() -> { try { startActivity(new android.content.Intent(VchatAiActivity.this, MainActivity.class).addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK | android.content.Intent.FLAG_ACTIVITY_CLEAR_TOP | android.content.Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra("open", "tool:" + pg)); } catch (Throwable ignored) { } finish(); }); }
        @JavascriptInterface public String getUi() { return "bubble".equals(from) ? VchatAiService.lastUi : ""; }
        @JavascriptInterface public void clearUi() { VchatAiService.lastUi = ""; }
        @JavascriptInterface public void readUi(boolean journey) { final boolean j = journey; ui.post(() -> { finish(); ui.postDelayed(() -> { if (VchatAiService.instance != null) VchatAiService.instance.readUi(j); }, 650); }); }
        @JavascriptInterface public String getTable() { return "bubble".equals(from) ? VchatAiService.lastTable : ""; }
        @JavascriptInterface public void clearTable() { VchatAiService.lastTable = ""; }
        @JavascriptInterface public boolean canPages() { return "bubble".equals(from) && VchatAiService.instance != null; }
        @JavascriptInterface public void readPages(String json) { final String j = json == null ? "{}" : json; ui.post(() -> { finish(); ui.postDelayed(() -> { if (VchatAiService.instance != null) VchatAiService.instance.readPages(j); }, 600); }); }
        @JavascriptInterface public void captureMore() { ui.post(() -> { finish(); ui.postDelayed(() -> { if (VchatAiService.instance != null) VchatAiService.instance.captureMore(); }, 500); }); }
        @JavascriptInterface public String from() { return from; }
        /** "bubble": types into the chat app's box after this sheet closes; "select": replaces the selected text when the app allows it. */
        @JavascriptInterface public boolean canPut() { return ("bubble".equals(from) && VchatAiService.instance != null) || (processText && !readOnly); }
        @JavascriptInterface public void putReply(String t) {
            final String v = t == null ? "" : t;
            ui.post(() -> {
                if (processText && !readOnly) { setResult(RESULT_OK, new Intent().putExtra(Intent.EXTRA_PROCESS_TEXT, v)); finish(); return; }
                copyText(v);
                finish();
                ui.postDelayed(() -> {
                    boolean ok = VchatAiService.instance != null && VchatAiService.instance.putReply(v);
                    Toast.makeText(getApplicationContext(), ok ? "✍️ Reply typed in the message box — check it and press Send" : "Copied — paste it in the message box", Toast.LENGTH_LONG).show();
                }, 700);
            });
        }
        @JavascriptInterface public void copy(String t) { ui.post(() -> { copyText(t); Toast.makeText(getApplicationContext(), "Copied", Toast.LENGTH_SHORT).show(); }); }
        @JavascriptInterface public void close() { ui.post(VchatAiActivity.this::finish); }
    }
    // 📎 files shared from vChat (long-press a file → Share / Forward → ✨ BI AI) or picked with "Add a file"
    private final org.json.JSONArray files = new org.json.JSONArray();
    private void addFile(android.net.Uri u) {
        if (files.length() >= 6) return;
        String name = "file", mime = getContentResolver().getType(u);
        try (android.database.Cursor c = getContentResolver().query(u, new String[]{android.provider.OpenableColumns.DISPLAY_NAME}, null, null, null)) { if (c != null && c.moveToFirst()) name = c.getString(0); } catch (Throwable ignored) { }
        try (java.io.InputStream in = getContentResolver().openInputStream(u)) {
            java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream(); byte[] b = new byte[65536]; int n;
            while ((n = in.read(b)) > 0) { bo.write(b, 0, n); if (bo.size() > 4_500_000) throw new Exception("big"); }
            files.put(new JSONObject().put("name", name).put("mime", mime == null ? "" : mime).put("b64", android.util.Base64.encodeToString(bo.toByteArray(), android.util.Base64.NO_WRAP)));
        } catch (Throwable t) { try { files.put(new JSONObject().put("name", name).put("mime", "").put("b64", "").put("err", "bigger than 4.5 MB or can't be opened")); } catch (Throwable ignored) { } }
    }
    private android.webkit.ValueCallback<android.net.Uri[]> pick;
    @Override protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != 41 || pick == null) return;
        android.net.Uri[] r = null;
        if (res == RESULT_OK && data != null) {
            if (data.getClipData() != null) { r = new android.net.Uri[data.getClipData().getItemCount()]; for (int k = 0; k < r.length; k++) r[k] = data.getClipData().getItemAt(k).getUri(); }
            else if (data.getData() != null) r = new android.net.Uri[]{data.getData()};
        }
        pick.onReceiveValue(r); pick = null;
    }
    /** 📊 dashboard image / PDF / web page and other files from the sheet → Downloads */
    private class SaveBridge {
        @JavascriptInterface public boolean isNight() { return false; }
        @JavascriptInterface public void save(String b64, String rawName, String mime) {
            String name = rawName == null || rawName.trim().isEmpty() ? "download" : rawName.replaceAll("[\\\\/:*?\"<>|]", "_").trim();
            try {
                byte[] bytes = android.util.Base64.decode(b64, android.util.Base64.DEFAULT);
                if (android.os.Build.VERSION.SDK_INT >= 29) {
                    android.content.ContentValues cv = new android.content.ContentValues();
                    cv.put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME, name);
                    cv.put(android.provider.MediaStore.MediaColumns.MIME_TYPE, mime == null || mime.isEmpty() ? "application/octet-stream" : mime);
                    cv.put(android.provider.MediaStore.MediaColumns.RELATIVE_PATH, android.os.Environment.DIRECTORY_DOWNLOADS);
                    android.net.Uri u = getContentResolver().insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                    try (java.io.OutputStream os = getContentResolver().openOutputStream(u)) { os.write(bytes); }
                } else {
                    java.io.File dir = getExternalFilesDir(android.os.Environment.DIRECTORY_DOWNLOADS); if (dir != null) dir.mkdirs();
                    try (java.io.FileOutputStream os = new java.io.FileOutputStream(new java.io.File(dir, name))) { os.write(bytes); }
                }
                final String n = name; ui.post(() -> Toast.makeText(getApplicationContext(), "Saved in Downloads: " + n, Toast.LENGTH_LONG).show());
            } catch (Throwable t) { ui.post(() -> Toast.makeText(getApplicationContext(), "Couldn't save the file", Toast.LENGTH_SHORT).show()); }
        }
    }
    private void copyText(String t) {
        try { ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("BI AI", t == null ? "" : t)); } catch (Throwable ignored) { }
    }
}
