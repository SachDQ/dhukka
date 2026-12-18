package com.dhukka.nightbus;

import android.app.Activity;
import android.app.KeyguardManager;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityManager;
import android.widget.LinearLayout;
import android.widget.TextView;

/** The red wake-up screen, shown over the lock screen. Plain Android views, so it opens fast on a slow phone. */
public final class AlarmActivity extends Activity {
    private TextView body; private Ringer own; private boolean done;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true); }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        WindowManager.LayoutParams p = getWindow().getAttributes(); p.screenBrightness = 1f; getWindow().setAttributes(p);
        int d = (int) getResources().getDisplayMetrics().density; LinearLayout v = new LinearLayout(this); v.setOrientation(LinearLayout.VERTICAL); v.setGravity(Gravity.CENTER); v.setBackgroundColor(0xFFE11D48); v.setPadding(24 * d, 48 * d, 24 * d, 40 * d);
        TextView big = new TextView(this); big.setText(Store.pick(this, "Wake up", "उठ्नुहोस्")); big.setTextColor(Color.WHITE); big.setTextSize(56); big.setTypeface(Typeface.DEFAULT_BOLD); big.setGravity(Gravity.CENTER);
        body = new TextView(this); body.setTextColor(Color.WHITE); body.setTextSize(24); body.setGravity(Gravity.CENTER); body.setPadding(0, 16 * d, 0, 0);
        LinearLayout words = new LinearLayout(this); words.setOrientation(LinearLayout.VERTICAL); words.setGravity(Gravity.CENTER); words.addView(big); words.addView(body); v.addView(words, new LinearLayout.LayoutParams(-1, 0, 1f)); v.addView(new Hold(this), new LinearLayout.LayoutParams(-1, 96 * d)); setContentView(v); show();
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); show(); }

    private void show() {
        body.setText(AlarmReceiver.text(this));
        if (TripService.live == null && own == null) { // the app had been killed, so this screen makes the noise itself
            ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).cancel(AlarmReceiver.WAKE_ID); own = new Ringer(this); own.start(false);
        }
    }

    private void stop() {
        if (done) return; done = true; if (own != null) { own.stop(); own = null; }
        boolean test = "test".equals(Store.of(this).getString("reason", "")); ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).cancel(AlarmReceiver.WAKE_ID);
        if (TripService.live != null && !test) startService(new Intent(this, TripService.class).setAction(TripService.ACK));
        if (!test) { // open the trip screen; after a kill this also restarts the trip, now that the app is in front again
            if (Build.VERSION.SDK_INT >= 26) ((KeyguardManager) getSystemService(KEYGUARD_SERVICE)).requestDismissKeyguard(this, null);
            startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra("resume", true));
        }
        finish();
    }

    @Override protected void onDestroy() { if (own != null) own.stop(); super.onDestroy(); }
    @Override public void onBackPressed() { /* half asleep: only the big button stops it */ }
    @Override public boolean onKeyDown(int k, KeyEvent e) { return k == KeyEvent.KEYCODE_VOLUME_DOWN || k == KeyEvent.KEYCODE_VOLUME_UP || k == KeyEvent.KEYCODE_VOLUME_MUTE || super.onKeyDown(k, e); }

    /** Must be held for a second and a half, so a pocket or a sleepy thumb cannot switch it off. */
    private final class Hold extends View {
        private static final int NEED = 1500; private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG), ink = new Paint(Paint.ANTI_ALIAS_FLAG); private final RectF r = new RectF(); private long from;

        Hold(Context c) { super(c); ink.setColor(0xFF2A0A14); ink.setTextAlign(Paint.Align.CENTER); ink.setTypeface(Typeface.DEFAULT_BOLD); ink.setTextSize(24 * getResources().getDisplayMetrics().scaledDensity); setContentDescription(label()); setClickable(true); setFocusable(true); }

        private String label() { return Store.pick(getContext(), "Hold to stop", "थिचिराख्नुहोस्"); }

        @Override protected void onDraw(Canvas c) {
            float w = getWidth(), h = getHeight(), f = from == 0 ? 0 : Math.min(1f, (SystemClock.uptimeMillis() - from) / (float) NEED); r.set(0, 0, w, h); fill.setColor(Color.WHITE); c.drawRoundRect(r, h / 2, h / 2, fill);
            if (f > 0) { c.save(); c.clipRect(0, 0, w * f, h); fill.setColor(0xFFF7CDD5); c.drawRoundRect(r, h / 2, h / 2, fill); c.restore(); } c.drawText(label(), w / 2, h / 2 - (ink.ascent() + ink.descent()) / 2, ink);
            if (f >= 1) post(AlarmActivity.this::stop); else if (f > 0) postInvalidateOnAnimation();
        }

        @Override public boolean onTouchEvent(MotionEvent e) {
            int a = e.getActionMasked(); if (a == MotionEvent.ACTION_DOWN) { from = SystemClock.uptimeMillis(); invalidate(); } else if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) { from = 0; invalidate(); } return true;
        }

        @Override public boolean performClick() { super.performClick(); AccessibilityManager am = (AccessibilityManager) getContext().getSystemService(ACCESSIBILITY_SERVICE); if (am != null && am.isTouchExplorationEnabled()) stop(); return true; }
    }
}
