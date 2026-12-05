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
    private static final String PAGE = "https://vivo-business-innovation-dashboard-22.netlify.app/portalbot-ai.html?vchat=1";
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
        } else if (Intent.ACTION_SEND.equals(i.getAction())) {
            CharSequence t = i.getCharSequenceExtra(Intent.EXTRA_TEXT);
            text = t == null ? "" : t.toString(); source = "shared text"; from = "share";
        } else {
            text = VchatAiService.lastText == null ? "" : VchatAiService.lastText;
            source = VchatAiService.lastApp == null || VchatAiService.lastApp.isEmpty() ? "vChat" : VchatAiService.lastApp;
        }
        web = new WebView(this);
        web.setBackgroundColor(Color.WHITE);
        WebSettings ws = web.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !"vivo-business-innovation-dashboard-22.netlify.app".equals(r.getUrl().getHost()); }
        });
        web.addJavascriptInterface(new Bridge(), "BIApp");
        web.addJavascriptInterface(new VBridge(), "BIVchat");
        setContentView(web);
        web.loadUrl(PAGE);
    }

    @Override public void onBackPressed() { if (web != null && web.canGoBack()) web.goBack(); else finish(); }
    @Override protected void onDestroy() { if (web != null) { try { web.destroy(); } catch (Throwable ignored) { } } super.onDestroy(); }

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
        @JavascriptInterface public String getShots() { try { org.json.JSONArray a = new org.json.JSONArray(); if ("bubble".equals(from)) for (String u : VchatAiService.lastShots) a.put(u); return a.toString(); } catch (Throwable t) { return "[]"; } }
        @JavascriptInterface public int pages() { return "bubble".equals(from) ? VchatAiService.lastPages : 1; }
        @JavascriptInterface public boolean canMore() { return "bubble".equals(from) && VchatAiService.instance != null; }
        /** 📚 whole page: close this sheet, scroll the vChat screen down a few times reading as it goes, then come back. */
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
    private void copyText(String t) {
        try { ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("BI AI", t == null ? "" : t)); } catch (Throwable ignored) { }
    }
}
