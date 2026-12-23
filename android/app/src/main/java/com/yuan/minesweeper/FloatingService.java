package com.yuan.minesweeper;

import android.app.Service;
import android.annotation.SuppressLint;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.os.Build;
import android.os.IBinder;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

public class FloatingService extends Service {
    private WindowManager windowManager;
    private FrameLayout container;
    private WindowManager.LayoutParams params;

    @Override
    public void onCreate() {
        super.onCreate();
        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
        addFloatingWindow();
    }

    @SuppressLint("ClickableViewAccessibility")
    private void addFloatingWindow() {
        int width = (int) (getResources().getDisplayMetrics().widthPixels * 0.78f);
        int height = (int) (getResources().getDisplayMetrics().heightPixels * 0.62f);
        params = new WindowManager.LayoutParams(
                width, height,
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                        ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                        : WindowManager.LayoutParams.TYPE_PHONE,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
                PixelFormat.TRANSLUCENT);
        params.gravity = Gravity.TOP | Gravity.START;
        params.x = dp(24);
        params.y = dp(120);

        container = new FrameLayout(this);
        container.setBackgroundColor(Color.rgb(192, 192, 192));

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);

        TextView dragBar = new TextView(this);
        dragBar.setText("⠿ 扫雷");
        dragBar.setTextColor(Color.WHITE);
        dragBar.setTextSize(12);
        dragBar.setGravity(Gravity.CENTER_VERTICAL);
        dragBar.setBackgroundColor(0xFF404040);
        dragBar.setPadding(dp(10), 0, 0, 0);
        root.addView(dragBar, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(28)));

        WebView webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        webView.loadUrl("file:///android_asset/index.html");
        root.addView(webView, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));

        container.addView(root, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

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
    public void onDestroy() {
        if (container != null) {
            windowManager.removeView(container);
            container = null;
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
