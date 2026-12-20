package org.alimam.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * «الإمام» لأندرويد: يعرض واجهة التطبيق (app/) المضمّنة في الحزمة داخل WebView.
 * تُخدَم الملفات من assets عبر نطاق https وهمي (appassets.androidplatform.net) ليعمل
 * التخزين المحلي وIndexedDB وفك الضغط كما في المتصفح، دون أي اتصال بالإنترنت.
 * جسر AlImamAndroid: الطباعة وحفظ PDF عبر خدمة الطباعة، وحفظ الملفات، وفتح الروابط الخارجية.
 */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String BASE = "https://" + HOST + "/";
    static final int REQ_FILE = 1, REQ_SAVE = 2;

    WebView web;
    WebView printView;
    ValueCallback<Uri[]> fileCallback;
    byte[] pendingData;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().setStatusBarColor(0xFF0B3D2E);
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setSupportMultipleWindows(false);
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " AlImamAndroid/" + version());
        web.addJavascriptInterface(new Bridge(), "AlImamAndroid");
        web.setWebViewClient(new AssetClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                Uri u = Uri.parse(url);
                if (HOST.equals(u.getHost())) return false;
                openExternal(url);
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                try {
                    startActivityForResult(Intent.createChooser(i, "اختر الملف"), REQ_FILE);
                } catch (ActivityNotFoundException e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }
        });
        if (saved != null) web.restoreState(saved);
        else web.loadUrl(BASE + "index.html");
    }

    String version() {
        try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return "?"; }
    }

    void openExternal(String url) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); }
        catch (Exception e) { Toast.makeText(this, "تعذر فتح الرابط", Toast.LENGTH_SHORT).show(); }
    }

    /** يخدم ملفات التطبيق من assets/app تحت النطاق الوهمي */
    class AssetClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String path = u.getPath();
            if (path == null || path.equals("/") || path.isEmpty()) path = "/index.html";
            String asset = "app" + path;
            Map<String, String> h = new HashMap<String, String>();
            h.put("Cache-Control", "no-cache");
            try {
                InputStream in = getAssets().open(asset);
                return new WebResourceResponse(mime(path), "utf-8", 200, "OK", h, in);
            } catch (Exception e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0]));
            }
        }
    }

    static String mime(String p) {
        p = p.toLowerCase();
        if (p.endsWith(".html") || p.endsWith(".htm")) return "text/html";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".woff")) return "font/woff";
        if (p.endsWith(".pdf")) return "application/pdf";
        return "application/octet-stream";
    }

    /** واجهة يستدعيها JavaScript (window.AlImamAndroid) */
    class Bridge {
        @JavascriptInterface
        public String version() { return MainActivity.this.version(); }

        @JavascriptInterface
        public void openUrl(final String url) {
            runOnUiThread(new Runnable() { public void run() { openExternal(url); } });
        }

        /** طباعة مستند HTML كامل، أو حفظه PDF من خدمة الطباعة */
        @JavascriptInterface
        public void print(final String title, final String html) {
            runOnUiThread(new Runnable() {
                public void run() {
                    final WebView pw = new WebView(MainActivity.this);
                    pw.getSettings().setJavaScriptEnabled(false);
                    printView = pw; // يبقى مرجعاً حتى تنتهي الطباعة
                    pw.setWebViewClient(new AssetClient() {
                        boolean sent = false;
                        @Override
                        public void onPageFinished(WebView view, String url) {
                            if (sent) return;
                            sent = true;
                            new Handler().postDelayed(new Runnable() {
                                public void run() {
                                    PrintManager pm = (PrintManager) getSystemService(PRINT_SERVICE);
                                    String name = (title == null || title.isEmpty()) ? "الإمام" : title;
                                    pm.print(name, pw.createPrintDocumentAdapter(name),
                                            new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
                                }
                            }, 700);
                        }
                    });
                    pw.loadDataWithBaseURL(BASE, html, "text/html", "utf-8", null);
                }
            });
        }

        /** حفظ ملف (Word، HTML، نسخة احتياطية): يختار المستخدم مكانه */
        @JavascriptInterface
        public void save(final String name, final String mime, String base64) {
            pendingData = Base64.decode(base64, Base64.DEFAULT);
            runOnUiThread(new Runnable() {
                public void run() {
                    Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType(mime == null || mime.isEmpty() ? "application/octet-stream" : mime.split(";")[0]);
                    i.putExtra(Intent.EXTRA_TITLE, name);
                    try { startActivityForResult(i, REQ_SAVE); }
                    catch (ActivityNotFoundException e) { Toast.makeText(MainActivity.this, "لا يتوفر مدير ملفات للحفظ", Toast.LENGTH_LONG).show(); }
                }
            });
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == REQ_FILE) {
            if (fileCallback != null) {
                Uri[] r = null;
                if (res == RESULT_OK && data != null) {
                    if (data.getData() != null) r = new Uri[] { data.getData() };
                    else if (data.getClipData() != null && data.getClipData().getItemCount() > 0) r = new Uri[] { data.getClipData().getItemAt(0).getUri() };
                }
                fileCallback.onReceiveValue(r);
                fileCallback = null;
            }
            return;
        }
        if (req == REQ_SAVE) {
            if (res == RESULT_OK && data != null && data.getData() != null && pendingData != null) {
                try {
                    OutputStream os = getContentResolver().openOutputStream(data.getData());
                    os.write(pendingData);
                    os.close();
                    Toast.makeText(this, "حُفظ الملف", Toast.LENGTH_SHORT).show();
                } catch (Exception e) {
                    Toast.makeText(this, "تعذر حفظ الملف: " + e.getMessage(), Toast.LENGTH_LONG).show();
                }
            }
            pendingData = null;
            return;
        }
        super.onActivityResult(req, res, data);
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
    }
}
