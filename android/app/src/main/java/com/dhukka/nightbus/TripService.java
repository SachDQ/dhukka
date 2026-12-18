package com.dhukka.nightbus;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import java.io.InputStreamReader;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Runs for the whole trip, screen off. Feeds GPS to the engine, keeps the booked alarm moving, and rings. */
public final class TripService extends Service implements LocationListener {
    static final String START = "start", STOP = "stop", ACK = "ack", ALARM = "alarm"; private static final int TRIP_ID = 1, NUDGE_ID = 3; private static final String QUIET = "trip1", WAKE = "wake1";
    static volatile TripService live; static volatile String snapshot = "{}"; private static RoadNet roads;

    private final Handler h = new Handler(Looper.getMainLooper()); private LocationManager lm; private NotificationManager nm; private PowerManager.WakeLock lock; private Ringer ringer;
    private TripEngine trip; private JSONObject ask; private String phase = "ride", reason = "", nudge; private long nudgeAt; private int seen, interval, battery = 100; private boolean charging; private long booked; private double total;

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public void onCreate() {
        super.onCreate(); lm = (LocationManager) getSystemService(LOCATION_SERVICE); nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE); ringer = new Ringer(this);
        lock = ((PowerManager) getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "dhukka:trip"); lock.setReferenceCounted(false);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel q = new NotificationChannel(QUIET, Store.pick(this, "Trip in progress", "यात्रा चल्दैछ"), NotificationManager.IMPORTANCE_LOW); q.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC); nm.createNotificationChannel(q);
            NotificationChannel w = new NotificationChannel(WAKE, Store.pick(this, "Wake-up alarm", "उठाउने अलार्म"), NotificationManager.IMPORTANCE_HIGH); w.setSound(null, null); w.enableVibration(false); w.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC); nm.createNotificationChannel(w);
        }
    }

    @Override public int onStartCommand(Intent in, int flags, int id) {
        String a = in == null ? "" : String.valueOf(in.getAction());
        if (STOP.equals(a)) { finish(); return START_NOT_STICKY; }
        if (ACK.equals(a)) { acknowledge(); return START_STICKY; }
        if (ALARM.equals(a)) { change(in.getStringExtra("alarm")); return START_STICKY; }
        SharedPreferences s = Store.of(this); boolean fresh = START.equals(a);
        if (!fresh && (trip != null || !s.getBoolean("trip", false))) { if (trip == null) stopSelf(); return START_STICKY; }
        try { // Android restarts a killed service without a trip attached: pick up the saved one
            ask = new JSONObject(fresh ? in.getStringExtra("trip") : s.getString("ask", "{}"));
            foreground();
            if (roads == null) { InputStreamReader r = new InputStreamReader(getAssets().open("roads.txt"), "UTF-8"); roads = new RoadNet(r); r.close(); }
            long now = System.currentTimeMillis(); trip = new TripEngine(roads, ask.optInt("i", -1), ask.optDouble("lat"), ask.optDouble("lon"), ask.optInt("lead", 20), ask.optBoolean("big", true), now, ask.optBoolean("remind", true));
            seen = 0; phase = "ride"; reason = ""; nudge = null; interval = 0; booked = 0; total = fresh ? 0 : ask.optDouble("total", 0);
            if (fresh) { s.edit().putBoolean("trip", true).putString("ask", ask.toString()).putString("en", plain(ask.optString("en"))).putString("ne", plain(ask.optString("ne"))).remove("crash").remove("last").commit(); ringer.stop(); nm.cancel(AlarmReceiver.WAKE_ID); }
            else trip.book = s.getLong("book", trip.book);
            live = this; if (!lock.isHeld()) lock.acquire(30 * 60 * TripEngine.MIN); listen(5);
            if (ask.has("fromLat") && fresh) feed(now, ask.optDouble("fromLat"), ask.optDouble("fromLon"), 50); else book(trip.book);
            h.removeCallbacks(tick); h.postDelayed(tick, 15000); publish();
        } catch (Exception e) { // not allowed to run right now: leave an alarm booked, never nothing
            trip = null; live = null; if (s.getBoolean("trip", false)) AlarmReceiver.book(this, AlarmReceiver.BOOKED, Math.max(s.getLong("book", 0), System.currentTimeMillis() + 10 * TripEngine.MIN)); stopSelf();
        }
        return START_STICKY;
    }

    private static String plain(String n) { int k = n.indexOf(" ("); return k > 0 ? n.substring(0, k) : n; }

    private void foreground() { if (Build.VERSION.SDK_INT >= 29) startForeground(TRIP_ID, quiet(), ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION); else startForeground(TRIP_ID, quiet()); }

    /** The note on the lock screen. It also asks whoever sits next to you. */
    private Notification quiet() {
        String en = plain(ask.optString("en")), ne = plain(ask.optString("ne")); boolean n = Store.ne(this); boolean known = trip != null && !Double.isNaN(trip.km);
        String title = n ? "कृपया मलाई " + ne + "मा उठाइदिनुहोला" : "Please wake me at " + en;
        String text = known ? (n ? Math.round(trip.km) + " किमी बाँकी, करिब " + time(trip.etaLikely(), true) : Math.round(trip.km) + " km to go, about " + time(trip.etaLikely(), false)) : (n ? "GPS खोज्दै" : "Finding GPS");
        PendingIntent open = PendingIntent.getActivity(this, 14, new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, QUIET) : new Notification.Builder(this).setPriority(Notification.PRIORITY_LOW);
        if (total > 0 && known) b.setProgress(100, (int) Math.max(0, Math.min(100, 100 - 100 * trip.km / total)), false);
        if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        return b.setSmallIcon(R.drawable.ic_bus).setContentTitle(title).setContentText(text).setColor(0xFFE8364F).setOngoing(true).setOnlyAlertOnce(true).setShowWhen(false).setVisibility(Notification.VISIBILITY_PUBLIC).setCategory(Notification.CATEGORY_NAVIGATION).setContentIntent(open).build();
    }

    private static String time(double m, boolean ne) { int t = (int) Math.max(1, Math.round(m)), hr = t / 60, mn = t % 60; return (hr > 0 ? hr + (ne ? " घण्टा " : " h ") : "") + mn + (ne ? " मिनेट" : " min"); }

    /* ---------- GPS ---------- */
    private void listen(int seconds) {
        if (seconds == interval) return; if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) return;
        interval = seconds; lm.removeUpdates(this);
        for (String p : new String[]{LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER}) try { if (lm.getAllProviders().contains(p)) lm.requestLocationUpdates(p, seconds * 1000L, 0f, this, Looper.getMainLooper()); } catch (RuntimeException ignored) { }
    }

    @Override public void onLocationChanged(Location l) {
        if (trip == null || SystemClock.elapsedRealtimeNanos() - l.getElapsedRealtimeNanos() > 60e9) return; // an old position must never push the alarm later
        double acc = l.hasAccuracy() ? l.getAccuracy() : 100; long now = System.currentTimeMillis();
        if (LocationManager.NETWORK_PROVIDER.equals(l.getProvider())) acc = Math.max(acc, 201); // mast position: only used when GPS has gone quiet
        feed(now, l.getLatitude(), l.getLongitude(), acc);
    }

    @Override public void onProviderDisabled(String p) { }
    @Override public void onProviderEnabled(String p) { interval = 0; listen(trip == null ? 5 : trip.nextIn()); }
    @Override public void onStatusChanged(String p, int s, Bundle b) { }

    private void feed(long now, double la, double lo, double acc) {
        trip.fix(now, la, lo, acc); if (total <= 0 && !Double.isNaN(trip.km)) { total = trip.km; try { ask.put("total", total); Store.of(this).edit().putString("ask", ask.toString()).apply(); } catch (JSONException ignored) { } }
        if (trip.arrived && "awake".equals(phase)) { finish(); return; }
        react(); listen(trip.nextIn()); book(trip.book); nm.notify(TRIP_ID, quiet()); publish();
    }

    private final Runnable tick = new Runnable() {
        @Override public void run() {
            if (trip == null) return; h.postDelayed(this, 30000); BatteryManager bm = (BatteryManager) getSystemService(BATTERY_SERVICE); battery = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY); charging = bm.isCharging(); if (battery <= 0 || battery > 100) battery = 100;
            trip.tick(System.currentTimeMillis(), battery, charging); react(); publish();
        }
    };

    /* ---------- the booked alarm ---------- */
    private void book(long when) {
        long now = System.currentTimeMillis(); when = Math.max(when, now + 4 * TripEngine.MIN); boolean soon = when - now < 25 * TripEngine.MIN;
        if (booked > now && when > booked && when - booked < (soon ? 2 : 10) * TripEngine.MIN) return; // close enough, and early is the safe side
        booked = when; AlarmReceiver.book(this, AlarmReceiver.BOOKED, when); Store.of(this).edit().putLong("book", when).putString("km", near(trip.km)).putString("min", "" + Math.round(trip.etaLikely())).apply();
    }

    /** Android reached the booked time while we are still running. */
    void onBooked() {
        if (trip == null) return; long now = System.currentTimeMillis(); booked = 0; trip.tick(now, battery, charging); react(); publish();
        if ("ride".equals(phase)) book(Math.max(trip.book, now + 3 * TripEngine.MIN));
    }

    private static String near(double km) { return Double.isNaN(km) ? "?" : km < 10 ? String.format(Locale.US, "%.1f", km) : "" + Math.round(km); }

    /** How early to wake, and whether to remind at 7 and 5 minutes, changed during the trip. */
    private void change(String json) {
        if (trip == null || json == null) return;
        try { JSONObject o = new JSONObject(json); trip.lead = o.optInt("lead", trip.lead); trip.remind = o.optBoolean("remind", trip.remind); ask.put("lead", trip.lead).put("remind", trip.remind); Store.of(this).edit().putString("ask", ask.toString()).apply(); }
        catch (JSONException ignored) { return; }
        trip.rebook(); book(trip.book); publish();
    }

    /* ---------- ringing ---------- */
    /** 7 and 5 minutes before: a short chime, a buzz and a note, not the full alarm. */
    private void nudge(String kind) {
        nudge = kind; nudgeAt = System.currentTimeMillis(); ringer.chime(); boolean ne = Store.ne(this); String d = plain(ask.optString(ne ? "ne" : "en")); boolean seven = "soon7".equals(kind);
        String text = ne ? d + " करिब " + (seven ? "७" : "५") + " मिनेटमा। " + (seven ? "तयार हुनुहोस्।" : "सामान मिलाउनुहोस्।") : d + " in about " + (seven ? 7 : 5) + " min. " + (seven ? "Get ready." : "Pack your things.");
        PendingIntent open = PendingIntent.getActivity(this, 15, new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, WAKE) : new Notification.Builder(this).setPriority(Notification.PRIORITY_HIGH);
        nm.notify(NUDGE_ID, b.setSmallIcon(R.drawable.ic_bus).setContentTitle(Store.pick(this, "Getting close", "नजिक आइपुग्दै")).setContentText(text).setCategory(Notification.CATEGORY_REMINDER).setVisibility(Notification.VISIBILITY_PUBLIC).setColor(0xFFE8364F).setAutoCancel(true).setContentIntent(open).build());
    }

    private void react() {
        while (trip != null && seen < trip.events.size()) {
            TripEngine.Event e = trip.events.get(seen++);
            if ("soon7".equals(e.kind) || "soon5".equals(e.kind)) { if (!ringer.on()) nudge(e.kind); continue; }
            if (ringer.on() && !"near".equals(e.kind) && !"passed".equals(e.kind)) continue; // do not talk over a louder alarm
            nm.cancel(NUDGE_ID);
            phase = "ring"; reason = e.kind; Store.of(this).edit().putString("reason", reason).putString("km", near(trip.km)).putString("min", "" + Math.max(1, Math.round(trip.etaLikely()))).putInt("battery", battery).commit();
            ringer.start("soon2".equals(reason)); h.removeCallbacks(hush); h.postDelayed(hush, ("near".equals(reason) || "lost".equals(reason) || "passed".equals(reason) ? 20 : 3) * TripEngine.MIN); Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, WAKE) : new Notification.Builder(this).setPriority(Notification.PRIORITY_MAX); nm.notify(AlarmReceiver.WAKE_ID, AlarmReceiver.dress(this, b).build());
        }
    }

    /** Nobody answered. Save the battery, keep the red screen up, and let the next event ring again. */
    private final Runnable hush = new Runnable() { @Override public void run() { ringer.stop(); } };

    private void acknowledge() {
        h.removeCallbacks(hush); ringer.stop(); nm.cancel(AlarmReceiver.WAKE_ID); nm.cancel(NUDGE_ID); if (trip == null) { if (live == null) stopSelf(); return; }
        phase = trip.rung.containsKey("near") ? "awake" : "ride"; reason = ""; publish();
    }

    private void publish() {
        if (trip == null) { snapshot = "{}"; return; }
        try {
            JSONObject o = new JSONObject(); o.put("phase", Double.isNaN(trip.km) ? "" : phase).put("reason", reason).put("destI", ask.optInt("i", -1)).put("dLat", ask.optDouble("lat", 0)).put("dLon", ask.optDouble("lon", 0)).put("dEn", ask.optString("en")).put("dNe", ask.optString("ne"));
            o.put("lead", trip.lead).put("remind", trip.remind).put("big", ask.optBoolean("big", true)).put("book", trip.book); if (nudge != null) o.put("nudge", nudge).put("nudgeAt", nudgeAt); o.put("tFix", trip.tFix).put("to", trip.to).put("passed", new JSONArray(trip.passed)).put("offRoad", trip.offRoad).put("battery", battery);
            if (!Double.isNaN(trip.km)) o.put("km", trip.km).put("eta", trip.etaLikely()).put("alarm", trip.tFix + (long) (Math.max(0, trip.etaLikely() * 0.85 - trip.lead) * TripEngine.MIN)).put("total", Math.max(total, 1)).put("lat", trip.lat).put("lon", trip.lon);
            else { // just restarted and no GPS yet: show where the bus was last seen, with its real age
                JSONObject was = new JSONObject(Store.of(this).getString("last", "{}")); if (was.has("km")) { was.put("phase", phase).put("reason", reason).put("book", trip.book).put("battery", battery); o = was; }
            }
            snapshot = o.toString(); if (!Double.isNaN(trip.km)) Store.of(this).edit().putString("last", snapshot).apply();
        } catch (JSONException e) { snapshot = "{}"; }
    }

    private void finish() {
        if (trip != null) trip.ended = true; trip = null; live = null; snapshot = "{}"; h.removeCallbacks(tick); h.removeCallbacks(hush); lm.removeUpdates(this); ringer.stop(); AlarmReceiver.cancel(this); nm.cancel(NUDGE_ID); Store.of(this).edit().putBoolean("trip", false).commit();
        if (lock.isHeld()) lock.release(); stopForeground(true); stopSelf();
    }

    /** The phone is closing us. The booked alarm stays set on purpose; only finish() removes it. */
    @Override public void onDestroy() { h.removeCallbacks(tick); h.removeCallbacks(hush); lm.removeUpdates(this); ringer.stop(); if (lock.isHeld()) lock.release(); live = null; snapshot = "{}"; trip = null; super.onDestroy(); }
}
