package com.yuan.minesweeper;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;

public class MainActivity extends Activity {
    private WebView webView;
    private static final int REQUEST_OVERLAY = 1001;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        webView = new WebView(this);
        setContentView(webView);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        webView.setLongClickable(true);
        webView.setOnLongClickListener(new View.OnLongClickListener() {
            @Override
            public boolean onLongClick(View v) {
                return true;
            }
        });
        webView.addJavascriptInterface(new AndroidBridge(), "AndroidBridge");
        webView.loadUrl("file:///android_asset/index.html");
    }

    private class AndroidBridge {
        @JavascriptInterface
        public void openFloating() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    requestFloatingWindow();
                }
            });
        }
    }

    private void requestFloatingWindow() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(this)) {
            Intent intent = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:" + getPackageName()));
            startActivityForResult(intent, REQUEST_OVERLAY);
        } else {
            startFloatingWindow();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQUEST_OVERLAY) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && Settings.canDrawOverlays(this)) {
                startFloatingWindow();
            }
        }
    }

    @SuppressLint("ClickableViewAccessibility")
    private void startFloatingWindow() {
        final WindowManager windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
        final WebView floatWeb = new WebView(this);
        floatWeb.getSettings().setJavaScriptEnabled(true);
        floatWeb.getSettings().setDomStorageEnabled(true);
        floatWeb.getSettings().setSupportZoom(false);
        floatWeb.loadUrl("file:///android_asset/index.html");

        int width = (int) (getResources().getDisplayMetrics().widthPixels * 0.72f);
        int height = (int) (getResources().getDisplayMetrics().heightPixels * 0.55f);
        final WindowManager.LayoutParams params = new WindowManager.LayoutParams(
                width, height,
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                        ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                        : WindowManager.LayoutParams.TYPE_PHONE,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                android.graphics.PixelFormat.TRANSLUCENT);
        params.x = 80;
        params.y = 200;

        final FrameLayout container = new FrameLayout(this);
        container.setBackgroundColor(Color.TRANSPARENT);
        container.addView(floatWeb);

        // 顶部拖动条
        View dragBar = new View(this);
        dragBar.setBackgroundColor(0x66000000);
        FrameLayout.LayoutParams barLp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, dp(22));
        barLp.topMargin = 0;
        container.addView(dragBar, barLp);

        final float[] last = new float[2];
        dragBar.setOnTouchListener(new View.OnTouchListener() {
            @Override
            public boolean onTouch(View v, MotionEvent event) {
                switch (event.getAction()) {
                    case MotionEvent.ACTION_DOWN:
                        last[0] = event.getRawX();
                        last[1] = event.getRawY();
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        params.x += (int) (event.getRawX() - last[0]);
                        params.y += (int) (event.getRawY() - last[1]);
                        last[0] = event.getRawX();
                        last[1] = event.getRawY();
                        windowManager.updateViewLayout(container, params);
                        return true;
                }
                return false;
            }
        });

        windowManager.addView(container, params);
    }

    private int dp(int v) {
        return (int) (v * getResources().getDisplayMetrics().density);
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
