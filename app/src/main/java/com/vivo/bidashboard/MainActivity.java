package com.vivo.bidashboard;

import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.os.Build;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import org.json.JSONArray;
import org.json.JSONObject;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.nio.charset.StandardCharsets;
import android.webkit.CookieManager;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.graphics.Outline;
import android.media.ExifInterface;
import android.text.TextUtils;
import android.view.ViewOutlineProvider;
import android.view.WindowManager;
import android.widget.ArrayAdapter;
import android.widget.FrameLayout;
import android.widget.Spinner;
import android.widget.Switch;
import com.truecaller.android.sdk.oAuth.CodeVerifierUtil;
import java.io.ByteArrayOutputStream;
import java.security.SecureRandom;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.fragment.app.FragmentActivity;
import android.Manifest;
import android.content.pm.PackageManager;
import android.widget.ProgressBar;
import com.truecaller.android.sdk.common.TrueException;
import com.truecaller.android.sdk.common.VerificationCallback;
import com.truecaller.android.sdk.common.VerificationDataBundle;
import com.truecaller.android.sdk.common.models.TrueProfile;
import com.truecaller.android.sdk.oAuth.TcOAuthCallback;
import com.truecaller.android.sdk.oAuth.TcOAuthData;
import com.truecaller.android.sdk.oAuth.TcOAuthError;
import com.truecaller.android.sdk.oAuth.TcSdk;
import com.truecaller.android.sdk.oAuth.TcSdkOptions;
import java.util.ArrayList;
import java.util.List;
import android.os.Handler;
import android.os.Looper;
import android.text.InputFilter;

public class MainActivity extends FragmentActivity {

    private static final String START_URL = "https://vivo-business-innovation-dashboard-22.netlify.app/";
    private static final String APP_HOST = "vivo-business-innovation-dashboard-22.netlify.app";
    private static final int FILE_CHOOSER_REQUEST = 1001;

    private static final boolean STATE_APP = BuildConfig.STATE_APP;
    private static final String APP_ID = STATE_APP ? "state" : "admin";
    // Accounts live on the same Netlify site as the dashboard, so every app and phone shares them.
    private static final String AUTH_URL = START_URL + "api/auth";
    private static final String DOWNLOAD_URL = "https://github.com/dishu1993goyal-commits/vivo-BI-Retailer-App-guide-status/releases/latest/download/"
            + (STATE_APP ? "vivo-BI-States.apk" : "vivo-BI-Dashboard.apk");
    private static final int PHOTO_REQUEST = 1002;
    private static final int[] TEXT_ZOOMS = {85, 100, 115, 130};
    private static final String[] TEXT_ZOOM_KEYS = {"size_small", "size_normal", "size_large", "size_xlarge"};

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;
    // Market visits: GPS punch in/out and camera photos inside the shared tool pages.
    private static final int GEO_REQUEST = 2101, CAM_PERM_REQUEST = 2102, MIC_PERM_REQUEST = 2103, MEDIA_PERM_REQUEST = 2104;
    private android.webkit.PermissionRequest pendingMediaReq;
    private String geoOrigin;
    private android.webkit.GeolocationPermissions.Callback geoCallback;
    private Uri cameraPhotoUri;
    private boolean pendingImageChooser;
    private boolean unlocked = false;      // dashboard (not a login/profile screen) is showing
    private boolean inProfile = false;     // a profile screen is showing over the dashboard
    private LinearLayout dashboardRoot;
    private String lockedState = null;   // state baked into the state-app page script
    private ProgressBar loadBar;
    private boolean pageLoading = true;
    private FrameLayout topAvatar;

    private String tr(String key) { return L.t(this, key); }
    private String trf(String key, Object... a) { return L.f(this, key, a); }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        initTruecaller();
        initQr();
        fetchStates();
        NotifyWorker.ensureChannel(this);
        // Stay logged in until the user taps Log out.
        if (sessionToken() != null) {
            if (STATE_APP && profile().optBoolean("linkRequired", false)) showLinkVchat();
            else if (STATE_APP && profile().optString("state", "").isEmpty()) showPickState();
            else openDashboard();
            refreshProfile();
            NotifyWorker.schedule(this); if (!STATE_APP) { WatchWorker.schedule(this); new Thread(() -> InvSched.sync(getApplicationContext(), true)).start(); }   // 📦 automatic fetches
            ui.postDelayed(() -> checkForUpdate(false), 2500);
        } else {
            showLoginScreen(null);
        }
        handleIntent(getIntent());
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        try { if (speech != null) speech.destroy(); } catch (Throwable ignored) { }
        try { if (tts != null) tts.shutdown(); } catch (Throwable ignored) { }
        try { TcSdk.clear(); } catch (Throwable ignored) { }
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    // ---------- Session and profile cache (on this phone) ----------
    private SharedPreferences authPrefs() { return getSharedPreferences("auth", MODE_PRIVATE); }
    private SharedPreferences settings() { return getSharedPreferences("settings", MODE_PRIVATE); }

    private String sessionUser() { return authPrefs().getString("session_user", null); }
    private String sessionToken() { return authPrefs().getString("session_token", null); }
    private String lastUsername() { return authPrefs().getString("last_username", ""); }

    private JSONObject profile() {
        try { return new JSONObject(authPrefs().getString("profile", "{}")); } catch (Exception e) { return new JSONObject(); }
    }

    private void saveProfile(JSONObject p) {
        if (p != null) authPrefs().edit().putString("profile", p.toString()).apply();
    }

    private void saveSession(JSONObject res) {
        String u = res.optString("username", "");
        authPrefs().edit()
                .putString("session_user", u)
                .putString("session_token", res.optString("token", ""))
                .putString("last_username", u)
                .apply();
        saveProfile(res.optJSONObject("profile"));
        NotifyWorker.schedule(this); if (!STATE_APP) WatchWorker.schedule(this);
        ui.postDelayed(this::askNotificationPermission, 1500);
    }

    private void clearSession() {
        authPrefs().edit().remove("session_user").remove("session_token").remove("profile").remove("photo").remove("photo_version")
                .remove("survey_badge").remove("support_unread").remove("chat_unread").apply();
        try { NotifyWorker.cancel(this); } catch (Throwable ignored) { }
    }

    private Bitmap cachedPhoto() {
        String b64 = authPrefs().getString("photo", null);
        if (b64 == null || b64.isEmpty()) return null;
        try {
            byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
            return BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
        } catch (Throwable e) {
            return null;
        }
    }

    private JSONObject sessionBody(Object... kv) {
        JSONObject o = obj(kv);
        try {
            o.put("username", sessionUser());
            o.put("token", sessionToken());
        } catch (Exception ignored) { }
        return o;
    }

    // Updates the profile from the server (another phone may have changed it) and checks the session.
    private long lastPing = 0, backgroundedAt = 0;
    private static final long REOPEN_LOG_MS = 15 * 60 * 1000;

    @Override
    protected void onStop() {
        super.onStop();
        backgroundedAt = System.currentTimeMillis();
        ui.removeCallbacks(linkPoll);
    }

    @Override
    protected void onStart() {
        super.onStart();
        // Coming back after a while counts as opening the app again (for the access log).
        if (sessionToken() != null && backgroundedAt > 0 && System.currentTimeMillis() - backgroundedAt > REOPEN_LOG_MS) {
            refreshProfile();
        } else if (sessionToken() != null && backgroundedAt > 0 && System.currentTimeMillis() - lastNotify > 2 * 60 * 1000L) {
            refreshNotify();
        }
        if (sessionToken() != null && backgroundedAt > 0) checkForUpdate(false);
    }

    private void refreshProfile() {
        lastPing = System.currentTimeMillis();
        callAuth(sessionBody("action", "ping"), (ok, res, err) -> {
            if (ok) {
                JSONObject p = res.optJSONObject("profile");
                saveProfile(p);
                if (STATE_APP && p != null) {
                    if (p.optBoolean("linkRequired", false)) { if (!inLink) showLinkVchat(); return; }
                    if (inLink) { inLink = false; openDashboard(); }
                }
                refreshSupportBadge();
                if (STATE_APP && p != null) {
                    String st = p.optString("state", "");
                    if (st.isEmpty()) { showPickState(); return; }
                    if (lockedState != null && !st.equals(lockedState) && webView != null) {
                        // An admin changed this user's state: rebuild the page with the new state lock.
                        detachWebView(); webView.destroy(); webView = null;
                        if (unlocked) openDashboard();
                    }
                }
                syncPhoto(p == null ? 0 : p.optLong("photoVersion", 0));
                updateTopAvatar();
            } else if (res.optBoolean("loggedOut", false)) {
                clearSession();
                if (res.optBoolean("disabled")) { showLoginScreen(null); setStatus(res.optString("error"), true); } else showLoginScreen(tr("logged_out_elsewhere"));
            }
        });
    }

    private void syncPhoto(long version) {
        long have = authPrefs().getLong("photo_version", 0);
        if (version == have) return;
        if (version == 0) {
            authPrefs().edit().remove("photo").putLong("photo_version", 0).apply();
            updateTopAvatar();
            return;
        }
        callAuth(sessionBody("action", "get-photo"), (ok, res, err) -> {
            if (!ok) return;
            authPrefs().edit().putString("photo", res.optString("photo", ""))
                    .putLong("photo_version", res.optLong("photoVersion", 0)).apply();
            updateTopAvatar();
        });
    }

    // ---------- Accounts service (POST /api/auth) ----------
    private final Handler ui = new Handler(Looper.getMainLooper());

    private interface AuthResult { void done(boolean ok, JSONObject res, String error); }

    private final String deviceName = (Build.MANUFACTURER + " " + Build.MODEL).trim();
    private String appVer = "";

    private void callAuth(JSONObject body, AuthResult cb) {
        final String noNet = tr("no_internet");
        if (appVer.isEmpty()) { try { appVer = getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception ignored) { } }
        new Thread(() -> {
            boolean ok = false;
            JSONObject res = new JSONObject();
            String err = noNet;
            HttpURLConnection c = null;
            try {
                body.put("app", APP_ID);
                body.put("device", deviceName);
                body.put("ver", appVer);
                c = (HttpURLConnection) new URL(AUTH_URL).openConnection();
                c.setRequestMethod("POST");
                c.setConnectTimeout(15000);
                c.setReadTimeout(30000);
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json");
                c.setRequestProperty("X-BI-App", "1");
                try (OutputStream os = c.getOutputStream()) {
                    os.write(body.toString().getBytes(StandardCharsets.UTF_8));
                }
                int code = c.getResponseCode();
                InputStream in = code < 400 ? c.getInputStream() : c.getErrorStream();
                StringBuilder sb = new StringBuilder();
                if (in != null) {
                    try (BufferedReader r = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
                        String line;
                        while ((line = r.readLine()) != null) sb.append(line);
                    }
                }
                try {
                    res = new JSONObject(sb.length() > 0 ? sb.toString() : "{}");
                    ok = res.optBoolean("ok", false);
                    err = res.optString("error", ok ? "" : "Something went wrong (" + code + "). Please try again.");
                } catch (Exception parse) {
                    err = "Service not available right now (" + code + "). Please try again later.";
                }
            } catch (Exception e) {
                // keep the "No internet" message
            } finally {
                if (c != null) c.disconnect();
            }
            final boolean fOk = ok;
            final JSONObject fRes = res;
            final String fErr = err;
            ui.post(() -> cb.done(fOk, fRes, fErr));
        }).start();
    }

    private static JSONObject obj(Object... kv) {
        JSONObject o = new JSONObject();
        try {
            for (int i = 0; i + 1 < kv.length; i += 2) o.put((String) kv[i], kv[i + 1]);
        } catch (Exception ignored) { }
        return o;
    }

    // ---------- Truecaller mobile verification (sign up and forgot password) ----------
    private boolean tcReady = false;
    private TextView tcStatus;
    private String pendingPhone, pendingName;
    private Runnable onPhoneVerified, onVerifyBack;
    private static final int PERM_REQUEST = 2001;
    private ActivityResultLauncher<Intent> tcLauncher;
    private String tcState, tcVerifier;
    private Runnable verifyTimeout;
    private static final long VERIFY_TIMEOUT_MS = 25000;

    private void initTruecaller() {
        tcLauncher = registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), r -> {
            try {
                TcSdk.getInstance().onActivityResultObtained(this, r.getResultCode(), r.getData());
            } catch (Throwable e) {
                manualVerification(tr("tc_failed"));
            }
        });
        try {
            TcSdkOptions options = new TcSdkOptions.Builder(this, tcOAuthCallback)
                    .sdkOptions(TcSdkOptions.OPTION_VERIFY_ALL_USERS)
                    .consentHeadingOption(TcSdkOptions.SDK_CONSENT_HEADING_LOG_IN_TO)
                    .footerType(TcSdkOptions.FOOTER_TYPE_ANOTHER_MOBILE_NO)
                    .ctaText(TcSdkOptions.CTA_TEXT_PROCEED)
                    .consentMode(TcSdkOptions.CONSENT_MODE_BOTTOMSHEET)
                    .build();
            TcSdk.init(options);
            tcReady = true;
        } catch (Throwable e) {
            tcReady = false;
        }
    }

    private final TcOAuthCallback tcOAuthCallback = new TcOAuthCallback() {
        @Override
        public void onSuccess(TcOAuthData data) {
            if (tcState != null && data.getState() != null && !tcState.equals(data.getState())) {
                setStatus(tr("verify_failed"), true);
                return;
            }
            setStatus(tr("confirming_tc"), false);
            callAuth(obj("action", "tc-exchange", "code", data.getAuthorizationCode(), "codeVerifier", tcVerifier),
                    (ok, res, err) -> {
                        if (!ok) { setStatus(err, true); return; }
                        String tcPhone = res.optString("phone", "");
                        if (!tcPhone.equals(pendingPhone)) {
                            setStatus(trf("tc_mismatch", tcPhone, pendingPhone, tcPhone), true);
                            return;
                        }
                        phoneVerified();
                    });
        }

        @Override
        public void onFailure(TcOAuthError error) {
            manualVerification(tr("tc_failed"));
        }

        @Override
        public void onVerificationRequired(TcOAuthError error) {
            manualVerification(null);
        }
    };

    private void setStatus(String text, boolean error) {
        if (tcStatus == null) return;
        tcStatus.setTextColor(Color.parseColor(error ? "#C62828" : "#2E7D32"));
        tcStatus.setText(text);
    }

    // Verifies that the user owns `phone` (10 digits), then runs onVerified. `back` returns to the form.
    private void startPhoneVerification(String name, String phone, Runnable onVerified, Runnable back) {
        if (!tcReady) { setStatus(tr("tc_unavailable"), true); return; }
        pendingName = name;
        pendingPhone = phone;
        onPhoneVerified = onVerified;
        onVerifyBack = back;
        boolean oauth = false;
        try { oauth = TcSdk.getInstance().isOAuthFlowUsable(); } catch (Throwable ignored) { }
        if (oauth) {
            setStatus(tr("opening_tc"), false);
            try {
                tcState = Long.toHexString(new SecureRandom().nextLong());
                tcVerifier = CodeVerifierUtil.Companion.generateRandomCodeVerifier();
                TcSdk.getInstance().setOAuthState(tcState);
                TcSdk.getInstance().setOAuthScopes(new String[]{"openid", "profile", "phone"});
                String challenge = CodeVerifierUtil.Companion.getCodeChallenge(tcVerifier);
                if (challenge != null) TcSdk.getInstance().setCodeChallenge(challenge);
                TcSdk.getInstance().getAuthorizationCode(this, tcLauncher);
                return;
            } catch (Throwable e) {
                // fall through to missed call / OTP
            }
        }
        manualVerification(null);
    }

    // Missed call / OTP from Truecaller, for people without the Truecaller app.
    private void manualVerification(String note) {
        setStatus(note != null ? note : tr("perm_missed_call"), false);
        List<String> need = new ArrayList<>();
        need.add(Manifest.permission.READ_PHONE_STATE);
        need.add(Manifest.permission.READ_CALL_LOG);
        if (Build.VERSION.SDK_INT >= 26) need.add(Manifest.permission.ANSWER_PHONE_CALLS);
        else need.add(Manifest.permission.CALL_PHONE);
        List<String> missing = new ArrayList<>();
        for (String p : need) {
            if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) missing.add(p);
        }
        if (missing.isEmpty()) doRequestVerification();
        else requestPermissions(missing.toArray(new String[0]), PERM_REQUEST);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == PERM_REQUEST) doRequestVerification(); // if refused, Truecaller uses OTP instead
        if (requestCode == GEO_REQUEST && geoCallback != null) {
            boolean ok = false;
            for (int r : results) if (r == PackageManager.PERMISSION_GRANTED) ok = true;
            geoCallback.invoke(geoOrigin, ok, false);
            geoCallback = null;
            if (!ok) Toast.makeText(this, tr("location_needed"), Toast.LENGTH_LONG).show();
        }
        if (requestCode == CONTACT_PERM_REQUEST) {
            WebView cw = pendingSmsWeb; pendingSmsWeb = null;
            boolean all = results.length > 0;
            for (int gr : results) if (gr != PackageManager.PERMISSION_GRANTED) all = false;
            smsJs(cw, "{\"type\":\"cperm\",\"ok\":" + all + "}");
        }
        if (requestCode == SMS_PERM_REQUEST) {
            WebView sw = pendingSmsWeb; pendingSmsWeb = null;
            boolean ok = results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED;
            smsJs(sw, "{\"type\":\"perm\",\"ok\":" + ok + "}");
        }
        if (requestCode == MIC_PERM_REQUEST && pendingSpeech != null) {
            String[] ps = pendingSpeech; pendingSpeech = null;
            boolean ok = results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED;
            if (ok) startSpeech(ps[0], "1".equals(ps[1])); else { speechJs("error", "not-allowed"); speechJs("end", ""); }
        }
        if (requestCode == MEDIA_PERM_REQUEST && pendingMediaReq != null) {
            android.webkit.PermissionRequest r = pendingMediaReq; pendingMediaReq = null;
            grantMedia(r);
        }
        if (requestCode == CAM_PERM_REQUEST && pendingImageChooser) {
            pendingImageChooser = false;
            if (filePathCallback != null) launchFileChooser(true);
        }
    }

    private void handleMediaRequest(android.webkit.PermissionRequest req) {
        try {
            String host = req.getOrigin() == null ? "" : String.valueOf(req.getOrigin().getHost());
            if (!APP_HOST.equals(host)) { req.deny(); return; }
            java.util.ArrayList<String> need = new java.util.ArrayList<>();
            for (String r : req.getResources()) {
                if (android.webkit.PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r) && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) need.add(Manifest.permission.CAMERA);
                if (android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r) && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) need.add(Manifest.permission.RECORD_AUDIO);
            }
            if (need.isEmpty()) { grantMedia(req); return; }
            pendingMediaReq = req;
            requestPermissions(need.toArray(new String[0]), MEDIA_PERM_REQUEST);
        } catch (Throwable e) { try { req.deny(); } catch (Throwable ignored) { } }
    }
    private void grantMedia(android.webkit.PermissionRequest req) {
        java.util.ArrayList<String> ok = new java.util.ArrayList<>();
        for (String r : req.getResources()) {
            if (android.webkit.PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r) && checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) ok.add(r);
            if (android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r) && checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) ok.add(r);
        }
        try { if (ok.isEmpty()) req.deny(); else req.grant(ok.toArray(new String[0])); } catch (Throwable ignored) { }
    }

    private void doRequestVerification() {
        setStatus(tr("contacting_tc"), false);
        startVerifyTimeout();
        try {
            TcSdk.getInstance().requestVerification("IN", pendingPhone, tcVerifyCallback, this);
        } catch (Throwable e) {
            stopVerifyTimeout();
            setStatus(tr("verify_failed") + " " + e.getMessage(), true);
        }
    }

    private void startVerifyTimeout() {
        stopVerifyTimeout();
        verifyTimeout = () -> setStatus(tr("tc_no_reply"), true);
        ui.postDelayed(verifyTimeout, VERIFY_TIMEOUT_MS);
    }

    private void stopVerifyTimeout() {
        if (verifyTimeout != null) ui.removeCallbacks(verifyTimeout);
        verifyTimeout = null;
    }

    private void phoneVerified() {
        Runnable r = onPhoneVerified;
        onPhoneVerified = null;
        if (r != null) r.run();
    }

    private final VerificationCallback tcVerifyCallback = new VerificationCallback() {
        @Override
        public void onRequestSuccess(int type, VerificationDataBundle bundle) {
            stopVerifyTimeout();
            TrueProfile tp = new TrueProfile.Builder(pendingName, "").build();
            switch (type) {
                case VerificationCallback.TYPE_MISSED_CALL_INITIATED:
                    showWaiting(trf("missed_call_wait", pendingPhone));
                    break;
                case VerificationCallback.TYPE_MISSED_CALL_RECEIVED:
                    setStatus(tr("missed_call_got"), false);
                    TcSdk.getInstance().verifyMissedCall(tp, tcVerifyCallback);
                    break;
                case VerificationCallback.TYPE_OTP_INITIATED:
                case VerificationCallback.TYPE_IM_OTP_INITIATED:
                    showTcOtpEntry(type == VerificationCallback.TYPE_IM_OTP_INITIATED);
                    break;
                case VerificationCallback.TYPE_OTP_RECEIVED:
                case VerificationCallback.TYPE_IM_OTP_RECEIVED: {
                    String otp = bundle == null ? null : bundle.getString(VerificationDataBundle.KEY_OTP);
                    if (otp != null && !otp.isEmpty()) {
                        setStatus(tr("otp_got"), false);
                        TcSdk.getInstance().verifyOtp(tp, otp, tcVerifyCallback);
                    }
                    break;
                }
                default: // verification complete, or number verified before on this phone
                    phoneVerified();
                    break;
            }
        }

        @Override
        public void onRequestFailure(int type, TrueException e) {
            stopVerifyTimeout();
            String m = e == null ? null : e.getExceptionMessage();
            setStatus((m == null || m.isEmpty()) ? tr("verify_failed") : m, true);
        }
    };

    private void showWaiting(String text) {
        LinearLayout box = authHeader(text);
        box.addView(new ProgressBar(this), new LinearLayout.LayoutParams(-2, -2));
        tcStatus = authMsg(box);
        box.addView(linkText(tr("cancel"), v -> { if (onVerifyBack != null) onVerifyBack.run(); }));
        showScreen(box, null);
    }

    private void showTcOtpEntry(boolean inTruecaller) {
        LinearLayout box = authHeader(trf(inTruecaller ? "otp_sent_tc" : "otp_sent", pendingPhone));
        EditText otp = authField(tr("otp"), InputType.TYPE_CLASS_NUMBER, 6);
        otp.setGravity(Gravity.CENTER);
        otp.setLetterSpacing(0.3f);
        box.addView(otp, new LinearLayout.LayoutParams(-1, -2));
        tcStatus = authMsg(box);
        Button verify = authButton(tr("verify_otp"));
        box.addView(verify, buttonParams());
        box.addView(linkText(tr("cancel"), v -> { if (onVerifyBack != null) onVerifyBack.run(); }));
        Runnable doVerify = () -> {
            String code = otp.getText().toString().trim();
            if (code.length() < 4) { setStatus(tr("enter_otp"), true); return; }
            hideKeyboard(otp);
            setStatus(tr("verifying"), false);
            TcSdk.getInstance().verifyOtp(new TrueProfile.Builder(pendingName, "").build(), code, tcVerifyCallback);
        };
        verify.setOnClickListener(v -> doVerify.run());
        otp.setImeOptions(EditorInfo.IME_ACTION_DONE);
        otp.setOnEditorActionListener((v, a, e) -> { doVerify.run(); return true; });
        showScreen(box, otp);
    }

    // ---------- Screen building helpers ----------
    private static final int BRAND = Color.parseColor("#4D5BF9");
    private static final int BRAND2 = Color.parseColor("#9152E0");

    private LinearLayout authHeader(String subtitle) {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER_HORIZONTAL);
        box.setPadding(dp(28), dp(40), dp(28), dp(28));
        box.setBackgroundColor(Color.WHITE);

        ImageView logo = new ImageView(this);
        logo.setImageResource(R.mipmap.ic_launcher);
        box.addView(logo, new LinearLayout.LayoutParams(dp(80), dp(80)));

        TextView title = new TextView(this);
        title.setText(R.string.app_name);
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setTextColor(Color.parseColor("#111111"));
        title.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(-1, -2);
        tp.topMargin = dp(10);
        box.addView(title, tp);

        TextView sub = new TextView(this);
        sub.setText(subtitle);
        sub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        sub.setTextColor(Color.parseColor("#666666"));
        sub.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams sp = new LinearLayout.LayoutParams(-1, -2);
        sp.topMargin = dp(6);
        sp.bottomMargin = dp(18);
        box.addView(sub, sp);
        return box;
    }

    private EditText authField(String hint, int inputType, int maxLen) {
        EditText f = new EditText(this);
        f.setHint(hint);
        f.setSingleLine(true);
        f.setInputType(inputType);
        f.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        f.setPadding(dp(16), dp(13), dp(16), dp(13));
        f.setFilters(new InputFilter[]{new InputFilter.LengthFilter(maxLen)});
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#F5F6FA"));
        bg.setCornerRadius(dp(10));
        bg.setStroke(dp(1), Color.parseColor("#D8DAE5"));
        f.setBackground(bg);
        return f;
    }

    private static final int TEXT_NAME = InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_WORDS;
    private static final int TEXT_PLAIN = InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS;
    private static final int TEXT_PASSWORD = InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD;

    private void addField(LinearLayout box, View field) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
        lp.bottomMargin = dp(10);
        box.addView(field, lp);
    }

    private TextView fieldLabel(String text) {
        TextView l = new TextView(this);
        l.setText(text);
        l.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        l.setTextColor(Color.parseColor("#666666"));
        l.setPadding(dp(4), dp(4), 0, dp(4));
        return l;
    }

    private View phoneRow(EditText phone) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        TextView cc = new TextView(this);
        cc.setText("+91");
        cc.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        cc.setTextColor(Color.parseColor("#111111"));
        cc.setPadding(dp(4), 0, dp(12), 0);
        row.addView(cc);
        row.addView(phone, new LinearLayout.LayoutParams(0, -2, 1f));
        return row;
    }

    private CheckBox showPasswordBox(EditText... fields) {
        CheckBox show = new CheckBox(this);
        show.setText(tr("show_password"));
        show.setTextColor(Color.parseColor("#555555"));
        show.setOnCheckedChangeListener((b, checked) -> {
            for (EditText f : fields) {
                f.setInputType(InputType.TYPE_CLASS_TEXT | (checked
                        ? InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD
                        : InputType.TYPE_TEXT_VARIATION_PASSWORD));
                f.setSelection(f.getText().length());
            }
        });
        return show;
    }

    private Button authButton(String text) {
        Button b = new Button(this);
        b.setText(text);
        b.setAllCaps(false);
        b.setTextColor(Color.WHITE);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, new int[]{BRAND, BRAND2});
        bg.setCornerRadius(dp(10));
        b.setBackground(bg);
        return b;
    }

    private LinearLayout.LayoutParams buttonParams() {
        LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(-1, dp(52));
        bp.topMargin = dp(10);
        return bp;
    }

    private TextView linkText(String text, View.OnClickListener l) {
        TextView t = new TextView(this);
        t.setText(text);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        t.setTextColor(BRAND);
        t.setGravity(Gravity.CENTER);
        t.setPadding(0, dp(14), 0, dp(6));
        t.setLayoutParams(new LinearLayout.LayoutParams(-1, -2));
        t.setOnClickListener(l);
        return t;
    }

    private TextView authMsg(LinearLayout box) {
        TextView m = new TextView(this);
        m.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        m.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
        lp.topMargin = dp(4);
        box.addView(m, lp);
        return m;
    }

    private void showScreen(View box, View focus) {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackgroundColor(Color.WHITE);
        scroll.addView(box);
        detachWebView();
        setContentView(scroll);
        if (focus != null) focus.requestFocus();
    }

    private void hideKeyboard(View v) {
        ((InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE))
                .hideSoftInputFromWindow(v.getWindowToken(), 0);
    }

    private void busy(Button b, String text) {
        b.setEnabled(text == null);
        if (text != null) { b.setTag(b.getText()); b.setText(text); }
        else if (b.getTag() != null) b.setText((CharSequence) b.getTag());
    }

    private TextView languageLink(Runnable redraw) {
        return linkText("🌐 " + tr("language") + ": " + L.langName(this), v -> chooseLanguage(redraw));
    }

    private void chooseLanguage(Runnable redraw) {
        int cur = "hi".equals(L.lang(this)) ? 1 : 0;
        new AlertDialog.Builder(this)
                .setTitle(tr("language"))
                .setSingleChoiceItems(L.LANG_NAMES, cur, (d, which) -> {
                    L.setLang(this, L.LANG_CODES[which]);
                    d.dismiss();
                    redraw.run();
                })
                .setNegativeButton(tr("cancel"), null)
                .show();
    }

    // ---------- Login: user name + password (only after logout or on a new phone) ----------
    private void showLoginScreen(String info) {
        unlocked = false;
        inProfile = false;
        inLink = false;
        LinearLayout box = authHeader(STATE_APP ? tr("login_sub_vchat") : tr("login_sub"));
        // Admin app: Admin | Master admin (same user name + password; master unlocks Studio + Customize)
        final boolean[] asMaster = { !STATE_APP && authPrefs().getBoolean("login_master", false) };
        if (!STATE_APP) {
            LinearLayout seg = new LinearLayout(this);
            seg.setOrientation(LinearLayout.HORIZONTAL);
            TextView a1 = new TextView(this), a2 = new TextView(this);
            a1.setText(tr("login_as_admin")); a2.setText("👑 " + tr("master_admin"));
            Runnable paint = () -> {
                for (int i = 0; i < 2; i++) {
                    TextView t = i == 0 ? a1 : a2; boolean on = (i == 1) == asMaster[0];
                    GradientDrawable g = new GradientDrawable(); g.setCornerRadius(dp(99));
                    g.setColor(on ? BRAND : Color.WHITE); g.setStroke(dp(1), on ? BRAND : Color.parseColor("#D8DAE5"));
                    t.setBackground(g); t.setTextColor(on ? Color.WHITE : Color.parseColor("#333333"));
                }
            };
            for (int i = 0; i < 2; i++) {
                TextView t = i == 0 ? a1 : a2; final boolean m = i == 1;
                t.setGravity(Gravity.CENTER); t.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14); t.setTypeface(Typeface.DEFAULT_BOLD);
                t.setPadding(dp(6), dp(10), dp(6), dp(10));
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, -2, 1); if (i == 1) lp.leftMargin = dp(8);
                seg.addView(t, lp);
                t.setOnClickListener(v -> { asMaster[0] = m; authPrefs().edit().putBoolean("login_master", m).apply(); paint.run(); });
            }
            paint.run();
            LinearLayout.LayoutParams sp = new LinearLayout.LayoutParams(-1, -2); sp.topMargin = dp(6); sp.bottomMargin = dp(4);
            box.addView(seg, sp);
        }
        EditText user = authField(STATE_APP ? tr("vchat_id") : tr("username"), TEXT_PLAIN, 40);
        user.setText(STATE_APP ? authPrefs().getString("last_vchat", "") : lastUsername());
        addField(box, user);
        EditText pass = authField(tr("password"), TEXT_PASSWORD, 64);
        addField(box, pass);
        box.addView(showPasswordBox(pass));
        tcStatus = authMsg(box);
        if (info != null) setStatus(info, false);
        else if (!authPrefs().getString("pwreq_id", "").isEmpty()) setStatus(tr("reset_pending_login"), false);
        refreshAuthConfig(null);
        Button login = authButton(tr("login"));
        box.addView(login, buttonParams());
        box.addView(linkText(tr("forgot"), v -> showForgot()));
        box.addView(linkText(tr("new_user"), v -> showSignup()));
        box.addView(languageLink(() -> showLoginScreen(info)));

        Runnable doLogin = () -> {
            String u = user.getText().toString().trim();
            String p = pass.getText().toString();
            if (u.isEmpty() || p.isEmpty()) { setStatus(STATE_APP ? tr("enter_vchat_pass") : tr("enter_user_pass"), true); return; }
            hideKeyboard(pass);
            busy(login, tr("logging_in"));
            JSONObject lb = STATE_APP ? obj("action", "login", "username", u, "vchatId", u, "password", p) : obj("action", "login", "username", u, "password", p);
            if (asMaster[0]) { try { lb.put("loginAs", "master"); } catch (Exception ignored) { } }
            callAuth(lb, (ok, res, err) -> {
                busy(login, null);
                if (!ok && res.optBoolean("notMaster", false) && res.optBoolean("canClaim", false)) {
                    setStatus(err, true);
                    askMasterClaim(u, p, login);
                    return;
                }
                if (ok) {
                    saveSession(res);
                    authPrefs().edit().remove("pwreq_id").remove("pwreq_user").apply();
                    if (STATE_APP) {
                        String vc = profile().optString("vchatId", "");
                        if (profile().optBoolean("linkRequired", false)) { showLinkVchat(); return; }
                        if (!vc.isEmpty()) authPrefs().edit().putString("last_vchat", vc).apply();
                    }
                    if (STATE_APP && profile().optString("state", "").isEmpty()) { showPickState(); return; }
                    openDashboard();
                    refreshSupportBadge();
                    syncPhoto(profile().optLong("photoVersion", 0));
                } else {
                    pass.setText("");
                    setStatus(err, true);
                }
            });
        };
        login.setOnClickListener(v -> doLogin.run());
        pass.setImeOptions(EditorInfo.IME_ACTION_DONE);
        pass.setOnEditorActionListener((v, a, e) -> { doLogin.run(); return true; });
        showScreen(box, user.getText().length() > 0 ? pass : user);
    }

    // First master admin: one-time setup code (later masters are promoted in Studio → Masters)
    private void askMasterClaim(String u, String p, Button login) {
        EditText code = new EditText(this);
        code.setHint(tr("setup_code"));
        code.setSingleLine(true);
        code.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS);
        LinearLayout wrap = new LinearLayout(this); wrap.setPadding(dp(20), dp(4), dp(20), 0); wrap.addView(code, new LinearLayout.LayoutParams(-1, -2));
        new AlertDialog.Builder(this)
                .setTitle("👑 " + tr("master_setup_title"))
                .setMessage(tr("master_setup_msg"))
                .setView(wrap)
                .setNegativeButton(tr("cancel"), null)
                .setPositiveButton(tr("activate"), (d, w) -> {
                    busy(login, tr("logging_in"));
                    callAuth(obj("action", "master-claim", "username", u, "password", p, "code", code.getText().toString().trim()), (ok, res, err) -> {
                        busy(login, null);
                        if (!ok) { setStatus(err, true); return; }
                        saveSession(res);
                        Toast.makeText(this, tr("master_now"), Toast.LENGTH_LONG).show();
                        openDashboard();
                        refreshSupportBadge();
                    });
                })
                .show();
    }

    // ---------- Sign up: profile + password, mobile verified once with Truecaller ----------
    private String[] signupDraft = new String[6];
    private String signupState = "";

    private void showSignup() {
        unlocked = false;
        if (STATE_APP) { showStateSignup(); return; }
        final boolean needTc = tcRequired() && !waRequired();
        refreshAuthConfig(null);
        LinearLayout box = authHeader(needTc ? tr("signup_sub") : tr("signup_sub_plain"));
        EditText full = authField(tr("full_name"), TEXT_NAME, 40);
        EditText user = authField(tr("choose_username"), TEXT_PLAIN, 30);
        EditText phone = authField(tr("mobile"), InputType.TYPE_CLASS_PHONE, 10);
        EditText pass = authField(tr("create_password"), TEXT_PASSWORD, 64);
        EditText pass2 = authField(tr("confirm_password"), TEXT_PASSWORD, 64);
        EditText code = authField(tr("access_code"), TEXT_PASSWORD, 64);
        EditText aEmail = authField(tr("email_required"), InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS, 80);
        EditText aCode = authField(tr("email_code"), InputType.TYPE_CLASS_NUMBER, 6);
        EditText[] all = {full, user, phone, pass, pass2, code};
        for (int i = 0; i < all.length; i++) if (signupDraft[i] != null) all[i].setText(signupDraft[i]);
        addField(box, full);
        addField(box, user);
        addField(box, phoneRow(phone));
        Spinner stateSp = null;
        if (STATE_APP) {
            stateSp = stateSpinner(withBlank(tr("select_state"), dashboardStates(), null), signupState);
            addField(box, stateSp);
        }
        final Spinner stateSel = stateSp;
        addField(box, pass);
        addField(box, pass2);
        box.addView(showPasswordBox(pass, pass2));
        // Email + code (when the admin's email verification is on)
        LinearLayout erow = new LinearLayout(this);
        erow.setOrientation(LinearLayout.VERTICAL);
        addField(erow, aEmail);
        Button aSend = new Button(this);
        aSend.setText(tr("send_code"));
        aSend.setAllCaps(false);
        erow.addView(aSend, new LinearLayout.LayoutParams(-2, -2));
        addField(erow, aCode);
        aCode.setVisibility(View.GONE);
        erow.setVisibility(emailOtpOn() ? View.VISIBLE : View.GONE);
        box.addView(erow);
        final String[] aSent = {""};
        aSend.setOnClickListener(v -> {
            String em = aEmail.getText().toString().trim();
            if (!em.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")) { setStatus(tr("err_email"), true); return; }
            aSend.setEnabled(false);
            aSend.setText(tr("sending"));
            callAuth(obj("action", "email-otp-send", "email", em, "purpose", "signup"), (ok, res, err) -> {
                aSend.setEnabled(true);
                aSend.setText(tr("resend_code"));
                if (!ok) { setStatus(err, true); return; }
                aSent[0] = em.toLowerCase();
                aCode.setVisibility(View.VISIBLE);
                aCode.requestFocus();
                setStatus(trf("code_sent_to", em), false);
            });
        });
        addField(box, code);
        TextView invite = infoLine(tr("admin_invite_note"), 13, "#5C4300", false);
        invite.setPadding(dp(4), dp(6), dp(4), dp(6));
        box.addView(invite);
        Runnable applyMode = () -> {
            erow.setVisibility(emailOtpOn() ? View.VISIBLE : View.GONE);
            code.setVisibility(adminByEmail() ? View.GONE : View.VISIBLE);
            invite.setVisibility(adminByEmail() ? View.VISIBLE : View.GONE);
        };
        applyMode.run();
        tcStatus = authMsg(box);
        Button go = authButton(needTc && !emailOtpOn() ? tr("verify_create") : tr("create_account"));
        refreshAuthConfig(() -> { applyMode.run(); go.setText(tcRequired() && !emailOtpOn() ? tr("verify_create") : tr("create_account")); });
        box.addView(go, buttonParams());
        box.addView(linkText(tr("have_account"), v -> {
            signupDraft = new String[6];
            showLoginScreen(null);
        }));

        go.setOnClickListener(v -> {
            for (int i = 0; i < all.length; i++) signupDraft[i] = all[i].getText().toString();
            String st = stateSel == null ? "" : (stateSel.getSelectedItemPosition() == 0 ? "" : (String) stateSel.getSelectedItem());
            signupState = st;
            String fn = full.getText().toString().trim();
            String un = user.getText().toString().trim();
            String ph = phone.getText().toString().replaceAll("\\D", "");
            String pw = pass.getText().toString();
            String ac = code.getText().toString().trim();
            if (fn.length() < 2) { setStatus(tr("err_name"), true); return; }
            if (un.length() < 3) { setStatus(tr("err_username"), true); return; }
            if (!ph.matches("[6-9]\\d{9}")) { setStatus(tr("err_mobile"), true); return; }
            if (pw.length() < 6) { setStatus(tr("err_pw_short"), true); return; }
            if (!pw.equals(pass2.getText().toString())) { setStatus(tr("err_pw_match"), true); return; }
            if (STATE_APP && st.isEmpty()) { setStatus(tr("err_state"), true); return; }
            if (ac.isEmpty() && !adminByEmail()) { setStatus(tr("err_code"), true); return; }
            final boolean useEmail = emailOtpOn();
            String aem = aEmail.getText().toString().trim();
            if (useEmail) {
                if (!aem.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")) { setStatus(tr("err_email"), true); return; }
                if (!aem.toLowerCase().equals(aSent[0])) { setStatus(tr("err_send_code"), true); return; }
                if (!aCode.getText().toString().trim().matches("\\d{6}")) { setStatus(tr("err_email_code"), true); return; }
            }
            hideKeyboard(code);
            busy(go, tr("checking"));
            JSONObject details = useEmail
                    ? obj("fullName", fn, "username", un, "phone", ph, "password", pw, "accessCode", ac, "state", st, "email", aem, "emailOtp", aCode.getText().toString().trim())
                    : obj("fullName", fn, "username", un, "phone", ph, "password", pw, "accessCode", ac, "state", st);
            callAuth(obj("action", "signup-check", "fullName", fn, "username", un, "phone", ph,
                    "password", pw, "accessCode", ac, "state", st, "email", useEmail ? aem : ""), (ok, res, err) -> {
                busy(go, null);
                if (!ok) { setStatus(err, true); return; }
                if (useEmail) finishSignup(details, false);
                else if (waRequired()) startWaVerify("signup", obj("phone", ph), (wc, ws) -> {
                    try { details.put("waCode", wc); details.put("waSecret", ws); } catch (Exception ignored) { }
                    finishSignup(details, false);
                }, this::showSignup);
                else if (needTc) startPhoneVerification(fn, ph, () -> finishSignup(details, true), this::showSignup);
                else finishSignup(details, false);
            });
        });
        showScreen(box, full);
    }

    private void finishSignup(JSONObject d, boolean verified) {
        LinearLayout box = authHeader(tr("creating"));
        box.addView(new ProgressBar(this), new LinearLayout.LayoutParams(-2, -2));
        tcStatus = authMsg(box);
        showScreen(box, null);
        try {
            d.put("action", "signup");
            d.put("phoneVerified", verified);
        } catch (Exception ignored) { }
        callAuth(d, (ok, res, err) -> {
            if (ok) {
                signupDraft = new String[6];
                saveSession(res);
                Toast.makeText(this, trf("welcome", res.optString("fullName", "")), Toast.LENGTH_LONG).show();
                openDashboard();
            } else {
                setStatus(err, true);
                box.addView(linkText(tr("back_signup"), v -> showSignup()));
            }
        });
    }

    // ---------- State users: vChat ID sign-up (admin's allowed list decides the state) ----------
    private boolean inLink = false;
    private String vchatState = null;

    private TextView stateBox(LinearLayout box) {
        TextView st = authMsg(box);
        st.setText(tr("vchat_state_hint"));
        st.setTextColor(Color.parseColor("#7A7F99"));
        return st;
    }

    // Looks up the vChat ID and shows its state (locked). Runs after typing stops and when leaving the field.
    private void bindVchatLookup(EditText id, TextView stateView) {
        final Runnable[] pending = {null};
        final String[] last = {""};
        Runnable look = () -> {
            String v = id.getText().toString().trim();
            if (v.equals(last[0])) return;
            last[0] = v;
            vchatState = null;
            if (v.isEmpty()) { stateView.setText(tr("vchat_state_hint")); stateView.setTextColor(Color.parseColor("#7A7F99")); return; }
            stateView.setText(tr("checking"));
            callAuth(obj("action", "vchat-lookup", "vchatId", v), (ok, res, err) -> {
                if (!v.equals(id.getText().toString().trim())) return;
                if (ok) {
                    vchatState = res.optString("state");
                    stateView.setText("🔒 " + tr("state") + ": " + vchatState);
                    stateView.setTextColor(Color.parseColor("#1E9E61"));
                } else {
                    stateView.setText(err);
                    stateView.setTextColor(Color.parseColor("#C62828"));
                }
            });
        };
        id.addTextChangedListener(new android.text.TextWatcher() {
            public void beforeTextChanged(CharSequence c, int a, int b, int d) { }
            public void onTextChanged(CharSequence c, int a, int b, int d) { }
            public void afterTextChanged(android.text.Editable e) {
                vchatState = null;
                if (pending[0] != null) ui.removeCallbacks(pending[0]);
                pending[0] = look;
                ui.postDelayed(look, 700);
            }
        });
        id.setOnFocusChangeListener((v, has) -> { if (!has) look.run(); });
    }

    private View accessCodeRow(EditText code) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.addView(code, new LinearLayout.LayoutParams(0, -2, 1f));
        TextView i = new TextView(this);
        i.setText("i");
        i.setTypeface(Typeface.SERIF, Typeface.BOLD);
        i.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        i.setTextColor(Color.parseColor("#8A6A1F"));
        i.setGravity(Gravity.CENTER);
        GradientDrawable g = new GradientDrawable();
        g.setShape(GradientDrawable.OVAL);
        g.setColor(Color.parseColor("#FFF7E0"));
        g.setStroke(dp(1), Color.parseColor("#C9A227"));
        i.setBackground(g);
        i.setContentDescription(tr("access_code_info_title"));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(34), dp(34));
        lp.leftMargin = dp(8);
        row.addView(i, lp);
        i.setOnClickListener(v -> new AlertDialog.Builder(this).setTitle("🔑 " + tr("access_code_info_title"))
                .setMessage(tr("access_code_info")).setPositiveButton("OK", null).show());
        return row;
    }

    private void showStateSignup() {
        unlocked = false;
        vchatState = null;
        refreshAuthConfig(null);
        LinearLayout box = authHeader(tr("signup_sub_vchat"));
        EditText vid = authField(tr("vchat_id"), TEXT_PLAIN, 40);
        addField(box, vid);
        TextView stateView = stateBox(box);
        EditText user = authField(tr("choose_username"), TEXT_PLAIN, 30);
        EditText pass = authField(tr("create_password"), TEXT_PASSWORD, 64);
        EditText pass2 = authField(tr("confirm_password"), TEXT_PASSWORD, 64);
        EditText phone = authField(tr("vchat_mobile"), InputType.TYPE_CLASS_PHONE, 10);
        EditText email = authField(tr("email_required"), InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS, 80);
        EditText code = authField(tr("access_code_vchat"), TEXT_PLAIN, 20);
        addField(box, user);
        addField(box, pass);
        addField(box, pass2);
        box.addView(showPasswordBox(pass, pass2));
        addField(box, phoneRow(phone));
        addField(box, email);
        // Email code (shown when the admin's email verification is on)
        Button sendCode = new Button(this);
        sendCode.setText(tr("send_code"));
        sendCode.setAllCaps(false);
        EditText ecode = authField(tr("email_code"), InputType.TYPE_CLASS_NUMBER, 6);
        LinearLayout erow = new LinearLayout(this);
        erow.setOrientation(LinearLayout.VERTICAL);
        erow.addView(sendCode, new LinearLayout.LayoutParams(-2, -2));
        addField(erow, ecode);
        ecode.setVisibility(View.GONE);
        erow.setVisibility(emailOtpOn() ? View.VISIBLE : View.GONE);
        box.addView(erow);
        final String[] sentTo = {""};
        refreshAuthConfig(() -> erow.setVisibility(emailOtpOn() ? View.VISIBLE : View.GONE));
        sendCode.setOnClickListener(v -> {
            String em = email.getText().toString().trim();
            if (!em.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")) { setStatus(tr("err_email"), true); return; }
            sendCode.setEnabled(false);
            sendCode.setText(tr("sending"));
            callAuth(obj("action", "email-otp-send", "email", em, "purpose", "signup"), (ok, res, err) -> {
                sendCode.setEnabled(true);
                sendCode.setText(tr("resend_code"));
                if (!ok) { setStatus(err, true); return; }
                sentTo[0] = em.toLowerCase();
                ecode.setVisibility(View.VISIBLE);
                ecode.requestFocus();
                setStatus(trf("code_sent_to", em), false);
            });
        });
        addField(box, accessCodeRow(code));
        tcStatus = authMsg(box);
        Button go = authButton(tr("create_account"));
        box.addView(go, buttonParams());
        box.addView(linkText(tr("have_account"), v -> showLoginScreen(null)));
        bindVchatLookup(vid, stateView);
        go.setOnClickListener(v -> {
            String id = vid.getText().toString().trim(), un = user.getText().toString().trim(), pw = pass.getText().toString();
            String ph = phone.getText().toString().replaceAll("\\D", ""), em = email.getText().toString().trim(), ac = code.getText().toString().trim();
            if (id.isEmpty()) { setStatus(tr("err_vchat"), true); return; }
            if (vchatState == null) { setStatus(tr("err_vchat_lookup"), true); return; }
            if (un.length() < 3) { setStatus(tr("err_username"), true); return; }
            if (pw.length() < 6) { setStatus(tr("err_pw_short"), true); return; }
            if (!pw.equals(pass2.getText().toString())) { setStatus(tr("err_pw_match"), true); return; }
            if (!ph.matches("[6-9]\\d{9}")) { setStatus(tr("err_vchat_mobile"), true); return; }
            if (!em.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")) { setStatus(tr("err_email"), true); return; }
            if (emailOtpOn()) {
                if (!em.toLowerCase().equals(sentTo[0])) { setStatus(tr("err_send_code"), true); return; }
                if (!ecode.getText().toString().trim().matches("\\d{6}")) { setStatus(tr("err_email_code"), true); return; }
            }
            if (ac.isEmpty()) { setStatus(tr("err_code_vchat"), true); return; }
            hideKeyboard(code);
            JSONObject sd = obj("action", "signup", "vchatId", id, "username", un, "password", pw, "phone", ph, "email", em, "accessCode", ac,
                    "emailOtp", ecode.getText().toString().trim());
            if (waRequired()) {
                busy(go, tr("checking"));
                JSONObject chk = obj("action", "signup-check", "vchatId", id, "username", un, "password", pw, "phone", ph, "email", em, "accessCode", ac);
                callAuth(chk, (ok0, r0, e0) -> {
                    busy(go, null);
                    if (!ok0) { setStatus(e0, true); return; }
                    startWaVerify("signup", obj("vchatId", id, "phone", ph), (wc, ws) -> {
                        try { sd.put("waCode", wc); sd.put("waSecret", ws); } catch (Exception ignored) { }
                        stateSignupFinal(sd, id);
                    }, this::showStateSignup);
                });
                return;
            }
            busy(go, tr("saving"));
            callAuth(sd, (ok, res, err) -> {
                busy(go, null);
                if (!ok) { setStatus(err, true); return; }
                saveSession(res);
                authPrefs().edit().putString("last_vchat", res.optJSONObject("profile") != null ? res.optJSONObject("profile").optString("vchatId", id) : id).apply();
                Toast.makeText(this, trf("welcome", res.optString("fullName", "")), Toast.LENGTH_LONG).show();
                openDashboard();
            });
        });
        showScreen(box, vid);
    }

    private void stateSignupFinal(JSONObject sd, String id) {
        LinearLayout w = authHeader(tr("saving"));
        w.addView(new ProgressBar(this), new LinearLayout.LayoutParams(-2, -2));
        tcStatus = authMsg(w);
        showScreen(w, null);
        callAuth(sd, (ok, res, err) -> {
            if (!ok) { setStatus(err, true); w.addView(linkText(tr("back_signup"), v -> showStateSignup())); return; }
            saveSession(res);
            authPrefs().edit().putString("last_vchat", res.optJSONObject("profile") != null ? res.optJSONObject("profile").optString("vchatId", id) : id).apply();
            Toast.makeText(this, trf("welcome", res.optString("fullName", "")), Toast.LENGTH_LONG).show();
            openDashboard();
        });
    }

    // Older state accounts link their vChat ID once (nothing else works until they do).
    private void showLinkVchat() {
        unlocked = false;
        inProfile = false;
        inLink = true;
        vchatState = null;
        LinearLayout box = authHeader(tr("link_vchat_sub"));
        EditText vid = authField(tr("vchat_id"), TEXT_PLAIN, 40);
        addField(box, vid);
        TextView stateView = stateBox(box);
        EditText phone = authField(tr("vchat_mobile"), InputType.TYPE_CLASS_PHONE, 10);
        EditText code = authField(tr("access_code_vchat"), TEXT_PLAIN, 20);
        addField(box, phoneRow(phone));
        addField(box, accessCodeRow(code));
        tcStatus = authMsg(box);
        Button go = authButton(tr("link_vchat"));
        box.addView(go, buttonParams());
        box.addView(linkText(tr("logout"), v -> {
            callAuth(sessionBody("action", "logout"), (a, b, c) -> { });
            clearSession();
            showLoginScreen(null);
        }));
        bindVchatLookup(vid, stateView);
        go.setOnClickListener(v -> {
            if (vchatState == null) { setStatus(tr("err_vchat_lookup"), true); return; }
            hideKeyboard(code);
            String lid = vid.getText().toString().trim(), lph = phone.getText().toString().replaceAll("\\D", ""), lac = code.getText().toString().trim();
            if (waRequired()) {
                startWaVerify("link", obj("vchatId", lid, "phone", lph), (wc, ws) -> doLink(lid, lph, lac, wc, ws, null), this::showLinkVchat);
                return;
            }
            doLink(lid, lph, lac, null, null, go);
        });
        showScreen(box, vid);
        refreshAuthConfig(null);
    }

    private void doLink(String lid, String lph, String lac, String wc, String ws, Button go) {
        if (go != null) busy(go, tr("saving"));
        else { LinearLayout w = authHeader(tr("saving")); w.addView(new ProgressBar(this), new LinearLayout.LayoutParams(-2, -2)); tcStatus = authMsg(w); showScreen(w, null); }
        {
            callAuth(sessionBody("action", "vchat-link", "vchatId", lid, "phone", lph, "accessCode", lac, "waCode", wc == null ? "" : wc, "waSecret", ws == null ? "" : ws), (ok, res, err) -> {
                if (go != null) busy(go, null);
                if (!ok && go == null) { new AlertDialog.Builder(this).setMessage(err).setPositiveButton("OK", (d, w2) -> showLinkVchat()).setCancelable(false).show(); return; }
                if (!ok) { if (res.optBoolean("loggedOut", false)) handleSessionError(res, err); else setStatus(err, true); return; }
                saveProfile(res.optJSONObject("profile"));
                authPrefs().edit().putString("last_vchat", profile().optString("vchatId")).apply();
                inLink = false;
                Toast.makeText(this, tr("vchat_linked"), Toast.LENGTH_LONG).show();
                if (webView != null) { detachWebView(); webView.destroy(); webView = null; }   // rebuild with the vChat state lock
                openDashboard();
            });
        }
    }

    // ---------- Forgot password: re-verify mobile with Truecaller, then set a new password ----------
    private void showForgot() {
        unlocked = false;
        if (!authPrefs().getString("pwreq_id", "").isEmpty()) { showResetStatus(); return; }
        LinearLayout wait = authHeader(tr("checking"));
        wait.addView(new ProgressBar(this), new LinearLayout.LayoutParams(-2, -2));
        showScreen(wait, null);
        refreshAuthConfig(() -> { if (emailOtpOn()) showForgotEmail(); else if (waRequired()) showForgotWa(); else if (tcRequired()) showForgotTc(); else showResetRequest(); });
    }

    // ---------- Truecaller switch (set by admins, stored on the server) ----------
    private boolean tcRequired() { return settings().getBoolean("tc_required", true); }
    private boolean waRequired() { return settings().getBoolean("wa_required", false); }
    private boolean emailOtpOn() { return settings().getBoolean("email_otp", false); }
    private boolean adminByEmail() { return !STATE_APP && settings().getBoolean("admin_email_signup", false); }

    // Forgot password with an email code (state users).
    private void showForgotEmail() {
        LinearLayout box = authHeader(tr("forgot_email_sub"));
        EditText email = authField(tr("account_email"), InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS, 80);
        EditText otp = authField(tr("email_code"), InputType.TYPE_CLASS_NUMBER, 6);
        EditText pass = authField(tr("new_password"), TEXT_PASSWORD, 64);
        EditText pass2 = authField(tr("confirm_new_password"), TEXT_PASSWORD, 64);
        addField(box, email);
        LinearLayout step2 = new LinearLayout(this);
        step2.setOrientation(LinearLayout.VERTICAL);
        step2.setVisibility(View.GONE);
        box.addView(step2);
        addField(step2, otp);
        addField(step2, pass);
        addField(step2, pass2);
        step2.addView(showPasswordBox(pass, pass2));
        tcStatus = authMsg(box);
        Button go = authButton(tr("send_code"));
        box.addView(go, buttonParams());
        box.addView(linkText(tr("no_email_access"), v -> showResetRequest()));
        box.addView(linkText(tr("back_login"), v -> showLoginScreen(null)));
        final boolean[] sent = {false};
        go.setOnClickListener(v -> {
            String em = email.getText().toString().trim();
            if (!em.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")) { setStatus(tr("err_email"), true); return; }
            if (!sent[0]) {
                busy(go, tr("sending"));
                callAuth(obj("action", "email-otp-send", "email", em, "purpose", "reset"), (ok, res, err) -> {
                    busy(go, null);
                    if (!ok) { setStatus(err, true); return; }
                    sent[0] = true;
                    step2.setVisibility(View.VISIBLE);
                    go.setText(tr("save_new_password"));
                    setStatus(tr("code_sent_check"), false);
                    otp.requestFocus();
                });
                return;
            }
            String pw = pass.getText().toString();
            if (pw.length() < 6) { setStatus(tr("err_pw_short"), true); return; }
            if (!pw.equals(pass2.getText().toString())) { setStatus(tr("err_pw_match"), true); return; }
            hideKeyboard(pass2);
            busy(go, tr("saving"));
            callAuth(obj("action", "reset-email", "email", em, "otp", otp.getText().toString().trim(), "newPassword", pw), (ok, res, err) -> {
                busy(go, null);
                if (!ok) { setStatus(err, true); return; }
                if (!res.optString("vchatId").isEmpty()) authPrefs().edit().putString("last_vchat", res.optString("vchatId")).apply();
                else authPrefs().edit().putString("last_username", res.optString("username")).apply();
                showLoginScreen(STATE_APP ? tr("pw_changed_email") : trf("pw_changed_login", res.optString("username")));
            });
        });
        showScreen(box, email);
    }

    // ---------- "Verify on WhatsApp": the user sends one message from their own WhatsApp (free) ----------
    private interface WaDone { void ok(String code, String secret); }
    private Runnable waPoll;

    private void startWaVerify(String purpose, JSONObject req, WaDone done, Runnable back) {
        LinearLayout box = authHeader(tr("wa_preparing"));
        box.addView(new ProgressBar(this), new LinearLayout.LayoutParams(-2, -2));
        tcStatus = authMsg(box);
        showScreen(box, null);
        try { req.put("action", "wa-start"); req.put("purpose", purpose); } catch (Exception ignored) { }
        callAuth(req, (ok, res, err) -> {
            if (!ok) {
                new AlertDialog.Builder(this).setMessage(err).setPositiveButton("OK", (d, w) -> back.run()).setCancelable(false).show();
                return;
            }
            String code = res.optString("code"), secret = res.optString("secret"), link = res.optString("waLink"), text = res.optString("text");
            String masked = res.optString("masked", "");
            LinearLayout b2 = authHeader(masked.isEmpty() ? tr("wa_send_from_this") : trf("wa_send_from_masked", masked));
            TextView msgView = infoLine(text, 24, "#111111", true);
            msgView.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
            msgView.setGravity(Gravity.CENTER);
            msgView.setPadding(0, dp(10), 0, dp(10));
            b2.addView(msgView);
            Button open = authButton(tr("wa_open"));
            open.setBackgroundTintList(android.content.res.ColorStateList.valueOf(Color.parseColor("#25D366")));
            b2.addView(open, buttonParams());
            TextView status = infoLine(tr("wa_waiting"), 14, "#555555", false);
            status.setGravity(Gravity.CENTER);
            status.setPadding(0, dp(12), 0, dp(4));
            b2.addView(status);
            tcStatus = authMsg(b2);
            b2.addView(linkText(tr("cancel"), v -> { stopWaPoll(); back.run(); }));
            open.setOnClickListener(v -> {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(link))); }
                catch (ActivityNotFoundException e) { Toast.makeText(this, tr("wa_not_installed"), Toast.LENGTH_LONG).show(); }
            });
            showScreen(b2, null);
            stopWaPoll();
            waPoll = new Runnable() {
                @Override
                public void run() {
                    callAuth(obj("action", "wa-status", "code", code, "secret", secret), (ok2, r2, e2) -> {
                        if (waPoll != this) return;
                        String st = r2.optString("status");
                        if ("verified".equals(st)) { stopWaPoll(); Toast.makeText(MainActivity.this, tr("wa_verified"), Toast.LENGTH_SHORT).show(); done.ok(code, secret); return; }
                        if ("mismatch".equals(st)) {
                            stopWaPoll();
                            new AlertDialog.Builder(MainActivity.this).setMessage(trf("wa_mismatch", r2.optString("from", ""))).setPositiveButton("OK", (d, w) -> back.run()).setCancelable(false).show();
                            return;
                        }
                        if ("expired".equals(st) || "missing".equals(st)) {
                            stopWaPoll();
                            new AlertDialog.Builder(MainActivity.this).setMessage(tr("wa_expired")).setPositiveButton("OK", (d, w) -> back.run()).setCancelable(false).show();
                            return;
                        }
                        ui.postDelayed(this, 2500);
                    });
                }
            };
            ui.postDelayed(waPoll, 2500);
            // Open WhatsApp straight away to save a tap.
            open.performClick();
        });
    }

    private void stopWaPoll() { if (waPoll != null) ui.removeCallbacks(waPoll); waPoll = null; }

    // Forgot password with WhatsApp: verify from the registered mobile, then the new password is saved.
    private void showForgotWa() {
        LinearLayout box = authHeader(tr("forgot_wa_sub"));
        EditText user = authField(STATE_APP ? tr("vchat_user_or_mobile") : tr("user_or_mobile"), TEXT_PLAIN, 40);
        user.setText(STATE_APP ? authPrefs().getString("last_vchat", "") : lastUsername());
        EditText pass = authField(tr("new_password"), TEXT_PASSWORD, 64);
        EditText pass2 = authField(tr("confirm_new_password"), TEXT_PASSWORD, 64);
        addField(box, user);
        addField(box, pass);
        addField(box, pass2);
        box.addView(showPasswordBox(pass, pass2));
        tcStatus = authMsg(box);
        Button go = authButton(tr("wa_verify_save"));
        go.setBackgroundTintList(android.content.res.ColorStateList.valueOf(Color.parseColor("#25D366")));
        box.addView(go, buttonParams());
        box.addView(linkText(tr("wa_no_whatsapp"), v -> showResetRequest()));
        box.addView(linkText(tr("back_login"), v -> showLoginScreen(null)));
        go.setOnClickListener(v -> {
            String u = user.getText().toString().trim(), pw = pass.getText().toString();
            if (u.isEmpty()) { setStatus(tr("err_user_or_mobile"), true); return; }
            if (pw.length() < 6) { setStatus(tr("err_pw_short"), true); return; }
            if (!pw.equals(pass2.getText().toString())) { setStatus(tr("err_pw_match"), true); return; }
            hideKeyboard(pass2);
            startWaVerify("reset", obj("username", u), (code, secret) -> {
                LinearLayout w = authHeader(tr("saving"));
                w.addView(new ProgressBar(this), new LinearLayout.LayoutParams(-2, -2));
                tcStatus = authMsg(w);
                showScreen(w, null);
                callAuth(obj("action", "reset-wa", "username", u, "newPassword", pw, "waCode", code, "waSecret", secret), (ok, res, err) -> {
                    if (!ok) { setStatus(err, true); w.addView(linkText(tr("back_login"), x -> showLoginScreen(null))); return; }
                    if (!res.optString("vchatId").isEmpty()) authPrefs().edit().putString("last_vchat", res.optString("vchatId")).apply();
                    else authPrefs().edit().putString("last_username", res.optString("username")).apply();
                    showLoginScreen(tr("pw_changed_wa"));
                });
            }, this::showForgotWa);
        });
        showScreen(box, user.getText().length() > 0 ? pass : user);
    }

    private void refreshAuthConfig(Runnable then) {
        callAuth(obj("action", "auth-config"), (ok, res, err) -> {
            if (ok) settings().edit().putBoolean("tc_required", res.optBoolean("tcRequired", true)).putBoolean("wa_required", res.optBoolean("waRequired", false))
                    .putBoolean("email_otp", res.optBoolean("emailOtp", false)).putBoolean("admin_email_signup", res.optBoolean("adminEmailSignup", false)).apply();
            if (then != null) then.run();
        });
    }

    // ---------- Forgot password by request (Truecaller switched off): a BI admin approves ----------
    private void showResetRequest() {
        LinearLayout box = authHeader(tr("reset_req_sub"));
        EditText user = authField(STATE_APP ? tr("vchat_user_or_mobile") : tr("user_or_mobile"), TEXT_PLAIN, 40);
        user.setText(lastUsername());
        EditText pass = authField(tr("new_password"), TEXT_PASSWORD, 64);
        EditText pass2 = authField(tr("confirm_new_password"), TEXT_PASSWORD, 64);
        EditText note = authField(tr("reset_note"), TEXT_PLAIN, 200);
        addField(box, user);
        addField(box, pass);
        addField(box, pass2);
        box.addView(showPasswordBox(pass, pass2));
        addField(box, note);
        tcStatus = authMsg(box);
        Button go = authButton(tr("send_reset_request"));
        box.addView(go, buttonParams());
        box.addView(linkText(tr("back_login"), v -> showLoginScreen(null)));
        go.setOnClickListener(v -> {
            String u = user.getText().toString().trim(), pw = pass.getText().toString();
            if (u.isEmpty()) { setStatus(tr("err_user_or_mobile"), true); return; }
            if (pw.length() < 6) { setStatus(tr("err_pw_short"), true); return; }
            if (!pw.equals(pass2.getText().toString())) { setStatus(tr("err_pw_match"), true); return; }
            hideKeyboard(pass2);
            busy(go, tr("saving"));
            callAuth(obj("action", "reset-request", "username", u, "newPassword", pw, "note", note.getText().toString().trim(), "via", "app"), (ok, res, err) -> {
                busy(go, null);
                if (!ok) { setStatus(err, true); return; }
                authPrefs().edit().putString("pwreq_id", res.optString("reqId")).putString("pwreq_user", res.optString("username"))
                        .putLong("pwreq_at", System.currentTimeMillis()).putString("last_username", res.optString("username")).apply();
                showResetStatus();
            });
        });
        showScreen(box, user.getText().length() > 0 ? pass : user);
    }

    private void showResetStatus() {
        String id = authPrefs().getString("pwreq_id", ""), u = authPrefs().getString("pwreq_user", "");
        LinearLayout box = authHeader(tr("reset_req_title"));
        tcStatus = authMsg(box);
        setStatus(tr("checking"), false);
        Button chk = authButton(tr("check_status"));
        box.addView(chk, buttonParams());
        box.addView(linkText(tr("new_reset_request"), v -> { authPrefs().edit().remove("pwreq_id").remove("pwreq_user").apply(); showForgot(); }));
        box.addView(linkText(tr("back_login"), v -> showLoginScreen(null)));
        Runnable check = () -> callAuth(obj("action", "reset-status", "username", u, "reqId", id), (ok, res, err) -> {
            if (!ok) {
                if (res.has("error") && !res.optBoolean("ok")) { authPrefs().edit().remove("pwreq_id").apply(); setStatus(tr("reset_gone"), true); }
                else setStatus(err, true);
                return;
            }
            String st = res.optString("status");
            if ("approved".equals(st)) {
                authPrefs().edit().remove("pwreq_id").remove("pwreq_user").apply();
                showLoginScreen(trf("reset_approved", u));
            } else if ("rejected".equals(st)) {
                authPrefs().edit().remove("pwreq_id").remove("pwreq_user").apply();
                String why = res.optString("reason", "");
                setStatus(tr("reset_rejected") + (why.isEmpty() ? "" : "\n" + why), true);
            } else {
                setStatus(trf("reset_waiting", u, fmtTime(authPrefs().getLong("pwreq_at", System.currentTimeMillis()), "d MMM, h:mm a")), false);
            }
        });
        chk.setOnClickListener(v -> check.run());
        showScreen(box, null);
        check.run();
    }

    private void showForgotTc() {
        LinearLayout box = authHeader(tr("forgot_sub"));
        EditText phone = authField(tr("mobile"), InputType.TYPE_CLASS_PHONE, 10);
        addField(box, phoneRow(phone));
        tcStatus = authMsg(box);
        Button go = authButton(tr("verify_mobile"));
        box.addView(go, buttonParams());
        box.addView(linkText(tr("back_login"), v -> showLoginScreen(null)));
        go.setOnClickListener(v -> {
            String ph = phone.getText().toString().replaceAll("\\D", "");
            if (!ph.matches("[6-9]\\d{9}")) { setStatus(tr("err_mobile"), true); return; }
            hideKeyboard(phone);
            busy(go, tr("checking"));
            callAuth(obj("action", "reset-check", "phone", ph), (ok, res, err) -> {
                busy(go, null);
                if (!ok) { setStatus(err, true); return; }
                startPhoneVerification("vivo BI user", ph, () -> showNewPassword(ph), this::showForgot);
            });
        });
        showScreen(box, phone);
    }

    private void showNewPassword(String ph) {
        LinearLayout box = authHeader(tr("new_pw_sub"));
        EditText pass = authField(tr("new_password"), TEXT_PASSWORD, 64);
        EditText pass2 = authField(tr("confirm_new_password"), TEXT_PASSWORD, 64);
        addField(box, pass);
        addField(box, pass2);
        box.addView(showPasswordBox(pass, pass2));
        tcStatus = authMsg(box);
        Button save = authButton(tr("save_new_password"));
        box.addView(save, buttonParams());
        box.addView(linkText(tr("cancel"), v -> showLoginScreen(null)));
        save.setOnClickListener(v -> {
            String pw = pass.getText().toString();
            if (pw.length() < 6) { setStatus(tr("err_pw_short"), true); return; }
            if (!pw.equals(pass2.getText().toString())) { setStatus(tr("err_pw_match"), true); return; }
            hideKeyboard(pass2);
            busy(save, tr("saving"));
            callAuth(obj("action", "reset", "phone", ph, "newPassword", pw, "phoneVerified", true), (ok, res, err) -> {
                busy(save, null);
                if (ok) {
                    String u = res.optString("username", "");
                    if (!u.isEmpty()) authPrefs().edit().putString("last_username", u).apply();
                    showLoginScreen(trf("pw_changed_login", u));
                } else {
                    setStatus(err, true);
                }
            });
        });
        showScreen(box, pass);
    }

    // ---------- Dashboard with a slim top bar (logo, name, profile photo) ----------
    private void detachWebView() {
        if (webView != null && webView.getParent() != null) ((ViewGroup) webView.getParent()).removeView(webView);
    }

    private void openDashboard() {
        inPortal = false;
        unlocked = true;
        inProfile = false;
        if (webView == null) setupWebView();
        applySettings();
        detachWebView();

        dashboardRoot = new LinearLayout(this);
        dashboardRoot.setOrientation(LinearLayout.VERTICAL);
        dashboardRoot.setBackgroundColor(Color.WHITE);

        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(12), dp(6), dp(10), dp(6));
        bar.setBackgroundColor(Color.WHITE);
        bar.setElevation(dp(2));
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.mipmap.ic_launcher);
        bar.addView(logo, new LinearLayout.LayoutParams(dp(30), dp(30)));
        TextView name = new TextView(this);
        name.setText(R.string.app_name);
        name.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        name.setTypeface(Typeface.DEFAULT_BOLD);
        name.setTextColor(Color.parseColor("#111111"));
        name.setPadding(dp(10), 0, dp(4), 0);
        name.setSingleLine(true);
        name.setEllipsize(TextUtils.TruncateAt.END);
        bar.addView(name, new LinearLayout.LayoutParams(0, -2, 1f));
        bar.addView(barButton("🔍", tr("search"), "openSearch"));
        bar.addView(barButton("💬", tr("assistant"), "openChat"));
        View tools = badgeButton("⊞", tr("all_tools"), false, v -> showHub());
        toolsBadge = chatBadge; chatBadge = null;
        GradientDrawable tg = new GradientDrawable(); tg.setColor(Color.parseColor("#EEF0FF")); tg.setCornerRadius(dp(12));
        tools.setBackground(tg);
        bar.addView(tools);
        setBadge(toolsBadge, authPrefs().getInt("tools_badge", 0));
        topAvatar = new FrameLayout(this);
        topAvatar.setContentDescription(tr("profile"));
        topAvatar.setOnClickListener(v -> showProfile());
        bar.addView(topAvatar, new LinearLayout.LayoutParams(dp(36), dp(36)));
        updateTopAvatar();

        dashboardRoot.addView(bar, new LinearLayout.LayoutParams(-1, dp(48)));
        if (loadBar == null) {
            loadBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
            loadBar.setMax(100);
            loadBar.setProgressTintList(android.content.res.ColorStateList.valueOf(BRAND));
        }
        if (loadBar.getParent() != null) ((ViewGroup) loadBar.getParent()).removeView(loadBar);
        dashboardRoot.addView(loadBar, new LinearLayout.LayoutParams(-1, dp(3)));
        loadBar.setVisibility(pageLoading ? View.VISIBLE : View.GONE);
        dashboardRoot.addView(webView, new LinearLayout.LayoutParams(-1, 0, 1f));
        setContentView(dashboardRoot);
    }

    // Search and chatbot come from assistant.js on the dashboard site (loaded into the page).
    private TextView barButton(String icon, String label, String fn) {
        TextView b = new TextView(this);
        b.setText(icon);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        b.setGravity(Gravity.CENTER);
        b.setContentDescription(label);
        b.setLayoutParams(new LinearLayout.LayoutParams(dp(42), dp(40)));
        b.setBackgroundResource(android.R.drawable.list_selector_background);
        b.setOnClickListener(v -> openAssistant(fn));
        return b;
    }

    // Loads assistant.js only when 🔍 / 💬 is tapped, then opens it (polls up to ~6 s while it loads).
    private void openAssistant(String fn) {
        if (webView == null) return;
        webView.evaluateJavascript(ASSIST_LOADER_JS, null);
        tryOpenAssistant(fn, 0);
    }

    private void tryOpenAssistant(String fn, int attempt) {
        if (webView == null) return;
        webView.evaluateJavascript("(function(){if(window.BIAssist){BIAssist." + fn + "();return 'ok';}return 'wait';})()", r -> {
            if (r == null || !r.contains("wait")) return;
            if (attempt < 20) ui.postDelayed(() -> tryOpenAssistant(fn, attempt + 1), 300);
            else Toast.makeText(this, tr("assistant_loading"), Toast.LENGTH_SHORT).show();
        });
    }

    private void applySettings() {
        if (webView != null) webView.getSettings().setTextZoom(settings().getInt("text_zoom", 100));
        if (settings().getBoolean("keep_screen_on", false)) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    // Round profile photo, or initials when there is no photo.
    private void fillAvatar(FrameLayout holder, int sizeDp, int textSp) {
        holder.removeAllViews();
        GradientDrawable circle = new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{BRAND, BRAND2});
        circle.setShape(GradientDrawable.OVAL);
        holder.setBackground(circle);
        holder.setClipToOutline(true);
        holder.setOutlineProvider(new ViewOutlineProvider() {
            @Override public void getOutline(View view, Outline outline) {
                outline.setOval(0, 0, view.getWidth(), view.getHeight());
            }
        });
        Bitmap photo = cachedPhoto();
        if (photo != null) {
            ImageView iv = new ImageView(this);
            iv.setScaleType(ImageView.ScaleType.CENTER_CROP);
            iv.setImageBitmap(photo);
            holder.addView(iv, new FrameLayout.LayoutParams(-1, -1));
        } else {
            TextView ini = new TextView(this);
            ini.setText(initials(profile().optString("fullName", sessionUser() == null ? "" : sessionUser())));
            ini.setTextColor(Color.WHITE);
            ini.setTypeface(Typeface.DEFAULT_BOLD);
            ini.setTextSize(TypedValue.COMPLEX_UNIT_SP, textSp);
            ini.setGravity(Gravity.CENTER);
            holder.addView(ini, new FrameLayout.LayoutParams(-1, -1));
        }
    }

    private static String initials(String name) {
        String[] parts = name.trim().split("\\s+");
        StringBuilder sb = new StringBuilder();
        for (String p : parts) {
            if (!p.isEmpty() && sb.length() < 2) sb.append(Character.toUpperCase(p.charAt(0)));
        }
        return sb.length() == 0 ? "?" : sb.toString();
    }

    private void updateTopAvatar() {
        if (topAvatar != null) fillAvatar(topAvatar, 36, 14);
    }

    // ---------- Profile section ----------
    private LinearLayout profileHeaderBar(String title, Runnable back) {
        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(6), dp(4), dp(12), dp(4));
        TextView arrow = new TextView(this);
        arrow.setText("←");
        arrow.setTextSize(TypedValue.COMPLEX_UNIT_SP, 24);
        arrow.setTextColor(Color.parseColor("#111111"));
        arrow.setPadding(dp(10), dp(4), dp(14), dp(4));
        arrow.setOnClickListener(v -> back.run());
        bar.addView(arrow);
        TextView t = new TextView(this);
        t.setText(title);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, 19);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setTextColor(Color.parseColor("#111111"));
        bar.addView(t);
        return bar;
    }

    private LinearLayout card(LinearLayout parent, String sectionTitle) {
        TextView h = new TextView(this);
        h.setText(sectionTitle.toUpperCase());
        h.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        h.setTypeface(Typeface.DEFAULT_BOLD);
        h.setTextColor(Color.parseColor("#7A7F99"));
        h.setLetterSpacing(0.06f);
        h.setPadding(dp(20), dp(18), dp(20), dp(6));
        parent.addView(h);
        LinearLayout c = new LinearLayout(this);
        c.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.WHITE);
        bg.setCornerRadius(dp(14));
        bg.setStroke(dp(1), Color.parseColor("#E6E8F0"));
        c.setBackground(bg);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
        lp.leftMargin = dp(14);
        lp.rightMargin = dp(14);
        parent.addView(c, lp);
        return c;
    }

    // A tappable row: icon, label, value on the right, and a chevron.
    private TextView row(LinearLayout card, String icon, String label, String value, View.OnClickListener l) {
        if (card.getChildCount() > 0) {
            View div = new View(this);
            div.setBackgroundColor(Color.parseColor("#EEF0F5"));
            LinearLayout.LayoutParams dl = new LinearLayout.LayoutParams(-1, dp(1));
            dl.leftMargin = dp(52);
            card.addView(div, dl);
        }
        LinearLayout r = new LinearLayout(this);
        r.setOrientation(LinearLayout.HORIZONTAL);
        r.setGravity(Gravity.CENTER_VERTICAL);
        r.setPadding(dp(16), dp(14), dp(14), dp(14));
        TextView ic = new TextView(this);
        ic.setText(icon);
        ic.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        ic.setWidth(dp(36));
        r.addView(ic);
        TextView lab = new TextView(this);
        lab.setText(label);
        lab.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        lab.setTextColor(Color.parseColor("#1A1A2E"));
        r.addView(lab, new LinearLayout.LayoutParams(0, -2, 1f));
        TextView val = new TextView(this);
        val.setText(value == null ? "" : value);
        val.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        val.setTextColor(Color.parseColor("#7A7F99"));
        val.setPadding(dp(8), 0, dp(4), 0);
        val.setMaxWidth(dp(170));
        val.setSingleLine(true);
        val.setEllipsize(TextUtils.TruncateAt.END);
        r.addView(val);
        if (l != null) {
            TextView chev = new TextView(this);
            chev.setText("›");
            chev.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22);
            chev.setTextColor(Color.parseColor("#B0B4C8"));
            r.addView(chev);
            r.setOnClickListener(l);
            r.setBackgroundResource(android.R.drawable.list_selector_background);
        }
        card.addView(r);
        return val;
    }

    private String versionText() {
        try {
            PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
            return pi.versionName + " (" + (Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode) + ")";
        } catch (Exception e) {
            return "";
        }
    }

    private String bubbleSummary() {
        String on = "off";
        try { String en = android.provider.Settings.Secure.getString(getContentResolver(), android.provider.Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES); if (en != null && en.contains(getPackageName() + "/") && en.contains("VchatAiService")) on = "on"; } catch (Throwable ignored) { }
        int n = 0; try { org.json.JSONArray a = new org.json.JSONArray(getSharedPreferences("vchat_ai", MODE_PRIVATE).getString("apps", VchatAiService.DEFAULT_APPS)); for (int i = 0; i < a.length(); i++) if (a.getJSONObject(i).optBoolean("on", true)) n++; } catch (Throwable ignored) { }
        return "vChat + " + n + " apps · bubble " + on;
    }
    private void showProfile() {
        unlocked = false;
        inProfile = true;
        inAdminPage = false;
        inSurveyPage = false;
        JSONObject p = profile();
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setBackgroundColor(Color.parseColor("#F4F5FA"));
        page.setPadding(0, 0, 0, dp(32));
        page.addView(profileHeaderBar(tr("profile"), this::openDashboard));

        // Header card: photo, name, user name, mobile, app type
        LinearLayout head = new LinearLayout(this);
        head.setOrientation(LinearLayout.VERTICAL);
        head.setGravity(Gravity.CENTER_HORIZONTAL);
        head.setPadding(dp(16), dp(22), dp(16), dp(20));
        GradientDrawable hb = new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{BRAND, BRAND2});
        hb.setCornerRadius(dp(18));
        head.setBackground(hb);
        LinearLayout.LayoutParams hlp = new LinearLayout.LayoutParams(-1, -2);
        hlp.leftMargin = dp(14);
        hlp.rightMargin = dp(14);
        hlp.topMargin = dp(4);
        FrameLayout av = new FrameLayout(this);
        fillAvatar(av, 92, 32);
        av.setOnClickListener(v -> photoOptions());
        LinearLayout.LayoutParams alp = new LinearLayout.LayoutParams(dp(92), dp(92));
        head.addView(av, alp);
        TextView change = new TextView(this);
        change.setText("📷 " + tr("change_photo"));
        change.setTextColor(Color.WHITE);
        change.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        change.setPadding(dp(10), dp(8), dp(10), dp(4));
        change.setOnClickListener(v -> photoOptions());
        head.addView(change);
        TextView nm = new TextView(this);
        nm.setText(p.optString("fullName", sessionUser()));
        nm.setTextColor(Color.WHITE);
        nm.setTextSize(TypedValue.COMPLEX_UNIT_SP, 21);
        nm.setTypeface(Typeface.DEFAULT_BOLD);
        nm.setGravity(Gravity.CENTER);
        head.addView(nm);
        TextView un = new TextView(this);
        String phone = p.optString("phone", "");
        un.setText("@" + sessionUser() + (phone.isEmpty() ? "" : "  ·  " + phone));
        un.setTextColor(Color.parseColor("#E8E6FF"));
        un.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        un.setGravity(Gravity.CENTER);
        head.addView(un);
        TextView badge = new TextView(this);
        String sub = tr(STATE_APP ? "state_app" : "admin_app");
        if (p.optBoolean("master", false)) sub = "👑 " + tr("master_admin");
        if (!p.optString("designation").isEmpty()) sub = p.optString("designation") + "  ·  " + sub;
        if (!p.optString("state").isEmpty()) sub = sub + "  ·  " + p.optString("state");
        badge.setText(sub);
        badge.setTextColor(Color.WHITE);
        badge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        badge.setPadding(dp(12), dp(5), dp(12), dp(5));
        GradientDrawable bb = new GradientDrawable();
        bb.setColor(Color.parseColor("#33FFFFFF"));
        bb.setCornerRadius(dp(99));
        badge.setBackground(bb);
        LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(-2, -2);
        blp.topMargin = dp(10);
        head.addView(badge, blp);
        page.addView(head, hlp);

        LinearLayout help = card(page, tr("sec_tools"));
        row(help, "⊞", tr("all_tools"), tr(STATE_APP ? "all_tools_sub" : "all_tools_sub_admin"), v -> showHub());
        if (p.optBoolean("master", false)) row(help, "🧩", tr("studio"), tr("studio_sub"), v -> showToolPage("studio.html", tr("studio"), "#list"));
        row(help, "🔳", tr("scan_qr"), "", v -> scanWebLogin());

        LinearLayout acc = card(page, tr("sec_account"));
        row(acc, "👤", tr("edit_profile"), p.optString("email", ""), v -> showEditProfile());
        row(acc, "🔒", tr("change_password"), "", v -> showChangePassword());

        LinearLayout set = card(page, tr("sec_settings"));
        row(set, "🌐", tr("language"), L.langName(this), v -> chooseLanguage(this::showProfile));
        row(set, "✨", "AI bubble · apps", bubbleSummary(), v -> showToolPage("portalbot-ai.html", "Apps & websites", "#sites"));   // 📱 WhatsApp, Amazon, Blinkit, Zomato… + permission
        int zi = zoomIndex();
        row(set, "🔠", tr("text_size"), tr(TEXT_ZOOM_KEYS[zi]), v -> chooseTextSize());
        TextView keepVal = row(set, "💡", tr("keep_screen_on"), "", null);
        Switch keep = new Switch(this);
        keep.setChecked(settings().getBoolean("keep_screen_on", false));
        keep.setOnCheckedChangeListener((b, on) -> {
            settings().edit().putBoolean("keep_screen_on", on).apply();
            applySettings();
        });
        ((LinearLayout) keepVal.getParent()).addView(keep);

        LinearLayout data = card(page, tr("sec_data"));
        row(data, "🔄", tr("refresh"), "", v -> { openDashboard(); webView.reload(); });
        row(data, "🧹", tr("clear_cache"), "", v -> {
            webView.clearCache(true);
            Toast.makeText(this, tr("cache_cleared"), Toast.LENGTH_SHORT).show();
            openDashboard();
            webView.loadUrl(START_URL);
        });
        TextView live = new TextView(this);
        live.setText(tr("live_data"));
        live.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        live.setTextColor(Color.parseColor("#7A7F99"));
        live.setPadding(dp(20), dp(6), dp(20), 0);
        page.addView(live);

        LinearLayout sup = card(page, tr("sec_support"));
        row(sup, "📤", tr("share_app"), "", v -> {
            Intent s = new Intent(Intent.ACTION_SEND);
            s.setType("text/plain");
            s.putExtra(Intent.EXTRA_TEXT, trf("share_text", getString(R.string.app_name), DOWNLOAD_URL));
            startActivity(Intent.createChooser(s, tr("share_app")));
        });
        row(sup, "🛡️", tr("privacy"), "", v -> openExternally(Uri.parse(START_URL + "privacy.html")));
        row(sup, "📄", tr("terms"), "", v -> openExternally(Uri.parse(START_URL + "terms.html")));

        LinearLayout about = card(page, tr("sec_about"));
        row(about, "ℹ️", tr("app_version"), versionText(), null);
        row(about, "⬆️", tr("check_update"), "", v -> checkForUpdate(true));
        long since = p.optLong("createdAt", 0);
        if (since > 0) {
            row(about, "📅", tr("member_since"),
                    new java.text.SimpleDateFormat("d MMM yyyy", java.util.Locale.ENGLISH).format(new java.util.Date(since)), null);
        }

        Button out = new Button(this);
        out.setText(tr("logout"));
        out.setAllCaps(false);
        out.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        out.setTextColor(Color.parseColor("#C62828"));
        GradientDrawable ob = new GradientDrawable();
        ob.setColor(Color.WHITE);
        ob.setCornerRadius(dp(12));
        ob.setStroke(dp(1), Color.parseColor("#F1C4C4"));
        out.setBackground(ob);
        LinearLayout.LayoutParams olp = new LinearLayout.LayoutParams(-1, dp(52));
        olp.setMargins(dp(14), dp(24), dp(14), 0);
        out.setOnClickListener(v -> confirmLogout());
        page.addView(out, olp);
        TextView del = linkText(tr("delete_account"), v -> confirmDelete());
        del.setTextColor(Color.parseColor("#9E9E9E"));
        del.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        page.addView(del);

        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackgroundColor(Color.parseColor("#F4F5FA"));
        scroll.addView(page);
        detachWebView();
        setContentView(scroll);
    }

    // ---------- Support desk (state users: own + own-state queries; admins: all queries) ----------
    private static final String[] SUPPORT_TOPICS = {"Overview", "Rankings", "Trends", "Retailer app usage", "Active retailers",
            "Support desk KPI", "Action plan", "KPI framework / calculation", "Sales target", "Customer visit", "Competition",
            "v-Notice", "Schemes & payout", "Data mismatch", "App issue", "Other"};
    private static final String[] SUPPORT_KPIS = {"Overall BI KPI score", "Retailer app usage", "Sales target achievement",
            "Customer visit efficiency", "Competition management", "Support desk", "v-Notice utilization", "Scheme announcement",
            "Scheme payout", "Announcements & notifications", "App visits"};
    private static final int ATTACH_REQUEST = 1003;
    private static final int MAX_ATTACH_BYTES = 4 * 1024 * 1024;
    private TextView supportBadge;
    private final List<JSONObject> pendingAtts = new ArrayList<>();
    private Runnable onAttachChanged;

    private View supportButton() {
        FrameLayout f = new FrameLayout(this);
        f.setLayoutParams(new LinearLayout.LayoutParams(dp(42), dp(40)));
        f.setBackgroundResource(android.R.drawable.list_selector_background);
        f.setContentDescription(tr("support_desk"));
        TextView ic = new TextView(this);
        ic.setText("🎧");
        ic.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        ic.setGravity(Gravity.CENTER);
        f.addView(ic, new FrameLayout.LayoutParams(-1, -1));
        supportBadge = new TextView(this);
        supportBadge.setTextColor(Color.WHITE);
        supportBadge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10);
        supportBadge.setTypeface(Typeface.DEFAULT_BOLD);
        supportBadge.setGravity(Gravity.CENTER);
        GradientDrawable bb = new GradientDrawable();
        bb.setColor(Color.parseColor("#E53935"));
        bb.setCornerRadius(dp(99));
        supportBadge.setBackground(bb);
        supportBadge.setPadding(dp(4), 0, dp(4), 0);
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(-2, dp(16), Gravity.TOP | Gravity.END);
        lp.setMargins(0, dp(2), dp(2), 0);
        supportBadge.setMinWidth(dp(16));
        f.addView(supportBadge, lp);
        int n = authPrefs().getInt("support_unread", 0);
        supportBadge.setText(n > 9 ? "9+" : String.valueOf(n));
        supportBadge.setVisibility(n > 0 ? View.VISIBLE : View.GONE);
        f.setOnClickListener(v -> showSupportList("all"));
        return f;
    }

    private void refreshSupportBadge() {
        if (sessionToken() == null) return;
        refreshNotify();
    }

    private TextView chip(String text, String bg, String fg) {
        TextView c = infoLine(text, 11, fg, true);
        c.setPadding(dp(8), dp(3), dp(8), dp(3));
        GradientDrawable g = new GradientDrawable();
        g.setColor(Color.parseColor(bg));
        g.setCornerRadius(dp(99));
        c.setBackground(g);
        return c;
    }

    private TextView statusChip(String status) {
        if ("answered".equals(status)) return chip(tr("st_answered"), "#E6F4EA", "#2E7D32");
        if ("closed".equals(status)) return chip(tr("st_closed"), "#EEEEEE", "#616161");
        return chip(tr("st_open"), "#FFF4E5", "#B26A00");
    }

    private static String stars(int n) {
        StringBuilder sb = new StringBuilder();
        for (int i = 1; i <= 5; i++) sb.append(i <= n ? "★" : "☆");
        return sb.toString();
    }

    // ---------- Support desk look: hero banner with vivo BI logo, cards, status accents ----------
    private static final int NAVY = Color.parseColor("#1B1F5E");
    private static final String[] TOPIC_ICONS = {"🏠", "🏆", "📈", "📱", "👥", "🎧", "🎯", "🧮", "💹", "🚶", "⚔️", "🔔", "💰", "⚠️", "🛠️", "💬"};

    private String topicIcon(String topic) {
        for (int i = 0; i < SUPPORT_TOPICS.length; i++) if (SUPPORT_TOPICS[i].equals(topic)) return TOPIC_ICONS[i];
        return "💬";
    }

    private static String statusColor(String st) {
        return "answered".equals(st) ? "#1E9E61" : "closed".equals(st) ? "#9E9E9E" : "#E69A00";
    }

    // Gradient banner: back arrow, white logo card, headset badge, title and subtitle.
    private LinearLayout supportHero(String title, String subtitle, Runnable back) {
        LinearLayout hero = new LinearLayout(this);
        hero.setOrientation(LinearLayout.VERTICAL);
        hero.setPadding(dp(14), dp(10), dp(16), dp(20));
        GradientDrawable g = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{NAVY, Color.parseColor("#3A3FB8"), BRAND2});
        hero.setBackground(g);

        LinearLayout top = new LinearLayout(this);
        top.setOrientation(LinearLayout.HORIZONTAL);
        top.setGravity(Gravity.CENTER_VERTICAL);
        TextView arrow = infoLine("←", 24, "#FFFFFF", false);
        arrow.setPadding(dp(4), 0, dp(12), 0);
        arrow.setOnClickListener(v -> back.run());
        top.addView(arrow);
        FrameLayout logoCard = new FrameLayout(this);
        GradientDrawable lc = new GradientDrawable();
        lc.setColor(Color.WHITE);
        lc.setCornerRadius(dp(10));
        logoCard.setBackground(lc);
        logoCard.setPadding(dp(8), dp(5), dp(8), dp(5));
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.brand_logo);
        logo.setAdjustViewBounds(true);
        logoCard.addView(logo, new FrameLayout.LayoutParams(-2, dp(28)));
        top.addView(logoCard);
        top.addView(new View(this), new LinearLayout.LayoutParams(0, 1, 1f));
        TextView badge = infoLine("🎧", 22, "#FFFFFF", false);
        badge.setGravity(Gravity.CENTER);
        GradientDrawable bb = new GradientDrawable();
        bb.setShape(GradientDrawable.OVAL);
        bb.setColor(Color.parseColor("#33FFFFFF"));
        badge.setBackground(bb);
        top.addView(badge, new LinearLayout.LayoutParams(dp(44), dp(44)));
        hero.addView(top);

        TextView t = infoLine(title, 21, "#FFFFFF", true);
        t.setPadding(0, dp(14), 0, dp(2));
        hero.addView(t);
        if (subtitle != null && !subtitle.isEmpty()) hero.addView(infoLine(subtitle, 13, "#DCDDFB", false));
        return hero;
    }

    private LinearLayout sectionCard(LinearLayout parent, String title) {
        LinearLayout c = listCard();
        if (title != null) {
            TextView h = infoLine(title, 13, "#3D47C8", true);
            h.setPadding(0, 0, 0, dp(6));
            c.addView(h);
        }
        parent.addView(c, listCardParams());
        return c;
    }

    private TextView miniStat(String value, String label, String color) {
        TextView t = new TextView(this);
        t.setText(value + "\n" + label);
        t.setGravity(Gravity.CENTER);
        t.setTextColor(Color.parseColor(color));
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setPadding(dp(6), dp(10), dp(6), dp(10));
        GradientDrawable g = new GradientDrawable();
        g.setColor(Color.WHITE);
        g.setCornerRadius(dp(12));
        g.setStroke(dp(1), Color.parseColor("#E6E8F0"));
        t.setBackground(g);
        return t;
    }

    private View statusAccentCard(LinearLayout inner, String status) {
        LinearLayout outer = new LinearLayout(this);
        outer.setOrientation(LinearLayout.HORIZONTAL);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.WHITE);
        bg.setCornerRadius(dp(12));
        bg.setStroke(dp(1), Color.parseColor("#E6E8F0"));
        outer.setBackground(bg);
        outer.setClipToOutline(true);
        View strip = new View(this);
        strip.setBackgroundColor(Color.parseColor(statusColor(status)));
        outer.addView(strip, new LinearLayout.LayoutParams(dp(4), -1));
        inner.setPadding(dp(12), dp(12), dp(14), dp(12));
        outer.addView(inner, new LinearLayout.LayoutParams(0, -2, 1f));
        return outer;
    }

    private void showSupportList(String filter) {
        inProfile = true;
        unlocked = false;
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setBackgroundColor(Color.parseColor("#F3F4F9"));
        page.setPadding(0, 0, 0, dp(24));
        page.addView(supportHero(tr("support_desk"), tr(STATE_APP ? "support_intro_state" : "support_intro_admin"), this::openDashboard));

        LinearLayout stats = new LinearLayout(this);
        stats.setOrientation(LinearLayout.HORIZONTAL);
        stats.setPadding(dp(11), dp(12), dp(11), dp(2));
        page.addView(stats);

        Button raise = authButton("＋  " + tr("raise_query"));
        LinearLayout.LayoutParams rlp = new LinearLayout.LayoutParams(-1, dp(50));
        rlp.setMargins(dp(14), dp(10), dp(14), dp(6));
        raise.setOnClickListener(v -> showNewTicket());
        page.addView(raise, rlp);

        String[] keys = {"all", "mine", "open", "answered", "closed"};
        int sel = Math.max(0, java.util.Arrays.asList(keys).indexOf(filter));
        page.addView(segmented(new String[]{tr("f_all"), tr("f_mine"), tr("st_open"), tr("st_answered"), tr("st_closed")}, sel, i -> showSupportList(keys[i])));
        TextView count = infoLine(tr("loading"), 13, "#7A7F99", false);
        count.setPadding(dp(18), dp(2), dp(18), dp(4));
        page.addView(count);
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        page.addView(list);
        showScreen(page, null);

        callAuth(sessionBody("action", "support-list"), (ok, res, err) -> {
            if (!ok) { count.setText(err); if (res.optBoolean("loggedOut", false)) handleSessionError(res, err); return; }
            org.json.JSONArray ts = res.optJSONArray("tickets");
            int shown = 0, unread = 0, nOpen = 0, nAns = 0, nClosed = 0;
            for (int i = 0; ts != null && i < ts.length(); i++) {
                JSONObject tk = ts.optJSONObject(i);
                String st = tk.optString("status");
                if ("open".equals(st)) nOpen++; else if ("answered".equals(st)) nAns++; else nClosed++;
                if (tk.optBoolean("unread")) unread++;
                if ("mine".equals(filter) && !tk.optBoolean("mine")) continue;
                if (("open".equals(filter) || "answered".equals(filter) || "closed".equals(filter)) && !filter.equals(st)) continue;
                shown++;
                LinearLayout c = new LinearLayout(this);
                c.setOrientation(LinearLayout.VERTICAL);
                LinearLayout top = new LinearLayout(this);
                top.setOrientation(LinearLayout.HORIZONTAL);
                top.setGravity(Gravity.CENTER_VERTICAL);
                TextView tic = infoLine(topicIcon(tk.optString("topic")), 16, "#000000", false);
                tic.setGravity(Gravity.CENTER);
                GradientDrawable tg = new GradientDrawable();
                tg.setColor(Color.parseColor("#EEF0FF"));
                tg.setCornerRadius(dp(9));
                tic.setBackground(tg);
                top.addView(tic, new LinearLayout.LayoutParams(dp(32), dp(32)));
                TextView no = infoLine((tk.optBoolean("unread") ? "● " : "") + "#" + tk.optInt("no") + " · " + tk.optString("topic"), 12,
                        tk.optBoolean("unread") ? "#E53935" : "#3D47C8", true);
                no.setPadding(dp(8), 0, 0, 0);
                top.addView(no, new LinearLayout.LayoutParams(0, -2, 1f));
                top.addView(statusChip(st));
                c.addView(top);
                TextView subj = infoLine(tk.optString("subject"), 16, "#141833", true);
                subj.setPadding(0, dp(8), 0, dp(2));
                c.addView(subj);
                JSONObject by = tk.optJSONObject("by");
                c.addView(infoLine(by == null ? "" : by.optString("fullName") + (tk.optString("state").isEmpty() ? "" : "  ·  " + tk.optString("state")), 13, "#4A4F6A", false));
                JSONObject last = tk.optJSONObject("last");
                if (last != null && !last.optString("text").isEmpty()) {
                    JSONObject lb = last.optJSONObject("by");
                    String who = lb == null ? "" : ("admin".equals(lb.optString("app")) ? "🛡 " : "") + lb.optString("fullName") + ": ";
                    TextView prev = infoLine(who + last.optString("text"), 13, "#4A4F6A", false);
                    prev.setMaxLines(2);
                    prev.setEllipsize(TextUtils.TruncateAt.END);
                    prev.setPadding(0, dp(4), 0, 0);
                    c.addView(prev);
                }
                String meta = "💬 " + tk.optInt("count") + "   ·   " + fmtTime(tk.optLong("updatedAt"), "d MMM, h:mm a");
                TextView m = infoLine(meta, 12, "#7A7F99", false);
                m.setPadding(0, dp(6), 0, 0);
                if (tk.optInt("rating") > 0) m.append("   ·   " + stars(tk.optInt("rating")));
                c.addView(m);
                final String id = tk.optString("id");
                View card = statusAccentCard(c, st);
                card.setOnClickListener(v -> showTicket(id));
                list.addView(card, listCardParams());
            }
            stats.removeAllViews();
            String[][] s3 = {{String.valueOf(nOpen), tr("st_open"), "#E69A00"}, {String.valueOf(nAns), tr("st_answered"), "#1E9E61"}, {String.valueOf(nClosed), tr("st_closed"), "#616161"}};
            for (String[] x : s3) {
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, -2, 1f);
                lp.setMargins(dp(3), 0, dp(3), 0);
                stats.addView(miniStat(x[0], x[1], x[2]), lp);
            }
            authPrefs().edit().putInt("support_unread", unread).apply();
            if (shown == 0) {
                count.setText("");
                LinearLayout empty = new LinearLayout(this);
                empty.setOrientation(LinearLayout.VERTICAL);
                empty.setGravity(Gravity.CENTER_HORIZONTAL);
                empty.setPadding(dp(20), dp(30), dp(20), dp(20));
                TextView big = infoLine("🎧", 40, "#000000", false);
                big.setGravity(Gravity.CENTER);
                GradientDrawable eg = new GradientDrawable();
                eg.setShape(GradientDrawable.OVAL);
                eg.setColor(Color.parseColor("#EEF0FF"));
                big.setBackground(eg);
                empty.addView(big, new LinearLayout.LayoutParams(dp(84), dp(84)));
                TextView et = infoLine(tr("no_queries"), 15, "#4A4F6A", false);
                et.setPadding(0, dp(12), 0, 0);
                empty.addView(et);
                list.addView(empty);
            } else count.setText(trf("queries_count", shown));
        });
    }

    private void addAttachRow(LinearLayout box, Button attachBtn) {
        LinearLayout attList = new LinearLayout(this);
        attList.setOrientation(LinearLayout.VERTICAL);
        box.addView(attList);
        onAttachChanged = () -> {
            attList.removeAllViews();
            for (int i = 0; i < pendingAtts.size(); i++) {
                JSONObject a = pendingAtts.get(i);
                final int idx = i;
                LinearLayout r = new LinearLayout(this);
                r.setOrientation(LinearLayout.HORIZONTAL);
                r.setGravity(Gravity.CENTER_VERTICAL);
                r.setPadding(dp(10), dp(8), dp(8), dp(8));
                GradientDrawable g = new GradientDrawable();
                g.setColor(Color.parseColor("#F5F6FA"));
                g.setCornerRadius(dp(8));
                r.setBackground(g);
                r.addView(infoLine("📎 " + a.optString("name") + "  (" + Math.max(1, a.optLong("size") / 1024) + " KB)", 13, "#333344", false),
                        new LinearLayout.LayoutParams(0, -2, 1f));
                TextView x = infoLine("✕", 16, "#C62828", true);
                x.setPadding(dp(10), 0, dp(4), 0);
                x.setOnClickListener(v -> { pendingAtts.remove(idx); onAttachChanged.run(); });
                r.addView(x);
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
                lp.topMargin = dp(6);
                attList.addView(r, lp);
            }
            attachBtn.setText("📎  " + tr("attach") + (pendingAtts.isEmpty() ? "" : " (" + pendingAtts.size() + "/5)"));
        };
        onAttachChanged.run();
        attachBtn.setOnClickListener(v -> pickAttachment());
    }

    private Button plainButton(String text) {
        Button b = new Button(this);
        b.setText(text);
        b.setAllCaps(false);
        b.setTextColor(BRAND);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#F7F8FF"));
        bg.setCornerRadius(dp(10));
        bg.setStroke(dp(1), Color.parseColor("#9AA1F5"), dp(6), dp(4));
        b.setBackground(bg);
        return b;
    }

    private String selectedTopic = "";

    private void showNewTicket() {
        inProfile = true;
        pendingAtts.clear();
        selectedTopic = "";
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setBackgroundColor(Color.parseColor("#F3F4F9"));
        page.setPadding(0, 0, 0, dp(28));
        page.addView(supportHero(tr("raise_query"), tr("raise_sub"), () -> showSupportList("all")));

        // 1. Topic chips (2 columns)
        LinearLayout c1 = sectionCard(page, "1  ·  " + tr("q_topic"));
        List<TextView> chips = new ArrayList<>();
        LinearLayout row = null;
        for (int i = 0; i < SUPPORT_TOPICS.length; i++) {
            if (i % 2 == 0) {
                row = new LinearLayout(this);
                row.setOrientation(LinearLayout.HORIZONTAL);
                c1.addView(row);
            }
            final String topic = SUPPORT_TOPICS[i];
            TextView ch = infoLine(TOPIC_ICONS[i] + "  " + topic, 13, "#333344", false);
            ch.setSingleLine(true);
            ch.setEllipsize(TextUtils.TruncateAt.END);
            ch.setPadding(dp(10), dp(10), dp(8), dp(10));
            chips.add(ch);
            ch.setOnClickListener(v -> {
                selectedTopic = topic;
                for (TextView o : chips) styleTopicChip(o, false);
                styleTopicChip(ch, true);
            });
            styleTopicChip(ch, false);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, -2, 1f);
            lp.setMargins(dp(3), dp(3), dp(3), dp(3));
            row.addView(ch, lp);
        }

        // 2. Details
        LinearLayout c2 = sectionCard(page, "2  ·  " + tr("q_details"));
        c2.addView(fieldLabel(tr("q_kpi")));
        Spinner kpi = stateSpinner(withBlank("—", SUPPORT_KPIS, null), "");
        addField(c2, kpi);
        Spinner st = null;
        c2.addView(fieldLabel(tr("q_state")));
        if (STATE_APP) {
            TextView own = infoLine("📍 " + profile().optString("state", "—") + "   🔒", 15, "#141833", true);
            own.setPadding(dp(6), dp(4), 0, dp(10));
            c2.addView(own);
        } else {
            st = stateSpinner(withBlank("PAN India", dashboardStates(), null), "");
            addField(c2, st);
        }
        final Spinner stSel = st;
        c2.addView(fieldLabel(tr("q_subject")));
        EditText subject = authField(tr("q_subject_hint"), TEXT_NAME, 120);
        addField(c2, subject);
        c2.addView(fieldLabel(tr("q_details")));
        EditText details = authField(tr("q_details_hint"), InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES, 4000);
        details.setSingleLine(false);
        details.setMinLines(4);
        details.setGravity(Gravity.TOP | Gravity.START);
        addField(c2, details);

        // 3. Attachments
        LinearLayout c3 = sectionCard(page, "3  ·  " + tr("attachments_opt"));
        Button attach = plainButton("📎  " + tr("attach"));
        c3.addView(attach, new LinearLayout.LayoutParams(-1, dp(48)));
        addAttachRow(c3, attach);
        TextView note = infoLine(tr("attach_note"), 12, "#7A7F99", false);
        note.setPadding(0, dp(6), 0, 0);
        c3.addView(note);

        LinearLayout foot = new LinearLayout(this);
        foot.setOrientation(LinearLayout.VERTICAL);
        foot.setPadding(dp(14), dp(4), dp(14), 0);
        tcStatus = authMsg(foot);
        Button send = authButton(tr("submit_query"));
        foot.addView(send, buttonParams());
        page.addView(foot);
        send.setOnClickListener(v -> {
            String sj = subject.getText().toString().trim(), dt = details.getText().toString().trim();
            if (selectedTopic.isEmpty()) { setStatus(tr("err_topic"), true); return; }
            if (sj.length() < 3) { setStatus(tr("err_subject"), true); return; }
            if (dt.isEmpty()) { setStatus(tr("err_details"), true); return; }
            hideKeyboard(details);
            busy(send, tr("saving"));
            org.json.JSONArray ids = new org.json.JSONArray();
            for (JSONObject a : pendingAtts) ids.put(a.optString("id"));
            String stVal = stSel == null ? profile().optString("state", "") : (String) stSel.getSelectedItem();
            callAuth(sessionBody("action", "support-create", "topic", selectedTopic,
                    "kpi", kpi.getSelectedItemPosition() == 0 ? "" : (String) kpi.getSelectedItem(),
                    "state", stVal, "subject", sj, "text", dt, "atts", ids), (ok, res, err) -> {
                busy(send, null);
                if (ok) {
                    pendingAtts.clear();
                    Toast.makeText(this, tr("query_sent"), Toast.LENGTH_SHORT).show();
                    showTicket(res.optJSONObject("ticket").optString("id"));
                } else handleSessionError(res, err);
            });
        });
        showScreen(page, null);
    }

    private void styleTopicChip(TextView ch, boolean on) {
        GradientDrawable g = new GradientDrawable();
        g.setCornerRadius(dp(10));
        if (on) {
            g.setColor(Color.parseColor("#EEF0FF"));
            g.setStroke(dp(2), BRAND);
            ch.setTextColor(Color.parseColor("#2B33A6"));
            ch.setTypeface(Typeface.DEFAULT_BOLD);
        } else {
            g.setColor(Color.parseColor("#F7F8FC"));
            g.setStroke(dp(1), Color.parseColor("#E1E3EE"));
            ch.setTextColor(Color.parseColor("#333344"));
            ch.setTypeface(Typeface.DEFAULT);
        }
        ch.setBackground(g);
    }

    // Big, evenly spaced stars for the requester to rate an admin reply.
    private LinearLayout ratingCard(String ticketId, String msgId, int given) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(14), dp(12), dp(14), dp(12));
        GradientDrawable g = new GradientDrawable();
        g.setColor(Color.parseColor("#FFFBF0"));
        g.setCornerRadius(dp(14));
        g.setStroke(dp(1), Color.parseColor("#F5D58A"));
        card.setBackground(g);
        TextView q = infoLine(given > 0 ? trf("you_rated", given) : tr("rate_question"), 14, "#5C4300", true);
        q.setGravity(Gravity.CENTER);
        card.addView(q);
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setPadding(0, dp(6), 0, dp(2));
        for (int s = 1; s <= 5; s++) {
            final int sv = s;
            TextView star = infoLine(s <= given ? "★" : "☆", 32, "#F5A623", false);
            star.setGravity(Gravity.CENTER);
            star.setContentDescription(s + " star");
            star.setOnClickListener(v -> callAuth(sessionBody("action", "support-rate", "id", ticketId, "msgId", msgId, "stars", sv), (ok, res, err) -> {
                if (ok) {
                    Toast.makeText(this, res.optBoolean("autoClosed") ? tr("rated_closed") : tr("rated_open"), Toast.LENGTH_LONG).show();
                    showTicket(ticketId);
                } else Toast.makeText(this, err, Toast.LENGTH_LONG).show();
            }));
            row.addView(star, new LinearLayout.LayoutParams(0, dp(48), 1f));
        }
        card.addView(row);
        TextView hint = infoLine(tr("rate_hint"), 11, "#8A6D1F", false);
        hint.setGravity(Gravity.CENTER);
        card.addView(hint);
        return card;
    }

    private void showTicket(String id) {
        inProfile = true;
        pendingAtts.clear();
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setBackgroundColor(Color.parseColor("#F3F4F9"));
        page.setPadding(0, 0, 0, dp(24));
        LinearLayout heroHolder = new LinearLayout(this);
        heroHolder.setOrientation(LinearLayout.VERTICAL);
        heroHolder.addView(supportHero(tr("query"), "", () -> showSupportList("all")));
        page.addView(heroHolder);
        TextView loading = infoLine(tr("loading"), 13, "#7A7F99", false);
        loading.setPadding(dp(18), dp(10), dp(18), dp(6));
        page.addView(loading);
        showScreen(page, null);

        callAuth(sessionBody("action", "support-get", "id", id), (ok, res, err) -> {
            if (!ok) { loading.setText(err); if (res.optBoolean("loggedOut", false)) handleSessionError(res, err); return; }
            page.removeView(loading);
            refreshSupportBadge();
            JSONObject tk = res.optJSONObject("ticket");
            boolean canRate = res.optBoolean("canRate");
            JSONObject owner = tk.optJSONObject("by");
            heroHolder.removeAllViews();
            heroHolder.addView(supportHero("#" + tk.optInt("no") + "  " + tk.optString("subject"),
                    topicIcon(tk.optString("topic")) + " " + tk.optString("topic") + (tk.optString("kpi").isEmpty() ? "" : " · " + tk.optString("kpi")),
                    () -> showSupportList("all")));

            LinearLayout head = listCard();
            LinearLayout top = new LinearLayout(this);
            top.setOrientation(LinearLayout.HORIZONTAL);
            top.setGravity(Gravity.CENTER_VERTICAL);
            top.addView(infoLine("📍 " + (tk.optString("state").isEmpty() ? "PAN India" : tk.optString("state")), 13, "#3D47C8", true), new LinearLayout.LayoutParams(0, -2, 1f));
            top.addView(statusChip(tk.optString("status")));
            head.addView(top);
            head.addView(infoLine(tr("raised_by") + " " + owner.optString("fullName") + " (@" + owner.optString("username") + ")\n"
                    + fmtTime(tk.optLong("createdAt"), "d MMM yyyy, h:mm a"), 12, "#4A4F6A", false));
            LinearLayout.LayoutParams hlp = listCardParams();
            hlp.topMargin = dp(10);
            page.addView(head, hlp);

            org.json.JSONArray ms = tk.optJSONArray("messages");
            for (int i = 0; ms != null && i < ms.length(); i++) {
                JSONObject m = ms.optJSONObject(i);
                JSONObject by = m.optJSONObject("by");
                boolean admin = by != null && "admin".equals(by.optString("app"));
                LinearLayout bub = new LinearLayout(this);
                bub.setOrientation(LinearLayout.VERTICAL);
                bub.setPadding(dp(14), dp(10), dp(14), dp(10));
                GradientDrawable bg = new GradientDrawable();
                bg.setColor(Color.parseColor(admin ? "#EEF0FF" : "#FFFFFF"));
                bg.setCornerRadii(admin ? new float[]{dp(4), dp(4), dp(14), dp(14), dp(14), dp(14), dp(14), dp(14)}
                        : new float[]{dp(14), dp(14), dp(4), dp(4), dp(14), dp(14), dp(14), dp(14)});
                bg.setStroke(dp(1), Color.parseColor(admin ? "#C9CDF7" : "#E6E8F0"));
                bub.setBackground(bg);
                bub.addView(infoLine((admin ? "🛡 " + tr("bi_admin") + " · " : "👤 ") + by.optString("fullName")
                        + (by.optString("state").isEmpty() || admin ? "" : " · " + by.optString("state")), 13, admin ? "#2B33A6" : "#141833", true));
                if (!m.optString("text").isEmpty()) {
                    TextView tx = infoLine(m.optString("text"), 15, "#141833", false);
                    tx.setTextIsSelectable(true);
                    tx.setPadding(0, dp(4), 0, dp(2));
                    bub.addView(tx);
                }
                org.json.JSONArray atts = m.optJSONArray("atts");
                for (int k = 0; atts != null && k < atts.length(); k++) {
                    JSONObject a = atts.optJSONObject(k);
                    TextView at = infoLine("📎 " + a.optString("name") + "  (" + Math.max(1, a.optLong("size") / 1024) + " KB)  ⬇", 14, "#2B33A6", false);
                    at.setPadding(dp(10), dp(8), dp(10), dp(8));
                    GradientDrawable ag = new GradientDrawable();
                    ag.setColor(Color.WHITE);
                    ag.setCornerRadius(dp(8));
                    ag.setStroke(dp(1), Color.parseColor("#DADCF5"));
                    at.setBackground(ag);
                    final String aid = a.optString("id");
                    at.setOnClickListener(v -> downloadAttachment(aid, id));
                    LinearLayout.LayoutParams alp = new LinearLayout.LayoutParams(-1, -2);
                    alp.topMargin = dp(6);
                    bub.addView(at, alp);
                }
                TextView when = infoLine(fmtTime(m.optLong("ts"), "d MMM, h:mm a"), 11, "#7A7F99", false);
                when.setPadding(0, dp(4), 0, 0);
                bub.addView(when);
                JSONObject rt = admin ? m.optJSONObject("rating") : null;
                int given = rt == null ? 0 : rt.optInt("stars");
                if (admin && !canRate && given > 0) {
                    // Admins (and others) see the requester's rating on the reply.
                    bub.addView(infoLine("⭐ " + tr("rated") + " " + stars(given) + "  (" + given + "/5)", 13, "#B07A00", true));
                }
                LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(-1, -2);
                blp.setMargins(admin ? dp(30) : dp(14), dp(6), admin ? dp(14) : dp(30), dp(4));
                page.addView(bub, blp);
                if (admin && canRate) {
                    LinearLayout.LayoutParams rlp = new LinearLayout.LayoutParams(-1, -2);
                    rlp.setMargins(dp(30), dp(2), dp(14), dp(8));
                    page.addView(ratingCard(id, m.optString("id"), given), rlp);
                }
            }

            // Reply box
            LinearLayout box = listCard();
            box.addView(infoLine(tr(STATE_APP ? "add_comment" : "write_reply"), 13, "#3D47C8", true));
            EditText reply = authField(tr(STATE_APP ? "add_comment" : "write_reply"),
                    InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES, 4000);
            reply.setSingleLine(false);
            reply.setMinLines(2);
            reply.setGravity(Gravity.TOP | Gravity.START);
            LinearLayout.LayoutParams rlp2 = new LinearLayout.LayoutParams(-1, -2);
            rlp2.topMargin = dp(6);
            box.addView(reply, rlp2);
            Button attach = plainButton("📎  " + tr("attach"));
            LinearLayout.LayoutParams alp = new LinearLayout.LayoutParams(-1, dp(46));
            alp.topMargin = dp(8);
            box.addView(attach, alp);
            addAttachRow(box, attach);
            tcStatus = authMsg(box);
            Button send = authButton(tr(STATE_APP ? "send" : "send_reply"));
            box.addView(send, buttonParams());
            send.setOnClickListener(v -> {
                String t = reply.getText().toString().trim();
                if (t.isEmpty() && pendingAtts.isEmpty()) { setStatus(tr("err_reply"), true); return; }
                hideKeyboard(reply);
                busy(send, tr("saving"));
                org.json.JSONArray ids = new org.json.JSONArray();
                for (JSONObject a : pendingAtts) ids.put(a.optString("id"));
                callAuth(sessionBody("action", "support-reply", "id", id, "text", t, "atts", ids), (ok2, r2, e2) -> {
                    busy(send, null);
                    if (ok2) { pendingAtts.clear(); showTicket(id); }
                    else handleSessionError(r2, e2);
                });
            });
            if (!STATE_APP || canRate) {
                boolean closed = "closed".equals(tk.optString("status"));
                box.addView(linkText(closed ? tr("reopen") : tr("mark_closed"), v ->
                        callAuth(sessionBody("action", "support-status", "id", id, "status", closed ? "open" : "closed"), (ok2, r2, e2) -> {
                            if (ok2) showTicket(id); else Toast.makeText(this, e2, Toast.LENGTH_LONG).show();
                        })));
            }
            LinearLayout.LayoutParams blp2 = listCardParams();
            blp2.topMargin = dp(12);
            page.addView(box, blp2);
        });
    }

    private void pickAttachment() {
        if (pendingAtts.size() >= 5) { Toast.makeText(this, tr("max_files"), Toast.LENGTH_SHORT).show(); return; }
        Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
        pick.addCategory(Intent.CATEGORY_OPENABLE);
        pick.setType("*/*");
        pick.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/pdf", "application/vnd.ms-excel",
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "text/csv", "text/plain", "application/msword",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/vnd.ms-powerpoint",
                "application/vnd.openxmlformats-officedocument.presentationml.presentation", "image/*"});
        try {
            startActivityForResult(Intent.createChooser(pick, tr("attach")), ATTACH_REQUEST);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, tr("photo_failed"), Toast.LENGTH_SHORT).show();
        }
    }

    private void uploadAttachment(Uri uri) {
        String name = "file";
        try (android.database.Cursor c = getContentResolver().query(uri, null, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int i = c.getColumnIndex(android.provider.OpenableColumns.DISPLAY_NAME);
                if (i >= 0) name = c.getString(i);
            }
        } catch (Exception ignored) { }
        if (!name.contains(".")) {
            String mime = getContentResolver().getType(uri);
            String ext = mime == null ? null : android.webkit.MimeTypeMap.getSingleton().getExtensionFromMimeType(mime);
            if (ext != null) name = name + "." + ext;
        }
        final String fname = name;
        Toast.makeText(this, tr("uploading") + " " + fname, Toast.LENGTH_SHORT).show();
        new Thread(() -> {
            String b64 = null, problem = null;
            try (InputStream in = getContentResolver().openInputStream(uri)) {
                ByteArrayOutputStream bos = new ByteArrayOutputStream();
                byte[] buf = new byte[16384];
                int n;
                while (in != null && (n = in.read(buf)) > 0) {
                    bos.write(buf, 0, n);
                    if (bos.size() > MAX_ATTACH_BYTES) { problem = tr("file_too_big"); break; }
                }
                if (problem == null) b64 = Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP);
            } catch (Exception e) {
                problem = tr("photo_failed");
            }
            final String data = b64, prob = problem;
            ui.post(() -> {
                if (prob != null) { Toast.makeText(this, prob, Toast.LENGTH_LONG).show(); return; }
                callAuth(sessionBody("action", "support-upload", "name", fname, "data", data), (ok, res, err) -> {
                    if (ok) {
                        pendingAtts.add(res.optJSONObject("att"));
                        if (onAttachChanged != null) onAttachChanged.run();
                    } else Toast.makeText(this, err, Toast.LENGTH_LONG).show();
                });
            });
        }).start();
    }

    private void downloadAttachment(String aid, String ticketId) {
        Toast.makeText(this, tr("downloading"), Toast.LENGTH_SHORT).show();
        callAuth(sessionBody("action", "support-att", "id", aid, "ticketId", ticketId), (ok, res, err) -> {
            if (!ok) { Toast.makeText(this, err, Toast.LENGTH_LONG).show(); return; }
            String data = res.optString("data"), name = res.optString("name", "attachment"), mime = res.optString("mime", "");
            new Thread(() -> new DownloadBridge().save(data, name, mime)).start();
        });
    }

    // ---------- Admin app: insights page (access logs + support desk analytics) ----------
    private WebView adminWeb;
    private boolean inAdminPage = false;

    private class AdminBridge {
        @JavascriptInterface
        public String getAuth() {
            if (STATE_APP) return "{}";
            return obj("username", sessionUser(), "token", sessionToken()).toString();
        }
    }

    private void showAdminPage(String tab) {
        if (STATE_APP) return;
        inProfile = true;
        unlocked = false;
        inAdminPage = true;
        if (adminWeb == null) {
            adminWeb = new WebView(this);
            WebSettings ws = adminWeb.getSettings();
            ws.setJavaScriptEnabled(true);
            ws.setDomStorageEnabled(true);
            adminWeb.addJavascriptInterface(new AdminBridge(), "BIApp");
            adminWeb.addJavascriptInterface(new DownloadBridge(), "AndroidDL");
            adminWeb.addJavascriptInterface(new SmsBridge(adminWeb), "BISms");
            adminWeb.setWebViewClient(new WebViewClient() {
                @Override
                public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                    Uri u = request.getUrl();
                    if (u.getHost() != null && u.getHost().endsWith(APP_HOST)) return false;
                    openExternally(u);
                    return true;
                }

                @Override
                public void onPageFinished(WebView view, String url) {
                    super.onPageFinished(view, url);
                    view.evaluateJavascript(DOWNLOAD_HOOK_JS, null);
                }
            });
            adminWeb.setDownloadListener((url, ua, cd, mime, len) -> {
                if (url.startsWith("blob:") || url.startsWith("data:")) {
                    String name = URLUtil.guessFileName(url, cd, mime);
                    adminWeb.evaluateJavascript("window.__bidlSend&&window.__bidlSend(" + JSONObject.quote(url) + "," + JSONObject.quote(name) + ")", null);
                }
            });
        }
        if (adminWeb.getParent() != null) ((ViewGroup) adminWeb.getParent()).removeView(adminWeb);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setBackgroundColor(Color.parseColor("#F3F4F9"));
        page.addView(profileHeaderBar(tr("admin_insights"), () -> { inAdminPage = false; showProfile(); }));
        page.addView(adminWeb, new LinearLayout.LayoutParams(-1, 0, 1f));
        detachWebView();
        setContentView(page);
        adminWeb.loadUrl(START_URL + "admin.html?v=" + System.currentTimeMillis() + "#" + tab);
    }

    private static String agentTitle(String pg) {   // 🎛 pages the agents' pop-ups open
        switch (pg) {
            case "agents.html": return "Agent Control Room"; case "relay.html": return "Relay"; case "requestdesk.html": return "Request Desk"; case "portalbot-rescue.html": return "Counter Rescue";
            case "transferready.html": return "Transfer Ready-Check"; case "interpreter.html": return "Live Interpreter"; case "partnerdev.html": return "Partner Developer Agent"; case "portalbot-inventory.html": return "Inventory report"; case "portalbot-imei.html": return "IMEI search engine"; default: return "BI";
        }
    }
    // The screen stays on while a page needs it (Live Interpreter, the watch station of Counter Rescue), also across its short portal runs
    private boolean pageKeep = false;
    private void keepScreenNow() {
        if (pageKeep || settings().getBoolean("keep_screen_on", false)) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    // ---------- Surveys (survey.html, shared with the web; admins build, state users answer) ----------
    private WebView surveyWeb;
    private boolean inSurveyPage = false;
    private TextView surveyBadge, chatBadge, toolsBadge;
    private String toolFile = null;
    private boolean toolFromHub = false;
    private long lastNotify = 0;

    private class SurveyBridge {
        @JavascriptInterface
        public String getAuth() { return obj("app", APP_ID, "username", sessionUser(), "token", sessionToken()).toString(); }

        @JavascriptInterface
        public void surveysChanged() { ui.post(MainActivity.this::refreshNotify); }
        @JavascriptInterface
        public void keepScreen(boolean on) { ui.post(() -> { pageKeep = on; keepScreenNow(); }); }
        // 🛡️ Garantie API tester (HO app): one call to Garantie from the network of this phone. The key comes with the call and is not kept.
        @JavascriptInterface
        public void garCall(String req, String json) {
            if (STATE_APP || req == null || !req.matches("[\\w-]{4,60}")) return;
            ui.post(() -> {
                String at = surveyWeb == null ? null : surveyWeb.getUrl();
                if (at == null || !at.startsWith(START_URL) || !at.substring(START_URL.length()).matches("garantie(\\.html)?([?#].*)?")) return;
                new Thread(() -> {
                    final String js = "window.__garRes&&window.__garRes(" + JSONObject.quote(req) + "," + JSONObject.quote(garSend(json).toString()) + ")";
                    ui.post(() -> { if (surveyWeb != null) surveyWeb.evaluateJavascript(js, null); });
                }).start();
            });
        }
        // ✨ vChat AI bubble (accessibility service): "on" when switched on in the phone's Accessibility settings
        @JavascriptInterface
        public String vchatAi() {
            try {
                String en = android.provider.Settings.Secure.getString(getContentResolver(), android.provider.Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
                return en != null && en.contains(getPackageName() + "/") && en.contains("VchatAiService") ? "on" : "off";
            } catch (Throwable t) { return "off"; }
        }
        // 📱 apps the ✨ bubble shows on (from BI → ✨ vWork AI → 🌐 Apps & websites): [{pkg, name, on}]
        @JavascriptInterface
        public void setBubbleApps(String json) {
            try { org.json.JSONArray a = new org.json.JSONArray(json == null ? "[]" : json), out = new org.json.JSONArray(); for (int i = 0; i < a.length() && i < 80; i++) { org.json.JSONObject o = a.getJSONObject(i); String pk = o.optString("pkg"); if (pk.matches("[A-Za-z][\\w]*(\\.[A-Za-z_][\\w]*)+") && !pk.equals(getPackageName())) out.put(new JSONObject().put("pkg", pk).put("name", o.optString("name")).put("on", o.optBoolean("on", true))); }
                getSharedPreferences("vchat_ai", MODE_PRIVATE).edit().putString("apps", out.toString()).apply(); VchatAiService.appsChanged(); } catch (Throwable ignored) { }
        }
        @JavascriptInterface
        public String bubbleApps() {
            try { org.json.JSONArray a = new org.json.JSONArray(getSharedPreferences("vchat_ai", MODE_PRIVATE).getString("apps", VchatAiService.DEFAULT_APPS)); PackageManager pm = getPackageManager();
                for (int i = 0; i < a.length(); i++) { org.json.JSONObject o = a.getJSONObject(i); boolean in = false; try { pm.getApplicationInfo(o.optString("pkg"), 0); in = true; } catch (Throwable ignored) { } o.put("installed", in); }
                return a.toString(); } catch (Throwable t) { return "[]"; }
        }
        /** 📲 apps on this phone that have an icon in the app drawer (to pick from) */
        @JavascriptInterface
        public String installedApps() {
            try { PackageManager pm = getPackageManager(); java.util.List<android.content.pm.ResolveInfo> l = pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0);
                java.util.TreeMap<String, String> m = new java.util.TreeMap<>(String.CASE_INSENSITIVE_ORDER);
                for (android.content.pm.ResolveInfo r : l) { String pk = r.activityInfo.packageName; if (pk.equals(getPackageName())) continue; m.put(String.valueOf(r.loadLabel(pm)) + "\u0000" + pk, pk); }
                org.json.JSONArray a = new org.json.JSONArray(); for (java.util.Map.Entry<String, String> e : m.entrySet()) a.put(new JSONObject().put("name", e.getKey().split("\u0000")[0]).put("pkg", e.getValue()));
                return a.toString(); } catch (Throwable t) { return "[]"; }
        }
        // 🌅 Morning Autopilot reminder: hour (IST, -1 = off) and days ("1,2,3" Sun=0)
        @JavascriptInterface
        public void setAutopilot(int hour, String days) { getSharedPreferences("vai_auto", MODE_PRIVATE).edit().putInt("hour", hour).putString("days", days == null ? "1,2,3,4,5,6" : days).apply(); }
        @JavascriptInterface
        public String getAutopilot() { SharedPreferences a = getSharedPreferences("vai_auto", MODE_PRIVATE); return a.getInt("hour", -1) + "|" + a.getString("days", "1,2,3,4,5,6"); }
        // ⏱ AI Watch (admin app): hours, days, apps and names; notification access for reading messages while the apps are closed
        @JavascriptInterface
        public String watchGet() {
            try { SharedPreferences p = WatchStore.prefs(MainActivity.this);
                String en = android.provider.Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
                return new JSONObject().put("ok", !STATE_APP).put("on", p.getBoolean("on", false)).put("from", p.getInt("from", 720)).put("to", p.getInt("to", 960)).put("days", p.getString("days", "1,2,3,4,5,6"))
                        .put("apps", new org.json.JSONArray(p.getString("apps", WatchStore.DEFAULT_APPS))).put("me", p.getString("me", "")).put("notif", en != null && en.contains(getPackageName() + "/")).put("bubble", vchatAi().equals("on"))
                        .put("inWindow", WatchStore.inWindow(MainActivity.this)).put("today", WatchStore.countToday(MainActivity.this)).put("listener", WatchListener.live != null)
                        .put("last", new JSONObject(p.getString("last", "{}"))).put("rn", new JSONObject(p.getString("rn", "{}"))).put("battery", ((android.os.PowerManager) getSystemService(POWER_SERVICE)).isIgnoringBatteryOptimizations(getPackageName())).toString(); } catch (Throwable t) { return "{}"; }
        }
        @JavascriptInterface
        public String watchSet(String json) {
            if (STATE_APP) return "no";
            try { JSONObject j = new JSONObject(json); org.json.JSONArray a = j.optJSONArray("apps"), out = new org.json.JSONArray();
                for (int i = 0; a != null && i < a.length() && i < 40; i++) { String pk = a.optString(i).trim(); if (pk.equals("vchat") || pk.matches("[A-Za-z][\\w]*(\\.[A-Za-z_][\\w]*)+")) out.put(pk); }
                WatchStore.prefs(MainActivity.this).edit().putBoolean("on", j.optBoolean("on")).putInt("from", Math.max(0, Math.min(1439, j.optInt("from", 720)))).putInt("to", Math.max(0, Math.min(1440, j.optInt("to", 960))))
                        .putString("days", j.optString("days", "1,2,3,4,5,6").replaceAll("[^0-6,]", "")).putString("apps", out.toString()).putString("me", j.optString("me", "").trim()).apply();
                WatchWorker.schedule(MainActivity.this); return "ok"; } catch (Throwable t) { return "bad"; }
        }
        @JavascriptInterface
        public void watchAccess() { ui.post(() -> { try { startActivity(new Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS")); Toast.makeText(MainActivity.this, "Find “vivo BI Dashboard” and allow notification access", Toast.LENGTH_LONG).show(); } catch (Throwable t) { } }); }
        @JavascriptInterface
        public String watchNow() {   // 🔄 Read now: notifications on the phone now + new lines → BI AI straight away (any time of day)
            if (STATE_APP) return "{}";
            int n = WatchListener.snapshot(MainActivity.this);
            boolean apps = VchatAiService.instance != null;
            if (apps) {   // open each ticked app, read it, then the 📌 saved screens, send, come back here
                try { final org.json.JSONArray A = new org.json.JSONArray(WatchStore.prefs(MainActivity.this).getString("apps", WatchStore.DEFAULT_APPS)); VchatAiService.instance.ui.post(() -> VchatAiService.instance.readNow(A)); } catch (Throwable t) { apps = false; }
            }
            if (!apps) new Thread(() -> WatchWorker.runOnce(MainActivity.this, true)).start();   // without the bubble: what the notifications hold
            try { return new JSONObject().put("notifs", n).put("listener", n >= 0).put("apps", apps).put("shade", WatchListener.shade(MainActivity.this)).toString(); } catch (Throwable t) { return "{}"; }
        }
        // 📌 screens inside apps that AI Watch re-reads in the hours
        @JavascriptInterface
        public String watchScreens() { return WatchStore.prefs(MainActivity.this).getString("screens", "[]"); }
        @JavascriptInterface
        public String watchScreensSet(String json) { try { org.json.JSONArray a = new org.json.JSONArray(json); WatchStore.prefs(MainActivity.this).edit().putString("screens", a.toString()).apply(); return "ok"; } catch (Throwable t) { return "bad"; } }
        @JavascriptInterface
        public String watchRecord(String pkg) {
            if (STATE_APP || pkg == null || !pkg.matches("[A-Za-z][\\w]*(\\.[A-Za-z_][\\w]*)+")) return "bad";
            if (VchatAiService.instance == null) return "bubble";
            ui.post(() -> VchatAiService.instance.startPath(pkg)); return "ok";
        }
        @JavascriptInterface
        public void watchAppInfo() { ui.post(() -> { try { startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); Toast.makeText(MainActivity.this, "Battery → Allow background activity / No restrictions", Toast.LENGTH_LONG).show(); } catch (Throwable ignored) { } }); }
        @JavascriptInterface
        public void watchBattery() { ui.post(() -> { try { startActivity(new Intent(android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName()))); return; } catch (Throwable ignored) { } try { startActivity(new Intent(android.provider.Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)); Toast.makeText(MainActivity.this, "Find “vivo BI Dashboard” → Don't optimise / Allow background", Toast.LENGTH_LONG).show(); } catch (Throwable t) { try { startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); } catch (Throwable ignored) { } } }); }
        @JavascriptInterface
        public void vchatAiSettings() { ui.post(() -> { try { startActivity(new Intent(android.provider.Settings.ACTION_ACCESSIBILITY_SETTINGS)); Toast.makeText(MainActivity.this, "Installed / Downloaded apps → “✨ BI AI bubble” → turn it on", Toast.LENGTH_LONG).show(); } catch (Throwable t) { } }); }

        // The All-tools hub opens other shared pages, or screens that are native in the app.
        @JavascriptInterface
        public void openTool(String file, String title, String hash) {
            if (file == null || !file.matches("[a-z\\-]+\\.html")) return;
            ui.post(() -> showToolPage(file, title == null ? "" : title, hash == null || hash.isEmpty() ? "#list" : hash));
        }

        @JavascriptInterface
        public void nativeAction(String name) { ui.post(() -> doNative(name == null ? "" : name)); }

        // Partner portals (v6.4)
        @JavascriptInterface
        public String portalVersion() { return "1"; }

        @JavascriptInterface
        public void openPortal(String json) {
            try {
                JSONObject c = new JSONObject(json);
                String u = c.optString("url", "");
                if (!u.startsWith("https://") && !u.startsWith("http://")) return;
                ui.post(() -> showPortal(c));
            } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public String saveCred(String id, String user, String pass) {
            if (id == null || !id.matches("[A-Za-z0-9_-]{1,40}") || pass == null || pass.isEmpty()) return "bad";
            return portalSave(id, user == null ? "" : user, pass) ? "ok" : "fail";
        }

        @JavascriptInterface
        public String hasCred(String id) {
            JSONObject c = id == null ? null : portalLoad(id);
            return c == null ? "" : c.optString("u", "");   // only the user name, never the password
        }

        @JavascriptInterface
        public void deleteCred(String id) { if (id != null) portalPrefs().edit().remove(portalPrefKey(id)).apply(); }
    }

    /** Only https addresses of garantie.in under /api/. Sent once: no redirects, no silent second try. */
    private static JSONObject garSend(String json) {
        long t0 = System.currentTimeMillis();
        HttpURLConnection c = null;
        try {
            JSONObject q = new JSONObject(json == null ? "{}" : json);
            URL u = new URL(q.optString("url"));
            String h = u.getHost() == null ? "" : u.getHost().toLowerCase(java.util.Locale.ROOT);
            if (!"https".equals(u.getProtocol()) || !(h.equals("garantie.in") || h.endsWith(".garantie.in")) || (u.getPort() != -1 && u.getPort() != 443) || u.getUserInfo() != null || !u.getPath().startsWith("/api/"))
                return obj("ok", false, "err", "Only the addresses of Garantie's API can be called");
            boolean get = "GET".equals(q.optString("m"));
            String k = q.optString("key");
            if (!k.isEmpty() && !k.matches("[\\x21-\\x7E]{1,400}")) return obj("ok", false, "err", "The Auth-Key contains characters that can't be sent");
            c = (HttpURLConnection) u.openConnection();
            c.setInstanceFollowRedirects(false); c.setUseCaches(false); c.setConnectTimeout(10000); c.setReadTimeout(12000);
            c.setRequestMethod(get ? "GET" : "POST");
            c.setRequestProperty("Accept", "application/json"); c.setRequestProperty("Content-Type", "application/json"); c.setRequestProperty("Connection", "close");
            if (!k.isEmpty()) c.setRequestProperty("Auth-Key", k);
            if (!get) {
                byte[] b = q.optString("raw").getBytes(StandardCharsets.UTF_8);
                c.setDoOutput(true); c.setFixedLengthStreamingMode(b.length);
                try (java.io.OutputStream os = c.getOutputStream()) { os.write(b); }
            }
            int st = c.getResponseCode();
            java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream();
            try (InputStream in = st >= 400 ? c.getErrorStream() : c.getInputStream()) {
                if (in != null) { byte[] b = new byte[16384]; int n; while (o.size() < 2000000 && (n = in.read(b)) > 0) o.write(b, 0, n); }
            }
            return obj("ok", true, "status", st, "ms", System.currentTimeMillis() - t0, "text", new String(o.toByteArray(), StandardCharsets.UTF_8));
        } catch (java.net.SocketTimeoutException e) { return obj("ok", true, "status", 0, "ms", System.currentTimeMillis() - t0, "text", "", "err", "No answer in time");
        } catch (java.net.UnknownHostException e) { return obj("ok", true, "status", 0, "ms", System.currentTimeMillis() - t0, "text", "", "err", "Garantie's address wasn't found. Check the internet connection of this phone.");
        } catch (javax.net.ssl.SSLException e) { return obj("ok", true, "status", 0, "ms", System.currentTimeMillis() - t0, "text", "", "err", "The secure connection to Garantie failed");
        } catch (Throwable e) { return obj("ok", true, "status", 0, "ms", System.currentTimeMillis() - t0, "text", "", "err", "The connection to Garantie failed");
        } finally { if (c != null) c.disconnect(); }
    }

    // ---------- Partner portals: partner websites inside the app, signed in automatically ----------
    // The user's partner password is stored only on this phone, encrypted with a key held in the Android Keystore,
    // and filled only into the partner's own web addresses. vivo's servers never see it.
    private WebView portalWeb;
    private boolean inPortal = false;
    private JSONObject portalCfg;
    private int portalAutoLeft = 1;

    private javax.crypto.SecretKey portalKey() throws Exception {
        java.security.KeyStore ks = java.security.KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (!ks.containsAlias("bi_portal_v1")) {
            javax.crypto.KeyGenerator kg = javax.crypto.KeyGenerator.getInstance(android.security.keystore.KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            kg.init(new android.security.keystore.KeyGenParameterSpec.Builder("bi_portal_v1",
                    android.security.keystore.KeyProperties.PURPOSE_ENCRYPT | android.security.keystore.KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(android.security.keystore.KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(android.security.keystore.KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256).build());
            kg.generateKey();
        }
        return ((java.security.KeyStore.SecretKeyEntry) ks.getEntry("bi_portal_v1", null)).getSecretKey();
    }
    private SharedPreferences portalPrefs() { return getSharedPreferences("portal_creds", MODE_PRIVATE); }
    private String portalPrefKey(String id) { return String.valueOf(sessionUser()).toLowerCase() + "|" + APP_ID + "|" + id; }
    private boolean portalSave(String id, String user, String pass) {
        try {
            javax.crypto.Cipher c = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");
            c.init(javax.crypto.Cipher.ENCRYPT_MODE, portalKey());
            byte[] ct = c.doFinal(obj("u", user, "p", pass).toString().getBytes(StandardCharsets.UTF_8));
            portalPrefs().edit().putString(portalPrefKey(id), Base64.encodeToString(c.getIV(), Base64.NO_WRAP) + ":" + Base64.encodeToString(ct, Base64.NO_WRAP)).apply();
            return true;
        } catch (Throwable e) { return false; }
    }
    private boolean portalSaveH(String id, String user, String pass, String host) {
        try {
            javax.crypto.Cipher c = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");
            c.init(javax.crypto.Cipher.ENCRYPT_MODE, portalKey());
            byte[] ct = c.doFinal(obj("u", user, "p", pass, "h", host == null ? "" : host).toString().getBytes(StandardCharsets.UTF_8));
            portalPrefs().edit().putString(portalPrefKey(id), Base64.encodeToString(c.getIV(), Base64.NO_WRAP) + ":" + Base64.encodeToString(ct, Base64.NO_WRAP)).apply();
            return true;
        } catch (Throwable e) { return false; }
    }
    private JSONObject portalLoad(String id) {
        try {
            String s = portalPrefs().getString(portalPrefKey(id), null);
            if (s == null || !s.contains(":")) return null;
            String[] p = s.split(":", 2);
            javax.crypto.Cipher c = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");
            c.init(javax.crypto.Cipher.DECRYPT_MODE, portalKey(), new javax.crypto.spec.GCMParameterSpec(128, Base64.decode(p[0], Base64.NO_WRAP)));
            return new JSONObject(new String(c.doFinal(Base64.decode(p[1], Base64.NO_WRAP)), StandardCharsets.UTF_8));
        } catch (Throwable e) { return null; }
    }
    private boolean portalHostOk(String url) {
        try {
            String h = Uri.parse(url).getHost(); if (h == null || portalCfg == null) return false;
            h = h.toLowerCase();
            org.json.JSONArray hs = portalCfg.optJSONArray("hosts");
            if (hs != null) for (int i = 0; i < hs.length(); i++) { String a = hs.optString(i, "").toLowerCase().replaceAll("^\\*\\.", ""); if (!a.isEmpty() && (h.equals(a) || h.endsWith("." + a))) return true; }
            String base = Uri.parse(portalCfg.optString("url")).getHost();
            return base != null && (h.equals(base.toLowerCase()) || h.endsWith("." + base.toLowerCase()));
        } catch (Throwable e) { return false; }
    }
    private static final String PORTAL_FILL_JS =
            "(function(c){try{" +
            "function vis(e){var r=e.getBoundingClientRect();var s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none';}" +
            "function q(s){if(!s)return null;try{return document.querySelector(s);}catch(e){return null;}}" +
            "function set(el,v){var d=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value')||Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');el.focus();d.set.call(el,v);" +
            "['input','change','keyup','blur'].forEach(function(t){el.dispatchEvent(new Event(t,{bubbles:true}));});}" +
            "function btn(scope){var b=q(c.ss);if(b)return b;var L=[].filter.call((scope||document).querySelectorAll('button,input[type=submit],a[role=button],[type=button]'),vis);" +
            "return L.filter(function(x){return /log ?in|sign ?in|submit|continue|next|proceed|login/i.test((x.innerText||x.value||'').trim());})[0]||(scope&&scope.querySelector&&scope.querySelector('button[type=submit],input[type=submit]'));}" +
            "var p=q(c.ps)||[].filter.call(document.querySelectorAll('input[type=password]'),vis)[0];" +
            "var ins=[].filter.call(document.querySelectorAll('input'),function(i){return vis(i)&&/^(text|email|tel|number|)$/i.test(i.type||'')&&!i.readOnly&&!i.disabled;});" +
            "var u=q(c.us);if(!u){var k=-1;ins.forEach(function(i,n){if(p&&(i.compareDocumentPosition(p)&4))k=n;});u=p?(k>=0?ins[k]:null):(c.two?ins[0]:null);}" +
            "if(!p&&!(c.two&&u))return 'none';" +
            "if(p&&p.value)return 'already';" +
            "if(u&&c.u&&!u.value)set(u,c.u);if(p)set(p,c.p);" +
            "if(c.auto){setTimeout(function(){var f=(p||u).form,b=btn(f);if(b)b.click();else if(f){if(f.requestSubmit)f.requestSubmit();else f.submit();}},500);return 'submitted';}" +
            "return 'filled';}catch(e){return 'err';}})";

    private void portalFill(boolean force) {
        if (portalWeb == null || portalCfg == null) return;
        String url = portalWeb.getUrl();
        if (url == null || !portalHostOk(url)) return;
        JSONObject cr = portalLoad(portalCfg.optString("id"));
        if (cr == null) return;
        JSONObject f = portalCfg.optJSONObject("fill"); if (f == null) f = new JSONObject();
        boolean auto = f.optBoolean("auto", true) && (portalAutoLeft > 0 || force);
        try {
            JSONObject c = new JSONObject().put("u", cr.optString("u")).put("p", cr.optString("p")).put("us", f.optString("us", "")).put("ps", f.optString("ps", ""))
                    .put("ss", f.optString("ss", "")).put("auto", auto).put("two", f.optBoolean("two", false));
            final WebView w = portalWeb;
            w.evaluateJavascript(PORTAL_FILL_JS + "(" + c + ")", v -> { if (v != null && v.contains("submitted")) portalAutoLeft--; });
        } catch (Exception ignored) { }
    }

    private void showPortal(JSONObject cfg) {
        if (sessionToken() == null) return;
        portalCfg = cfg;
        portalAutoLeft = 1;
        inPortal = true;
        inSurveyPage = false;
        if (portalWeb != null) { try { portalWeb.destroy(); } catch (Throwable ignored) { } }
        portalWeb = new WebView(this);
        WebSettings ws = portalWeb.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        ws.setLoadWithOverviewMode(true);
        ws.setUseWideViewPort(true);
        ws.setBuiltInZoomControls(true);
        ws.setDisplayZoomControls(false);
        ws.setSupportMultipleWindows(false);
        ws.setJavaScriptCanOpenWindowsAutomatically(true);
        ws.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        ws.setGeolocationEnabled(true);
        if (cfg.optBoolean("desktop", false)) ws.setUserAgentString(ws.getUserAgentString().replace("; wv", "").replace("Mobile ", ""));
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(portalWeb, true);
        final ProgressBar pb = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        pb.setMax(100);
        portalWeb.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl(); String s = u.getScheme();
                if ("http".equals(s) || "https".equals(s)) return false;   // partner pages, payment and bank pages stay in the app
                try {
                    if ("intent".equals(s)) { Intent it = Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME); it.addCategory(Intent.CATEGORY_BROWSABLE); it.setComponent(null); it.setSelector(null); startActivity(it); return true; }
                } catch (Throwable e) { return true; }
                openExternally(u);   // upi:, tel:, mailto:, whatsapp: …
                return true;
            }
            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                CookieManager.getInstance().flush();
                ui.postDelayed(() -> portalFill(false), 400);
                ui.postDelayed(() -> portalFill(false), 1800);
                ui.postDelayed(() -> portalFill(false), 4000);
            }
        });
        portalWeb.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int p) { pb.setProgress(p); pb.setVisibility(p >= 100 ? View.GONE : View.VISIBLE); }
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePathCallback != null) filePathCallback.onReceiveValue(null);
                filePathCallback = callback;
                boolean image = false;
                chooserVideo = false; for (String t : params.getAcceptTypes()) if (t != null && t.startsWith("video")) chooserVideo = true;
                for (String t : params.getAcceptTypes()) if (t != null && t.startsWith("image")) image = true;
                if (image && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                    pendingImageChooser = true;
                    requestPermissions(new String[]{Manifest.permission.CAMERA}, CAM_PERM_REQUEST);
                    return true;
                }
                return launchFileChooser(image);
            }
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, android.webkit.GeolocationPermissions.Callback cb) {
                if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                        || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) { cb.invoke(origin, true, false); return; }
                geoOrigin = origin; geoCallback = cb;
                requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, GEO_REQUEST);
            }
        });
        portalWeb.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> {
            if (url.startsWith("blob:") || url.startsWith("data:")) { Toast.makeText(this, "This file can't be saved from here — use ⋮ → Open in browser", Toast.LENGTH_LONG).show(); return; }
            try {
                String name = URLUtil.guessFileName(url, contentDisposition, mimeType);
                DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
                req.setMimeType(mimeType);
                req.addRequestHeader("cookie", CookieManager.getInstance().getCookie(url));
                req.addRequestHeader("User-Agent", userAgent);
                req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
                ((DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE)).enqueue(req);
                Toast.makeText(this, "Downloading " + name, Toast.LENGTH_SHORT).show();
            } catch (Exception e) { openExternally(Uri.parse(url)); }
        });
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setBackgroundColor(Color.WHITE);
        LinearLayout bar = profileHeaderBar(cfg.optString("name", "Partner"), this::portalBack);
        View sp = new View(this); bar.addView(sp, new LinearLayout.LayoutParams(0, 1, 1f));
        TextView rel = new TextView(this); rel.setText("⟳"); rel.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22); rel.setPadding(dp(10), dp(4), dp(10), dp(4)); rel.setTextColor(Color.parseColor("#111111"));
        rel.setOnClickListener(v -> portalWeb.reload()); bar.addView(rel);
        TextView more = new TextView(this); more.setText("⋮"); more.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22); more.setPadding(dp(10), dp(4), dp(6), dp(4)); more.setTextColor(Color.parseColor("#111111"));
        more.setOnClickListener(v -> {
            String[] items = {"🔑 Sign in again", "🏠 Home page", "🌐 Open in browser", "🚪 Sign out of this site on this phone"};
            new AlertDialog.Builder(this).setItems(items, (d, which) -> {
                if (which == 0) { portalAutoLeft = 1; portalWeb.loadUrl(cfg.optString("url")); }
                else if (which == 1) portalWeb.loadUrl(cfg.optString("home", cfg.optString("url")));
                else if (which == 2) { String u = portalWeb.getUrl(); openExternally(Uri.parse(u == null ? cfg.optString("url") : u)); }
                else portalSignOut();
            }).show();
        });
        bar.addView(more);
        page.addView(bar);
        page.addView(pb, new LinearLayout.LayoutParams(-1, dp(3)));
        page.addView(portalWeb, new LinearLayout.LayoutParams(-1, 0, 1f));
        detachWebView();
        setContentView(page);
        String start = cfg.optString("url");
        if (portalLoad(cfg.optString("id")) == null && cfg.has("home") && !cfg.optString("home").isEmpty() && !cfg.optBoolean("sso", false)) start = cfg.optString("home");
        portalWeb.loadUrl(start);
    }
    private void portalSignOut() {
        try {
            CookieManager cm = CookieManager.getInstance();
            java.util.List<String> hosts = new java.util.ArrayList<>();
            hosts.add(Uri.parse(portalCfg.optString("url")).getHost());
            org.json.JSONArray hs = portalCfg.optJSONArray("hosts");
            if (hs != null) for (int i = 0; i < hs.length(); i++) hosts.add(hs.optString(i).replaceAll("^\\*\\.", ""));
            for (String h : hosts) {
                if (h == null || h.isEmpty()) continue;
                String ck = cm.getCookie("https://" + h);
                if (ck == null) continue;
                for (String part : ck.split(";")) { String n = part.split("=", 2)[0].trim(); if (n.isEmpty()) continue;
                    cm.setCookie("https://" + h, n + "=; Max-Age=0; Path=/"); cm.setCookie("https://" + h, n + "=; Max-Age=0; Path=/; Domain=." + h); }
            }
            cm.flush();
            portalWeb.clearCache(false);
            portalWeb.evaluateJavascript("try{localStorage.clear();sessionStorage.clear();}catch(e){}", null);
            portalAutoLeft = 0;
            portalWeb.loadUrl(portalCfg.optString("url"));
            Toast.makeText(this, "Signed out of this site", Toast.LENGTH_SHORT).show();
        } catch (Throwable ignored) { }
    }
    private void portalBack() {
        if (portalWeb != null && portalWeb.canGoBack()) { portalWeb.goBack(); return; }
        closePortal();
    }
    private void closePortal() {
        inPortal = false;
        CookieManager.getInstance().flush();
        if (portalWeb != null) { try { portalWeb.stopLoading(); portalWeb.destroy(); } catch (Throwable ignored) { } portalWeb = null; }
        showToolPage("portals.html", tr("all_tools"), "#list");
    }

    // ---------- vivo portal IMEI unblock runner (IMEI unblock tool → final step) ----------
    // HO logs in on the vivo portal themselves (user, password, captcha — the app never fills these).
    // After that the app opens "Unblock Imeis", attaches the IMEI file, taps "Batch Unblock" and reads the pop-up.
    private WebView vivoWeb;
    private boolean inUnblock = false;
    private View unblockPrev;
    private WebView unblockFrom;
    private JSONObject uJob;
    private int uStep, uNav, uTick;
    private String uSeen = "[]";
    private boolean uDone;
    private TextView uBanner;
    private java.io.File uFile;
    private String uJs;
    private String uTypedH = "";
    private JSONObject uCred;          // saved portal user ID + password (encrypted on this phone), for this portal host only
    private String uHost = "", uTypedU = "", uTypedP = "";
    private boolean uOnLogin, uAsked;
    private String uCredId() { return uVw ? "vwork_login" : "vivo_unblock|" + uHost; }
    private boolean uVw = false;   // the portal window is vWork (robot): its login can be remembered too
    private boolean uIlog = false;   // the robot reads the vivo portal's IMEI Opera Logs: its login is remembered like the unblock / permission windows
    /** vWork login is filled only on the vivo host where it was typed (or any vivo.xyz host when that is unknown). */
    private boolean uVwHostOk() {
        try { String h = vivoWeb == null ? null : Uri.parse(vivoWeb.getUrl()).getHost(); if (h == null || uCred == null) return false; h = h.toLowerCase();
            String sh = uCred.optString("h", ""); return sh.isEmpty() ? h.matches("([a-z0-9-]+\\.)*vivo\\.xyz") : h.equals(sh); } catch (Throwable e) { return false; }
    }
    private String uCookieId() { return "vivo_unblock_ck|" + uHost; }
    private boolean uSameHost() { try { String h = vivoWeb == null ? null : Uri.parse(vivoWeb.getUrl()).getHost(); return h != null && h.equalsIgnoreCase(uHost); } catch (Throwable e) { return false; } }
    // Session cookies die when the app restarts; keep the portal's login cookies (encrypted) so a still-valid session is reused.
    private void unblockKeepCookies() {
        try {
            String u = vivoWeb == null ? null : vivoWeb.getUrl(); if (u == null || !uSameHost()) return;
            String ck = CookieManager.getInstance().getCookie(u);
            if (ck != null && !ck.trim().isEmpty()) portalSave(uCookieId(), ck, u);
        } catch (Throwable ignored) { }
    }
    private void unblockRestoreCookies(String url) {
        try {
            CookieManager cm = CookieManager.getInstance();
            String now = cm.getCookie(url);
            JSONObject k = portalLoad(uCookieId()); if (k == null) return;
            String at = k.optString("p", url); if (!uHost.equalsIgnoreCase(Uri.parse(at).getHost())) return;
            String cur = cm.getCookie(at);
            if ((now != null && !now.trim().isEmpty()) || (cur != null && !cur.trim().isEmpty())) return;   // the app still has its live cookies
            for (String kv : k.optString("u").split(";\\s*")) if (kv.contains("=")) cm.setCookie(at, kv.trim() + "; Max-Age=1209600; Secure");
            cm.flush();
        } catch (Throwable ignored) { }
    }
    private void unblockAskSave() {
        if (uAsked || uTypedU.isEmpty() || uTypedP.isEmpty()) return;
        if (uCred != null && uTypedU.equals(uCred.optString("u")) && uTypedP.equals(uCred.optString("p"))) return;
        uAsked = true;
        final String u = uTypedU, pw = uTypedP;
        new AlertDialog.Builder(this).setTitle(uVw ? "Remember your vWork login?" : "Remember the vivo portal login?")
                .setMessage(uVw ? "Save user ID “" + u + "” and its password on this phone? Next time the app logs in to vWork by itself (if vWork shows a captcha, you only type that).\n\nThey are kept encrypted on this phone only (Android Keystore) and filled only into the vWork login page" + (uTypedH.isEmpty() ? "" : " (" + uTypedH + ")") + ". They are never sent to the vivo BI servers. Tap the yellow bar on the login page to forget them."
                        : "Save user ID “" + u + "” and its password on this phone? Next time the app fills them in and you only type the captcha.\n\nThey are kept encrypted on this phone only and filled only into " + uHost + ". They are never sent to the vivo BI servers.")
                .setPositiveButton("Save", (d, w) -> { if (uVw ? portalSaveH(uCredId(), u, pw, uTypedH) : portalSave(uCredId(), u, pw)) { uCred = portalLoad(uCredId()); Toast.makeText(this, "Saved on this phone", Toast.LENGTH_SHORT).show(); } })
                .setNegativeButton("Not now", null).show();
    }
    private void unblockForget() {
        new AlertDialog.Builder(this).setMessage(uVw ? "Forget the saved vWork user ID and password on this phone?" : "Forget the saved vivo portal user ID and password on this phone?")
                .setPositiveButton("Forget", (d, w) -> { portalPrefs().edit().remove(portalPrefKey(uCredId())).remove(portalPrefKey(uCookieId())).apply(); uCred = null; Toast.makeText(this, "Forgotten", Toast.LENGTH_SHORT).show(); })
                .setNegativeButton("Keep", null).show();
    }
    private static final String UNBLOCK_DEF_URL = "https://in-transfer.vivo.xyz/login.htm";

    private boolean unblockPageOk(WebView w) {
        try { String u = w == null ? null : w.getUrl(); return smsPageOk(w) && u != null && Uri.parse(u).getPath() != null && Uri.parse(u).getPath().startsWith("/imeiunblock"); }
        catch (Throwable t) { return false; }
    }
    private SharedPreferences unblockPrefs() { return getSharedPreferences("iub_runs", MODE_PRIVATE); }
    private String unblockScript() {
        if (uJs != null) return uJs;
        try (java.io.InputStream in = getAssets().open("vivo_unblock.js")) {
            java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream(); byte[] b = new byte[8192]; int n;
            while ((n = in.read(b)) > 0) bo.write(b, 0, n);
            uJs = bo.toString("UTF-8");
        } catch (Throwable e) { uJs = ""; }
        return uJs;
    }
    private void unblockBanner(String s, String color) {
        if (uBanner == null) return;
        uBanner.setText(s); uBanner.setBackgroundColor(Color.parseColor(color));
        if (pCoverTxt != null) pCoverTxt.setText(s);
    }

    private class UnblockBridge {
        private final WebView w;
        UnblockBridge(WebView w) { this.w = w; }
        @JavascriptInterface public String version() { return "1"; }
        /** Starts the runner. Returns ok / blocked / busy / bad. */
        @JavascriptInterface public String run(String id, String b64, String name, String url) {
            try {
                java.util.concurrent.FutureTask<Boolean> page = new java.util.concurrent.FutureTask<>(() -> unblockPageOk(w));
                ui.post(page);
                if (!page.get(2, java.util.concurrent.TimeUnit.SECONDS)) return "blocked";
                if (inUnblock || inPerm) return "busy";
                if (id == null || !id.matches("[A-Za-z0-9_-]{1,24}") || b64 == null || b64.length() > 4_000_000) return "bad";
                String u = url == null || url.trim().isEmpty() ? UNBLOCK_DEF_URL : url.trim();
                if (!"https".equals(Uri.parse(u).getScheme())) return "bad";
                String nm = name == null || !name.matches("[A-Za-z0-9 _.()-]{1,80}\\.xlsx") ? "IMEI_unblock.xlsx" : name;
                byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
                java.io.File dir = new java.io.File(getCacheDir(), "share"); dir.mkdirs();
                java.io.File f = new java.io.File(dir, nm);
                try (java.io.FileOutputStream fo = new java.io.FileOutputStream(f)) { fo.write(bytes); }
                JSONObject job = new JSONObject().put("id", id).put("b64", b64).put("name", nm).put("url", u);
                ui.post(() -> showUnblock(w, job, f));
                return "ok";
            } catch (Throwable e) { return "bad"; }
        }
        /** Results the page has not acknowledged yet (e.g. the page was reloaded meanwhile). */
        @JavascriptInterface public String pending() {
            try {
                java.util.concurrent.FutureTask<Boolean> page = new java.util.concurrent.FutureTask<>(() -> unblockPageOk(w));
                ui.post(page);
                if (!page.get(2, java.util.concurrent.TimeUnit.SECONDS)) return "[]";
                org.json.JSONArray a = new org.json.JSONArray();
                for (Object v : unblockPrefs().getAll().values()) try { a.put(new JSONObject(String.valueOf(v))); } catch (Throwable ignored) { }
                return a.toString();
            } catch (Throwable e) { return "[]"; }
        }
        @JavascriptInterface public void ack(String id) { if (id != null) unblockPrefs().edit().remove(id).apply(); }
    }

    private void showUnblock(WebView from, JSONObject job, java.io.File f) {
        if (inUnblock) return;
        inUnblock = true; uDone = false; uStep = 0; uNav = 0; uTick = 0; uSeen = "[]";
        uJob = job; uFile = f; unblockFrom = from;
        uHost = String.valueOf(Uri.parse(job.optString("url")).getHost()).toLowerCase();
        uCred = portalLoad(uCredId()); uTypedU = ""; uTypedP = ""; uOnLogin = false; uAsked = false;
        ViewGroup content = findViewById(android.R.id.content);
        unblockPrev = content.getChildCount() > 0 ? content.getChildAt(0) : null;
        if (unblockPrev != null) content.removeView(unblockPrev);
        vivoWeb = new WebView(this);
        WebSettings ws = vivoWeb.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setLoadWithOverviewMode(true);
        ws.setUseWideViewPort(true);
        ws.setBuiltInZoomControls(true);
        ws.setDisplayZoomControls(false);
        ws.setJavaScriptCanOpenWindowsAutomatically(true);
        ws.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        ws.setUserAgentString(ws.getUserAgentString().replace("; wv", "").replace("Mobile ", ""));   // the portal is a desktop site
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(vivoWeb, true);
        vivoWeb.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String s = request.getUrl().getScheme();
                return !("http".equals(s) || "https".equals(s));
            }
            @Override public void onPageFinished(WebView view, String url) { super.onPageFinished(view, url); CookieManager.getInstance().flush(); }
        });
        if ("bot".equals(pKind) && "ai".equals(job.optString("mode")) && job.optInt("ff") != 1) vivoWeb.addJavascriptInterface(new DownloadBridge(), "AndroidDL");   // ✨ vWork AI: Excel / Word / PDF of an answer go to Downloads
        vivoWeb.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onJsAlert(WebView view, String url, String message, android.webkit.JsResult result) {
                if (uStep >= 2 && !uDone) { result.confirm(); unblockFinish("done", message); return true; }
                return false;
            }
            @Override public boolean onJsConfirm(WebView view, String url, String message, android.webkit.JsResult result) {
                if (uStep >= 1 && !uDone && !/*never confirm a logout*/ String.valueOf(message).toLowerCase().contains("logout")) { result.confirm(); return true; }
                return false;
            }
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                // "Choose File" on the unblock screen: hand over the IMEI file straight away
                try {
                    Uri u = androidx.core.content.FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", uFile);
                    callback.onReceiveValue(new Uri[]{u});
                    if (uStep == 0) { uStep = 1; unblockBanner("📎 IMEI file attached — pressing “Batch Unblock”…", "#E8F0FE"); }
                } catch (Throwable e) { callback.onReceiveValue(null); }
                return true;
            }
        });
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setBackgroundColor(Color.WHITE);
        LinearLayout bar = profileHeaderBar("🔓 vivo portal · unblock " + job.optString("id"), this::unblockAskClose);
        page.addView(bar);
        uBanner = new TextView(this);
        uBanner.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f);
        uBanner.setTextColor(Color.parseColor("#111111"));
        uBanner.setPadding(dp(14), dp(10), dp(14), dp(10));
        page.addView(uBanner, new LinearLayout.LayoutParams(-1, -2));
        uBanner.setOnClickListener(v -> { if (uOnLogin && uCred != null) unblockForget(); });
        unblockBanner("Opening the vivo portal…", "#E8F0FE");
        page.addView(vivoWeb, new LinearLayout.LayoutParams(-1, 0, 1f));
        setContentView(page);
        unblockRestoreCookies(job.optString("url"));
        vivoWeb.loadUrl(job.optString("url"));
        ui.postDelayed(this::unblockTick, 2500);
    }

    private void unblockTick() {
        if (!inUnblock || uDone || vivoWeb == null) return;
        uTick++;
        try {
            JSONObject c = new JSONObject().put("st", uStep).put("name", uJob.optString("name")).put("nav", uNav).put("seen", new org.json.JSONArray(uSeen));
            if (uStep == 0) c.put("b64", uJob.optString("b64"));
            if (uCred != null && uStep == 0 && uSameHost()) c.put("fill", new JSONObject().put("u", uCred.optString("u")).put("p", uCred.optString("p")));
            vivoWeb.evaluateJavascript(unblockScript() + "(" + c + ")", v -> {
                try {
                    if (v == null || "null".equals(v) || uDone) return;
                    JSONObject r = new JSONObject(new org.json.JSONTokener(v).nextValue().toString());
                    String s = r.optString("s"), msg = r.optString("msg");
                    int st = r.optInt("st", uStep);
                    if ("login".equals(s)) {
                        uOnLogin = true;
                        if (!r.optString("u").isEmpty() && !r.optString("p").isEmpty()) { uTypedU = r.optString("u"); uTypedP = r.optString("p"); }
                        if (uCred != null) unblockBanner("🔑 User ID and password filled in — just type the captcha and tap Login. The app takes over after that.  (Tap here to forget the saved login.)", "#FFF4E5");
                        else unblockBanner("🔑 Log in to the vivo portal: type the user ID, password and the captcha, then tap Login. The app can remember the user ID and password for next time.", "#FFF4E5");
                    } else if (uOnLogin) { uOnLogin = false; unblockKeepCookies(); unblockAskSave(); }
                    if ("login".equals(s)) { /* handled above */ }
                    else if ("nav".equals(s)) { uNav++; unblockBanner("➡ Opening Imeis Query → Unblock Imeis…", "#E8F0FE"); }
                    else if ("lost".equals(s)) { uNav++; unblockBanner(uNav > 8 ? "Couldn't find “Unblock Imeis” — open Imeis Query → Unblock Imeis yourself; the app carries on from there." : "Looking for Imeis Query → Unblock Imeis…", uNav > 8 ? "#FFF4E5" : "#E8F0FE"); }
                    else if ("chooser".equals(s)) unblockBanner("Tap “Choose File” once — the app attaches the IMEI file and carries on.", "#FFF4E5");
                    else if ("file".equals(s)) unblockBanner("📎 IMEI file attached — pressing “Batch Unblock”…", "#E8F0FE");
                    else if ("clicked".equals(s)) { uSeen = msg.isEmpty() ? "[]" : msg; uTick = 0; unblockBanner("⏳ Batch Unblock pressed — waiting for the portal's reply…", "#E8F0FE"); }
                    else if ("result".equals(s)) { uStep = 3; unblockFinish("done", msg); return; }
                    if (st == 2 && "wait".equals(s) && uTick > 60) { unblockBanner("The portal hasn't replied yet. If it shows a message, it will be read; or close and record the result yourself.", "#FFF4E5"); }
                    uStep = st;
                } catch (Throwable ignored) { }
            });
        } catch (Throwable ignored) { }
        ui.postDelayed(this::unblockTick, uStep >= 1 ? 800 : 1200);
    }

    private void unblockFinish(String state, String text) {
        if (uDone) return;
        uDone = true;
        final String id = uJob == null ? "" : uJob.optString("id");
        try {
            JSONObject r = new JSONObject().put("id", id).put("state", state).put("text", text == null ? "" : text).put("at", System.currentTimeMillis());
            if ("done".equals(state)) unblockPrefs().edit().putString(id, r.toString()).apply();
            unblockBanner("done".equals(state) ? "✅ The portal replied: " + text : "Closed", "#E6F4EA");
            ui.postDelayed(() -> unblockClose(r), "done".equals(state) ? 1800 : 0);
        } catch (Throwable e) { unblockClose(null); }
    }
    private void unblockAskClose() {
        if (uDone) return;
        new AlertDialog.Builder(this).setMessage(uStep >= 2 ? "Batch Unblock was already pressed. Close without reading the portal's reply? You can record the result yourself." : "Stop the vivo portal unblock?")
                .setPositiveButton("Close", (d, w) -> unblockFinish("cancel", ""))
                .setNegativeButton("Stay", null).show();
    }
    private void unblockClose(JSONObject r) {
        inUnblock = false;
        if (!uOnLogin) unblockKeepCookies();
        CookieManager.getInstance().flush();
        if (vivoWeb != null) { try { vivoWeb.stopLoading(); vivoWeb.destroy(); } catch (Throwable ignored) { } vivoWeb = null; }
        if (uFile != null) try { uFile.delete(); } catch (Throwable ignored) { }
        uBanner = null;
        if (unblockPrev != null) { if (unblockPrev.getParent() != null) ((ViewGroup) unblockPrev.getParent()).removeView(unblockPrev); setContentView(unblockPrev); }
        unblockPrev = null;
        final WebView w = unblockFrom; unblockFrom = null;
        if (r != null && w != null) ui.postDelayed(() -> { try { if (unblockPageOk(w)) w.evaluateJavascript("window.__biUnblock&&window.__biUnblock(" + r.toString().replace((char) 0x2028, ' ').replace((char) 0x2029, ' ') + ")", null); } catch (Throwable ignored) { } }, 300);
    }

    // ---------------------------------------------------------------------------------------------
    // vivo portal · Set Product Permission for many partner roles × many models (HO). HO logs in (types the captcha);
    // the app then presses the same buttons a person would. The steps live in assets/vivo_perm.js.
    private boolean inPerm = false, pDone, pStop;
    static volatile boolean robotBusy;   // 📦 the background fetch waits while the app's own vWork window is open
    private JSONObject pJob;
    private android.widget.FrameLayout pCoverBox; private TextView pCoverTxt; private boolean pQuiet, pShowPortal;   // 🔎 quiet runs: the portal works behind a progress card
    private void pCoverSet(boolean on) { if (pCoverBox != null) pCoverBox.setVisibility(pQuiet && on && !pShowPortal ? View.VISIBLE : View.GONE); }
    private String pJs, bJs, pLast = "", pKind = "perm";   // pKind: perm = product permissions, bot = portal task recorder
    private int pTick;
    private boolean permPageOk(WebView w) {
        try { String u = w == null ? null : w.getUrl(); return !STATE_APP && smsPageOk(w) && u != null && Uri.parse(u).getPath() != null && Uri.parse(u).getPath().startsWith("/prodperm"); }
        catch (Throwable t) { return false; }
    }
    private SharedPreferences permPrefs() { return getSharedPreferences("bot".equals(pKind) ? "bot_runs" : "perm_runs", MODE_PRIVATE); }
    private boolean botPageOk(WebView w) {
        try { String u = w == null ? null : w.getUrl(); return !STATE_APP && smsPageOk(w) && u != null && Uri.parse(u).getPath() != null && (Uri.parse(u).getPath().startsWith("/portalbot") || Uri.parse(u).getPath().startsWith("/imeiunblock") || Uri.parse(u).getPath().startsWith("/dashupdate") || Uri.parse(u).getPath().startsWith("/prodperm") || Uri.parse(u).getPath().startsWith("/modelcfg")); }
        catch (Throwable t) { return false; }
    }
    private static boolean botHostOk(String u) {
        try { Uri x = Uri.parse(u); String h = String.valueOf(x.getHost()).toLowerCase(); return "https".equals(x.getScheme()) && h.matches("([a-z0-9-]+\\.)*vivo\\.(xyz|com|com\\.cn|in)"); } catch (Throwable t) { return false; }
    }
    // Outlook on the web — only for reading IMEI unblock request mails (vivo_mail.js reads; it never sends, moves or deletes)
    private static boolean mailHostOk(String u) {
        try { Uri x = Uri.parse(u); String h = String.valueOf(x.getHost()).toLowerCase(); return "https".equals(x.getScheme()) && h.matches("outlook\\.(office|office365|live)\\.com|outlook\\.cloud\\.microsoft"); } catch (Throwable t) { return false; }
    }
    // helper scripts beyond rec/play: mode "vw" → vivo_vw.js with window.__biVwRun (read-only report readers, newest copy from the BI site)
    private static boolean extMode(String m) { return m != null && m.matches("[a-z]{2,6}") && !"rec".equals(m) && !"play".equals(m); }
    private static String extName(String m) { return "vivo_" + m + ".js"; }
    private static String extFn(String m) { return "__bi" + Character.toUpperCase(m.charAt(0)) + m.substring(1) + "Run"; }
    private final java.util.concurrent.ConcurrentHashMap<String, String> extraJs = new java.util.concurrent.ConcurrentHashMap<>();
    private String assetJs(String name) {
        if (extraJs.containsKey(name)) return extraJs.get(name);
        String r = "";
        try (java.io.InputStream in = getAssets().open(name)) {
            java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream(); byte[] b = new byte[8192]; int n;
            while ((n = in.read(b)) > 0) bo.write(b, 0, n);
            r = bo.toString("UTF-8");
        } catch (Throwable e) { r = ""; }
        extraJs.put(name, r); return r;
    }
    private String botScript() {
        if (bJs != null) return bJs;
        try (java.io.InputStream in = getAssets().open("vivo_bot.js")) {
            java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream(); byte[] b = new byte[8192]; int n;
            while ((n = in.read(b)) > 0) bo.write(b, 0, n);
            bJs = bo.toString("UTF-8");
        } catch (Throwable e) { bJs = ""; }
        return bJs;
    }
    // Portal task recorder: the BI page (portalbot.html) records clicks once on a vivo portal, then replays them for each Excel row.
    // The person logs in and types every password / captcha; the script only taps and types what was recorded.
    // Partner mails from the EMI API tester: opens Outlook (or the chosen mail app) with To, Cc, subject, text and the attachments.
    private class MailBridge {
        @JavascriptInterface public String compose(String json) {
            try {
                JSONObject j = new JSONObject(json);
                java.io.File dir = new java.io.File(getCacheDir(), "share/mail/" + System.currentTimeMillis());
                if (!dir.mkdirs() && !dir.isDirectory()) return "bad";
                java.util.ArrayList<Uri> uris = new java.util.ArrayList<>();
                org.json.JSONArray fs = j.optJSONArray("files");
                for (int i = 0; fs != null && i < fs.length() && i < 6; i++) {
                    JSONObject f = fs.getJSONObject(i);
                    String name = f.optString("name", "file" + i).replaceAll("[\\\\/:*?\"<>|]", "_");
                    byte[] data = android.util.Base64.decode(f.optString("b64"), android.util.Base64.DEFAULT);
                    if (data.length > 25 * 1024 * 1024) continue;
                    java.io.File out = new java.io.File(dir, name);
                    try (java.io.FileOutputStream o = new java.io.FileOutputStream(out)) { o.write(data); }
                    uris.add(androidx.core.content.FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", out));
                }
                Intent in = new Intent(uris.size() > 1 ? Intent.ACTION_SEND_MULTIPLE : Intent.ACTION_SEND);
                in.setType(uris.isEmpty() ? "message/rfc822" : "*/*");
                in.putExtra(Intent.EXTRA_EMAIL, toArr(j.optJSONArray("to")));
                in.putExtra(Intent.EXTRA_CC, toArr(j.optJSONArray("cc")));
                in.putExtra(Intent.EXTRA_SUBJECT, j.optString("subject"));
                in.putExtra(Intent.EXTRA_TEXT, j.optString("body"));
                if (uris.size() > 1) in.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris); else if (uris.size() == 1) in.putExtra(Intent.EXTRA_STREAM, uris.get(0));
                in.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                String pkg = "com.microsoft.office.outlook"; boolean has = false;
                try { getPackageManager().getPackageInfo(pkg, 0); has = true; } catch (Exception ignored) { }
                if (has) { in.setPackage(pkg); ui.post(() -> { try { startActivity(in); } catch (Exception e) { in.setPackage(null); startActivity(Intent.createChooser(in, "Send with")); } }); return "ok"; }
                ui.post(() -> startActivity(Intent.createChooser(in, "Send with")));
                return "no-outlook";
            } catch (Throwable e) { return "bad"; }
        }
        private String[] toArr(org.json.JSONArray a) { if (a == null) return new String[0]; String[] o = new String[a.length()]; for (int i = 0; i < a.length(); i++) o[i] = a.optString(i); return o; }
    }
    private class BotBridge {
        private final WebView w;
        BotBridge(WebView w) { this.w = w; }
        @JavascriptInterface public String version() { return "1"; }
        /** job = {id, mode: rec|play, steps[], rows[], fromStart, start}. Returns ok / blocked / busy / bad. */
        @JavascriptInterface public String run(String job, String url) {
            try {
                java.util.concurrent.FutureTask<Boolean> page = new java.util.concurrent.FutureTask<>(() -> botPageOk(w));
                ui.post(page);
                if (!page.get(2, java.util.concurrent.TimeUnit.SECONDS)) return "blocked";
                if (inPerm || inUnblock) return "busy";
                if (InvService.reading && !InvService.waits) return "auto";   // 📦 an automatic fetch reads vWork right now
                if (job == null || job.length() > 3_000_000) return "bad";
                JSONObject j = new JSONObject(job);
                String m = j.optString("mode");
                if (!j.optString("id").matches("[A-Za-z0-9_-]{4,30}") || !("rec".equals(m) || "play".equals(m) || extMode(m))) return "bad";
                if ("play".equals(m) && (j.optJSONArray("steps") == null || j.optJSONArray("rows") == null)) return "bad";
                if ("imq".equals(m) && j.optJSONArray("imeis") == null) return "bad";
                String u = url == null ? "" : url.trim();
                boolean ff = "ai".equals(m) && j.optInt("ff") == 1;   // 📝 form filler: any https website, with a fill-only token
                if ("mail".equals(m) ? !mailHostOk(u) : ff ? !u.startsWith("https://") : !botHostOk(u)) return "bad";
                if (extMode(m)) {   // take the newest helper script from the same BI site (fixes ship with the website); the bundled copy is the fallback
                    try {
                        java.util.concurrent.FutureTask<String> pu = new java.util.concurrent.FutureTask<>(w::getUrl); ui.post(pu);
                        Uri o = Uri.parse(pu.get(2, java.util.concurrent.TimeUnit.SECONDS));
                        String name = extName(m), fn = extFn(m);
                        if ("https".equals(o.getScheme()) && o.getHost() != null) {
                            java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL("https://" + o.getHost() + "/" + name + "?v=" + System.currentTimeMillis()).openConnection();
                            c.setConnectTimeout(4000); c.setReadTimeout(5000);
                            if (c.getResponseCode() == 200) {
                                java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream(); byte[] bb = new byte[8192]; int n;
                                try (java.io.InputStream in = c.getInputStream()) { while ((n = in.read(bb)) > 0 && bo.size() < 400_000) bo.write(bb, 0, n); }
                                String js = bo.toString("UTF-8");
                                if (js.contains(fn)) extraJs.put(name, js);
                            }
                            c.disconnect();
                        }
                    } catch (Throwable ignored) { }
                    if (assetJs(extName(m)).isEmpty()) return "bad";
                }
                if (!j.has("start")) j.put("start", u);
                j.put("url", u);
                ui.post(() -> { pKind = "bot"; showPerm(w, j); });
                return "ok";
            } catch (Throwable e) { return "bad"; }
        }
        /** 📦 rows of the inventory report arrive in portions while vWork is still being read (window.__biBotPart) */
        @JavascriptInterface public boolean stream() { return true; }
        @JavascriptInterface public void stop(String id) { ui.post(() -> { if (inPerm && pJob != null && pJob.optString("id").equals(id)) pStop = true; }); }
        /** ⏰ automatic fetches: is this phone ready for them, and when is the next one? */
        @JavascriptInterface public String sched() {
            try {
                if (STATE_APP) return "{}"; Context c = MainActivity.this; JSONObject n = InvSched.first(c), o = new JSONObject(); boolean vivo = String.valueOf(Build.MANUFACTURER).toLowerCase().matches(".*(vivo|iqoo|bbk).*");
                o.put("ver", BuildConfig.VERSION_NAME).put("exact", AutoReply.exactOk(c)).put("battery", ((android.os.PowerManager) getSystemService(POWER_SERVICE)).isIgnoringBatteryOptimizations(getPackageName())).put("note", androidx.core.app.NotificationManagerCompat.from(c).areNotificationsEnabled()).put("login", InvService.vault(c, "vwork_login") != null).put("captcha", true).put("vivo", vivo).put("running", InvService.running);
                if (n != null) o.put("next", n.optLong("at")).put("name", n.optString("name")); return o.toString();
            } catch (Throwable e) { return "{}"; }
        }
        @JavascriptInterface public void schedSync() { if (!STATE_APP) new Thread(() -> InvSched.sync(getApplicationContext(), true)).start(); }
        @JavascriptInterface public String schedNow(String id) {
            try {
                java.util.concurrent.FutureTask<Boolean> page = new java.util.concurrent.FutureTask<>(() -> botPageOk(w)); ui.post(page);
                if (!page.get(2, java.util.concurrent.TimeUnit.SECONDS) || id == null || !id.matches("[A-Za-z0-9]{4,24}")) return "bad"; InvService.start(getApplicationContext(), id); return "ok";
            } catch (Throwable e) { return "bad"; }
        }
        @JavascriptInterface public void schedFix(String what) {
            ui.post(() -> {
                try {
                    switch (String.valueOf(what)) {
                        case "battery": startActivity(new Intent(android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName()))); break;
                        case "exact": if (Build.VERSION.SDK_INT >= 31) startActivity(new Intent(android.provider.Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName()))); break;
                        case "note": if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED && shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)) requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 7791); else startActivity(new Intent("android.settings.APP_NOTIFICATION_SETTINGS").putExtra("android.provider.extra.APP_PACKAGE", getPackageName())); break;
                        case "auto": {   // vivo / iQOO: the list of apps that may start by themselves
                            String[][] L = {{"com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"}, {"com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.BgStartUpManager"}, {"com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.AddWhiteListActivity"}}; boolean ok = false;
                            for (String[] x : L) try { startActivity(new Intent().setComponent(new android.content.ComponentName(x[0], x[1])).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); ok = true; break; } catch (Throwable ignored) { }
                            if (!ok) startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); break;
                        }
                    }
                } catch (Throwable e) { try { startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); } catch (Throwable ignored) { } }
            });
        }
        @JavascriptInterface public String pending() {
            try {
                java.util.concurrent.FutureTask<Boolean> page = new java.util.concurrent.FutureTask<>(() -> botPageOk(w));
                ui.post(page);
                if (!page.get(2, java.util.concurrent.TimeUnit.SECONDS)) return "[]";
                org.json.JSONArray a = new org.json.JSONArray();
                for (Object v : getSharedPreferences("bot_runs", MODE_PRIVATE).getAll().values()) try { a.put(new JSONObject(String.valueOf(v))); } catch (Throwable ignored) { }
                return a.toString();
            } catch (Throwable e) { return "[]"; }
        }
        @JavascriptInterface public void ack(String id) { if (id != null) { getSharedPreferences("bot_runs", MODE_PRIVATE).edit().remove(id).apply(); try { if (id.matches("[A-Za-z0-9_-]{4,30}")) logPartsFile(id).delete(); } catch (Throwable ignored) { } } }
        /** 📦 big log reads: part i of the rows (a JSON array), "" after the last part. Only for the BI tool page. */
        @JavascriptInterface public String part(String id, int i) {
            try {
                java.util.concurrent.FutureTask<Boolean> page = new java.util.concurrent.FutureTask<>(() -> botPageOk(w));
                ui.post(page);
                if (!page.get(2, java.util.concurrent.TimeUnit.SECONDS) || id == null || !id.matches("[A-Za-z0-9_-]{4,30}") || i < 0) return "";
                java.io.File f = logPartsFile(id); if (!f.exists()) return "";
                try (java.io.BufferedReader br = new java.io.BufferedReader(new java.io.InputStreamReader(new java.io.FileInputStream(f), java.nio.charset.StandardCharsets.UTF_8))) { String ln; int k = 0; while ((ln = br.readLine()) != null) { if (k++ == i) return ln; } }
                return "";
            } catch (Throwable e) { return ""; }
        }
        /** a report file the vWork helper downloaded: base64, 1 MB per part ("" after the end). Only for the BI tool page. */
        @JavascriptInterface public String file(String id, int part) {
            try {
                java.util.concurrent.FutureTask<Boolean> page = new java.util.concurrent.FutureTask<>(() -> botPageOk(w));
                ui.post(page);
                if (!page.get(2, java.util.concurrent.TimeUnit.SECONDS) || id == null || !id.matches("[A-Za-z0-9_-]{4,30}") || part < 0) return "";
                java.io.File f = new java.io.File(getCacheDir(), "botdl_" + id + ".bin"); if (!f.exists()) return "";
                long off = (long) part * 1048576L; if (off >= f.length()) return "";
                try (java.io.RandomAccessFile rf = new java.io.RandomAccessFile(f, "r")) { rf.seek(off); byte[] b = new byte[(int) Math.min(1048576L, f.length() - off)]; rf.readFully(b); return android.util.Base64.encodeToString(b, android.util.Base64.NO_WRAP); }
            } catch (Throwable e) { return ""; }
        }
        @JavascriptInterface public void fileDone(String id) { try { if (id != null && id.matches("[A-Za-z0-9_-]{4,30}")) new java.io.File(getCacheDir(), "botdl_" + id + ".bin").delete(); } catch (Throwable ignored) { } }
    }
    // the vWork helper pressed Download in vWork's own Process center: keep the file for the BI tool (read-only reports; max 60 MB)
    private volatile boolean pGrab;
    private volatile boolean pPull;   // 📦 big log reads: pulling the rows from the portal page in parts
    private java.io.File logPartsFile(String id) { return new java.io.File(getCacheDir(), "botlog_" + id + ".txt"); }
    /** Pulls part k of n (the reader keeps them as window.__biLogPart(i)), one per line in a cache file, then finishes the run. */
    private void pullParts(final int k, final int n, final String state, final String banner, final String color) {
        if (!inPerm || vivoWeb == null || pJob == null) { pPull = false; return; }
        final String id = pJob.optString("id");
        if (k >= n) { pPull = false; permFinish(state, banner, color); return; }
        unblockBanner("📦 Bringing the rows to the BI app… part " + (k + 1) + " of " + n, "#E8F0FE");
        vivoWeb.evaluateJavascript("(function(){try{return window.__biLogPart?window.__biLogPart(" + k + "):'';}catch(e){return '';}})()", v -> {
            try {
                String s = v == null || "null".equals(v) ? "" : new org.json.JSONTokener(v).nextValue().toString();
                if (s.isEmpty()) throw new Exception("empty part");
                try (java.io.Writer w = new java.io.OutputStreamWriter(new java.io.FileOutputStream(logPartsFile(id), k > 0), java.nio.charset.StandardCharsets.UTF_8)) { w.write(s); w.write("\n"); }
                pullParts(k + 1, n, state, banner, color);
            } catch (Throwable e) { pPull = false; permFinish("err", "⚠ Couldn't bring part " + (k + 1) + " of the rows to the app — try a smaller date range.\nTap here to go back.", "#FDECEC"); }
        });
    }
    /** ✨ vWork AI: vWork's export (e.g. from Process center → Download) is fetched here with the vWork login and handed to the AI panel
     *  on the page — the person stays in vWork; the panel offers "⬇ Save to phone". Nothing is sent anywhere else by this step. */
    private void aiGrab(String url, String name, String mime) {
        Uri x; try { x = Uri.parse(url); } catch (Throwable t) { return; }
        String h = String.valueOf(x.getHost()).toLowerCase();
        if (!"https".equals(x.getScheme()) || !(botHostOk(url) || h.endsWith(".amazonaws.com") || h.endsWith(".aliyuncs.com") || h.endsWith(".vivo.xyz") || h.endsWith(".vivo.com"))) { Toast.makeText(this, "This download can't be read here", Toast.LENGTH_SHORT).show(); return; }
        final String ck = CookieManager.getInstance().getCookie(url), ua = vivoWeb != null ? vivoWeb.getSettings().getUserAgentString() : null;
        Toast.makeText(this, "📥 vWork AI is reading " + (name == null ? "the file" : name) + "…", Toast.LENGTH_SHORT).show();
        new Thread(() -> {
            String err = null, b64 = null, fname = name, mt = mime;
            try {
                java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
                c.setConnectTimeout(15000); c.setReadTimeout(60000); c.setInstanceFollowRedirects(true);
                if (ck != null) c.setRequestProperty("Cookie", ck);
                if (ua != null) c.setRequestProperty("User-Agent", ua);
                if (c.getResponseCode() != 200) throw new Exception("vWork answered " + c.getResponseCode());
                String cd = c.getHeaderField("Content-Disposition");
                if (cd != null) { java.util.regex.Matcher m = java.util.regex.Pattern.compile("filename\\*?=(?:UTF-8'')?\"?([^\";]+)").matcher(cd); if (m.find()) fname = java.net.URLDecoder.decode(m.group(1), "UTF-8"); }
                if (c.getContentType() != null) mt = c.getContentType();
                java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream(); byte[] b = new byte[65536]; int n;
                try (java.io.InputStream in = c.getInputStream()) { while ((n = in.read(b)) > 0) { bo.write(b, 0, n); if (bo.size() > 12 * 1048576) throw new Exception("The file is bigger than 12 MB"); } }
                c.disconnect();
                b64 = Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP);
            } catch (Throwable t) { err = String.valueOf(t.getMessage()); }
            final String e2 = err, d2 = b64, n2 = fname == null ? "vWork_export.xlsx" : fname, m2 = mt == null ? "" : mt;
            ui.post(() -> {
                if (vivoWeb == null) return;
                if (e2 != null) { Toast.makeText(this, "Couldn't read the file: " + e2, Toast.LENGTH_LONG).show(); return; }
                try {
                    JSONObject f = new JSONObject().put("name", n2).put("mime", m2).put("b64", d2).put("at", System.currentTimeMillis());
                    vivoWeb.evaluateJavascript("window.postMessage({biaiNetFile:" + f.toString() + "},'*')", null);
                } catch (Throwable ignored) { }
            });
        }).start();
    }
    private void botGrab(String url, String name) {
        if (pGrab || pDone || !inPerm || !"bot".equals(pKind) || pJob == null || !extMode(pJob.optString("mode"))) return;
        Uri x; try { x = Uri.parse(url); } catch (Throwable t) { return; }
        String h = String.valueOf(x.getHost()).toLowerCase();
        if (!"https".equals(x.getScheme()) || !(botHostOk(url) || h.endsWith(".amazonaws.com") || h.endsWith(".aliyuncs.com"))) return;
        pGrab = true;
        final String id = pJob.optString("id"), ck = CookieManager.getInstance().getCookie(url), ua = vivoWeb != null ? vivoWeb.getSettings().getUserAgentString() : null;
        unblockBanner("⬇ Downloading the report from vWork…", "#E8F0FE");
        new Thread(() -> {
            String err = null; long size = 0; String fname = name;
            try {
                java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
                c.setConnectTimeout(15000); c.setReadTimeout(60000); c.setInstanceFollowRedirects(true);
                if (ck != null && botHostOk(url)) c.setRequestProperty("Cookie", ck);
                if (ua != null) c.setRequestProperty("User-Agent", ua);
                if (c.getResponseCode() != 200) throw new Exception("vWork answered " + c.getResponseCode());
                String cd = c.getHeaderField("Content-Disposition");
                if ((fname == null || fname.isEmpty()) && cd != null) { java.util.regex.Matcher m = java.util.regex.Pattern.compile("filename\\*?=(?:UTF-8'')?\"?([^\";]+)").matcher(cd); if (m.find()) fname = java.net.URLDecoder.decode(m.group(1), "UTF-8"); }
                if (fname == null || fname.isEmpty()) fname = Uri.parse(url).getLastPathSegment();
                java.io.File f = new java.io.File(getCacheDir(), "botdl_" + id + ".bin");
                try (java.io.InputStream in = c.getInputStream(); java.io.FileOutputStream o = new java.io.FileOutputStream(f)) {
                    byte[] b = new byte[65536]; int n;
                    while ((n = in.read(b)) > 0) { size += n; if (size > 60L * 1048576L) throw new Exception("The file is bigger than 60 MB"); o.write(b, 0, n); }
                }
                c.disconnect();
            } catch (Throwable t) { err = String.valueOf(t.getMessage()); }
            final String e2 = err, n2 = fname; final long sz = size;
            ui.post(() -> {
                if (pDone || !inPerm) return;
                try {
                    JSONObject r = new JSONObject(pLast.isEmpty() ? "{}" : pLast);
                    r.put("mode", pJob.optString("mode")).put("id", id).put("rep", pJob.optString("rep")).put("from", pJob.optString("from")).put("to", pJob.optString("to"));
                    if (e2 == null) { r.put("s", "done").put("file", true).put("fname", n2 == null ? "" : n2).put("size", sz).put("msg", "Downloaded " + (n2 == null ? "the report" : n2) + " (" + (sz / 1024) + " KB)"); pLast = r.toString(); permFinish("done", "✅ Report downloaded — going back to the tool.", "#E6F4EA"); }
                    else { r.put("s", "err").put("msg", "Download failed: " + e2); pLast = r.toString(); permFinish("err", "⚠ Download failed: " + e2 + "\nTap here to go back.", "#FDECEC"); }
                } catch (Throwable ignored) { }
            });
        }).start();
    }
    private String permScript() {
        if (pJs != null) return pJs;
        try (java.io.InputStream in = getAssets().open("vivo_perm.js")) {
            java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream(); byte[] b = new byte[8192]; int n;
            while ((n = in.read(b)) > 0) bo.write(b, 0, n);
            pJs = bo.toString("UTF-8");
        } catch (Throwable e) { pJs = ""; }
        return pJs;
    }
    private class PermBridge {
        private final WebView w;
        PermBridge(WebView w) { this.w = w; }
        @JavascriptInterface public String version() { return "1"; }
        /** Starts the runner. job = {id, roles[], models[], exact, dry}. Returns ok / blocked / busy / bad. */
        @JavascriptInterface public String run(String job, String url) {
            try {
                java.util.concurrent.FutureTask<Boolean> page = new java.util.concurrent.FutureTask<>(() -> permPageOk(w));
                ui.post(page);
                if (!page.get(2, java.util.concurrent.TimeUnit.SECONDS)) return "blocked";
                if (inPerm || inUnblock) return "busy";
                if (job == null || job.length() > 200_000) return "bad";
                JSONObject j = new JSONObject(job);
                if (!j.optString("id").matches("[A-Za-z0-9_-]{1,24}") || j.optJSONArray("roles") == null || j.optJSONArray("models") == null) return "bad";
                String u = url == null || url.trim().isEmpty() ? UNBLOCK_DEF_URL : url.trim();
                if (!"https".equals(Uri.parse(u).getScheme())) return "bad";
                j.put("url", u);
                try {   // take the newest vivo_perm.js from the BI site (fixes ship with the website); the bundled copy is the fallback
                    java.util.concurrent.FutureTask<String> pu = new java.util.concurrent.FutureTask<>(w::getUrl); ui.post(pu);
                    Uri o = Uri.parse(pu.get(2, java.util.concurrent.TimeUnit.SECONDS));
                    if ("https".equals(o.getScheme()) && o.getHost() != null) {
                        java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL("https://" + o.getHost() + "/vivo_perm.js?v=" + System.currentTimeMillis()).openConnection();
                        c.setConnectTimeout(4000); c.setReadTimeout(5000);
                        if (c.getResponseCode() == 200) {
                            java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream(); byte[] bb = new byte[8192]; int n;
                            try (java.io.InputStream in = c.getInputStream()) { while ((n = in.read(bb)) > 0 && bo.size() < 400_000) bo.write(bb, 0, n); }
                            String js = bo.toString("UTF-8");
                            if (js.contains("__biPermRun")) pJs = js;
                        }
                        c.disconnect();
                    }
                } catch (Throwable ignored) { }
                ui.post(() -> { pKind = "perm"; showPerm(w, j); });
                return "ok";
            } catch (Throwable e) { return "bad"; }
        }
        @JavascriptInterface public String pending() {
            try {
                java.util.concurrent.FutureTask<Boolean> page = new java.util.concurrent.FutureTask<>(() -> permPageOk(w));
                ui.post(page);
                if (!page.get(2, java.util.concurrent.TimeUnit.SECONDS)) return "[]";
                org.json.JSONArray a = new org.json.JSONArray();
                for (Object v : permPrefs().getAll().values()) try { a.put(new JSONObject(String.valueOf(v))); } catch (Throwable ignored) { }
                return a.toString();
            } catch (Throwable e) { return "[]"; }
        }
        @JavascriptInterface public void ack(String id) { if (id != null) permPrefs().edit().remove(id).apply(); }
    }
    private void showPerm(WebView from, JSONObject job) {
        if (inPerm || inUnblock) return;
        inPerm = true; robotBusy = true; pDone = false; pStop = false; pTick = 0; pLast = ""; pPull = false; pTapN = 0;
        pJob = job; unblockFrom = from;
        uHost = String.valueOf(Uri.parse(job.optString("url")).getHost()).toLowerCase();
        String bmd = job.optString("mode");
        uVw = "bot".equals(pKind) && ("vw".equals(bmd) || "ai".equals(bmd) || "elog".equals(bmd) || "evd".equals(bmd) || "inv".equals(bmd));   // ✨ vWork AI, 📜 EMI log and 📦 inventory report use the same remembered vWork login
        uIlog = "bot".equals(pKind) && "ilog".equals(bmd);   // 📜 IMEI Opera Logs: the same remembered vivo-portal login as permissions / unblock
        uCred = "bot".equals(pKind) && !uVw && !uIlog ? null : portalLoad(uCredId()); uTypedU = ""; uTypedP = ""; uTypedH = ""; uOnLogin = false; uAsked = "bot".equals(pKind) && !uVw && !uIlog;
        ViewGroup content = findViewById(android.R.id.content);
        unblockPrev = content.getChildCount() > 0 ? content.getChildAt(0) : null;
        if (unblockPrev != null) content.removeView(unblockPrev);
        vivoWeb = new WebView(this);
        WebSettings ws = vivoWeb.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setLoadWithOverviewMode(true);
        ws.setUseWideViewPort(true);
        ws.setBuiltInZoomControls(true);
        ws.setDisplayZoomControls(false);
        ws.setJavaScriptCanOpenWindowsAutomatically(true);
        ws.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        ws.setUserAgentString(ws.getUserAgentString().replace("; wv", "").replace("Mobile ", ""));   // the portal is a desktop site
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(vivoWeb, true);
        vivoWeb.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String s = request.getUrl().getScheme();
                return !("http".equals(s) || "https".equals(s));
            }
            @Override public void onPageFinished(WebView view, String url) { super.onPageFinished(view, url); CookieManager.getInstance().flush(); }
        });
        pGrab = false;
        vivoWeb.setDownloadListener((dUrl, dUa, dCd, dMime, dLen) -> {
            String nm = android.webkit.URLUtil.guessFileName(dUrl, dCd, dMime);
            if ("bot".equals(pKind) && pJob != null && "ai".equals(pJob.optString("mode"))) { aiGrab(dUrl, nm, dMime); return; }   // ✨ vWork AI: keep the export here and read it
            botGrab(dUrl, nm);
        });
        // vWork shows some reports inside windows from other vivo sites (itbi-in, vform-in…): put the read-only helper in every vivo window
        // of this portal view, so the page can pass the job on to the window that holds the report
        try {
            String bmode = "bot".equals(pKind) ? pJob.optString("mode") : "";
            if (extMode(bmode) && !"mail".equals(bmode) && androidx.webkit.WebViewFeature.isFeatureSupported(androidx.webkit.WebViewFeature.DOCUMENT_START_SCRIPT)) {   // 📋 EMI validation detail, EMI log… too
                String hjs = assetJs(extName(bmode));
                if (!hjs.isEmpty()) {
                    java.util.Set<String> rules = new java.util.HashSet<>(java.util.Arrays.asList("https://*.vivo.xyz", "https://*.vivo.com", "https://*.vivo.in"));
                    String guard = "vw".equals(bmode) || "ai".equals(bmode) ? "__biVwRun" : extFn(bmode);
                    androidx.webkit.WebViewCompat.addDocumentStartJavaScript(vivoWeb, "(function(){if(window." + guard + ")return;" + hjs + ("inv".equals(bmode) ? "\n;window.__biHv='h" + Integer.toHexString(hjs.hashCode()) + "';" : "") + "})();", rules);
                }
            }
        } catch (Throwable ignored) { }
        vivoWeb.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onJsAlert(WebView view, String url, String message, android.webkit.JsResult result) {
                if (uOnLogin || pDone) return false;
                result.confirm(); unblockBanner("The portal says: " + message, "#FFF4E5"); return true;   // a plain message must not block the run
            }
        });
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setBackgroundColor(Color.WHITE);
        page.addView(profileHeaderBar("bot".equals(pKind) && "mail".equals(job.optString("mode")) ? "📥 Outlook · reading unblock request mails" : "bot".equals(pKind) && "imq".equals(job.optString("mode")) ? "🔍 vivo portal · checking IMEI activation" : "bot".equals(pKind) && "vw".equals(job.optString("mode")) ? "📊 vWork · reading the report for the dashboard" : "bot".equals(pKind) && "ai".equals(job.optString("mode")) ? "✨ vWork AI · tap ✨ on any report" : "bot".equals(pKind) ? ("rec".equals(job.optString("mode")) ? "● vivo portal · recording" : "🤖 vivo portal · running your recording") : (job.optBoolean("dry") ? "🔍 vivo portal · check only" : "✅ vivo portal · product permissions"), this::permAskClose));
        uBanner = new TextView(this);
        uBanner.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f);
        uBanner.setTextColor(Color.parseColor("#111111"));
        uBanner.setPadding(dp(14), dp(10), dp(14), dp(10));
        page.addView(uBanner, new LinearLayout.LayoutParams(-1, -2));
        uBanner.setOnClickListener(v -> {
            if (uOnLogin && uCred != null) unblockForget();
            else if (pDone && inPerm) permClose();
            else if ("bot".equals(pKind) && "rec".equals(pJob.optString("mode")) && !uOnLogin && !pStop) { pStop = true; unblockBanner("Finishing the recording…", "#E8F0FE"); }
        });
        pQuiet = "bot".equals(pKind) && job.optInt("quiet") == 1; pShowPortal = false;
        android.widget.FrameLayout fr = new android.widget.FrameLayout(this);
        fr.addView(vivoWeb, new android.widget.FrameLayout.LayoutParams(-1, -1));
        pCoverBox = new android.widget.FrameLayout(this); pCoverBox.setBackgroundColor(Color.parseColor("#F4F5FB")); pCoverBox.setClickable(true);
        LinearLayout cv = new LinearLayout(this); cv.setOrientation(LinearLayout.VERTICAL); cv.setGravity(android.view.Gravity.CENTER_HORIZONTAL); cv.setPadding(dp(24), dp(40), dp(24), dp(24));
        TextView ct = new TextView(this); ct.setText(job.optString("qtitle", "🔎 Working in the background")); ct.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20); ct.setTextColor(Color.parseColor("#1B1F5E")); ct.setTypeface(null, android.graphics.Typeface.BOLD); ct.setGravity(android.view.Gravity.CENTER);
        android.widget.ProgressBar pb = new android.widget.ProgressBar(this); pb.setIndeterminate(true);
        pCoverTxt = new TextView(this); pCoverTxt.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14); pCoverTxt.setTextColor(Color.parseColor("#3A3F6B")); pCoverTxt.setGravity(android.view.Gravity.CENTER); pCoverTxt.setPadding(0, dp(14), 0, dp(14));
        TextView sh = new TextView(this); sh.setText("👁 Show the portal"); sh.setTextColor(Color.parseColor("#3C3CD6")); sh.setPadding(dp(16), dp(10), dp(16), dp(10)); sh.setOnClickListener(v -> { pShowPortal = true; pCoverSet(false); });
        cv.addView(ct); cv.addView(pb); cv.addView(pCoverTxt); cv.addView(sh);
        pCoverBox.addView(cv, new android.widget.FrameLayout.LayoutParams(-1, -2));
        fr.addView(pCoverBox, new android.widget.FrameLayout.LayoutParams(-1, -1));
        pCoverSet(true);
        unblockBanner("Opening the vivo portal…", "#E8F0FE");
        page.addView(fr, new LinearLayout.LayoutParams(-1, 0, 1f));
        setContentView(page);
        getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        unblockRestoreCookies(job.optString("url"));
        vivoWeb.loadUrl(job.optString("url"));
        ui.postDelayed(this::permTick, 2500);
    }
    private void permTick() {
        if (!inPerm || pDone || vivoWeb == null) return;
        pTick++;
        try {
            JSONObject c = new JSONObject(pJob.toString());
            c.remove("url");
            if (pStop) c.put("stop", true);
            boolean bot = "bot".equals(pKind);
            if (bot) c.put("tapOk", 1);   // this app can tap like a finger (webTap)
            if (uCred != null && (bot ? (uVw && uVwHostOk()) || (uIlog && uSameHost()) : uSameHost())) c.put("fill", new JSONObject().put("u", uCred.optString("u")).put("p", uCred.optString("p")));
            String bm = bot ? pJob.optString("mode") : "";
            String fn = !bot ? "__biPermRun" : extMode(bm) ? extFn(bm) : "__biBotRun";
            String src = !bot ? permScript() : extMode(bm) ? assetJs(extName(bm)) : botScript();
            String hv = "h" + Integer.toHexString(src.hashCode());   // a newer reader replaces an older copy still loaded in the page
            boolean fast = "inv".equals(bm);   // 📦 inventory report: script and job go over once, then only short questions
            if (fast) {
                JSONObject o = new JSONObject(); if (pStop) o.put("stop", true); if (c.has("fill")) o.put("fill", c.get("fill")); c.remove("fill"); c.remove("stop");
                final String full = "window.__biJob=" + c + ";if(!window." + fn + "||window.__biHv!=='" + hv + "'){" + src + "\n;window.__biHv='" + hv + "';}";
                vivoWeb.evaluateJavascript("(function(){return window." + fn + "&&window.__biHv==='" + hv + "'&&window.__biJob&&window.__biJob.id===" + JSONObject.quote(pJob.optString("id")) + "?1:0})()", v -> { if ("0".equals(v) && vivoWeb != null && inPerm && !pDone) vivoWeb.evaluateJavascript("(function(){try{" + full + "}catch(e){}})()", null); });
                src = ""; pFast = "(function(){try{if(!window." + fn + "||!window.__biJob)return '{\"s\":\"need\"}';return window." + fn + "(Object.assign(window.__biJob," + o + "));}catch(e){return JSON.stringify({s:'wait',msg:String(e&&e.message||e)});}})()";
            }
            String js = fast ? pFast : "(function(){try{if(!window." + fn + "||window.__biH_" + fn + "!=='" + hv + "'){" + src + "\n;window.__biH_" + fn + "='" + hv + "';}return window." + fn + "(" + c + ");}catch(e){return JSON.stringify({s:'wait',msg:String(e&&e.message||e)});}})()";
            vivoWeb.evaluateJavascript(js, v -> {
                try {
                    if (v == null || "null".equals(v) || pDone || !inPerm || pPull) return;
                    String raw = new org.json.JSONTokener(v).nextValue().toString();
                    JSONObject r = new JSONObject(raw);
                    String s = r.optString("s"), msg = r.optString("msg");
                    JSONObject tp = "run".equals(s) ? r.optJSONObject("tap") : null;
                    if (tp != null && tp.optInt("n") > pTapN) { pTapN = tp.optInt("n"); webTap(tp.optDouble("x", -1), tp.optDouble("yw", -1), pTapN); }
                    pCoverSet(!"login".equals(s) && !"you".equals(s));   // 🔎 quiet run: show the portal only when the person must do something (login / captcha)
                    if ("login".equals(s)) {
                        uOnLogin = true;
                        if (!r.optString("u").isEmpty() && !r.optString("p").isEmpty()) { uTypedU = r.optString("u"); uTypedP = r.optString("p"); try { uTypedH = String.valueOf(Uri.parse(vivoWeb.getUrl()).getHost()).toLowerCase(); } catch (Throwable ignored) { } }
                        if (uVw && uCred != null) unblockBanner(r.optBoolean("cap") ? "🔑 vWork login filled in from this phone — type the captcha and tap Log in. The app takes over after that.  (Tap here to forget the saved login.)" : "🔑 Logging in to vWork with the login saved on this phone…  (Tap here to forget it.)", "#FFF4E5");
                        else if (uVw) unblockBanner("🔑 Log in to vWork yourself this once. After you are in, the app offers to remember the login on this phone so next time it logs in by itself.", "#FFF4E5");
                        else if ("bot".equals(pKind) && !uIlog) unblockBanner("🔑 Log in to the vivo portal yourself: user ID, password and captcha, then tap Log In. " + ("rec".equals(pJob.optString("mode")) ? "Recording starts after you are in." : "The run starts after you are in."), "#FFF4E5");
                        else if (uCred != null) unblockBanner("🔑 User ID and password filled in — just type the captcha and tap Log In. The app takes over after that.  (Tap here to forget the saved login.)", "#FFF4E5");
                        else unblockBanner("🔑 Log in to the vivo portal: type the user ID, password and the captcha, then tap Log In. The app can remember the user ID and password for next time.", "#FFF4E5");
                        return;
                    }
                    if (uOnLogin) { uOnLogin = false; if (uVw) InvService.loginAt = System.currentTimeMillis(); unblockKeepCookies(); if (!"bot".equals(pKind) || uVw || uIlog) unblockAskSave(); }
                    if ("wait".equals(s) || "need".equals(s)) return;
                    if ("part".equals(s)) {   // 📦 rows arrive while the reader still works: straight to the BI page
                        if (unblockFrom != null) unblockFrom.evaluateJavascript("window.__biBotPart&&window.__biBotPart(" + JSONObject.quote(pJob.optString("id")) + "," + JSONObject.quote(msg) + ")", null);
                        try { unblockBanner("⏳ " + r.optInt("pct") + "%  ·  " + new JSONObject(msg).optString("say", "Taking over the rows…") + "\nKeep the app open.", "#E8F0FE"); } catch (Throwable ignored) { }
                        return;
                    }
                    if ("grab".equals(s)) { botGrab(r.optString("url"), r.optString("fname")); return; }
                    if (pGrab) return;
                    pLast = raw;
                    if ("rec".equals(s)) { unblockBanner("● Recording · " + r.optInt("n") + " steps. Do the task once, slowly.\nWhen finished, tap Finish on the portal's dark bar (or tap here).", "#FDECEC"); return; }
                    if ("you".equals(s)) { unblockBanner("👉 " + msg, "#FFF4E5"); return; }
                    if ("run".equals(s)) unblockBanner((pStop ? ("bot".equals(pKind) ? "Stopping after this row…  " : "Stopping after this product…  ") : "⏳ " + r.optInt("pct") + "%  ·  ") + msg + (pStop ? "" : "\nKeep the app open. Don't touch the portal while it works."), "#E8F0FE");
                    else if (("done".equals(s) || "stopped".equals(s)) && r.optInt("parts") > 0 && "bot".equals(pKind)) {   // 📦 big read: pull the rows in parts first
                        pPull = true; try { logPartsFile(pJob.optString("id")).delete(); } catch (Throwable ignored) { }
                        boolean dn = "done".equals(s);
                        pullParts(0, Math.min(r.optInt("parts"), 200), dn ? "done" : "stopped", dn ? "✅ " + msg + "  Tap here to see the result." : "Stopped. Tap here to see what was done.", dn ? "#E6F4EA" : "#FFF4E5");
                    }
                    else if ("done".equals(s)) permFinish("done", "✅ " + msg + "  Tap here to see the result.", "#E6F4EA");
                    else if ("stopped".equals(s)) permFinish("stopped", "Stopped. Tap here to see what was done.", "#FFF4E5");
                    else if ("err".equals(s) || "busy".equals(s)) permFinish("err", "⚠ " + msg + "\nTap here to go back to the result.", "#FDECEC");
                } catch (Throwable ignored) { }
            });
        } catch (Throwable ignored) { }
        ui.postDelayed(this::permTick, "bot".equals(pKind) && pJob != null && "inv".equals(pJob.optString("mode")) ? 500 : 1500);
    }
    private String pFast = "";
    private int pTapN = 0;
    /** One tap inside the portal window, where the tool's own script asks for it because the page doesn't react to scripted presses. Both are measured in widths of the visible page, so a banner that grows meanwhile doesn't move the spot. */
    private void webTap(double x, double yw, int n) {
        final WebView w = vivoWeb;
        if (w == null || !(x > 0 && x < 1 && yw > 0) || w.getWidth() < 10) return;
        final float px = (float) (x * w.getWidth()), py = (float) (yw * w.getWidth());
        if (py >= w.getHeight()) return;
        final long t0 = android.os.SystemClock.uptimeMillis();
        android.view.MotionEvent d = android.view.MotionEvent.obtain(t0, t0, android.view.MotionEvent.ACTION_DOWN, px, py, 0);
        d.setSource(android.view.InputDevice.SOURCE_TOUCHSCREEN); w.dispatchTouchEvent(d); d.recycle();
        ui.postDelayed(() -> {
            if (vivoWeb != w) return;
            android.view.MotionEvent u = android.view.MotionEvent.obtain(t0, android.os.SystemClock.uptimeMillis(), android.view.MotionEvent.ACTION_UP, px, py, 0);
            u.setSource(android.view.InputDevice.SOURCE_TOUCHSCREEN); w.dispatchTouchEvent(u); u.recycle();
            ui.postDelayed(() -> {
                if (vivoWeb != w) return;
                try { ((InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(w.getWindowToken(), 0); } catch (Throwable ignored) { }   // a tap into a box of vWork must not bring up the keyboard
                w.evaluateJavascript("window.__biTapped=" + n, null);
            }, 380);
        }, 70);
    }
    private void permFinish(String state, String banner, String color) {
        if (pDone) return;
        pDone = true;
        try {
            String id = pJob.optString("id");
            permPrefs().edit().putString(id, new JSONObject().put("id", id).put("state", state).put("status", pLast).put("at", System.currentTimeMillis()).toString()).apply();
        } catch (Throwable ignored) { }
        unblockBanner(banner, color);
        if ("done".equals(state) || ("bot".equals(pKind) && "stopped".equals(state))) ui.postDelayed(() -> { if (inPerm && pDone) permClose(); }, "bot".equals(pKind) && "rec".equals(pJob.optString("mode")) ? 1200 : pQuiet ? 500 : 2500);
    }
    private void permAskClose() {
        if ("bot".equals(pKind) && pJob != null && "ai".equals(pJob.optString("mode"))) { if (!pDone) permFinish("stopped", "Closed", "#FFF4E5"); permClose(); return; }   // ✨ vWork AI: nothing is running, just close
        if (pDone || uOnLogin || pLast.isEmpty()) { if (!pDone) permFinish("stopped", "Closed", "#FFF4E5"); permClose(); return; }
        if (pStop) { new AlertDialog.Builder(this).setMessage("Close now without waiting for the current product to finish?").setPositiveButton("Close now", (d, w) -> { permFinish("stopped", "Closed", "#FFF4E5"); permClose(); }).setNegativeButton("Wait", null).show(); return; }
        boolean botRec = "bot".equals(pKind) && "rec".equals(pJob.optString("mode"));
        new AlertDialog.Builder(this).setMessage("bot".equals(pKind) ? (botRec ? "Finish the recording now? The steps recorded so far are kept." : "Stop the run after the current row? Rows already done stay done.") : "Stop setting product permissions? What is already ticked stays ticked; the rest is left as it is.")
                .setPositiveButton(botRec ? "Finish" : "Stop", (d, w) -> { pStop = true; unblockBanner(botRec ? "Finishing the recording…" : "bot".equals(pKind) ? "Stopping after this row…" : "Stopping after this product…", "#FFF4E5"); })
                .setNegativeButton("Carry on", null).show();
    }
    private void permClose() {
        if (!inPerm) return;
        inPerm = false; robotBusy = false;
        keepScreenNow();
        if (!uOnLogin) unblockKeepCookies();
        CookieManager.getInstance().flush();
        if (vivoWeb != null) { try { vivoWeb.stopLoading(); vivoWeb.destroy(); } catch (Throwable ignored) { } vivoWeb = null; }
        uBanner = null; pCoverBox = null; pCoverTxt = null; pQuiet = false;
        if (unblockPrev != null) { if (unblockPrev.getParent() != null) ((ViewGroup) unblockPrev.getParent()).removeView(unblockPrev); setContentView(unblockPrev); }
        unblockPrev = null;
        final WebView w = unblockFrom; unblockFrom = null;
        final boolean wasBot = "bot".equals(pKind);
        if (w != null) ui.postDelayed(() -> { try { if (wasBot ? botPageOk(w) : permPageOk(w)) w.evaluateJavascript(wasBot ? "window.__biBotDone&&window.__biBotDone()" : "window.__biPermDone&&window.__biPermDone()", null); } catch (Throwable ignored) { } }, 300);
    }

    private void doNative(String name) {
        switch (name) {
            case "support": showSupportList("all"); break;
            case "scanqr": scanWebLogin(); break;
            case "users": if (!STATE_APP) showUsers("state", ""); break;
            case "logs": if (!STATE_APP) showAdminPage("logs"); break;
            case "supportReport": if (!STATE_APP) showAdminPage("support"); break;
            case "calculator": openDashboard(); openAssistant("openCalculator"); break;
            default:
                if (name.startsWith("dash:")) {   // e.g. dash:tool-voice-notes -> dashboard smart tool
                    String h = name.substring(5).replaceAll("[^A-Za-z0-9_=~\\-]", "");
                    toolFromHub = false; toolFile = null; inSurveyPage = false;
                    openDashboard();
                    ui.postDelayed(() -> { if (webView != null) webView.evaluateJavascript("location.hash=" + JSONObject.quote(h), null); }, 250);
                }
                break;
        }
    }

    // Master-admin customizations (renamed / hidden labels) also apply on the dashboard screen
    private String custLoaderJs() {
        String u = sessionUser(), t = sessionToken();
        if (u == null || t == null || t.isEmpty()) return "void 0";
        try {
            JSONObject a = new JSONObject().put("app", APP_ID).put("username", u).put("token", t);
            return "(function(){if(window.CUST||!/^https:/.test(location.protocol))return;window.__BI_AUTH=" + a + ";window.CUST_PAGE='dashboard';var s=document.createElement('script');s.src='/cust.js?v=64';document.head.appendChild(s);})()";
        } catch (Exception e) { return "void 0"; }
    }

    private void showHub() { showToolPage("hub.html", tr("all_tools"), "#list"); }

    private void showSurveyPage(String hash) { showToolPage("survey.html", STATE_APP ? tr("surveys") : tr("survey_manager"), hash); }

    // Opens the picker for a web page file input. For images it also offers the camera (photo saved to the app cache).
    private boolean chooserVideo = false;   // the page asked for a video (screen recording import)
    private boolean launchFileChooser(boolean image) {
        Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
        pick.addCategory(Intent.CATEGORY_OPENABLE);
        boolean video = !image && chooserVideo; chooserVideo = false;
        pick.setType(image ? "image/*" : video ? "video/*" : "*/*");
        Intent chooser = Intent.createChooser(pick, tr(image ? "take_or_choose_photo" : "choose_file"));
        cameraPhotoUri = null;
        if (image && checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            try {
                File dir = new File(getCacheDir(), "photos");
                if (!dir.exists()) dir.mkdirs();
                File f = new File(dir, "visit_" + System.currentTimeMillis() + ".jpg");
                cameraPhotoUri = androidx.core.content.FileProvider.getUriForFile(this, getPackageName() + ".files", f);
                Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                cam.putExtra(MediaStore.EXTRA_OUTPUT, cameraPhotoUri);
                cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{cam});
            } catch (Throwable e) {
                cameraPhotoUri = null;
            }
        }
        try {
            startActivityForResult(chooser, FILE_CHOOSER_REQUEST);
        } catch (ActivityNotFoundException e) {
            if (filePathCallback != null) filePathCallback.onReceiveValue(null);
            filePathCallback = null;
            return false;
        }
        return true;
    }

    // Shared web pages used by both apps and the website: survey.html, chat.html, matrix.html, visits.html, knowledge.html.
    private void showToolPage(String file, String title, String hash) {
        if (sessionToken() == null) return;
        if (inPortal && portalWeb != null) { inPortal = false; try { portalWeb.destroy(); } catch (Throwable ignored) { } portalWeb = null; }
        toolFromHub = inSurveyPage && "hub.html".equals(toolFile) && !"hub.html".equals(file);
        toolFile = file; if (pageKeep) { pageKeep = false; keepScreenNow(); }
        inProfile = true;
        unlocked = false;
        inAdminPage = false;
        inSurveyPage = true;
        ensureSurveyWeb();
        if (surveyWeb.getParent() != null) ((ViewGroup) surveyWeb.getParent()).removeView(surveyWeb);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setBackgroundColor(Color.parseColor("#F3F4F9"));
        page.addView(profileHeaderBar(title, this::surveyBack));
        page.addView(surveyWeb, new LinearLayout.LayoutParams(-1, 0, 1f));
        detachWebView();
        setContentView(page);
        surveyWeb.loadUrl(START_URL + file + "?v=" + System.currentTimeMillis() + (hash == null ? "#list" : hash));
    }

    private void ensureSurveyWeb() {
        if (surveyWeb == null) {
            surveyWeb = new WebView(this);
            WebSettings ws = surveyWeb.getSettings();
            ws.setJavaScriptEnabled(true);
            ws.setDomStorageEnabled(true);
            ws.setGeolocationEnabled(true);
            surveyWeb.addJavascriptInterface(new SurveyBridge(), "BIApp");
            surveyWeb.addJavascriptInterface(new DownloadBridge(), "AndroidDL");
            surveyWeb.addJavascriptInterface(new SpeechBridge(), "BISpeech");
            surveyWeb.addJavascriptInterface(new AgentBridge(this, surveyWeb), "BIAgent");   // 🤖 BI Agent device actions
            if (!STATE_APP) surveyWeb.addJavascriptInterface(new AutoBridge(this), "BIAuto");   // 📨 AI Auto Reply
            surveyWeb.addJavascriptInterface(new TtsBridge(), "BITTS");
            surveyWeb.addJavascriptInterface(new SmsBridge(surveyWeb), "BISms");
            surveyWeb.addJavascriptInterface(new UnblockBridge(surveyWeb), "BIUnblock");
            surveyWeb.addJavascriptInterface(new PermBridge(surveyWeb), "BIPerm");
            surveyWeb.addJavascriptInterface(new BotBridge(surveyWeb), "BIBot");
            surveyWeb.addJavascriptInterface(new MailBridge(), "BIMail");
            surveyWeb.setWebViewClient(new WebViewClient() {
                @Override
                public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                    Uri u = request.getUrl();
                    if (u.getHost() != null && u.getHost().endsWith(APP_HOST)) return false;
                    openExternally(u);
                    return true;
                }
            });
            surveyWeb.setWebChromeClient(new WebChromeClient() {
                // Survey answers can include photos and documents; market visits take photos with the camera.
                @Override
                public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                    if (filePathCallback != null) filePathCallback.onReceiveValue(null);
                    filePathCallback = callback;
                    boolean image = false;
                    chooserVideo = false; for (String t : params.getAcceptTypes()) if (t != null && t.startsWith("video")) chooserVideo = true;
                    for (String t : params.getAcceptTypes()) if (t != null && t.startsWith("image")) image = true;
                    if (image && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                        pendingImageChooser = true;
                        requestPermissions(new String[]{Manifest.permission.CAMERA}, CAM_PERM_REQUEST);
                        return true;
                    }
                    return launchFileChooser(image);
                }

                // Punch in / punch out read the phone's location (only when the user taps the button).
                @Override
                public void onGeolocationPermissionsShowPrompt(String origin, android.webkit.GeolocationPermissions.Callback cb) {
                    if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                            || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                        cb.invoke(origin, true, false);
                        return;
                    }
                    geoOrigin = origin;
                    geoCallback = cb;
                    requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, GEO_REQUEST);
                }
                // Camera + microphone for the in-app recorder (App guide teleprompter), only for our own site.
                @Override
                public void onPermissionRequest(final android.webkit.PermissionRequest req) {
                    ui.post(() -> handleMediaRequest(req));
                }
            });
        }
    }

    // ---------- Shop Khata links (khata.html — the shop's own login, or a customer's bill link) open inside the app ----------
    // so the bank-SMS reader and "send bill PDF to WhatsApp" work; a vivo login is not needed for this page.
    private boolean khataLink = false;
    private void openKhataLink(Uri u) {
        if (inPortal && portalWeb != null) { inPortal = false; try { portalWeb.destroy(); } catch (Throwable ignored) { } portalWeb = null; }
        khataLink = true;
        toolFromHub = false;
        toolFile = "khata.html";
        inProfile = true;
        unlocked = false;
        inAdminPage = false;
        inSurveyPage = true;
        ensureSurveyWeb();
        if (surveyWeb.getParent() != null) ((ViewGroup) surveyWeb.getParent()).removeView(surveyWeb);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setBackgroundColor(Color.parseColor("#F3F4F9"));
        page.addView(profileHeaderBar("Shop Khata", this::surveyBack));
        page.addView(surveyWeb, new LinearLayout.LayoutParams(-1, 0, 1f));
        detachWebView();
        setContentView(page);
        surveyWeb.loadUrl(u.toString());
    }

    // Back inside the survey page first (editor → list), then leave it.
    private void surveyBack() {
        if (surveyWeb == null) { closeSurveyPage(); return; }
        surveyWeb.evaluateJavascript("(function(){var f=window.__pageBack||window.__surveyBack;return f&&f()?1:0})()", v -> { if (!"1".equals(v)) closeSurveyPage(); });
    }

    private void closeSurveyPage() {
        if (khataLink) {
            khataLink = false; toolFile = null; inSurveyPage = false;
            if (sessionToken() == null) { inProfile = false; showLoginScreen(null); return; }
            openDashboard(); refreshNotify(); return;
        }
        if (toolFromHub) { toolFromHub = false; showHub(); return; }
        if (pageKeep) { pageKeep = false; keepScreenNow(); }
        toolFile = null;
        inSurveyPage = false;
        openDashboard();
        refreshNotify();
    }

    private View badgeButton(String emoji, String desc, boolean survey, View.OnClickListener click) {
        FrameLayout f = new FrameLayout(this);
        f.setLayoutParams(new LinearLayout.LayoutParams(dp(40), dp(40)));
        f.setBackgroundResource(android.R.drawable.list_selector_background);
        f.setContentDescription(desc);
        TextView ic = new TextView(this);
        ic.setText(emoji);
        ic.setTextSize(TypedValue.COMPLEX_UNIT_SP, 19);
        ic.setGravity(Gravity.CENTER);
        f.addView(ic, new FrameLayout.LayoutParams(-1, -1));
        TextView b = new TextView(this);
        b.setTextColor(Color.WHITE);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setGravity(Gravity.CENTER);
        GradientDrawable bb = new GradientDrawable();
        bb.setColor(Color.parseColor("#E53935"));
        bb.setCornerRadius(dp(99));
        b.setBackground(bb);
        b.setPadding(dp(4), 0, dp(4), 0);
        b.setMinWidth(dp(16));
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(-2, dp(16), Gravity.TOP | Gravity.END);
        lp.setMargins(0, dp(2), dp(1), 0);
        f.addView(b, lp);
        if (survey) surveyBadge = b; else chatBadge = b;
        setBadge(b, authPrefs().getInt(survey ? "survey_badge" : "chat_unread", 0));
        f.setOnClickListener(click);
        return f;
    }

    private void setBadge(TextView b, int n) {
        if (b == null) return;
        b.setText(n > 9 ? "9+" : String.valueOf(n));
        b.setVisibility(n > 0 ? View.VISIBLE : View.GONE);
    }

    // One call for both badges, plus the "new survey" pop-up for state users.
    private void refreshNotify() {
        if (sessionToken() == null) return;
        lastNotify = System.currentTimeMillis();
        callAuth(sessionBody("action", "notify"), (ok, res, err) -> {
            if (!ok) { if (res.optBoolean("loggedOut", false) || res.optBoolean("needsLink", false)) handleSessionError(res, err); return; }
            int su = res.optInt("supportUnread", 0);
            JSONObject sv = res.optJSONObject("surveys");
            if (sv == null) sv = new JSONObject();
            int n = STATE_APP ? sv.optInt("pending", 0) : sv.optInt("newResponses", 0);
            JSONObject chat = res.optJSONObject("chat");
            int cu = chat == null ? 0 : chat.optInt("unread", 0);
            int pr = res.optInt("pwreq", 0);
            if (!STATE_APP && pr > authPrefs().getInt("pwreq_pending", 0) && unlocked)
                Toast.makeText(this, "🛡️ " + trf("n_reset_requests", pr), Toast.LENGTH_LONG).show();
            authPrefs().edit().putInt("support_unread", su).putInt("survey_badge", n).putInt("chat_unread", cu).putInt("pwreq_pending", pr).apply();
            JSONObject dp = res.optJSONObject("disputes");
            int tot = su + n + cu + (dp == null ? 0 : dp.optInt("unread", 0) + dp.optInt("assigned", 0)) + (res.optInt("hygiene", 0) > 0 ? 1 : 0)
                    + res.optInt("quizNew", 0) + res.optInt("pollNew", 0) + res.optInt("autorep", 0);
            JSONObject mx0 = res.optJSONObject("matrix");
            if (mx0 != null && mx0.optBoolean("pending")) tot++;
            authPrefs().edit().putInt("tools_badge", tot).apply();
            NotifyWorker.vaiNews(this, res); FastCheck.set(this, res.optInt("fast"));   // 🎛 the agents' messages pop up while the app is open, too
            if (!STATE_APP) { JSONArray ln = NotifyWorker.linkNews(this, res); if (ln != null && unlocked) linkPopup(ln); }
            setBadge(supportBadge, su);
            setBadge(surveyBadge, n);
            setBadge(chatBadge, cu);
            setBadge(toolsBadge, tot);
            if (STATE_APP && unlocked) {
                surveyPopup(sv.optJSONArray("surveys"), sv.optInt("pending", 0));
                matrixPopup(res.optJSONObject("matrix"));
            }
        });
    }

    private void surveyPopup(org.json.JSONArray list, int pending) {
        if (list == null) return;
        try {
            JSONObject seen = new JSONObject(settings().getString("survey_seen", "{}"));
            for (int i = 0; i < list.length(); i++) {
                JSONObject s = list.getJSONObject(i);
                String id = s.optString("id");
                long at = s.optLong("announcedAt");
                if (!s.optBoolean("isNew") || seen.optLong(id) == at) continue;
                seen.put(id, at);
                settings().edit().putString("survey_seen", seen.toString()).apply();
                long by = s.optLong("closesAt", 0);
                String msg = s.optString("title") + "\n\n" + (by > 0 ? trf("survey_by", fmtTime(by, "d MMM, h:mm a")) : tr("survey_quick"))
                        + (pending > 1 ? "\n" + trf("surveys_waiting", pending) : "");
                new AlertDialog.Builder(this)
                        .setTitle("📋 " + tr("new_survey"))
                        .setMessage(msg)
                        .setPositiveButton(tr("answer_now"), (d, w) -> showSurveyPage("#s=" + id))
                        .setNegativeButton(tr("later"), null)
                        .show();
                return;
            }
        } catch (Exception ignored) { }
    }

    private void matrixPopup(JSONObject mx) {
        if (mx == null || !mx.optBoolean("pending")) return;
        String id = mx.optString("id");
        long at = mx.optLong("announcedAt");
        if (settings().getLong("mx_seen_" + id, 0) == at) return;
        settings().edit().putLong("mx_seen_" + id, at).apply();
        new AlertDialog.Builder(this)
                .setTitle("🧩 " + tr("feature_matrix"))
                .setMessage(mx.optString("title") + "\n\n" + tr("matrix_popup"))
                .setPositiveButton(tr("matrix_update"), (d, w) -> showToolPage("matrix.html", tr("feature_matrix"), "#list"))
                .setNegativeButton(tr("later"), null)
                .show();
    }

    private void askNotificationPermission() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                && !settings().getBoolean("asked_notif", false)) {
            settings().edit().putBoolean("asked_notif", true).apply();
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1010);
        }
    }

    // Someone used a tool link this HO user shared: a pop-up inside the app (the phone notification is posted too)
    private void linkPopup(JSONArray items) {
        try {
            StringBuilder sb = new StringBuilder();
            for (int i = Math.max(0, items.length() - 6); i < items.length(); i++) {
                JSONObject x = items.getJSONObject(i);
                String when = new java.text.SimpleDateFormat("dd MMM, hh:mm a", java.util.Locale.ENGLISH).format(new java.util.Date(x.optLong("at")));
                sb.append("• ").append(x.optString("who")).append(x.optString("mob").isEmpty() ? "" : " (" + x.optString("mob") + ")").append(" — ").append(when).append("\n   ")
                  .append(x.optString("what")).append("\n   ").append(x.optString("label")).append(x.optString("tool").isEmpty() ? "" : " · " + x.optString("tool")).append("\n\n");
            }
            String id = items.getJSONObject(items.length() - 1).optString("id");
            new AlertDialog.Builder(this)
                    .setTitle("🔗 " + (items.length() == 1 ? "Your shared link was used" : items.length() + " new actions on your shared links"))
                    .setMessage(sb.toString().trim())
                    .setPositiveButton("📜 Activity log", (d, w) -> showToolPage("toollinks.html", "Tool links", "#log=" + id))
                    .setNegativeButton("OK", null).show();
        } catch (Exception ignored) { }
    }
    // while the Admin app is on screen it checks for shared-link activity about once a minute
    private final Runnable linkPoll = new Runnable() { @Override public void run() {
        if (!STATE_APP && sessionToken() != null && System.currentTimeMillis() - lastNotify > 55 * 1000L) refreshNotify();
        ui.postDelayed(this, 60 * 1000L);
    } };

    // Opens what a phone notification (or a QR link) points to.
    private void handleIntent(Intent intent) {
        if (intent == null) return;
        Uri data = intent.getData();
        if (data != null && APP_HOST.equals(data.getHost()) && data.getPath() != null && data.getPath().startsWith("/khata")) {
            intent.setData(null);
            ui.postDelayed(() -> openKhataLink(data), 300);
            return;
        }
        if (data != null && APP_HOST.equals(data.getHost()) && "/qr".equals(data.getPath())) {
            intent.setData(null);
            ui.postDelayed(() -> handleQrText(data.toString()), 400);
            return;
        }
        String open = intent.getStringExtra("open");
        if (open == null) return;
        intent.removeExtra("open");
        if (sessionToken() == null) return;
        if (open.startsWith("survey:")) showSurveyPage("#s=" + open.substring(7));
        else if (open.equals("surveys")) showSurveyPage("#list");
        else if (open.equals("support")) showSupportList("all");
        else if (open.startsWith("chat:")) showToolPage("chat.html", tr("messages"), "#c=" + Uri.encode(open.substring(5)));
        else if (open.equals("chat")) showToolPage("chat.html", tr("messages"), "#list");
        else if (open.equals("matrix")) showToolPage("matrix.html", tr("feature_matrix"), "#list");
        else if (open.equals("visits")) showToolPage("visits.html", tr("market_visits"), "#list");
        else if (open.equals("hub")) showHub();
        else if (open.equals("disputes")) showToolPage("disputes.html", tr("disputes"), "#list");
        else if (open.equals("hygiene")) showToolPage("hygiene.html", tr("hygiene"), "#list");
        else if (open.equals("quiz")) showToolPage("engage.html", tr("quizzes"), "#quiz");
        else if (open.equals("polls")) showToolPage("engage.html", tr("polls"), "#polls");
        else if (open.equals("autoreports")) showToolPage("reports.html", tr("auto_reports"), "#auto");
        else if (open.equals("affordability")) showToolPage("affordability.html", tr("affordability"), "#list");
        else if (open.equals("knowledge")) showToolPage("knowledge.html", tr("knowledge"), "#list");
        else if (open.equals("security") && !STATE_APP) showToolPage("security.html", tr("account_security"), "#list");
        else if (open.equals("update")) checkForUpdate(true);
        else if (open.startsWith("toollinks:") && !STATE_APP) showToolPage("toollinks.html", "Tool links", "#log=" + Uri.encode(open.substring(10)));
        else if (open.startsWith("tool:") && (!STATE_APP || open.matches("tool:(agents|relay|requestdesk|portalbot-rescue|transferready|interpreter)\\.html(#.*)?"))) { String q = open.substring(5), pg = q.contains("#") ? q.substring(0, q.indexOf('#')) : q, h = q.contains("#") ? q.substring(q.indexOf('#')) : "#list"; if (pg.matches("[a-z\\-]+\\.html")) showToolPage(pg, pg.startsWith("ux") ? "UI/UX studio" : pg.startsWith("brd") ? "BRD / FRD studio" : agentTitle(pg), h); }   // 🎨 from the AI bubble
        else if (open.startsWith("autopilot:") && !STATE_APP) showToolPage("portalbot-ai.html", "vWork AI", "#" + open.substring(10));   // 🌅 run / inbox
        else if (open.startsWith("watch:") && !STATE_APP) showToolPage("portalbot-ai.html", "vWork AI", "#watch=" + Uri.encode(open.substring(6)));   // ⏱ AI Watch alert / summary
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIntent(intent);
    }

    // ---------- Web login by QR code ----------
    private ActivityResultLauncher<com.journeyapps.barcodescanner.ScanOptions> qrLauncher;

    private void initQr() {
        qrLauncher = registerForActivityResult(new com.journeyapps.barcodescanner.ScanContract(), r -> {
            if (r.getContents() != null) handleQrText(r.getContents());
        });
    }

    private void scanWebLogin() {
        com.journeyapps.barcodescanner.ScanOptions o = new com.journeyapps.barcodescanner.ScanOptions();
        o.setDesiredBarcodeFormats(com.journeyapps.barcodescanner.ScanOptions.QR_CODE);
        o.setPrompt(tr("qr_prompt"));
        o.setBeepEnabled(false);
        o.setOrientationLocked(true);
        o.setCaptureActivity(ScanActivity.class);
        try { qrLauncher.launch(o); } catch (Exception e) { Toast.makeText(this, e.getMessage(), Toast.LENGTH_LONG).show(); }
    }

    private void handleQrText(String text) {
        Uri u = Uri.parse(text.trim());
        String id = u != null && APP_HOST.equals(u.getHost()) && "/qr".equals(u.getPath()) ? u.getQueryParameter("c") : null;
        if (id == null || !id.matches("[a-f0-9]{8,40}")) { Toast.makeText(this, tr("qr_invalid"), Toast.LENGTH_LONG).show(); return; }
        if (sessionToken() == null) { Toast.makeText(this, tr("qr_login_first"), Toast.LENGTH_LONG).show(); return; }
        callAuth(sessionBody("action", "qr-approve", "qrId", id), (ok, res, err) -> {
            if (!ok) { if (res.optBoolean("loggedOut", false)) handleSessionError(res, err); else new AlertDialog.Builder(this).setMessage(err).setPositiveButton("OK", null).show(); return; }
            String who = profile().optString("fullName", sessionUser());
            new AlertDialog.Builder(this)
                    .setTitle("🔳 " + tr("qr_confirm_title"))
                    .setMessage(trf("qr_confirm_msg", res.optString("device", "Web browser"), who + " (@" + sessionUser() + ")",
                            STATE_APP ? tr("state_user") : tr("admin_user")))
                    .setPositiveButton(tr("qr_allow"), (d, w) -> callAuth(sessionBody("action", "qr-approve", "qrId", id, "confirm", true), (ok2, r2, e2) ->
                            Toast.makeText(this, ok2 ? tr("qr_done") : e2, Toast.LENGTH_LONG).show()))
                    .setNegativeButton(tr("qr_decline"), (d, w) -> callAuth(sessionBody("action", "qr-approve", "qrId", id, "decline", true), (a, b, c) -> { }))
                    .show();
        });
    }

    // ---------- App updates (version.json on the site is updated with every release) ----------
    private File pendingApk = null;

    private void checkForUpdate(boolean manual) {
        long now = System.currentTimeMillis();
        if (!manual && now - settings().getLong("upd_checked", 0) < 3 * 3600 * 1000L) return;
        settings().edit().putLong("upd_checked", now).apply();
        if (manual) Toast.makeText(this, tr("upd_checking"), Toast.LENGTH_SHORT).show();
        new Thread(() -> {
            JSONObject v = Net.getJson(START_URL + "version.json?t=" + now);
            ui.post(() -> {
                if (isFinishing()) return;
                if (v == null) { if (manual) Toast.makeText(this, tr("no_internet"), Toast.LENGTH_LONG).show(); return; }
                int code = v.optInt("versionCode"), mine = BuildConfig.VERSION_CODE;
                if (code <= mine) { if (manual) Toast.makeText(this, trf("upd_latest", BuildConfig.VERSION_NAME), Toast.LENGTH_LONG).show(); return; }
                boolean force = v.optInt("minVersionCode", 0) > mine;
                if (!manual && !force && settings().getInt("upd_snooze_code", 0) == code && now < settings().getLong("upd_snooze_until", 0)) return;
                showUpdateDialog(v, force);
            });
        }).start();
    }

    private void showUpdateDialog(JSONObject v, boolean force) {
        StringBuilder notes = new StringBuilder();
        org.json.JSONArray arr = v.optJSONArray("notes");
        for (int i = 0; arr != null && i < arr.length() && i < 8; i++) notes.append("\n• ").append(arr.optString(i));
        JSONObject apk = v.optJSONObject("apk");
        String url = apk != null ? apk.optString(APP_ID, DOWNLOAD_URL) : DOWNLOAD_URL;
        int code = v.optInt("versionCode");
        AlertDialog.Builder b = new AlertDialog.Builder(this)
                .setTitle("⬆️ " + tr("upd_title"))
                .setMessage(trf("upd_msg", v.optString("versionName"), BuildConfig.VERSION_NAME) + (notes.length() > 0 ? "\n\n" + tr("upd_whats_new") + notes : ""))
                .setCancelable(!force)
                .setPositiveButton(tr("upd_now"), (d, w) -> downloadUpdate(url));
        if (!force) b.setNegativeButton(tr("later"), (d, w) -> settings().edit().putInt("upd_snooze_code", code)
                .putLong("upd_snooze_until", System.currentTimeMillis() + 24 * 3600 * 1000L).apply());
        b.show();
    }

    private void downloadUpdate(String url) {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(22), dp(14), dp(22), dp(4));
        ProgressBar pb = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        pb.setMax(100);
        pb.setIndeterminate(true);
        pb.setProgressTintList(android.content.res.ColorStateList.valueOf(BRAND));
        TextView tv = infoLine(tr("upd_downloading"), 13, "#555555", false);
        box.addView(pb, new LinearLayout.LayoutParams(-1, dp(18)));
        box.addView(tv);
        final boolean[] cancelled = {false};
        AlertDialog dlg = new AlertDialog.Builder(this).setTitle("⬆️ " + tr("upd_title")).setView(box).setCancelable(false)
                .setNegativeButton(tr("cancel"), (d, w) -> cancelled[0] = true).show();
        new Thread(() -> {
            File dir = new File(getCacheDir(), "updates");
            File out = new File(dir, "vivo-bi-update.apk");
            HttpURLConnection c = null;
            try {
                dir.mkdirs();
                c = (HttpURLConnection) new URL(url).openConnection();
                c.setInstanceFollowRedirects(true);
                c.setConnectTimeout(20000);
                c.setReadTimeout(30000);
                if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode());
                long total = c.getContentLengthLong(), got = 0;
                try (InputStream in = c.getInputStream(); FileOutputStream os = new FileOutputStream(out)) {
                    byte[] buf = new byte[32 * 1024];
                    int n, last = -1;
                    while ((n = in.read(buf)) > 0) {
                        if (cancelled[0]) throw new InterruptedException();
                        os.write(buf, 0, n);
                        got += n;
                        if (total > 0) {
                            int p = (int) (got * 100 / total);
                            if (p != last) {
                                last = p;
                                final long g = got;
                                ui.post(() -> { pb.setIndeterminate(false); pb.setProgress(p); tv.setText(trf("upd_progress", p, g / 1048576.0, total / 1048576.0)); });
                            }
                        }
                    }
                }
                ui.post(() -> { dlg.dismiss(); installApk(out); });
            } catch (InterruptedException e) {
                out.delete();
            } catch (Exception e) {
                out.delete();
                ui.post(() -> {
                    dlg.dismiss();
                    Toast.makeText(this, tr("upd_failed"), Toast.LENGTH_LONG).show();
                    openExternally(Uri.parse(url));
                });
            } finally {
                if (c != null) c.disconnect();
            }
        }).start();
    }

    private void installApk(File f) {
        if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
            pendingApk = f;
            new AlertDialog.Builder(this)
                    .setTitle(tr("upd_allow_title"))
                    .setMessage(tr("upd_allow_msg"))
                    .setPositiveButton(tr("upd_open_settings"), (d, w) -> {
                        try {
                            startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
                        } catch (ActivityNotFoundException e) { openExternally(Uri.parse(DOWNLOAD_URL)); }
                    })
                    .setNegativeButton(tr("cancel"), (d, w) -> pendingApk = null)
                    .show();
            return;
        }
        try {
            Uri uri = androidx.core.content.FileProvider.getUriForFile(this, getPackageName() + ".files", f);
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (Exception e) {
            openExternally(Uri.parse(DOWNLOAD_URL));
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        ui.removeCallbacks(linkPoll); if (!STATE_APP) ui.postDelayed(linkPoll, 20 * 1000L);
        // Back from "Install unknown apps" settings: continue the update.
        if (pendingApk != null && (Build.VERSION.SDK_INT < 26 || getPackageManager().canRequestPackageInstalls())) {
            File f = pendingApk;
            pendingApk = null;
            installApk(f);
        }
    }

    // ---------- Admin app: registered users and access log ----------
    private LinearLayout segmented(String[] labels, int selected, java.util.function.IntConsumer onPick) {
        LinearLayout seg = new LinearLayout(this);
        seg.setOrientation(LinearLayout.HORIZONTAL);
        seg.setPadding(dp(14), dp(4), dp(14), dp(8));
        for (int i = 0; i < labels.length; i++) {
            final int idx = i;
            TextView b = new TextView(this);
            b.setText(labels[i]);
            b.setGravity(Gravity.CENTER);
            b.setTextSize(TypedValue.COMPLEX_UNIT_SP, labels.length > 4 ? 12 : 14);
            b.setSingleLine(true);
            b.setPadding(dp(labels.length > 4 ? 4 : 8), dp(9), dp(labels.length > 4 ? 4 : 8), dp(9));
            GradientDrawable bg = new GradientDrawable();
            bg.setCornerRadius(dp(99));
            if (i == selected) { bg.setColor(BRAND); b.setTextColor(Color.WHITE); }
            else { bg.setColor(Color.WHITE); bg.setStroke(dp(1), Color.parseColor("#D8DAE5")); b.setTextColor(Color.parseColor("#333344")); }
            b.setBackground(bg);
            b.setOnClickListener(v -> onPick.accept(idx));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, -2, 1f);
            lp.setMargins(dp(3), 0, dp(3), 0);
            seg.addView(b, lp);
        }
        return seg;
    }

    private static String fmtTime(long t, String pattern) {
        if (t <= 0) return "—";
        java.text.SimpleDateFormat f = new java.text.SimpleDateFormat(pattern, java.util.Locale.ENGLISH);
        f.setTimeZone(java.util.TimeZone.getTimeZone("Asia/Kolkata"));
        return f.format(new java.util.Date(t));
    }

    private TextView infoLine(String text, int sp, String color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(text);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(Color.parseColor(color));
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private LinearLayout listCard() {
        LinearLayout c = new LinearLayout(this);
        c.setOrientation(LinearLayout.VERTICAL);
        c.setPadding(dp(16), dp(12), dp(16), dp(12));
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.WHITE);
        bg.setCornerRadius(dp(12));
        bg.setStroke(dp(1), Color.parseColor("#E6E8F0"));
        c.setBackground(bg);
        return c;
    }

    private LinearLayout.LayoutParams listCardParams() {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
        lp.setMargins(dp(14), dp(5), dp(14), dp(5));
        return lp;
    }

    private void showUsers(String which, String filter) {
        inProfile = true;
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setBackgroundColor(Color.parseColor("#F4F5FA"));
        page.setPadding(0, 0, 0, dp(24));
        page.addView(profileHeaderBar(tr("registered_users"), this::showProfile));
        int sel = "admin".equals(which) ? 1 : 0;
        page.addView(segmented(new String[]{tr("state_app_users"), tr("admin_app_users")}, sel,
                i -> showUsers(i == 1 ? "admin" : "state", "")));
        EditText search = authField(tr("search_users"), TEXT_PLAIN, 40);
        search.setText(filter);
        LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(-1, -2);
        slp.setMargins(dp(14), 0, dp(14), dp(6));
        page.addView(search, slp);
        TextView count = infoLine(tr("loading"), 13, "#7A7F99", false);
        count.setPadding(dp(18), dp(4), dp(18), dp(4));
        page.addView(count);
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        page.addView(list);
        showScreen(page, null);

        callAuth(sessionBody("action", "admin-users", "which", which), (ok, res, err) -> {
            if (!ok) { count.setText(err); if (res.optBoolean("loggedOut", false)) handleSessionError(res, err); return; }
            org.json.JSONArray users = res.optJSONArray("users");
            Runnable render = () -> {
                list.removeAllViews();
                String q = search.getText().toString().trim().toLowerCase();
                int shown = 0;
                for (int i = 0; users != null && i < users.length(); i++) {
                    JSONObject u = users.optJSONObject(i);
                    String hay = (u.optString("fullName") + " " + u.optString("username") + " " + u.optString("phone") + " "
                            + u.optString("state") + " " + u.optString("designation")).toLowerCase();
                    if (!q.isEmpty() && !hay.contains(q)) continue;
                    shown++;
                    LinearLayout c = listCard();
                    boolean dis = u.optBoolean("disabled");
                    c.addView(infoLine(u.optString("fullName") + (dis ? "   🚫 " + tr("disabled") : ""), 16, dis ? "#B3402F" : "#1A1A2E", true));
                    if (dis) c.setAlpha(0.8f);
                    c.addView(infoLine("@" + u.optString("username") + "   📞 " + u.optString("phone"), 14, "#3D47C8", false));
                    String extra = (u.optString("designation") + (u.optString("state").isEmpty() ? "" : " · " + u.optString("state"))).trim();
                    if (extra.startsWith("·")) extra = extra.substring(1).trim();
                    if (!extra.isEmpty()) c.addView(infoLine(extra, 13, "#555566", false));
                    if (!u.optString("email").isEmpty()) c.addView(infoLine("✉ " + u.optString("email"), 13, "#555566", false));
                    c.addView(infoLine(tr("joined") + " " + fmtTime(u.optLong("createdAt"), "d MMM yyyy") + "   ·   "
                            + tr("last_seen") + " " + fmtTime(u.optLong("lastSeen"), "d MMM, h:mm a"), 12, "#7A7F99", false));
                    if (dis) c.addView(infoLine(trf("disabled_by", u.optString("disabledBy"), fmtTime(u.optLong("disabledAt"), "d MMM, h:mm a"))
                            + (u.optString("disabledReason").isEmpty() ? "" : " · " + u.optString("disabledReason")), 12, "#B3402F", false));
                    final String phone = u.optString("phone");
                    final String uname = u.optString("username");
                    final String ustate = u.optString("state");
                    c.setOnClickListener(v -> new AlertDialog.Builder(this)
                            .setTitle(u.optString("fullName") + " (@" + uname + ")")
                            .setItems("state".equals(which)
                                    ? new String[]{"📞 " + tr("call") + " " + phone, "📍 " + tr("change_state") + (ustate.isEmpty() ? "" : " (" + ustate + ")"),
                                        dis ? "✅ " + tr("enable_account") : "🚫 " + tr("disable_account")}
                                    : new String[]{"📞 " + tr("call") + " " + phone, "📍 " + tr("change_state") + (ustate.isEmpty() ? "" : " (" + ustate + ")")}, (d, w) -> {
                                if (w == 2) {
                                    confirmDisable(uname, u.optString("fullName"), !dis, () -> showUsers(which, search.getText().toString()));
                                } else if (w == 0) {
                                    try { startActivity(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + phone))); } catch (Exception ignored) { }
                                } else {
                                    String[] items = dashboardStates();
                                    int curI = java.util.Arrays.asList(items).indexOf(ustate);
                                    new AlertDialog.Builder(this).setTitle(tr("change_state"))
                                            .setSingleChoiceItems(items, curI, (d2, which2) -> {
                                                d2.dismiss();
                                                callAuth(sessionBody("action", "admin-set-state", "which", which, "target", uname, "state", items[which2]), (ok2, r2, e2) -> {
                                                    Toast.makeText(this, ok2 ? tr("saved") : e2, Toast.LENGTH_SHORT).show();
                                                    if (ok2) showUsers(which, search.getText().toString());
                                                });
                                            }).setNegativeButton(tr("cancel"), null).show();
                                }
                            }).show());
                    list.addView(c, listCardParams());
                }
                count.setText(trf("users_count", shown, users == null ? 0 : users.length()));
            };
            render.run();
            search.addTextChangedListener(new android.text.TextWatcher() {
                @Override public void beforeTextChanged(CharSequence a, int b, int c2, int d) { }
                @Override public void onTextChanged(CharSequence a, int b, int c2, int d) { render.run(); }
                @Override public void afterTextChanged(android.text.Editable e) { }
            });
        });
    }

    // Admin: disable (logs the user out everywhere, blocks login) or re-enable a state user.
    private void confirmDisable(String uname, String fullName, boolean disable, Runnable after) {
        EditText reason = authField(tr("reason_optional"), TEXT_NAME, 120);
        FrameLayout wrap = new FrameLayout(this);
        wrap.setPadding(dp(20), dp(8), dp(20), 0);
        if (disable) wrap.addView(reason);
        new AlertDialog.Builder(this)
                .setTitle((disable ? tr("disable_account") : tr("enable_account")) + ": " + fullName)
                .setMessage(disable ? tr("disable_confirm") : tr("enable_confirm"))
                .setView(disable ? wrap : null)
                .setPositiveButton(disable ? tr("disable") : tr("enable"), (d, w) ->
                        callAuth(sessionBody("action", "admin-set-disabled", "target", uname, "disabled", disable, "reason", reason.getText().toString().trim()),
                                (ok, res, err) -> {
                                    Toast.makeText(this, ok ? tr(disable ? "account_disabled" : "account_enabled") : err, Toast.LENGTH_SHORT).show();
                                    if (ok) after.run();
                                }))
                .setNegativeButton(tr("cancel"), null)
                .show();
    }

    private static final java.util.Map<String, String> EVENT_ICONS = new java.util.HashMap<String, String>() {{
        put("open", "📲"); put("login", "🔑"); put("signup", "🆕"); put("logout", "🚪"); put("password-reset", "🔁"); put("disabled", "🚫"); put("enabled", "✅");
        put("reset-requested", "🔐"); put("truecaller-on", "🛡️"); put("truecaller-off", "⏸️"); put("qr-login", "🔳");
    }};

    private void showLogs(String date, String which) {
        inProfile = true;
        if (date == null) date = fmtTime(System.currentTimeMillis(), "yyyy-MM-dd");
        final String day = date;
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setBackgroundColor(Color.parseColor("#F4F5FA"));
        page.setPadding(0, 0, 0, dp(24));
        page.addView(profileHeaderBar(tr("access_logs"), this::showProfile));

        // Day picker: previous / date / next
        LinearLayout nav = new LinearLayout(this);
        nav.setOrientation(LinearLayout.HORIZONTAL);
        nav.setGravity(Gravity.CENTER_VERTICAL);
        nav.setPadding(dp(14), dp(2), dp(14), dp(6));
        java.util.Calendar cal = java.util.Calendar.getInstance(java.util.TimeZone.getTimeZone("Asia/Kolkata"));
        try {
            java.text.SimpleDateFormat pf = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.ENGLISH);
            pf.setTimeZone(java.util.TimeZone.getTimeZone("Asia/Kolkata"));
            cal.setTime(pf.parse(day));
        } catch (Exception ignored) { }
        long dayMs = cal.getTimeInMillis();
        TextView prev = infoLine("‹", 26, "#3D47C8", true);
        prev.setPadding(dp(14), 0, dp(14), 0);
        prev.setOnClickListener(v -> showLogs(fmtTime(dayMs - 86400000L, "yyyy-MM-dd"), which));
        TextView label = infoLine("📅 " + fmtTime(dayMs, "EEE, d MMM yyyy"), 16, "#1A1A2E", true);
        label.setGravity(Gravity.CENTER);
        label.setOnClickListener(v -> new android.app.DatePickerDialog(this, (dp2, y, m, d) ->
                showLogs(String.format(java.util.Locale.ENGLISH, "%04d-%02d-%02d", y, m + 1, d), which),
                cal.get(java.util.Calendar.YEAR), cal.get(java.util.Calendar.MONTH), cal.get(java.util.Calendar.DAY_OF_MONTH)).show());
        TextView next = infoLine("›", 26, "#3D47C8", true);
        next.setPadding(dp(14), 0, dp(14), 0);
        next.setOnClickListener(v -> showLogs(fmtTime(dayMs + 86400000L, "yyyy-MM-dd"), which));
        nav.addView(prev);
        nav.addView(label, new LinearLayout.LayoutParams(0, -2, 1f));
        nav.addView(next);
        page.addView(nav);

        String[] keys = {"all", "state", "admin"};
        int sel = java.util.Arrays.asList(keys).indexOf(which);
        page.addView(segmented(new String[]{tr("all_apps"), tr("state_app"), tr("admin_app")}, Math.max(0, sel),
                i -> showLogs(day, keys[i])));
        TextView count = infoLine(tr("loading"), 13, "#7A7F99", false);
        count.setPadding(dp(18), dp(4), dp(18), dp(4));
        page.addView(count);
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        page.addView(list);
        showScreen(page, null);

        callAuth(sessionBody("action", "admin-logs", "date", day, "which", which), (ok, res, err) -> {
            if (!ok) { count.setText(err); if (res.optBoolean("loggedOut", false)) handleSessionError(res, err); return; }
            org.json.JSONArray logs = res.optJSONArray("logs");
            int n = logs == null ? 0 : logs.length();
            java.util.Set<String> people = new java.util.HashSet<>();
            for (int i = 0; i < n; i++) {
                JSONObject e = logs.optJSONObject(i);
                people.add(e.optString("app") + ":" + e.optString("username"));
                LinearLayout c = listCard();
                LinearLayout top = new LinearLayout(this);
                top.setOrientation(LinearLayout.HORIZONTAL);
                top.setGravity(Gravity.CENTER_VERTICAL);
                String ev = e.optString("event");
                String icon = EVENT_ICONS.containsKey(ev) ? EVENT_ICONS.get(ev) : "•";
                top.addView(infoLine(icon + "  " + fmtTime(e.optLong("ts"), "h:mm:ss a"), 15, "#1A1A2E", true), new LinearLayout.LayoutParams(0, -2, 1f));
                TextView badge = infoLine(tr("state".equals(e.optString("app")) ? "state_app" : "admin_app"), 11, "#3D47C8", false);
                badge.setPadding(dp(8), dp(3), dp(8), dp(3));
                GradientDrawable bb = new GradientDrawable();
                bb.setColor(Color.parseColor("#EEF0FF"));
                bb.setCornerRadius(dp(99));
                badge.setBackground(bb);
                top.addView(badge);
                c.addView(top);
                String who = e.optString("fullName").isEmpty() ? "@" + e.optString("username")
                        : e.optString("fullName") + "  (@" + e.optString("username") + ")";
                c.addView(infoLine(tr("ev_" + ev.replace("-", "_")) + " · " + who, 14, "#333344", false));
                String meta = (e.optString("phone") + "   " + e.optString("device") + (e.optString("ver").isEmpty() ? "" : "   v" + e.optString("ver"))).trim();
                if (!meta.isEmpty()) c.addView(infoLine(meta, 12, "#7A7F99", false));
                list.addView(c, listCardParams());
            }
            count.setText(n == 0 ? tr("no_logs") : trf("logs_count", n, people.size()));
        });
    }

    private int zoomIndex() {
        int z = settings().getInt("text_zoom", 100);
        for (int i = 0; i < TEXT_ZOOMS.length; i++) if (TEXT_ZOOMS[i] == z) return i;
        return 1;
    }

    private void chooseTextSize() {
        String[] names = new String[TEXT_ZOOM_KEYS.length];
        for (int i = 0; i < names.length; i++) names[i] = tr(TEXT_ZOOM_KEYS[i]);
        new AlertDialog.Builder(this)
                .setTitle(tr("text_size"))
                .setSingleChoiceItems(names, zoomIndex(), (d, which) -> {
                    settings().edit().putInt("text_zoom", TEXT_ZOOMS[which]).apply();
                    applySettings();
                    d.dismiss();
                    showProfile();
                })
                .setNegativeButton(tr("cancel"), null)
                .show();
    }

    // States/regions exactly as in the dashboard (states.json, published with each dashboard update).
    private static final String[] FALLBACK_STATES = {"Bihar", "Chhattisgarh", "Delhi", "Gujarat", "Haryana", "Himachal Pradesh",
            "Jammu & Kashmir", "Jharkhand", "Karnataka", "Kerala", "MHA", "MHM", "MHN", "MHP", "Madhya Pradesh", "North East",
            "Odisha", "Punjab", "Rajasthan", "Tamil Nadu", "Telangana", "Uttar Pradesh", "Uttarakhand", "West Bengal"};

    private String[] dashboardStates() {
        try {
            org.json.JSONArray a = new JSONObject(settings().getString("states_json", "{}")).optJSONArray("states");
            if (a != null && a.length() > 0) {
                String[] out = new String[a.length()];
                for (int i = 0; i < a.length(); i++) out[i] = a.optString(i);
                return out;
            }
        } catch (Exception ignored) { }
        return FALLBACK_STATES;
    }

    private void fetchStates() {
        new Thread(() -> {
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL(START_URL + "states.json").openConnection();
                c.setConnectTimeout(10000);
                c.setReadTimeout(15000);
                if (c.getResponseCode() == 200) {
                    StringBuilder sb = new StringBuilder();
                    try (BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), StandardCharsets.UTF_8))) {
                        String line;
                        while ((line = r.readLine()) != null) sb.append(line);
                    }
                    JSONObject j = new JSONObject(sb.toString());
                    if (j.optJSONArray("states") != null) settings().edit().putString("states_json", j.toString()).apply();
                }
            } catch (Exception ignored) {
            } finally {
                if (c != null) c.disconnect();
            }
        }).start();
    }

    private Spinner stateSpinner(String[] items, String current) {
        Spinner sp = new Spinner(this);
        sp.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, items));
        for (int i = 0; i < items.length; i++) if (items[i].equals(current)) sp.setSelection(i);
        GradientDrawable sbg = new GradientDrawable();
        sbg.setColor(Color.parseColor("#F5F6FA"));
        sbg.setCornerRadius(dp(10));
        sbg.setStroke(dp(1), Color.parseColor("#D8DAE5"));
        sp.setBackground(sbg);
        sp.setPadding(dp(8), dp(12), dp(8), dp(12));
        return sp;
    }

    private String[] withBlank(String first, String[] items, String last) {
        List<String> l = new ArrayList<>();
        l.add(first);
        for (String x : items) l.add(x);
        if (last != null) l.add(last);
        return l.toArray(new String[0]);
    }

    // Existing state-app users choose their state once (it decides which retailer IDs they can see).
    private void showPickState() {
        unlocked = false;
        inProfile = false;
        LinearLayout box = authHeader(tr("pick_state_sub"));
        String[] items = withBlank(tr("select_state"), dashboardStates(), null);
        Spinner sp = stateSpinner(items, "");
        addField(box, sp);
        tcStatus = authMsg(box);
        Button save = authButton(tr("save"));
        box.addView(save, buttonParams());
        save.setOnClickListener(v -> {
            if (sp.getSelectedItemPosition() == 0) { setStatus(tr("err_state"), true); return; }
            busy(save, tr("saving"));
            callAuth(sessionBody("action", "set-state-once", "state", (String) sp.getSelectedItem()), (ok, res, err) -> {
                busy(save, null);
                if (ok) {
                    saveProfile(res.optJSONObject("profile"));
                    if (webView != null) { detachWebView(); webView.destroy(); webView = null; }
                    openDashboard();
                } else handleSessionError(res, err);
            });
        });
        showScreen(box, null);
    }

    private void showEditProfile() {
        inProfile = true;
        JSONObject p = profile();
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setBackgroundColor(Color.WHITE);
        page.addView(profileHeaderBar(tr("edit_profile"), this::showProfile));
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(22), dp(10), dp(22), dp(28));
        page.addView(box);

        box.addView(fieldLabel(tr("full_name")));
        EditText full = authField(tr("full_name"), TEXT_NAME, 40);
        full.setText(p.optString("fullName", ""));
        addField(box, full);
        box.addView(fieldLabel(tr("email_optional")));
        EditText email = authField("name@example.com", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS, 80);
        email.setText(p.optString("email", ""));
        addField(box, email);
        String cur = p.optString("state", "");
        Spinner state = null;
        if (STATE_APP) {
            // Locked: only an admin can change a state user's state.
            box.addView(fieldLabel(tr("your_state")));
            TextView st = infoLine(cur.isEmpty() ? "—" : cur + "   🔒", 16, "#1A1A2E", true);
            st.setPadding(dp(6), dp(4), 0, dp(4));
            box.addView(st);
            box.addView(infoLine(tr("state_locked_note"), 12, "#7A7F99", false));
        } else {
            box.addView(fieldLabel(tr("state_optional")));
            state = stateSpinner(withBlank("", dashboardStates(), "PAN India / HO"), cur);
            addField(box, state);
        }
        final Spinner stateSel = state;
        box.addView(fieldLabel(tr("designation_optional")));
        EditText desig = authField(tr("designation_optional"), TEXT_NAME, 50);
        desig.setText(p.optString("designation", ""));
        addField(box, desig);

        TextView ro = new TextView(this);
        ro.setText("@" + sessionUser() + "  ·  " + p.optString("phone", "") + "\n" + tr("readonly_note"));
        ro.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        ro.setTextColor(Color.parseColor("#7A7F99"));
        ro.setPadding(dp(4), dp(6), 0, dp(6));
        box.addView(ro);
        tcStatus = authMsg(box);
        Button save = authButton(tr("save"));
        box.addView(save, buttonParams());
        save.setOnClickListener(v -> {
            hideKeyboard(desig);
            busy(save, tr("saving"));
            JSONObject prof = obj("fullName", full.getText().toString().trim(), "email", email.getText().toString().trim(),
                    "state", stateSel == null ? cur : (String) stateSel.getSelectedItem(), "designation", desig.getText().toString().trim());
            callAuth(sessionBody("action", "update-profile", "profile", prof), (ok, res, err) -> {
                busy(save, null);
                if (ok) {
                    saveProfile(res.optJSONObject("profile"));
                    Toast.makeText(this, tr("saved"), Toast.LENGTH_SHORT).show();
                    showProfile();
                } else {
                    handleSessionError(res, err);
                }
            });
        });
        showScreen(page, null);
    }

    private void showChangePassword() {
        inProfile = true;
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setBackgroundColor(Color.WHITE);
        page.addView(profileHeaderBar(tr("change_password"), this::showProfile));
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(22), dp(10), dp(22), dp(28));
        page.addView(box);
        EditText curp = authField(tr("current_password"), TEXT_PASSWORD, 64);
        EditText np = authField(tr("new_password"), TEXT_PASSWORD, 64);
        EditText np2 = authField(tr("confirm_new_password"), TEXT_PASSWORD, 64);
        addField(box, curp);
        addField(box, np);
        addField(box, np2);
        box.addView(showPasswordBox(curp, np, np2));
        tcStatus = authMsg(box);
        Button save = authButton(tr("change_password"));
        box.addView(save, buttonParams());
        save.setOnClickListener(v -> {
            String a = np.getText().toString();
            if (a.length() < 6) { setStatus(tr("err_pw_short"), true); return; }
            if (!a.equals(np2.getText().toString())) { setStatus(tr("err_pw_match"), true); return; }
            hideKeyboard(np2);
            busy(save, tr("saving"));
            callAuth(sessionBody("action", "change-password", "currentPassword", curp.getText().toString(), "newPassword", a),
                    (ok, res, err) -> {
                        busy(save, null);
                        if (ok) {
                            Toast.makeText(this, tr("pw_changed"), Toast.LENGTH_LONG).show();
                            showProfile();
                        } else {
                            handleSessionError(res, err);
                        }
                    });
        });
        showScreen(page, curp);
    }

    private void handleSessionError(JSONObject res, String err) {
        if (STATE_APP && res.optBoolean("needsLink", false)) { showLinkVchat(); return; }
        if (res.optBoolean("loggedOut", false)) {
            clearSession();
            if (res.optBoolean("disabled")) { showLoginScreen(null); setStatus(res.optString("error"), true); } else showLoginScreen(tr("logged_out_elsewhere"));
        } else {
            setStatus(err, true);
        }
    }

    private void photoOptions() {
        if (cachedPhoto() == null) { pickPhoto(); return; }
        new AlertDialog.Builder(this)
                .setTitle(tr("profile_photo"))
                .setItems(new String[]{tr("change_photo"), tr("remove_photo")}, (d, which) -> {
                    if (which == 0) pickPhoto();
                    else callAuth(sessionBody("action", "remove-photo"), (ok, res, err) -> {
                        if (ok) {
                            saveProfile(res.optJSONObject("profile"));
                            authPrefs().edit().remove("photo").putLong("photo_version", 0).apply();
                            showProfile();
                        } else {
                            Toast.makeText(this, err, Toast.LENGTH_LONG).show();
                        }
                    });
                })
                .show();
    }

    private void pickPhoto() {
        Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
        pick.setType("image/*");
        pick.addCategory(Intent.CATEGORY_OPENABLE);
        try {
            startActivityForResult(Intent.createChooser(pick, tr("change_photo")), PHOTO_REQUEST);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, tr("photo_failed"), Toast.LENGTH_SHORT).show();
        }
    }

    // Square-crops the chosen image to 320 px JPEG and uploads it.
    private void uploadPhoto(Uri uri) {
        Toast.makeText(this, tr("uploading_photo"), Toast.LENGTH_SHORT).show();
        new Thread(() -> {
            String b64 = null;
            try {
                BitmapFactory.Options bounds = new BitmapFactory.Options();
                bounds.inJustDecodeBounds = true;
                try (InputStream in = getContentResolver().openInputStream(uri)) { BitmapFactory.decodeStream(in, null, bounds); }
                int sample = 1;
                while (Math.min(bounds.outWidth, bounds.outHeight) / (sample * 2) >= 320) sample *= 2;
                BitmapFactory.Options o = new BitmapFactory.Options();
                o.inSampleSize = sample;
                Bitmap src;
                try (InputStream in = getContentResolver().openInputStream(uri)) { src = BitmapFactory.decodeStream(in, null, o); }
                if (src != null) {
                    src = rotateIfNeeded(uri, src);
                    int s = Math.min(src.getWidth(), src.getHeight());
                    Bitmap sq = Bitmap.createBitmap(src, (src.getWidth() - s) / 2, (src.getHeight() - s) / 2, s, s);
                    Bitmap out = Bitmap.createScaledBitmap(sq, 320, 320, true);
                    ByteArrayOutputStream bos = new ByteArrayOutputStream();
                    out.compress(Bitmap.CompressFormat.JPEG, 82, bos);
                    b64 = Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP);
                }
            } catch (Throwable ignored) { }
            final String data = b64;
            ui.post(() -> {
                if (data == null) { Toast.makeText(this, tr("photo_failed"), Toast.LENGTH_LONG).show(); return; }
                callAuth(sessionBody("action", "upload-photo", "photo", data), (ok, res, err) -> {
                    if (ok) {
                        JSONObject p = res.optJSONObject("profile");
                        saveProfile(p);
                        authPrefs().edit().putString("photo", data)
                                .putLong("photo_version", p == null ? 0 : p.optLong("photoVersion", 0)).apply();
                        Toast.makeText(this, tr("photo_updated"), Toast.LENGTH_SHORT).show();
                        showProfile();
                    } else if (res.optBoolean("loggedOut", false)) {
                        clearSession();
                        if (res.optBoolean("disabled")) { showLoginScreen(null); setStatus(res.optString("error"), true); } else showLoginScreen(tr("logged_out_elsewhere"));
                    } else {
                        Toast.makeText(this, err, Toast.LENGTH_LONG).show();
                    }
                });
            });
        }).start();
    }

    private Bitmap rotateIfNeeded(Uri uri, Bitmap b) {
        try (InputStream in = getContentResolver().openInputStream(uri)) {
            ExifInterface exif = new ExifInterface(in);
            int o = exif.getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL);
            int deg = o == ExifInterface.ORIENTATION_ROTATE_90 ? 90 : o == ExifInterface.ORIENTATION_ROTATE_180 ? 180
                    : o == ExifInterface.ORIENTATION_ROTATE_270 ? 270 : 0;
            if (deg == 0) return b;
            Matrix m = new Matrix();
            m.postRotate(deg);
            return Bitmap.createBitmap(b, 0, 0, b.getWidth(), b.getHeight(), m, true);
        } catch (Throwable e) {
            return b;
        }
    }

    private void confirmLogout() {
        new AlertDialog.Builder(this)
                .setTitle(tr("logout"))
                .setMessage(tr("logout_confirm"))
                .setPositiveButton(tr("logout"), (d, w) -> {
                    callAuth(sessionBody("action", "logout"), (ok, res, err) -> { });
                    clearSession();
                    if (webView != null) webView.clearHistory();
                    showLoginScreen(null);
                })
                .setNegativeButton(tr("cancel"), null)
                .show();
    }

    private void confirmDelete() {
        EditText pw = authField(tr("password"), TEXT_PASSWORD, 64);
        FrameLayout wrap = new FrameLayout(this);
        wrap.setPadding(dp(20), dp(8), dp(20), 0);
        wrap.addView(pw);
        new AlertDialog.Builder(this)
                .setTitle(tr("delete_account"))
                .setMessage(tr("delete_confirm"))
                .setView(wrap)
                .setPositiveButton(tr("delete"), (d, w) ->
                        callAuth(sessionBody("action", "delete-account", "password", pw.getText().toString()), (ok, res, err) -> {
                            if (ok) {
                                clearSession();
                                authPrefs().edit().remove("last_username").apply();
                                showLoginScreen(tr("account_deleted"));
                            } else {
                                Toast.makeText(this, err, Toast.LENGTH_LONG).show();
                            }
                        }))
                .setNegativeButton(tr("cancel"), null)
                .show();
    }

    private void setupWebView() {
        webView = new WebView(this);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setSupportZoom(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri.getScheme();
                if (("https".equals(scheme) || "http".equals(scheme))) {
                    String host = uri.getHost();
                    if (host != null && host.endsWith(APP_HOST)) {
                        return false; // stay inside the app
                    }
                }
                openExternally(uri);
                return true;
            }

            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                super.onPageStarted(view, url, favicon);
                if (STATE_APP) view.evaluateJavascript(stateLockScript(), null);
                view.evaluateJavascript(DOWNLOAD_HOOK_JS, null);
            }

            @Override
            public void onPageCommitVisible(WebView view, String url) {
                super.onPageCommitVisible(view, url);
                if (STATE_APP) view.evaluateJavascript(stateLockScript(), null);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (STATE_APP) view.evaluateJavascript(stateLockScript(), null);
                view.evaluateJavascript(DOWNLOAD_HOOK_JS, null);
                view.evaluateJavascript(custLoaderJs(), null);
            }

            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                // The page used too much memory and Android stopped it: rebuild the view and reload.
                if (webView == view) {
                    detachWebView();
                    webView.destroy();
                    webView = null;
                    if (unlocked) openDashboard();
                }
                return true;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
                    String html = "<html><body style='font-family:sans-serif;text-align:center;padding-top:40%;color:#333'>"
                            + "<h2>No internet connection</h2><p>Please check your connection and try again.</p>"
                            + "<button style='background:#4F5BFA;color:#fff;border:0;border-radius:8px;padding:12px 28px;font-size:16px' "
                            + "onclick=\"location.href='" + START_URL + "'\">Retry</button></body></html>";
                    view.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
                }
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int progress) {
                pageLoading = progress < 100;
                if (loadBar != null) {
                    loadBar.setProgress(progress);
                    loadBar.setVisibility(pageLoading ? View.VISIBLE : View.GONE);
                }
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                String cur = view.getUrl() == null ? "" : view.getUrl();
                if (cur.contains("#tool-") || cur.contains("#smart-tools")) {   // smart tools: photo audit, beat list, reconciliation, Excel insight
                    if (filePathCallback != null) filePathCallback.onReceiveValue(null);
                    filePathCallback = callback;
                    boolean image = false;
                    chooserVideo = false; for (String t : params.getAcceptTypes()) if (t != null && t.startsWith("video")) chooserVideo = true;
                    for (String t : params.getAcceptTypes()) if (t != null && t.startsWith("image")) image = true;
                    if (image && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                        pendingImageChooser = true;
                        requestPermissions(new String[]{Manifest.permission.CAMERA}, CAM_PERM_REQUEST);
                        return true;
                    }
                    return launchFileChooser(image);
                }
                if (STATE_APP) { // no imports in the state app
                    callback.onReceiveValue(null);
                    Toast.makeText(MainActivity.this, "Import is not available in this app", Toast.LENGTH_SHORT).show();
                    return true;
                }
                if (filePathCallback != null) filePathCallback.onReceiveValue(null);
                filePathCallback = callback;
                // The page asks for ".xlsx" etc. — Android's picker only understands MIME types,
                // so open the picker for all files and let the page validate the choice.
                Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
                pick.addCategory(Intent.CATEGORY_OPENABLE);
                pick.setType("*/*");
                if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                    pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                }
                try {
                    startActivityForResult(Intent.createChooser(pick, "Choose file"), FILE_CHOOSER_REQUEST);
                } catch (ActivityNotFoundException e) {
                    filePathCallback = null;
                    return false;
                }
                return true;
            }
        });

        // Bridge that receives files created inside the page (blob:/data: downloads) and saves them
        // (state app: only the own-state Active retailers Excel export gets through, checked in the page)
        webView.addJavascriptInterface(new DownloadBridge(), "AndroidDL");
        webView.addJavascriptInterface(new AIBridge(), "BIAI");
        webView.addJavascriptInterface(new SpeechBridge(), "BISpeech");
        webView.addJavascriptInterface(new AgentBridge(this, webView), "BIAgent");   // 🤖 BI Agent device actions
        if (!STATE_APP) webView.addJavascriptInterface(new AutoBridge(this), "BIAuto");   // 📨 AI Auto Reply
        webView.addJavascriptInterface(new TtsBridge(), "BITTS");
        webView.addJavascriptInterface(new SmsBridge(webView), "BISms");

        webView.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> {
            if (STATE_APP) {
                if (url.startsWith("blob:") || url.startsWith("data:")) {
                    String name = URLUtil.guessFileName(url, contentDisposition, mimeType);
                    webView.evaluateJavascript("window.__biCanExport && window.__biCanExport() && window.__bidlSend && window.__bidlSend("
                            + JSONObject.quote(url) + "," + JSONObject.quote(name) + ")", null);
                } else {
                    Toast.makeText(this, "Download is not available in this app", Toast.LENGTH_SHORT).show();
                }
                return;
            }
            if (url.startsWith("blob:") || url.startsWith("data:")) {
                String name = URLUtil.guessFileName(url, contentDisposition, mimeType);
                webView.evaluateJavascript("window.__bidlSend && window.__bidlSend("
                        + JSONObject.quote(url) + "," + JSONObject.quote(name) + ")", null);
                return;
            }
            try {
                String name = URLUtil.guessFileName(url, contentDisposition, mimeType);
                DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
                req.setMimeType(mimeType);
                req.addRequestHeader("cookie", CookieManager.getInstance().getCookie(url));
                req.addRequestHeader("User-Agent", userAgent);
                req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
                ((DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE)).enqueue(req);
                Toast.makeText(this, "Downloading " + name, Toast.LENGTH_SHORT).show();
            } catch (Exception e) {
                openExternally(Uri.parse(url));
            }
        });

        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);

        // State app: hide import/export/admin items before the page draws (not after it finishes loading).
        if (STATE_APP) {
            try {
                if (androidx.webkit.WebViewFeature.isFeatureSupported(androidx.webkit.WebViewFeature.DOCUMENT_START_SCRIPT)) {
                    lockedState = profile().optString("state", "");
                    androidx.webkit.WebViewCompat.addDocumentStartJavaScript(webView, stateLockScript(),
                            java.util.Collections.singleton("https://" + APP_HOST));
                }
            } catch (Throwable ignored) { }
        }

        webView.loadUrl(START_URL);
    }

    private void openExternally(Uri uri) {
        try {
            if ("intent".equals(uri.getScheme())) {   // payment pages (Razorpay) open the chosen UPI app with an intent:// link
                Intent it = Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME);
                it.addCategory(Intent.CATEGORY_BROWSABLE); it.setComponent(null); it.setSelector(null);
                try { startActivity(it); } catch (ActivityNotFoundException e2) {
                    String fb = it.getStringExtra("browser_fallback_url");
                    if (fb != null) startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(fb))); else Toast.makeText(this, "Install a UPI app to pay", Toast.LENGTH_SHORT).show();
                }
                return;
            }
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "No app found to open this link", Toast.LENGTH_SHORT).show();
        } catch (java.net.URISyntaxException e) {
            Toast.makeText(this, "Couldn't open this link", Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == ATTACH_REQUEST) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) uploadAttachment(data.getData());
            return;
        }
        if (requestCode == PHOTO_REQUEST) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) uploadPhoto(data.getData());
            return;
        }
        if (requestCode == FILE_CHOOSER_REQUEST && filePathCallback != null) {
            Uri[] result = null;
            if (resultCode == RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    int n = data.getClipData().getItemCount();
                    result = new Uri[n];
                    for (int i = 0; i < n; i++) result[i] = data.getClipData().getItemAt(i).getUri();
                } else if (data.getData() != null) {
                    result = new Uri[]{data.getData()};
                }
            }
            if (result == null && resultCode == RESULT_OK && cameraPhotoUri != null) result = new Uri[]{cameraPhotoUri};
            cameraPhotoUri = null;
            filePathCallback.onReceiveValue(result);
            filePathCallback = null;
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    // Catches downloads the page creates itself (<a download href="blob:..."> and data: links),
    // reads the file contents and hands them to AndroidDL.save(). Revokes are delayed so the
    // page's own cleanup can't delete the file before it has been read.
    private static final String DOWNLOAD_HOOK_JS =
            "(function(){if(window.__bidl)return;window.__bidl=1;" +
            "var rv=URL.revokeObjectURL.bind(URL);URL.revokeObjectURL=function(u){setTimeout(function(){rv(u)},120000)};" +
            "window.__bidlSend=function(href,name){fetch(href).then(function(r){return r.blob()}).then(function(b){" +
            "var fr=new FileReader();fr.onloadend=function(){var s=String(fr.result);var i=s.indexOf(',');" +
            "AndroidDL.save(s.substring(i+1),name||'download',b.type||'')};fr.onerror=function(){AndroidDL.fail('read')};" +
            "fr.readAsDataURL(b)})['catch'](function(e){AndroidDL.fail(String(e))})};" +
            "function grab(a){var h=a.href||'';if(a.hasAttribute('download')&&(h.indexOf('blob:')===0||h.indexOf('data:')===0)){" +
            "if(window.__biStateApp&&!(window.__biCanExport&&window.__biCanExport()))return true;" +
            "window.__bidlSend(h,a.getAttribute('download')||a.download||'');return true}return false}" +
            "document.addEventListener('click',function(e){var t=e.target;var a=t&&t.closest?t.closest('a'):null;" +
            "if(a&&grab(a)){e.preventDefault();e.stopImmediatePropagation()}},true);" +
            "var oc=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){" +
            "if(!this.isConnected&&grab(this))return;return oc.apply(this,arguments)};" +
            "})();";

    // State app only: hides admin tools (import, edit leaders, export & share), the Active
    // retailers tab and every link to retailer IDs, and sends any retailers page back to overview.
    // State app only. window.BI_STATE (the user's state) is set before this runs.
    // - hides admin tools (import, edit leaders, export & share, PNG saves) everywhere
    // - Active retailers (IDs) and their Excel export: own state only; other states are switched to own
    // - without a state: all retailer IDs and Excel stay hidden
    private static final String STATE_LOCK_JS =
            "(function(){if(window.__bist)return;window.__bist=1;window.__biStateApp=1;var own=window.BI_STATE||'';" +
            "var retSel='[data-t=\"ret\"],[data-t=\"retv\"],[data-go=\"ret\"],[data-go=\"retv\"],a[href*=\"retailers=\"],';" +
            "var css='#data-tools,#unlock-b,#exmenu,#imodal,#umodal,#lmodal,#cmodal,#tmodal,'+(own?'':retSel)+'input[type=file]{display:none!important}';" +
            "function addCss(){if(document.getElementById('bist-css'))return;var r=document.head||document.documentElement;if(!r)return;var s=document.createElement('style');s.id='bist-css';s.textContent=css;r.appendChild(s)}" +
            "var bad=new RegExp('(import data|export & share|edit leaders|save updated file|shareable copy|blank template|common all-states|common file|unlock my state|save png'+(own?'':'|active retailers|retailer ids')+')','i');" +
            "var exl=/(excel|export)/i;" +
            "function hashTxt(){try{return decodeURIComponent(location.hash.slice(1))}catch(x){return ''}}" +
            "function retvOn(){var b=document.querySelector('#tabs [data-t=\"retv\"]');return !!(b&&b.getAttribute('aria-selected')==='true')}" +
            "function scopeVal(){var s=document.getElementById('scope-sel');return s&&s.selectedOptions[0]?s.selectedOptions[0].textContent.trim():''}" +
            "function inRet(){return /^retailers=/i.test(hashTxt())||retvOn()}" +
            "window.__biCanExport=function(){if(!own||!inRet())return false;var h=hashTxt();if(/^retailers=/i.test(h))return h.indexOf('retailers='+own+'~')===0;return scopeVal()===own};" +
            "function setScope(){var s=document.getElementById('scope-sel');if(!s)return;var o=[].find.call(s.options,function(x){return x.textContent.trim()===own});if(o&&s.value!==o.value){s.value=o.value;s.dispatchEvent(new Event('change',{bubbles:true}))}}" +
            "function enforce(){if(!own)return;var h=hashTxt(),m=/^retailers=([^~]*)~?(.*)$/i.exec(h);" +
            "if(m&&m[1]!==own){location.replace('#retailers='+encodeURIComponent(own)+'~'+(m[2]||'all'));return}" +
            "if(retvOn()&&scopeVal()!==own)setScope()}" +
            "function check(e){if(e.__bis===1)return;var t=(e.textContent||'')+' '+(e.title||'');" +
            "if(bad.test(t)){e.style.setProperty('display','none','important');e.__bis=1;return}" +
            "if(exl.test(t)){if(window.__biCanExport()){if(e.__bis===2){e.style.removeProperty('display');e.__bis=0}}else{e.style.setProperty('display','none','important');e.__bis=2}}}" +
            "function scan(root){if(!root||root.nodeType!==1)return;if(root.matches('button,a'))check(root);var els=root.querySelectorAll('button,a');for(var i=0;i<els.length;i++)check(els[i])}" +
            "var pend=[],full=1;function scrub(){addCss();enforce();if(full){full=0;pend=[];scan(document.documentElement);return}var p=pend;pend=[];" +
            "for(var i=0;i<p.length;i++){var n=p[i];if(n.isConnected)scan(n)}}" +
            "function guard(){var h=hashTxt();if(!own&&/^(retailers|retv|ret)\\b/i.test(h)){location.hash=''}full=1;tick()}" +
            "var q=0;function tick(){if(q)return;q=1;setTimeout(function(){q=0;scrub()},80)}" +
            "addCss();tick();document.addEventListener('DOMContentLoaded',function(){full=1;tick()});" +
            "new MutationObserver(function(ms){for(var i=0;i<ms.length;i++){var m=ms[i],t=m.target;" +
            "if(t.nodeType===1){var b=t.closest&&t.closest('button,a');if(b)pend.push(b);if(t.id==='tabs'||t.closest&&t.closest('#tabs'))full=1}" +
            "for(var j=0;j<m.addedNodes.length;j++){if(m.addedNodes[j].nodeType===1)pend.push(m.addedNodes[j])}}" +
            "if(pend.length>400){pend=[];full=1}tick()}).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-selected']});" +
            "window.addEventListener('hashchange',guard);" +
            "document.addEventListener('change',function(e){if(e.target&&e.target.id==='scope-sel'){full=1;tick()}},true);" +
            "document.addEventListener('click',function(e){var a=e.target&&e.target.closest?e.target.closest('a[href*=\"retailers=\"],[data-t=\"ret\"],[data-t=\"retv\"],[data-go=\"ret\"],[data-go=\"retv\"]'):null;if(!a)return;" +
            "if(!own){e.preventDefault();e.stopImmediatePropagation();return}" +
            "var href=a.getAttribute('href')||'';if(href.indexOf('retailers=')>=0){var h2='';try{h2=decodeURIComponent(href.split('#')[1]||'')}catch(x){}" +
            "if(h2.indexOf('retailers='+own+'~')!==0){e.preventDefault();e.stopImmediatePropagation();location.hash='retailers='+encodeURIComponent(own)+'~all'}}},true);" +
            "})();";

    // State-lock script with the signed-in user's state.
    private String stateLockScript() {
        String st = profile().optString("state", "");
        return "window.BI_STATE=" + JSONObject.quote(st) + ";" + STATE_LOCK_JS;
    }

    // Loads the BI Assistant (search + chatbot) from the dashboard site. A daily version keeps it fresh.
    private static final String ASSIST_LOADER_JS =
            "(function(){var need=2.0;if(window.BIAssist&&parseFloat(window.BIAssist.version||'0')>=need)return;" +
            "if(window.BIAssist){try{delete window.BIAssist}catch(e){window.BIAssist=undefined}var o=document.getElementById('bia-loader');if(o)o.remove()}" +
            "if(document.getElementById('bia-loader'))return;" +
            "window.BI_APP='" + (BuildConfig.STATE_APP ? "state" : "admin") + "';" +
            "var s=document.createElement('script');s.id='bia-loader';" +
            "s.src='/assistant.js?v='+Date.now();" +
            "(document.head||document.documentElement).appendChild(s);})();";

    private static String mimeFor(String name, String given) {
        if (given != null && !given.isEmpty() && !given.equals("application/octet-stream")) return given;
        String ext = name.contains(".") ? name.substring(name.lastIndexOf('.') + 1).toLowerCase() : "";
        switch (ext) {
            case "xlsx": return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
            case "xls": return "application/vnd.ms-excel";
            case "csv": return "text/csv";
            case "zip": return "application/zip";
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "pdf": return "application/pdf";
            case "html": case "htm": return "text/html";
            case "json": return "application/json";
            case "txt": return "text/plain";
            default: return "application/octet-stream";
        }
    }

    // Lets the assistant in the page ask the free AI through the accounts service (the session stays in the app).
    // ---------- Voice notes: Android speech recognition for the dashboard (the in-app browser has none of its own).
    // A small script in the page (added when the dashboard is published) turns this into window.webkitSpeechRecognition.
    private SpeechRecognizer speech;
    private String[] pendingSpeech;
    private void speechJs(String type, String a) {
        final String js = "window.__bisp&&window.__bisp(" + JSONObject.quote(type) + "," + JSONObject.quote(a == null ? "" : a) + ")";
        ui.post(() -> { if (webView != null) webView.evaluateJavascript(js, null); if (surveyWeb != null) surveyWeb.evaluateJavascript(js, null); });
    }
    // ---- spoken answers (App guide voice assistant): Android text-to-speech, for pages in the app ----
    private android.speech.tts.TextToSpeech tts;
    private boolean ttsReady = false;
    private String[] pendingTts;
    private void ttsJs(String type, String a) {
        final String js = "window.__bitts&&window.__bitts(" + JSONObject.quote(type) + "," + JSONObject.quote(a == null ? "" : a) + ")";
        ui.post(() -> { if (surveyWeb != null) surveyWeb.evaluateJavascript(js, null); if (webView != null) webView.evaluateJavascript(js, null); });
    }
    // utterances whose id starts with "x" belong to the video export (synthesizeToFile) and are not sent to the page
    private final java.util.concurrent.ConcurrentHashMap<String, java.util.concurrent.CountDownLatch> xWait = new java.util.concurrent.ConcurrentHashMap<>();
    private final java.util.concurrent.ConcurrentHashMap<String, Boolean> xFail = new java.util.concurrent.ConcurrentHashMap<>();
    private android.speech.tts.UtteranceProgressListener ttsListener() {
        return new android.speech.tts.UtteranceProgressListener() {
            @Override public void onStart(String id) { if (id != null && id.startsWith("x")) return; ttsJs("start", id); }
            @Override public void onDone(String id) { java.util.concurrent.CountDownLatch l = id == null ? null : xWait.remove(id); if (l != null) { l.countDown(); return; } ttsJs("end", id); }
            @Override public void onError(String id) { java.util.concurrent.CountDownLatch l = id == null ? null : xWait.remove(id); if (l != null) { xFail.put(id, true); l.countDown(); return; } ttsJs("error", id); }
        };
    }
    private volatile boolean xBusy = false;
    private void xJs(String type, String a) {
        final String js = "window.__bivx&&window.__bivx(" + JSONObject.quote(type) + "," + JSONObject.quote(a == null ? "" : a) + ")";
        ui.post(() -> { if (surveyWeb != null) surveyWeb.evaluateJavascript(js, null); if (webView != null) webView.evaluateJavascript(js, null); });
    }
    /** Narrated video export: phone voice reads every timeline line (synthesizeToFile), lines are placed at their times,
     *  encoded to AAC and muxed with the video track of the manual → saved to Downloads. timeline = [[start, end, text], …] */
    private void exportVoiceVideo(String url, String lang, String timeline, String outName) {
        java.io.File work = new java.io.File(getCacheDir(), "vx"); java.io.File mp4 = new java.io.File(work, "in.mp4"), out = new java.io.File(work, "out.mp4");
        try {
            work.mkdirs(); for (java.io.File f : work.listFiles()) f.delete();
            org.json.JSONArray T = new org.json.JSONArray(timeline);
            xJs("prog", "Downloading the video…|0");
            java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(url).openConnection(); c.setConnectTimeout(15000); c.setReadTimeout(30000);
            if (c.getResponseCode() != 200) throw new Exception("video download " + c.getResponseCode());
            long total = c.getContentLength(), got = 0; byte[] bb = new byte[65536]; int n; long lastP = 0;
            try (java.io.InputStream in = c.getInputStream(); java.io.FileOutputStream fo = new java.io.FileOutputStream(mp4)) {
                while ((n = in.read(bb)) > 0) { fo.write(bb, 0, n); got += n; if (total > 0 && System.currentTimeMillis() - lastP > 700) { lastP = System.currentTimeMillis(); xJs("prog", "Downloading the video…|" + (got * 20 / total)); } }
            }
            // TTS ready?
            if (tts == null || !ttsReady) {
                java.util.concurrent.CountDownLatch ready = new java.util.concurrent.CountDownLatch(1);
                ui.post(() -> { if (tts == null) tts = new android.speech.tts.TextToSpeech(this, st -> { ttsReady = st == android.speech.tts.TextToSpeech.SUCCESS; if (ttsReady) tts.setOnUtteranceProgressListener(ttsListener()); ready.countDown(); }); else ready.countDown(); });
                ready.await(15, java.util.concurrent.TimeUnit.SECONDS);
                if (!ttsReady) throw new Exception("text-to-speech is not available on this phone");
            }
            java.util.Locale loc = java.util.Locale.forLanguageTag("zh".equals(lang) ? "zh-CN" : "en-IN");
            int lr = tts.setLanguage(loc);
            if (lr == android.speech.tts.TextToSpeech.LANG_MISSING_DATA || lr == android.speech.tts.TextToSpeech.LANG_NOT_SUPPORTED) {
                if ("zh".equals(lang)) throw new Exception("NOLANG"); tts.setLanguage(java.util.Locale.US);
            }
            // video duration
            android.media.MediaExtractor ex = new android.media.MediaExtractor(); ex.setDataSource(mp4.getAbsolutePath());
            int vTrack = -1; android.media.MediaFormat vFmt = null;
            for (int k = 0; k < ex.getTrackCount(); k++) { android.media.MediaFormat f = ex.getTrackFormat(k); if (f.getString(android.media.MediaFormat.KEY_MIME).startsWith("video/")) { vTrack = k; vFmt = f; break; } }
            if (vTrack < 0) throw new Exception("no video track");
            long durUs = vFmt.getLong(android.media.MediaFormat.KEY_DURATION);
            // synthesize every line, fit it into its slot
            int SR = 0; short[] mix = null;
            for (int k = 0; k < T.length(); k++) {
                org.json.JSONArray row = T.getJSONArray(k); double t0 = row.getDouble(0), t1 = row.getDouble(1); String text = row.getString(2).replaceAll("[\\x{1F300}-\\x{1FAFF}\\x{2600}-\\x{27BF}\\x{FE0F}]", "");
                double slot = Math.max(0.8, t1 - t0 - 0.35); float rate = 1f; short[] pcm = null; int sr = 0;
                for (int tries = 0; tries < 3; tries++) {
                    java.io.File wf = new java.io.File(work, "l" + k + ".wav"); String id = "x" + k + "_" + tries;
                    java.util.concurrent.CountDownLatch l = new java.util.concurrent.CountDownLatch(1); xWait.put(id, l);
                    tts.setSpeechRate(rate);
                    android.os.Bundle pb = new android.os.Bundle();
                    int rc = tts.synthesizeToFile(text, pb, wf, id);
                    if (rc != android.speech.tts.TextToSpeech.SUCCESS) { xWait.remove(id); break; }
                    l.await(60, java.util.concurrent.TimeUnit.SECONDS);
                    if (xFail.remove(id) != null || !wf.exists()) break;
                    int[] srOut = new int[1]; pcm = readWav(wf, srOut); sr = srOut[0];
                    if (pcm == null || sr <= 0) break;
                    double len = pcm.length / (double) sr;
                    if (len <= slot || rate >= 1.6f) break;
                    rate = (float) Math.min(1.6, rate * len / slot * 1.04);
                }
                if (pcm == null) continue;
                if (SR == 0) { SR = sr; mix = new short[(int) ((durUs / 1e6 + 1) * SR)]; }
                if (sr != SR) pcm = resample(pcm, sr, SR);
                int at = (int) ((t0 + 0.15) * SR), maxEnd = Math.min(mix.length, (int) ((t1 - 0.05) * SR));
                for (int j = 0; j < pcm.length && at + j < maxEnd; j++) {
                    int left = maxEnd - (at + j); float g = left < SR / 30 ? left / (SR / 30f) : 1f;
                    mix[at + j] = (short) Math.max(-32768, Math.min(32767, mix[at + j] + pcm[j] * g));
                }
                xJs("prog", ("zh".equals(lang) ? "正在生成语音… " : "Making the voice… ") + (k + 1) + "/" + T.length() + "|" + (20 + (k + 1) * 60 / T.length()));
            }
            if (mix == null) throw new Exception("no voice was produced");
            // AAC encode
            xJs("prog", ("zh".equals(lang) ? "正在合成视频…" : "Putting voice and video together…") + "|82");
            android.media.MediaFormat aIn = android.media.MediaFormat.createAudioFormat("audio/mp4a-latm", SR, 1);
            aIn.setInteger(android.media.MediaFormat.KEY_AAC_PROFILE, android.media.MediaCodecInfo.CodecProfileLevel.AACObjectLC);
            aIn.setInteger(android.media.MediaFormat.KEY_BIT_RATE, 96000); aIn.setInteger(android.media.MediaFormat.KEY_MAX_INPUT_SIZE, 16384);
            android.media.MediaCodec enc = android.media.MediaCodec.createEncoderByType("audio/mp4a-latm");
            enc.configure(aIn, null, null, android.media.MediaCodec.CONFIGURE_FLAG_ENCODE); enc.start();
            java.util.ArrayList<byte[]> aData = new java.util.ArrayList<>(); java.util.ArrayList<long[]> aInfo = new java.util.ArrayList<>(); android.media.MediaFormat aOut = null;
            int pos = 0; boolean inDone = false, outDone = false; android.media.MediaCodec.BufferInfo bi = new android.media.MediaCodec.BufferInfo();
            while (!outDone) {
                if (!inDone) {
                    int ii = enc.dequeueInputBuffer(10000);
                    if (ii >= 0) {
                        java.nio.ByteBuffer ib = enc.getInputBuffer(ii); ib.clear();
                        int cnt = Math.min(ib.remaining() / 2, Math.min(4096, mix.length - pos));
                        long pts = pos * 1000000L / SR;
                        if (cnt <= 0) { enc.queueInputBuffer(ii, 0, 0, pts, android.media.MediaCodec.BUFFER_FLAG_END_OF_STREAM); inDone = true; }
                        else { ib.order(java.nio.ByteOrder.LITTLE_ENDIAN); for (int j = 0; j < cnt; j++) ib.putShort(mix[pos + j]); enc.queueInputBuffer(ii, 0, cnt * 2, pts, 0); pos += cnt; }
                    }
                }
                int oi = enc.dequeueOutputBuffer(bi, 10000);
                if (oi == android.media.MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) aOut = enc.getOutputFormat();
                else if (oi >= 0) {
                    if ((bi.flags & android.media.MediaCodec.BUFFER_FLAG_CODEC_CONFIG) == 0 && bi.size > 0) {
                        java.nio.ByteBuffer ob = enc.getOutputBuffer(oi); byte[] d = new byte[bi.size]; ob.position(bi.offset); ob.get(d);
                        aData.add(d); aInfo.add(new long[]{bi.presentationTimeUs, bi.flags});
                    }
                    if ((bi.flags & android.media.MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) outDone = true;
                    enc.releaseOutputBuffer(oi, false);
                }
            }
            enc.stop(); enc.release();
            if (aOut == null) throw new Exception("audio encoder gave no format");
            // mux: copy the video track + the new voice track
            android.media.MediaMuxer mux = new android.media.MediaMuxer(out.getAbsolutePath(), android.media.MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
            int mv = mux.addTrack(vFmt), ma = mux.addTrack(aOut); mux.start();
            ex.selectTrack(vTrack); java.nio.ByteBuffer vb = java.nio.ByteBuffer.allocate(4 * 1024 * 1024); android.media.MediaCodec.BufferInfo vi = new android.media.MediaCodec.BufferInfo();
            int ai = 0;
            while (true) {
                int sz = ex.readSampleData(vb, 0); if (sz < 0) break;
                vi.offset = 0; vi.size = sz; vi.presentationTimeUs = ex.getSampleTime(); vi.flags = (ex.getSampleFlags() & android.media.MediaExtractor.SAMPLE_FLAG_SYNC) != 0 ? android.media.MediaCodec.BUFFER_FLAG_KEY_FRAME : 0;
                while (ai < aData.size() && aInfo.get(ai)[0] <= vi.presentationTimeUs) { android.media.MediaCodec.BufferInfo ab = new android.media.MediaCodec.BufferInfo(); byte[] d = aData.get(ai); ab.set(0, d.length, aInfo.get(ai)[0], 0); mux.writeSampleData(ma, java.nio.ByteBuffer.wrap(d), ab); ai++; }
                mux.writeSampleData(mv, vb, vi); ex.advance();
            }
            for (; ai < aData.size(); ai++) { android.media.MediaCodec.BufferInfo ab = new android.media.MediaCodec.BufferInfo(); byte[] d = aData.get(ai); ab.set(0, d.length, aInfo.get(ai)[0], 0); mux.writeSampleData(ma, java.nio.ByteBuffer.wrap(d), ab); }
            mux.stop(); mux.release(); ex.release();
            xJs("prog", ("zh".equals(lang) ? "正在保存到下载…" : "Saving to Downloads…") + "|96");
            String name = (outName == null || outName.trim().isEmpty() ? "vivo_BI_manual_voice.mp4" : outName.replaceAll("[\\\\/:*?\"<>|]", "_"));
            Uri saved = null;
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues cv = new ContentValues(); cv.put(MediaStore.MediaColumns.DISPLAY_NAME, name); cv.put(MediaStore.MediaColumns.MIME_TYPE, "video/mp4"); cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                saved = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                if (saved == null) throw new Exception("could not create the file in Downloads");
                try (OutputStream os = getContentResolver().openOutputStream(saved); java.io.FileInputStream fi = new java.io.FileInputStream(out)) { while ((n = fi.read(bb)) > 0) os.write(bb, 0, n); }
            } else {
                File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS); if (dir != null && !dir.exists()) dir.mkdirs();
                File f = new File(dir, name);
                try (FileOutputStream os = new FileOutputStream(f); java.io.FileInputStream fi = new java.io.FileInputStream(out)) { while ((n = fi.read(bb)) > 0) os.write(bb, 0, n); }
            }
            final Uri uri = saved; final String fname = name;
            runOnUiThread(() -> afterSave(uri, fname, "video/mp4"));
            xJs("done", name);
        } catch (Throwable e) {
            String m = String.valueOf(e.getMessage());
            xJs("error", "NOLANG".equals(m) ? "nolang" : m);
        } finally {
            try { tts.setSpeechRate(1f); } catch (Throwable ignored) { }
            try { mp4.delete(); out.delete(); java.io.File[] L = work.listFiles(); if (L != null) for (java.io.File f : L) f.delete(); } catch (Throwable ignored) { }
            xBusy = false;
        }
    }
    private static short[] readWav(java.io.File f, int[] srOut) {
        try {
            byte[] b = new byte[(int) f.length()]; try (java.io.FileInputStream fi = new java.io.FileInputStream(f)) { int o = 0, r; while (o < b.length && (r = fi.read(b, o, b.length - o)) > 0) o += r; } java.nio.ByteBuffer B = java.nio.ByteBuffer.wrap(b).order(java.nio.ByteOrder.LITTLE_ENDIAN);
            if (b.length < 44 || b[0] != 'R' || b[8] != 'W') return null;
            int p = 12, ch = 1, sr = 0, bits = 16, dataAt = -1, dataLen = 0;
            while (p + 8 <= b.length) {
                String id = new String(b, p, 4, "US-ASCII"); int len = B.getInt(p + 4);
                if (id.equals("fmt ")) { ch = B.getShort(p + 10); sr = B.getInt(p + 12); bits = B.getShort(p + 22); }
                else if (id.equals("data")) { dataAt = p + 8; dataLen = Math.min(len < 0 ? b.length : len, b.length - dataAt); break; }
                p += 8 + len + (len & 1);
            }
            if (dataAt < 0 || bits != 16 || sr <= 0) return null;
            int frames = dataLen / (2 * ch); short[] o = new short[frames];
            for (int i = 0; i < frames; i++) { int s = 0; for (int c = 0; c < ch; c++) s += B.getShort(dataAt + (i * ch + c) * 2); o[i] = (short) (s / ch); }
            srOut[0] = sr; return o;
        } catch (Throwable e) { return null; }
    }
    private static short[] resample(short[] in, int from, int to) {
        int n = (int) ((long) in.length * to / from); short[] o = new short[n];
        for (int i = 0; i < n; i++) { double x = i * (double) from / to; int a = (int) x; double fr = x - a; int b = Math.min(in.length - 1, a + 1); o[i] = (short) (in[Math.min(a, in.length - 1)] * (1 - fr) + in[b] * fr); }
        return o;
    }
    private void ttsSpeak(String text, String lang, float rate) {
        if (tts == null) {
            pendingTts = new String[]{text, lang, String.valueOf(rate)};
            tts = new android.speech.tts.TextToSpeech(this, status -> {
                ttsReady = status == android.speech.tts.TextToSpeech.SUCCESS;
                if (!ttsReady) { ttsJs("error", "unavailable"); return; }
                tts.setOnUtteranceProgressListener(ttsListener());
                String[] p = pendingTts; pendingTts = null;
                if (p != null) ui.post(() -> ttsSpeak(p[0], p[1], Float.parseFloat(p[2])));
            });
            return;
        }
        if (!ttsReady) { pendingTts = new String[]{text, lang, String.valueOf(rate)}; return; }
        try {
            java.util.Locale loc = java.util.Locale.forLanguageTag(lang == null || lang.isEmpty() ? "en-IN" : lang);
            int r = tts.setLanguage(loc);
            if (r == android.speech.tts.TextToSpeech.LANG_MISSING_DATA || r == android.speech.tts.TextToSpeech.LANG_NOT_SUPPORTED) { ttsJs("nolang", lang); tts.setLanguage(java.util.Locale.forLanguageTag("en-IN")); }
            tts.setSpeechRate(rate > 0.3f && rate < 3f ? rate : 1f);
            String s = text == null ? "" : text;
            int max = android.speech.tts.TextToSpeech.getMaxSpeechInputLength() - 10, n = 0;
            for (int i = 0; i < s.length(); i += max) {
                tts.speak(s.substring(i, Math.min(s.length(), i + max)), n == 0 ? android.speech.tts.TextToSpeech.QUEUE_FLUSH : android.speech.tts.TextToSpeech.QUEUE_ADD, null, "u" + (n++));
            }
        } catch (Throwable e) { ttsJs("error", "failed"); }
    }
    private class TtsBridge {
        @JavascriptInterface public String version() { return "1"; }
        @JavascriptInterface public void speak(String text, String lang, float rate) { ui.post(() -> ttsSpeak(text, lang, rate)); }
        @JavascriptInterface public void stop() { ui.post(() -> { try { if (tts != null) tts.stop(); } catch (Throwable ignored) { } ttsJs("end", "stop"); }); }
        /** "2" = this app can export the narrated video manual (exportVideo). */
        @JavascriptInterface public String canExport() { return "2"; }
        @JavascriptInterface public String exportVideo(String url, String lang, String timeline, String name) {
            if (xBusy) return "busy";
            try { Uri u = Uri.parse(url); if (!"https".equals(u.getScheme()) || u.getHost() == null || !u.getPath().startsWith("/media/")) return "bad"; } catch (Throwable e) { return "bad"; }
            xBusy = true;
            new Thread(() -> exportVoiceVideo(url, lang, timeline, name), "vx-export").start();
            return "ok";
        }
    }
    private void startSpeech(String lang, boolean partial) {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            pendingSpeech = new String[]{lang, partial ? "1" : "0"};
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC_PERM_REQUEST);
            return;
        }
        if (!SpeechRecognizer.isRecognitionAvailable(this)) { speechJs("error", "service-not-allowed"); speechJs("end", ""); return; }
        try {
            if (speech == null) {
                speech = SpeechRecognizer.createSpeechRecognizer(this);
                speech.setRecognitionListener(new RecognitionListener() {
                    @Override public void onReadyForSpeech(Bundle b) { speechJs("start", ""); }
                    @Override public void onBeginningOfSpeech() { }
                    @Override public void onRmsChanged(float v) { }
                    @Override public void onBufferReceived(byte[] bytes) { }
                    @Override public void onEndOfSpeech() { }
                    @Override public void onEvent(int i, Bundle b) { }
                    @Override public void onPartialResults(Bundle b) {
                        java.util.ArrayList<String> r = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                        if (r != null && !r.isEmpty() && r.get(0) != null && !r.get(0).isEmpty()) speechJs("partial", r.get(0));
                    }
                    @Override public void onResults(Bundle b) {
                        java.util.ArrayList<String> r = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                        if (r != null && !r.isEmpty() && r.get(0) != null && !r.get(0).isEmpty()) speechJs("final", r.get(0));
                        speechJs("end", "");
                    }
                    @Override public void onError(int e) {
                        String code = e == SpeechRecognizer.ERROR_NO_MATCH || e == SpeechRecognizer.ERROR_SPEECH_TIMEOUT ? "no-speech"
                                : e == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "not-allowed"
                                : e == SpeechRecognizer.ERROR_NETWORK || e == SpeechRecognizer.ERROR_NETWORK_TIMEOUT || e == SpeechRecognizer.ERROR_SERVER ? "network"
                                : e == 12 || e == 13 ? "language-not-supported"   // Android 12+: this language isn't available on the phone
                                : e == SpeechRecognizer.ERROR_AUDIO ? "audio-capture" : e == SpeechRecognizer.ERROR_RECOGNIZER_BUSY ? "aborted" : "aborted";
                        speechJs("error", code); speechJs("end", "");
                    }
                });
            }
            Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang == null || lang.isEmpty() ? "en-IN" : lang);
            i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, partial);
            i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            speech.startListening(i);
        } catch (Throwable t) { speechJs("error", "aborted"); speechJs("end", ""); }
    }
    // ---- Shop Khata: bank / UPI payment SMS. Read on this phone only, only when the khata page asks, only after the user allows it.
    //      Only messages from sender IDs (not personal numbers) that look like a bank credit / debit are passed on; OTPs are never read out. ----
    private static final int SMS_PERM_REQUEST = 2105;
    private static final int CONTACT_PERM_REQUEST = 2106;
    private static final java.util.regex.Pattern SMS_MONEY = java.util.regex.Pattern.compile("(?i)(rs\\.?|inr|\u20B9)\\s*[\\d,]+");
    private static final java.util.regex.Pattern SMS_TXN = java.util.regex.Pattern.compile("(?i)\\b(credited|debited|received|deposited|paid|sent|transferred|withdrawn|upi|imps|neft)\\b");
    private static final java.util.regex.Pattern SMS_SKIP = java.util.regex.Pattern.compile("(?i)(\\botp\\b|one[- ]time|verification code|\\bcvv\\b|will be debited|do not share)");
    private static final java.util.regex.Pattern SMS_PERSONAL = java.util.regex.Pattern.compile("^\\+?[0-9 ]{8,}$");
    private WebView pendingSmsWeb;
    private void smsJs(final WebView w, final String json) {
        ui.post(() -> { try { if (w != null) w.evaluateJavascript("window.__biSms&&window.__biSms(" + json.replace((char) 0x2028, ' ').replace((char) 0x2029, ' ') + ")", null); } catch (Throwable ignored) { } });
    }
    /** Only the app's own Shop Khata page may use the SMS bridge. Call on the UI thread. */
    private boolean smsPageOk(WebView w) {
        try {
            String u = w == null ? null : w.getUrl(); if (u == null) return false;
            Uri x = Uri.parse(u);
            return "https".equals(x.getScheme()) && APP_HOST.equals(x.getHost());
        } catch (Throwable t) { return false; }
    }
    private void smsRead(final WebView w, final double sinceMs, final int max) {
        if (!smsPageOk(w)) return;
        if (checkSelfPermission(Manifest.permission.READ_SMS) != PackageManager.PERMISSION_GRANTED) { smsJs(w, "{\"type\":\"perm\",\"ok\":false}"); return; }
        new Thread(() -> {
            org.json.JSONArray out = new org.json.JSONArray();
            long floor = System.currentTimeMillis() - 45L * 86400000L, since = Math.max((long) sinceMs, floor);
            int lim = Math.max(1, Math.min(400, max));
            android.database.Cursor c = null;
            try {
                c = getContentResolver().query(Uri.parse("content://sms/inbox"), new String[]{"_id", "address", "date", "body"}, "date > ?", new String[]{String.valueOf(since)}, "date DESC");
                while (c != null && c.moveToNext() && out.length() < lim) {
                    String addr = c.getString(1), body = c.getString(3);
                    if (body == null || body.length() < 20 || body.length() > 700) continue;
                    if (addr == null || SMS_PERSONAL.matcher(addr.trim()).matches()) continue;
                    if (!SMS_MONEY.matcher(body).find() || !SMS_TXN.matcher(body).find() || SMS_SKIP.matcher(body).find()) continue;
                    JSONObject o = new JSONObject();
                    o.put("id", c.getLong(0)); o.put("a", addr); o.put("t", c.getLong(2)); o.put("b", body);
                    out.put(o);
                }
            } catch (Throwable ignored) {
            } finally { if (c != null) try { c.close(); } catch (Throwable ignored) { } }
            smsJs(w, "{\"type\":\"sms\",\"list\":" + out.toString() + "}");
        }).start();
    }
    private class SmsBridge {
        private final WebView w;
        SmsBridge(WebView w) { this.w = w; }
        @JavascriptInterface public String version() { return "1"; }
        @JavascriptInterface public String status() { return checkSelfPermission(Manifest.permission.READ_SMS) == PackageManager.PERMISSION_GRANTED ? "granted" : "denied"; }
        @JavascriptInterface public void request() {
            ui.post(() -> {
                if (!smsPageOk(w)) return;
                if (checkSelfPermission(Manifest.permission.READ_SMS) == PackageManager.PERMISSION_GRANTED) { smsJs(w, "{\"type\":\"perm\",\"ok\":true}"); return; }
                pendingSmsWeb = w;
                requestPermissions(new String[]{Manifest.permission.READ_SMS}, SMS_PERM_REQUEST);
            });
        }
        @JavascriptInterface public void read(double sinceMs, int max) { ui.post(() -> smsRead(w, sinceMs, max)); }

        // ---- customer -> phone contact (opt-in). WhatsApp opens a chat directly with a file only for numbers saved in the phone's contacts. ----
        @JavascriptInterface public String contactStatus() {
            return checkSelfPermission(Manifest.permission.WRITE_CONTACTS) == PackageManager.PERMISSION_GRANTED
                    && checkSelfPermission(Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED ? "granted" : "denied";
        }
        @JavascriptInterface public void contactRequest() {
            ui.post(() -> {
                if (!smsPageOk(w)) return;
                if ("granted".equals(contactStatus())) { smsJs(w, "{\"type\":\"cperm\",\"ok\":true}"); return; }
                pendingSmsWeb = w;
                requestPermissions(new String[]{Manifest.permission.READ_CONTACTS, Manifest.permission.WRITE_CONTACTS}, CONTACT_PERM_REQUEST);
            });
        }
        /** Saves the customer as a phone contact unless the number is already there. Returns saved / exists / denied / badnumber / blocked / error. */
        @JavascriptInterface public String saveContact(String name, String phone) {
            android.database.Cursor c = null;
            try {
                java.util.concurrent.FutureTask<Boolean> page = new java.util.concurrent.FutureTask<>(() -> smsPageOk(w));
                ui.post(page);
                if (!page.get(2, java.util.concurrent.TimeUnit.SECONDS)) return "blocked";
                if (!"granted".equals(contactStatus())) return "denied";
                String d = phone == null ? "" : phone.replaceAll("\\D", "");
                if (d.length() == 10) d = "91" + d;
                if (d.length() < 11 || d.length() > 15) return "badnumber";
                String num = "+" + d;
                String nm = name == null || name.trim().isEmpty() ? num : name.trim();
                if (nm.length() > 60) nm = nm.substring(0, 60);
                c = getContentResolver().query(Uri.withAppendedPath(android.provider.ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(num)),
                        new String[]{android.provider.ContactsContract.PhoneLookup._ID}, null, null, null);
                if (c != null && c.moveToFirst()) return "exists";
                java.util.ArrayList<android.content.ContentProviderOperation> ops = new java.util.ArrayList<>();
                ops.add(android.content.ContentProviderOperation.newInsert(android.provider.ContactsContract.RawContacts.CONTENT_URI)
                        .withValue(android.provider.ContactsContract.RawContacts.ACCOUNT_TYPE, null)
                        .withValue(android.provider.ContactsContract.RawContacts.ACCOUNT_NAME, null).build());
                ops.add(android.content.ContentProviderOperation.newInsert(android.provider.ContactsContract.Data.CONTENT_URI)
                        .withValueBackReference(android.provider.ContactsContract.Data.RAW_CONTACT_ID, 0)
                        .withValue(android.provider.ContactsContract.Data.MIMETYPE, android.provider.ContactsContract.CommonDataKinds.StructuredName.CONTENT_ITEM_TYPE)
                        .withValue(android.provider.ContactsContract.CommonDataKinds.StructuredName.DISPLAY_NAME, nm).build());
                ops.add(android.content.ContentProviderOperation.newInsert(android.provider.ContactsContract.Data.CONTENT_URI)
                        .withValueBackReference(android.provider.ContactsContract.Data.RAW_CONTACT_ID, 0)
                        .withValue(android.provider.ContactsContract.Data.MIMETYPE, android.provider.ContactsContract.CommonDataKinds.Phone.CONTENT_ITEM_TYPE)
                        .withValue(android.provider.ContactsContract.CommonDataKinds.Phone.NUMBER, num)
                        .withValue(android.provider.ContactsContract.CommonDataKinds.Phone.TYPE, android.provider.ContactsContract.CommonDataKinds.Phone.TYPE_MOBILE).build());
                getContentResolver().applyBatch(android.provider.ContactsContract.AUTHORITY, ops);
                return "saved";
            } catch (Throwable t) {
                return "error";
            } finally {
                if (c != null) try { c.close(); } catch (Throwable ignored) { }
            }
        }
    }
    private class SpeechBridge {
        @JavascriptInterface public void start(String lang, boolean partial) { ui.post(() -> startSpeech(lang, partial)); }
        @JavascriptInterface public void stop() { ui.post(() -> { try { if (speech != null) speech.stopListening(); } catch (Throwable ignored) { } }); }
        @JavascriptInterface public void abort() { ui.post(() -> { try { if (speech != null) speech.cancel(); } catch (Throwable ignored) { } speechJs("end", ""); }); }
    }

    private class AIBridge {
        private void reply(String id, JSONObject res, boolean ok, String err) {
            try {
                if (!res.has("ok")) res.put("ok", ok);
                if (!ok && !res.has("error")) res.put("error", err);
            } catch (Exception ignored) { }
            final String js = "window.__biaiCb&&window.__biaiCb(" + JSONObject.quote(id) + "," + JSONObject.quote(res.toString()) + ")";
            ui.post(() -> { if (webView != null) webView.evaluateJavascript(js, null); });
        }

        @JavascriptInterface
        public void status(String id) {
            ui.post(() -> callAuth(sessionBody("action", "ai-status"), (ok, res, err) -> reply(id, res, ok, err)));
        }

        @JavascriptInterface
        public void ask(String id, String question, String context, String history) {
            org.json.JSONArray h;
            try { h = new org.json.JSONArray(history == null ? "[]" : history); } catch (Exception e) { h = new org.json.JSONArray(); }
            final org.json.JSONArray hist = h;
            ui.post(() -> callAuth(sessionBody("action", "ai-ask", "question", question, "context", context, "history", hist),
                    (ok, res, err) -> reply(id, res, ok, err)));
        }
    }

    private class DownloadBridge {
        // Theme "Auto": tells the page whether the phone is in dark mode (the in-app browser uses a light app theme).
        @JavascriptInterface
        public boolean isNight() {
            return (getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK) == android.content.res.Configuration.UI_MODE_NIGHT_YES;
        }

        @JavascriptInterface
        public void save(String base64, String rawName, String mime) {
            String name = rawName == null ? "" : rawName.replaceAll("[\\\\/:*?\"<>|]", "_").trim();
            if (name.isEmpty()) name = "download";
            String type = mimeFor(name, mime);
            try {
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                Uri saved = null;
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                    cv.put(MediaStore.MediaColumns.MIME_TYPE, type);
                    cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    ContentResolver cr = getContentResolver();
                    saved = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                    if (saved == null) throw new Exception("Could not create file");
                    try (OutputStream os = cr.openOutputStream(saved)) {
                        os.write(bytes);
                    }
                } else {
                    File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    if (dir != null && !dir.exists()) dir.mkdirs();
                    File f = new File(dir, name);
                    try (FileOutputStream os = new FileOutputStream(f)) {
                        os.write(bytes);
                    }
                }
                final Uri uri = saved;
                final String fname = name;
                runOnUiThread(() -> afterSave(uri, fname, type));
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        "Couldn't save file: " + e.getMessage(), Toast.LENGTH_LONG).show());
            }
        }

        @JavascriptInterface
        public void fail(String reason) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this,
                    "Download failed, please try again", Toast.LENGTH_LONG).show());
        }

        /** Large files piece by piece (Excel with lakhs of rows): begin → number of the file, add …, end. endQuiet = one of several files, no question afterwards */
        @JavascriptInterface public String begin(String rawName, String mime) { return BigSave.begin(MainActivity.this, rawName, mimeFor(rawName == null ? "" : rawName, mime)); }
        @JavascriptInterface public boolean add(String id, String b64) { return BigSave.add(id, b64); }
        @JavascriptInterface public void end(String id, boolean ok) { BigSave b = BigSave.end(id, ok); if (b != null) runOnUiThread(() -> afterSave(b.uri, b.name, b.type)); }
        @JavascriptInterface public void endQuiet(String id) { BigSave.end(id, true); }

        /** Shop Khata: send a bill (PDF / image) with its message straight to a WhatsApp chat. "1" = this app version can do it. */
        @JavascriptInterface
        public String canShareWa() { return "1"; }

        @JavascriptInterface
        public void shareWa(String base64, String rawName, String mime, String phone, String text) {
            String name = rawName == null ? "" : rawName.replaceAll("[\\\\/:*?\"<>|]", "_").trim();
            if (name.isEmpty()) name = "bill.pdf";
            final String type = mimeFor(name, mime);
            try {
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                File dir = new File(getCacheDir(), "share");
                if (!dir.exists()) dir.mkdirs();
                File[] old = dir.listFiles();
                if (old != null) for (File o : old) if (System.currentTimeMillis() - o.lastModified() > 86400000L) o.delete();
                File f = new File(dir, name);
                try (FileOutputStream os = new FileOutputStream(f)) { os.write(bytes); }
                final Uri uri = androidx.core.content.FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", f);
                final String digits = phone == null ? "" : phone.replaceAll("\\D", "");
                final String msg = text == null ? "" : text;
                runOnUiThread(() -> {
                    String[] pkgs = {"com.whatsapp", "com.whatsapp.w4b"};
                    for (String pkg : pkgs) {
                        try {
                            Intent s = new Intent(Intent.ACTION_SEND);
                            s.setType(type);
                            s.setPackage(pkg);
                            s.putExtra(Intent.EXTRA_STREAM, uri);
                            if (!msg.isEmpty()) s.putExtra(Intent.EXTRA_TEXT, msg);
                            if (digits.length() >= 10) s.putExtra("jid", (digits.length() == 10 ? "91" + digits : digits) + "@s.whatsapp.net");
                            s.setClipData(android.content.ClipData.newRawUri(f.getName(), uri));
                            s.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                            startActivity(s);
                            return;
                        } catch (Throwable ignored) { }
                    }
                    try {
                        Intent s = new Intent(Intent.ACTION_SEND);
                        s.setType(type);
                        s.putExtra(Intent.EXTRA_STREAM, uri);
                        if (!msg.isEmpty()) s.putExtra(Intent.EXTRA_TEXT, msg);
                        s.setClipData(android.content.ClipData.newRawUri(f.getName(), uri));
                        s.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivity(Intent.createChooser(s, "Send bill"));
                    } catch (Throwable t) {
                        Toast.makeText(MainActivity.this, "Couldn't open WhatsApp", Toast.LENGTH_LONG).show();
                    }
                });
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "Couldn't share the bill: " + e.getMessage(), Toast.LENGTH_LONG).show());
            }
        }
    }

    private void afterSave(Uri uri, String name, String type) {
        if (uri == null) {
            Toast.makeText(this, "Saved " + name, Toast.LENGTH_LONG).show();
            return;
        }
        new AlertDialog.Builder(this)
                .setTitle("Saved to Downloads")
                .setMessage(name)
                .setPositiveButton("Share", (d, w) -> {
                    Intent s = new Intent(Intent.ACTION_SEND);
                    s.setType(type);
                    s.putExtra(Intent.EXTRA_STREAM, uri);
                    s.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivity(Intent.createChooser(s, "Share " + name));
                })
                .setNeutralButton("Open", (d, w) -> {
                    Intent o = new Intent(Intent.ACTION_VIEW);
                    o.setDataAndType(uri, type);
                    o.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    try {
                        startActivity(o);
                    } catch (ActivityNotFoundException e) {
                        Toast.makeText(this, "No app found to open this file", Toast.LENGTH_SHORT).show();
                    }
                })
                .setNegativeButton("OK", null)
                .show();
    }

    @Override
    public void onBackPressed() {
        if (inLink) { super.onBackPressed(); return; }
        if (inUnblock) { unblockAskClose(); return; }
        if (inPerm) { permAskClose(); return; }
        if (inPortal) { portalBack(); return; }
        if (inSurveyPage) {
            surveyBack();
            return;
        }
        if (inAdminPage) {
            inAdminPage = false;
            showProfile();
            return;
        }
        if (inProfile) {
            openDashboard();
            return;
        }
        if (unlocked && webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
