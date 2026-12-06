package es.soplo.app;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/**
 * Soplo para Android: la web de Soplo (anaydaniboda.es/soplo/web/) en una ventana propia, con:
 *   · pantalla completa sin barras del sistema mientras se juega, y la pantalla siempre encendida
 *   · mandos físicos (Bluetooth/USB) que llegan al juego, sin que el botón B haga de «atrás»
 *   · el botón «atrás» del móvil cierra el juego (guardando), la ficha o el menú, en ese orden
 *   · importar partidas (selector de archivos) y exportarlas a Descargas/Soplo
 * Las partidas y los juegos ya bajados se guardan en la propia app (almacenamiento de la WebView).
 */
public class MainActivity extends Activity {
    private static final String HOME = "https://anaydaniboda.es/soplo/web/";
    private static final String HOST = "anaydaniboda.es";
    private static final int FILE_CHOOSER = 1001;

    private FrameLayout root;
    private WebView web;
    private View customView;                 // pantalla completa del juego (requestFullscreen)
    private WebChromeClient.CustomViewCallback customCallback;
    private ValueCallback<Uri[]> fileCallback;
    private volatile boolean playing = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Window w = getWindow();
        w.setStatusBarColor(Color.parseColor("#080810"));
        w.setNavigationBarColor(Color.parseColor("#080810"));

        root = new FrameLayout(this);
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#080810"));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);   // el sonido del juego arranca solo
        s.setSupportMultipleWindows(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setTextZoom(100);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setUserAgentString(s.getUserAgentString() + " SoploAndroid/" + version());
        CookieManager.getInstance().setAcceptCookie(true);

        web.addJavascriptInterface(new Bridge(), "SoploAndroid");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());

        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl(HOME);
    }

    private String version() {
        try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return "?"; }
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onPause() { super.onPause(); CookieManager.getInstance().flush(); }

    // ── Atrás: primero lo decide la web (cerrar juego, ficha o menú) ──────────────
    @Override
    public void onBackPressed() {
        if (customView != null) { exitCustom(); return; }
        web.evaluateJavascript("(window.__soploBack && window.__soploBack()) ? 'si' : 'no'", new ValueCallback<String>() {
            public void onReceiveValue(String r) {
                if (r != null && r.contains("si")) return;
                if (web.canGoBack()) web.goBack(); else finish();
            }
        });
    }

    // ── Mandos físicos: mientras se juega, todos sus botones van al juego ───────
    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        int src = e.getSource();
        boolean pad = (src & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD || (src & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK
                || KeyEvent.isGamepadButton(e.getKeyCode());
        if (playing && pad) {
            View target = customView != null ? customView : web;
            target.dispatchKeyEvent(e);
            return true;                      // que el B del mando no cierre nada
        }
        return super.dispatchKeyEvent(e);
    }

    private void immersive(boolean on) {
        View d = getWindow().getDecorView();
        if (on) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            d.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        } else {
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            d.setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus && (playing || customView != null)) immersive(true);
    }

    private void exitCustom() {
        if (customCallback != null) customCallback.onCustomViewHidden();
    }

    // ── Navegación: solo Soplo dentro; el resto, al navegador del sistema ──────
    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            if (HOST.equals(u.getHost()) && u.getPath() != null && u.getPath().startsWith("/soplo/")) return false;
            try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
            return true;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
            if (!req.isForMainFrame()) return;
            String html = "<html><head><meta name='viewport' content='width=device-width,initial-scale=1'></head>"
                    + "<body style='background:#080810;color:#ddd;font:16px sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;height:90vh;text-align:center;padding:20px'>"
                    + "<h2 style='color:#fff'>No llego al servidor de Soplo</h2><p>Comprueba que tienes internet y que el PC del servidor está encendido.</p>"
                    + "<button onclick=\"location.href='" + HOME + "'\" style='margin-top:14px;font:600 16px sans-serif;padding:12px 26px;border:0;border-radius:10px;background:#e63946;color:#fff'>Reintentar</button></body></html>";
            view.loadDataWithBaseURL(null, html, "text/html", "UTF-8", HOME);
        }
    }

    private class Chrome extends WebChromeClient {
        // pantalla completa del reproductor
        @Override
        public void onShowCustomView(View v, CustomViewCallback cb) {
            if (customView != null) { cb.onCustomViewHidden(); return; }
            customView = v; customCallback = cb;
            root.addView(v, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            web.setVisibility(View.GONE);
            immersive(true);
        }

        @Override
        public void onHideCustomView() {
            if (customView == null) return;
            root.removeView(customView);
            customView = null; customCallback = null;
            web.setVisibility(View.VISIBLE);
            immersive(playing);
        }

        // <input type="file">: importar partidas
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = callback;
            Intent i = new Intent(Intent.ACTION_GET_CONTENT);
            i.addCategory(Intent.CATEGORY_OPENABLE);
            i.setType("*/*");
            if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            try { startActivityForResult(Intent.createChooser(i, "Elegir archivo"), FILE_CHOOSER); }
            catch (Exception e) { fileCallback = null; return false; }
            return true;
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode != FILE_CHOOSER || fileCallback == null) { super.onActivityResult(requestCode, resultCode, data); return; }
        Uri[] result = null;
        if (resultCode == RESULT_OK && data != null) {
            ClipData clip = data.getClipData();
            if (clip != null && clip.getItemCount() > 0) {
                result = new Uri[clip.getItemCount()];
                for (int k = 0; k < clip.getItemCount(); k++) result[k] = clip.getItemAt(k).getUri();
            } else if (data.getData() != null) result = new Uri[]{ data.getData() };
        }
        fileCallback.onReceiveValue(result);
        fileCallback = null;
    }

    // ── Puente con la web ───────────────────────────────────────────────────
    private class Bridge {
        /** El juego se abre o se cierra: pantalla completa, pantalla encendida y mandos al juego */
        @JavascriptInterface
        public void playing(final boolean on) {
            playing = on;
            runOnUiThread(new Runnable() { public void run() { immersive(on || customView != null); } });
        }

        /** Exportar partida: guarda el fichero (en base64) en Descargas/Soplo */
        @JavascriptInterface
        public String saveFile(String name, String b64, String mime) {
            try {
                byte[] data = Base64.decode(b64, Base64.DEFAULT);
                if (mime == null || mime.isEmpty()) mime = "application/octet-stream";
                name = name.replaceAll("[\\\\/:*?\"<>|]", "_");
                String where;
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                    v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                    v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Soplo");
                    ContentResolver cr = getContentResolver();
                    Uri uri = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (uri == null) return "";
                    OutputStream os = cr.openOutputStream(uri);
                    os.write(data); os.close();
                    where = "Descargas/Soplo/" + name;
                } else {
                    File dir = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "Soplo");
                    dir.mkdirs();
                    File f = new File(dir, name);
                    FileOutputStream fo = new FileOutputStream(f); fo.write(data); fo.close();
                    where = f.getAbsolutePath();
                }
                final String msg = "Guardado en " + where;
                runOnUiThread(new Runnable() { public void run() { Toast.makeText(MainActivity.this, msg, Toast.LENGTH_LONG).show(); } });
                return where;
            } catch (Exception e) { return ""; }
        }

        @JavascriptInterface
        public String version() { return MainActivity.this.version(); }
    }
}
