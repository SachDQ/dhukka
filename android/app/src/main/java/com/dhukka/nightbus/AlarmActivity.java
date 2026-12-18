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
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityManager;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/** The wake-up screen, shown over the lock screen: deep red, a bell, what is happening, and a round button to hold. Plain Android views, so it opens fast on a slow phone. */
public final class AlarmActivity extends Activity {
    private TextView big, body; private Ringer own; private boolean done;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true); }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        WindowManager.LayoutParams p = getWindow().getAttributes(); p.screenBrightness = 1f; getWindow().setAttributes(p);
        float d = getResources().getDisplayMetrics().density; int pad = Math.round(24 * d); LinearLayout v = new LinearLayout(this); v.setOrientation(LinearLayout.VERTICAL); v.setGravity(Gravity.CENTER_HORIZONTAL); v.setBackgroundResource(R.drawable.alarm_bg); v.setPadding(pad, Math.round(48 * d), pad, Math.round(44 * d));
        ImageView bell = new ImageView(this); bell.setImageResource(R.drawable.ic_alarm); GradientDrawable ring = new GradientDrawable(); ring.setShape(GradientDrawable.OVAL); ring.setColor(0x26FFFFFF); bell.setBackground(ring); int bp = Math.round(20 * d); bell.setPadding(bp, bp, bp, bp);
        big = new TextView(this); big.setTextColor(Color.WHITE); big.setTextSize(44); big.setTypeface(Typeface.DEFAULT_BOLD); big.setGravity(Gravity.CENTER); big.setPadding(0, Math.round(22 * d), 0, 0);
        body = new TextView(this); body.setTextColor(0xFFFFE3E8); body.setTextSize(22); body.setGravity(Gravity.CENTER); body.setLineSpacing(0, 1.15f); body.setPadding(0, Math.round(14 * d), 0, 0);
        LinearLayout words = new LinearLayout(this); words.setOrientation(LinearLayout.VERTICAL); words.setGravity(Gravity.CENTER); int bs = Math.round(92 * d); LinearLayout.LayoutParams bl = new LinearLayout.LayoutParams(bs, bs); bl.gravity = Gravity.CENTER_HORIZONTAL; words.addView(bell, bl); words.addView(big); words.addView(body);
        v.addView(words, new LinearLayout.LayoutParams(-1, 0, 1f)); int hs = Math.round(148 * d); LinearLayout.LayoutParams hl = new LinearLayout.LayoutParams(hs, hs); hl.gravity = Gravity.CENTER_HORIZONTAL; v.addView(new Hold(this), hl); setContentView(v); show();
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); show(); }

    private void show() {
        body.setText(AlarmReceiver.text(this)); big.setText("soon2".equals(Store.of(this).getString("reason", "")) ? Store.pick(this, "Your stop is next", "अब तपाईंको ठाउँ") : Store.pick(this, "Wake up", "उठ्नुहोस्"));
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

    /** A round button that must be held for a second and a half, so a pocket or a sleepy thumb cannot switch it off. A ring fills as you hold. */
    private final class Hold extends View {
        private static final int NEED = 1500; private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG), arc = new Paint(Paint.ANTI_ALIAS_FLAG), ink = new Paint(Paint.ANTI_ALIAS_FLAG); private final RectF r = new RectF(); private long from;

        Hold(Context c) { super(c); float s = getResources().getDisplayMetrics().density; ink.setColor(Color.WHITE); ink.setTextAlign(Paint.Align.CENTER); ink.setTypeface(Typeface.DEFAULT_BOLD); ink.setTextSize(17 * getResources().getDisplayMetrics().scaledDensity); arc.setStyle(Paint.Style.STROKE); arc.setStrokeWidth(6 * s); arc.setStrokeCap(Paint.Cap.ROUND); arc.setColor(Color.WHITE); setContentDescription(label()); setClickable(true); setFocusable(true); }

        private String label() { return Store.pick(getContext(), "Hold to stop", "थिचिराख्नुहोस्"); }

        @Override protected void onDraw(Canvas c) {
            float w = getWidth(), h = getHeight(), f = from == 0 ? 0 : Math.min(1f, (SystemClock.uptimeMillis() - from) / (float) NEED), rad = Math.min(w, h) / 2 - arc.getStrokeWidth();
            fill.setColor(from == 0 ? 0x30FFFFFF : 0x48FFFFFF); c.drawCircle(w / 2, h / 2, rad, fill); r.set(w / 2 - rad, h / 2 - rad, w / 2 + rad, h / 2 + rad);
            if (f > 0) c.drawArc(r, -90, 360 * f, false, arc); c.drawText(label(), w / 2, h / 2 - (ink.ascent() + ink.descent()) / 2, ink);
            if (f >= 1) post(AlarmActivity.this::stop); else if (f > 0) postInvalidateOnAnimation();
        }

        @Override public boolean onTouchEvent(MotionEvent e) {
            int a = e.getActionMasked(); if (a == MotionEvent.ACTION_DOWN) { from = SystemClock.uptimeMillis(); invalidate(); } else if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) { from = 0; invalidate(); } return true;
        }

        @Override public boolean performClick() { super.performClick(); AccessibilityManager am = (AccessibilityManager) getContext().getSystemService(ACCESSIBILITY_SERVICE); if (am != null && am.isTouchExplorationEnabled()) stop(); return true; }
    }
}
