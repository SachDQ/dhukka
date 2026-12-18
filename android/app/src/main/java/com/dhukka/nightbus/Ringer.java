package com.dhukka.nightbus;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;

/** Makes the noise. Uses the alarm channel, so silent mode and Do Not Disturb (with alarms allowed) do not mute it. */
final class Ringer {
    static final AudioAttributes ALARM = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
    private final Context c; private final Handler h = new Handler(Looper.getMainLooper());
    private MediaPlayer mp; private Vibrator vib; private int oldVolume = -1; private float loud;

    Ringer(Context c) { this.c = c.getApplicationContext(); }

    boolean on() { return mp != null || vib != null; }

    void start(boolean soft) {
        stop();
        try {
            AudioManager am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE); int max = am.getStreamMaxVolume(AudioManager.STREAM_ALARM), now = am.getStreamVolume(AudioManager.STREAM_ALARM), want = (int) Math.ceil(max * (soft ? 0.5 : 0.9));
            if (now < want) { oldVolume = now; am.setStreamVolume(AudioManager.STREAM_ALARM, want, 0); }
        } catch (RuntimeException ignored) { /* some phones forbid this in Do Not Disturb; ring at the current volume */ }
        try {
            mp = new MediaPlayer(); mp.setAudioAttributes(ALARM); mp.setWakeMode(c, PowerManager.PARTIAL_WAKE_LOCK);
            AssetFileDescriptor f = c.getResources().openRawResourceFd(R.raw.alarm); mp.setDataSource(f.getFileDescriptor(), f.getStartOffset(), f.getLength()); f.close();
            mp.setLooping(true); mp.prepare(); loud = soft ? 0.3f : 0.15f; mp.setVolume(loud, loud); mp.start(); if (!soft) h.postDelayed(louder, 1500);
        } catch (Exception e) { if (mp != null) mp.release(); mp = null; }
        vib = (Vibrator) c.getSystemService(Context.VIBRATOR_SERVICE); long[] p = soft ? new long[]{0, 300, 200, 300, 2500} : new long[]{0, 700, 250, 700, 250, 1000, 500};
        try { if (Build.VERSION.SDK_INT >= 26) vib.vibrate(VibrationEffect.createWaveform(p, 0), ALARM); else vib.vibrate(p, 0, ALARM); } catch (RuntimeException ignored) { }
    }

    /** A short two-note chime and one buzz, for the 7 and 5 minute reminders. Leaves on() false, so a real alarm still takes over. */
    void chime() {
        try {
            final MediaPlayer m = new MediaPlayer(); m.setAudioAttributes(ALARM); AssetFileDescriptor f = c.getResources().openRawResourceFd(R.raw.chime); m.setDataSource(f.getFileDescriptor(), f.getStartOffset(), f.getLength()); f.close();
            m.prepare(); m.setVolume(0.6f, 0.6f); m.start(); h.postDelayed(() -> { try { m.stop(); } catch (IllegalStateException ignored) { } m.release(); }, 2500);
        } catch (Exception ignored) { /* no sound: the buzz and the note still come */ }
        try {
            final Vibrator v = (Vibrator) c.getSystemService(Context.VIBRATOR_SERVICE); long[] p = {0, 220, 120, 220};
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createWaveform(p, -1), ALARM); else v.vibrate(p, -1, ALARM);
            h.postDelayed(v::cancel, 1500);
        } catch (RuntimeException ignored) { }
    }

    private final Runnable louder = new Runnable() {
        @Override public void run() { if (mp == null) return; loud = Math.min(1f, loud + 0.08f); try { mp.setVolume(loud, loud); } catch (IllegalStateException e) { return; } if (loud < 1f) h.postDelayed(this, 1500); }
    };

    void stop() {
        h.removeCallbacks(louder);
        if (mp != null) { try { mp.stop(); } catch (IllegalStateException ignored) { } mp.release(); mp = null; }
        if (vib != null) { vib.cancel(); vib = null; }
        if (oldVolume >= 0) { try { ((AudioManager) c.getSystemService(Context.AUDIO_SERVICE)).setStreamVolume(AudioManager.STREAM_ALARM, oldVolume, 0); } catch (RuntimeException ignored) { } oldVolume = -1; }
    }
}
