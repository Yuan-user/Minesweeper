package com.yuan.minesweeper;

import android.annotation.SuppressLint;
import android.app.Service;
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
import android.widget.PopupWindow;
import android.widget.TextView;

public class FloatingService extends Service {
    private WindowManager windowManager;
    private FrameLayout container;
    private WindowManager.LayoutParams params;
    private int maxWidth;
    private int maxHeight;

    @Override
    public void onCreate() {
        super.onCreate();
        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
        addFloatingWindow();
    }

    @SuppressLint("ClickableViewAccessibility")
    private void addFloatingWindow() {
        int screenW = getResources().getDisplayMetrics().widthPixels;
        int screenH = getResources().getDisplayMetrics().heightPixels;
        maxWidth = screenW;
        maxHeight = screenH;
        int width = (int) (screenW * 0.78f);
        int height = (int) (screenH * 0.62f);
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

        // 顶部标题栏（拖动移动 + 右上角拖动缩放）
        FrameLayout titleRow = new FrameLayout(this);
        titleRow.setBackgroundColor(0xFF404040);

        TextView nameLabel = new TextView(this);
        nameLabel.setText("⠿ 扫雷");
        nameLabel.setTextColor(Color.WHITE);
        nameLabel.setTextSize(12);
        nameLabel.setGravity(Gravity.CENTER_VERTICAL);
        nameLabel.setPadding(dp(10), 0, 0, 0);

        TextView closeBtn = new TextView(this);
        closeBtn.setText("✕");
        closeBtn.setTextColor(Color.WHITE);
        closeBtn.setTextSize(15);
        closeBtn.setGravity(Gravity.CENTER);
        closeBtn.setPadding(dp(6), 0, dp(6), 0);

        LinearLayout titleLeft = new LinearLayout(this);
        titleLeft.setOrientation(LinearLayout.HORIZONTAL);
        titleLeft.setGravity(Gravity.CENTER_VERTICAL);
        titleLeft.addView(nameLabel, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.MATCH_PARENT));
        titleLeft.addView(closeBtn, new LinearLayout.LayoutParams(
                dp(32), LinearLayout.LayoutParams.MATCH_PARENT));

        FrameLayout.LayoutParams leftLp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT,
                FrameLayout.LayoutParams.MATCH_PARENT, Gravity.LEFT | Gravity.CENTER_VERTICAL);
        titleRow.addView(titleLeft, leftLp);

        // 拖动区域覆盖整条标题栏（包括名字+叉号之外也可拖动）
        final TextView dragBar = new TextView(this);
        dragBar.setBackgroundColor(Color.TRANSPARENT);
        FrameLayout.LayoutParams dragLp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT);
        dragLp.rightMargin = dp(68); // 给右侧设置/缩放手柄留出点击区
        titleRow.addView(dragBar, dragLp);

        closeBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                stopSelf();
            }
        });
        closeBtn.bringToFront();

        // 右下角缩放手柄
        TextView resizeHandle = new TextView(this);
        resizeHandle.setText("◢");
        resizeHandle.setTextColor(Color.WHITE);
        resizeHandle.setTextSize(14);
        resizeHandle.setGravity(Gravity.CENTER);
        final FrameLayout.LayoutParams handleLp = new FrameLayout.LayoutParams(
                dp(32), dp(32), Gravity.RIGHT | Gravity.BOTTOM);
        titleRow.addView(resizeHandle, handleLp);

        // 设置按钮（在手柄左侧）：打开模式选择面板
        TextView settingsBtn = new TextView(this);
        settingsBtn.setText("⚙");
        settingsBtn.setTextColor(Color.WHITE);
        settingsBtn.setTextSize(16);
        settingsBtn.setGravity(Gravity.CENTER);
        settingsBtn.setPadding(0, 0, dp(4), 0);
        final FrameLayout.LayoutParams settingsLp = new FrameLayout.LayoutParams(
                dp(32), dp(32), Gravity.RIGHT | Gravity.BOTTOM);
        settingsLp.rightMargin = dp(34);
        titleRow.addView(settingsBtn, settingsLp);

        root.addView(titleRow, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(32)));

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
        webView.loadUrl("file:///android_asset/index.html?floating=1");
        final WebView modeWebView = webView;
        settingsBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                modeWebView.evaluateJavascript("window.toggleFloatMenu && window.toggleFloatMenu()", null);
            }
        });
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

        // 窗口右下角拖动缩放（最小 260dp x 360dp，最大屏幕）
        final float[] lastSize = new float[2];
        resizeHandle.setOnTouchListener(new View.OnTouchListener() {
            @Override
            public boolean onTouch(View v, MotionEvent event) {
                switch (event.getAction()) {
                    case MotionEvent.ACTION_DOWN:
                        lastSize[0] = event.getRawX();
                        lastSize[1] = event.getRawY();
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        params.width = Math.max(dp(260),
                                Math.min(maxWidth, params.width +
                                        (int) (event.getRawX() - lastSize[0])));
                        params.height = Math.max(dp(360),
                                Math.min(maxHeight, params.height +
                                        (int) (event.getRawY() - lastSize[1])));
                        lastSize[0] = event.getRawX();
                        lastSize[1] = event.getRawY();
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
