package com.aviad.mishloach;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;
import com.google.firebase.messaging.FirebaseMessaging;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

public class MainActivity extends Activity {
  private static final String HOST = "appassets.androidplatform.net";
  private static final int REQ_NOTIFY = 1, REQ_CALL = 2, REQ_LOCATION = 3, REQ_FILE = 4;
  private WebView web;
  private String pendingCall;
  private volatile boolean nativeUpdate;
  private ValueCallback<Uri[]> fileCallback;
  private Uri cameraUri;
  private String geoOrigin;
  private GeolocationPermissions.Callback geoCallback;

  @SuppressLint("SetJavaScriptEnabled")
  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    PushService.ensureChannel(this);
    getWindow().setStatusBarColor(Color.parseColor(BuildConfig.BAR_COLOR));
    web = new WebView(this);
    web.setBackgroundColor(Color.parseColor(BuildConfig.BAR_COLOR));
    setContentView(web);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setDatabaseEnabled(true);
    s.setSupportMultipleWindows(false);
    s.setTextZoom(100);
    s.setGeolocationEnabled(true);
    final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
        .setDomain(HOST).addPathHandler("/assets/", Updater.handler(this)).build();
    web.addJavascriptInterface(new Bridge(), "AndroidApp");
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        return loader.shouldInterceptRequest(r.getUrl());
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        if (HOST.equals(u.getHost())) return false;
        if ("tel".equals(u.getScheme())) { call(u.getSchemeSpecificPart()); return true; }
        openExternal(u);
        return true;
      }
    });
    web.setWebChromeClient(new WebChromeClient() {
      // מיקום נוכחי לתכנון המסלול
      @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) { cb.invoke(origin, true, false); return; }
        geoOrigin = origin; geoCallback = cb;
        requestPermissions(new String[] {Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, REQ_LOCATION);
      }
      // תמונת מוצר: מצלמה או גלריה
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
        if (fileCallback != null) fileCallback.onReceiveValue(null);
        fileCallback = cb;
        Intent i;
        if (params.isCaptureEnabled()) {
          try {
            File dir = new File(getCacheDir(), "camera");
            dir.mkdirs();
            File f = new File(dir, "photo-" + System.currentTimeMillis() + ".jpg");
            cameraUri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", f);
            i = new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE).putExtra(android.provider.MediaStore.EXTRA_OUTPUT, cameraUri)
                .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
          } catch (Exception e) { cameraUri = null; i = null; }
        } else {
          cameraUri = null;
          i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
        }
        try { startActivityForResult(i, REQ_FILE); }
        catch (Exception e) {
          fileCallback = null; cb.onReceiveValue(null);
          Toast.makeText(MainActivity.this, "לא נמצאה אפליקציית מצלמה או גלריה", Toast.LENGTH_LONG).show();
        }
        return true;
      }
    });
    if (state != null) web.restoreState(state);
    else web.loadUrl("https://" + HOST + "/assets/" + BuildConfig.START_PATH);
    if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
      requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIFY);
    }
    new Thread(() -> {
      Updater.updateWeb(this);
      nativeUpdate = Updater.nativeUpdateAvailable();
      if (nativeUpdate) runOnUiThread(() -> web.evaluateJavascript("window.showNativeUpdate && window.showNativeUpdate()", null));
    }).start();
  }

  private void installApk() {
    if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
      Toast.makeText(this, "אשר התקנה מהאפליקציה הזו, חזור ולחץ שוב על עדכון", Toast.LENGTH_LONG).show();
      startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
      return;
    }
    Toast.makeText(this, "מוריד את העדכון...", Toast.LENGTH_LONG).show();
    new Thread(() -> {
      try {
        File f = Updater.downloadApk(this);
        Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".files", f);
        Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        runOnUiThread(() -> startActivity(i));
      } catch (Exception e) {
        runOnUiThread(() -> Toast.makeText(this, "הורדת העדכון נכשלה. בדוק חיבור ונסה שוב", Toast.LENGTH_LONG).show());
      }
    }).start();
  }

  private void openExternal(Uri u) {
    try { startActivity(new Intent(Intent.ACTION_VIEW, u)); }
    catch (Exception e) { Toast.makeText(this, "אין אפליקציה שיכולה לפתוח את הקישור", Toast.LENGTH_LONG).show(); }
  }

  /** number כולל את #31# כשהחיוג מחסוי */
  private void call(String number) {
    if (BuildConfig.FLAVOR.equals("driver") && checkSelfPermission(Manifest.permission.CALL_PHONE) != PackageManager.PERMISSION_GRANTED) {
      pendingCall = number;
      requestPermissions(new String[] {Manifest.permission.CALL_PHONE}, REQ_CALL);
      return;
    }
    dial(number, BuildConfig.FLAVOR.equals("driver") ? Intent.ACTION_CALL : Intent.ACTION_DIAL);
  }

  private void dial(String number, String action) {
    try { startActivity(new Intent(action, Uri.parse("tel:" + Uri.encode(number)))); }
    catch (Exception e) { Toast.makeText(this, "החיוג נכשל", Toast.LENGTH_LONG).show(); }
  }

  @Override protected void onActivityResult(int code, int result, Intent data) {
    super.onActivityResult(code, result, data);
    if (code != REQ_FILE || fileCallback == null) return;
    Uri[] out = null;
    if (result == RESULT_OK) {
      if (cameraUri != null) out = new Uri[] {cameraUri};
      else if (data != null && data.getData() != null) out = new Uri[] {data.getData()};
    }
    fileCallback.onReceiveValue(out);
    fileCallback = null;
  }

  @Override public void onRequestPermissionsResult(int code, String[] p, int[] res) {
    if (code == REQ_LOCATION && geoCallback != null) {
      boolean ok = false;
      for (int r : res) ok |= r == PackageManager.PERMISSION_GRANTED;
      geoCallback.invoke(geoOrigin, ok, false);
      geoCallback = null;
    }
    if (code == REQ_CALL && pendingCall != null) {
      boolean ok = res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED;
      dial(pendingCall, ok ? Intent.ACTION_CALL : Intent.ACTION_DIAL);
      pendingCall = null;
    }
    if (code == REQ_NOTIFY) web.evaluateJavascript("window.dispatchEvent(new Event('focus'))", null);
  }

  @Override public void onBackPressed() {
    web.evaluateJavascript("window.handleBack ? window.handleBack() : false", (r) -> {
      if (!"true".equals(r)) finish();
    });
  }

  @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }

  private void sendToken(String token) {
    String js = "window.onNativePushToken && window.onNativePushToken(" + JSONObject.quote(token) + ")";
    runOnUiThread(() -> web.evaluateJavascript(js, null));
  }

  private class Bridge {
    @JavascriptInterface public boolean nativeUpdateAvailable() { return nativeUpdate; }

    @JavascriptInterface public String appVersion() { return BuildConfig.VERSION_NAME; }

    @JavascriptInterface public void installUpdate() { runOnUiThread(MainActivity.this::installApk); }

    @JavascriptInterface public String pushState() {
      if (Build.VERSION.SDK_INT < 33) return "granted";
      return checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED ? "granted" : "default";
    }

    @JavascriptInterface public void requestPushToken() {
      try {
        FirebaseMessaging.getInstance().getToken().addOnCompleteListener((t) -> sendToken(t.isSuccessful() ? t.getResult() : ""));
      } catch (Exception e) { sendToken(""); } // Firebase עדיין לא מחובר
      runOnUiThread(() -> {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
          requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIFY);
        }
      });
    }

    @JavascriptInterface public void openFile(String name, String base64, String mime, boolean share) {
      try {
        File dir = new File(getCacheDir(), "reports");
        dir.mkdirs();
        File f = new File(dir, name);
        try (FileOutputStream o = new FileOutputStream(f)) { o.write(android.util.Base64.decode(base64, android.util.Base64.DEFAULT)); }
        Uri uri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", f);
        Intent send = new Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        if (!share) {
          Intent view = new Intent(Intent.ACTION_VIEW).setDataAndType(uri, mime).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
          if (view.resolveActivity(getPackageManager()) != null) { startActivity(view); return; }
        }
        startActivity(Intent.createChooser(send, "שליחת הדוח"));
      } catch (Exception e) {
        runOnUiThread(() -> Toast.makeText(MainActivity.this, "פתיחת הדוח נכשלה", Toast.LENGTH_LONG).show());
      }
    }

    @JavascriptInterface public void shareFile(String name, String content) {
      try {
        File dir = new File(getCacheDir(), "reports");
        dir.mkdirs();
        File f = new File(dir, name);
        try (FileOutputStream o = new FileOutputStream(f)) { o.write(content.getBytes(StandardCharsets.UTF_8)); }
        Uri uri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", f);
        Intent i = new Intent(Intent.ACTION_SEND).setType("text/csv").putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        startActivity(Intent.createChooser(i, "שליחת הדוח"));
      } catch (Exception e) {
        runOnUiThread(() -> Toast.makeText(MainActivity.this, "ייצוא הדוח נכשל", Toast.LENGTH_LONG).show());
      }
    }
  }
}
