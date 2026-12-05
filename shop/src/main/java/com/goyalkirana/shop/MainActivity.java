package com.goyalkirana.shop;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.CookieManager;
import android.webkit.GeolocationPermissions;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

// The shop's customer app: the online store in a full-screen window, with UPI apps, calls, WhatsApp and maps opening outside,
// and the phone's location for the delivery address.
public class MainActivity extends Activity {
    private WebView web;
    private GeolocationPermissions.Callback geoCb; private String geoOrigin;
    private static final int GEO = 7;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Window w = getWindow(); w.setStatusBarColor(Color.parseColor("#0B7A44"));
        web = new WebView(this); setContentView(web);
        // Android 15+ draws apps edge to edge: keep the page clear of the status bar and the navigation bar
        web.setOnApplyWindowInsetsListener((v, ins) -> {
            if (Build.VERSION.SDK_INT >= 30) { android.graphics.Insets i = ins.getInsets(android.view.WindowInsets.Type.systemBars() | android.view.WindowInsets.Type.ime()); v.setPadding(i.left, i.top, i.right, i.bottom); }
            else v.setPadding(ins.getSystemWindowInsetLeft(), ins.getSystemWindowInsetTop(), ins.getSystemWindowInsetRight(), ins.getSystemWindowInsetBottom());
            return ins;
        });
        web.setBackgroundColor(Color.parseColor("#0B7A44"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setDatabaseEnabled(true); s.setGeolocationEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false); s.setUserAgentString(s.getUserAgentString() + " GoyalKiranaApp/1.0");
        CookieManager.getInstance().setAcceptCookie(true); CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl(); String sc = u.getScheme(), h = u.getHost();
                if (("https".equals(sc) || "http".equals(sc)) && h != null && (h.equals(BuildConfig.SHOP_HOST) || h.endsWith("razorpay.com"))) return false;
                open(u); return true;
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) v.loadData("<html><body style='font-family:sans-serif;text-align:center;padding:60px 20px;color:#333'><div style='font-size:56px'>📶</div><h2>No internet</h2><p>Check your connection and try again.</p><button onclick='location.href=\"" + BuildConfig.SHOP_URL + "\"' style='background:#0F9D58;color:#fff;border:0;border-radius:12px;padding:14px 24px;font-size:16px'>Try again</button></body></html>", "text/html; charset=utf-8", "utf-8");
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                    geoCb = cb; geoOrigin = origin; requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, GEO);
                } else cb.invoke(origin, true, false);
            }
        });
        Uri in = getIntent() != null ? getIntent().getData() : null;
        web.loadUrl(in != null && BuildConfig.SHOP_HOST.equals(in.getHost()) ? in.toString() : BuildConfig.SHOP_URL);
    }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); Uri u = i.getData(); if (u != null && BuildConfig.SHOP_HOST.equals(u.getHost())) web.loadUrl(u.toString()); }
    @Override public void onRequestPermissionsResult(int rc, String[] p, int[] g) {
        if (rc == GEO && geoCb != null) { geoCb.invoke(geoOrigin, g.length > 0 && g[0] == PackageManager.PERMISSION_GRANTED, false); geoCb = null; }
    }
    private void open(Uri u) {
        try {
            if ("intent".equals(u.getScheme())) {   // Razorpay → chosen UPI app
                Intent it = Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME); it.addCategory(Intent.CATEGORY_BROWSABLE); it.setComponent(null); it.setSelector(null);
                try { startActivity(it); } catch (ActivityNotFoundException e) { String fb = it.getStringExtra("browser_fallback_url"); if (fb != null) startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(fb))); }
                return;
            }
            startActivity(new Intent(Intent.ACTION_VIEW, u));
        } catch (Exception e) { Toast.makeText(this, "upi".equals(u.getScheme()) ? "Install a UPI app (GPay, PhonePe, Paytm) to pay" : "No app found to open this", Toast.LENGTH_SHORT).show(); }
    }
    @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }
    @Override protected void onPause() { super.onPause(); CookieManager.getInstance().flush(); }
}
