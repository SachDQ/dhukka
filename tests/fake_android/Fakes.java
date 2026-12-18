// Stand-ins for the parts of Android the service touches, with a clock we control. Split into real files by run.sh at each //FILE line.
//FILE fake/World.java
package fake;
import java.util.*;
public class World {
    public static long now = 1_800_000_000_000L; public static int sdk = 34, battery = 90; public static boolean charging, refuseForeground;
    public static final class Job { public long at; public Runnable r; } public static final List<Job> jobs = new ArrayList<>();
    public static final Map<String, Object> prefs = new HashMap<>(); public static final Map<Integer, android.app.Notification> notes = new HashMap<>();
    public static android.location.LocationListener listener; public static long interval, lastFix; public static long alarmAt; public static android.content.Intent alarm; public static int alarmSets, buzz; public static boolean foreground, stopped, lock;
    public static void run() { for (boolean more = true; more; ) { more = false; for (Job j : new ArrayList<>(jobs)) if (j.at <= now && jobs.remove(j)) { j.r.run(); more = true; } } }
    public static void die() { jobs.clear(); listener = null; foreground = false; lock = false; buzz = 0; }                       // the phone kills the process: alarms and prefs survive
    public static void reset() { die(); prefs.clear(); notes.clear(); alarm = null; alarmSets = 0; battery = 90; charging = false; refuseForeground = false; stopped = false; }
}
//FILE android/content/ContextWrapper.java
package android.content;
public abstract class ContextWrapper extends Context {
    public ContextWrapper(Context b) { }
    public Object getSystemService(String n) { switch (n) { case "alarm": return new android.app.AlarmManager(); case "notification": return new android.app.NotificationManager(); case "location": return new android.location.LocationManager(); case "power": return new android.os.PowerManager(); case "vibrator": return new android.os.Vibrator(); case "batterymanager": return new android.os.BatteryManager(); case "audio": return new android.media.AudioManager(); } return null; }
    public Context getApplicationContext() { return this; } public int checkSelfPermission(String p) { return 0; } public String getPackageName() { return "com.dhukka.nightbus"; } public android.content.res.Resources getResources() { return null; }
    public android.content.res.AssetManager getAssets() { return new android.content.res.AssetManager(); } public SharedPreferences getSharedPreferences(String n, int m) { return new fake.Prefs(); }
}
//FILE fake/Prefs.java
package fake;
import android.content.SharedPreferences; import java.util.*;
public class Prefs implements SharedPreferences, SharedPreferences.Editor {
    Map<String, Object> p = World.prefs; @SuppressWarnings("unchecked") private <T> T g(String k, T d) { Object o = p.get(k); return o == null ? d : (T) o; }
    public Map<String, ?> getAll() { return p; } public String getString(String k, String d) { return g(k, d); } public Set<String> getStringSet(String k, Set<String> d) { return g(k, d); } public int getInt(String k, int d) { return g(k, d); } public long getLong(String k, long d) { return g(k, d); } public float getFloat(String k, float d) { return g(k, d); } public boolean getBoolean(String k, boolean d) { return g(k, d); }
    public boolean contains(String k) { return p.containsKey(k); } public Editor edit() { return this; } public void registerOnSharedPreferenceChangeListener(OnSharedPreferenceChangeListener l) { } public void unregisterOnSharedPreferenceChangeListener(OnSharedPreferenceChangeListener l) { }
    public Editor putString(String k, String v) { p.put(k, v); return this; } public Editor putStringSet(String k, Set<String> v) { p.put(k, v); return this; } public Editor putInt(String k, int v) { p.put(k, v); return this; } public Editor putLong(String k, long v) { p.put(k, v); return this; } public Editor putFloat(String k, float v) { p.put(k, v); return this; } public Editor putBoolean(String k, boolean v) { p.put(k, v); return this; }
    public Editor remove(String k) { p.remove(k); return this; } public Editor clear() { p.clear(); return this; } public boolean commit() { return true; } public void apply() { }
}
//FILE android/content/res/AssetManager.java
package android.content.res;
public final class AssetManager { public java.io.InputStream open(String n) throws java.io.IOException { return new java.io.FileInputStream("shared/" + n); } }
//FILE android/app/Service.java
package android.app;
public abstract class Service extends android.content.ContextWrapper {
    public Service() { super(null); } public void onCreate() { } public void onDestroy() { } public int onStartCommand(android.content.Intent i, int f, int s) { return 1; }
    public final void startForeground(int id, Notification n) { startForeground(id, n, 8); }
    public final void startForeground(int id, Notification n, int type) { if (fake.World.refuseForeground) throw new SecurityException("not allowed from the background"); if (type != 8) throw new IllegalArgumentException("wrong type " + type); fake.World.foreground = true; fake.World.notes.put(id, n); }
    public final void stopForeground(boolean r) { fake.World.foreground = false; fake.World.notes.remove(1); } public final void stopSelf() { fake.World.stopped = true; }
}
//FILE android/os/Handler.java
package android.os;
public class Handler { public Handler() { } public Handler(Looper l) { } public final boolean postDelayed(Runnable r, long ms) { fake.World.Job j = new fake.World.Job(); j.at = fake.World.now + ms; j.r = r; fake.World.jobs.add(j); return true; } public final void removeCallbacks(Runnable r) { fake.World.jobs.removeIf(j -> j.r == r); } }
//FILE android/os/SystemClock.java
package android.os;
public final class SystemClock { public static long elapsedRealtimeNanos() { return (fake.World.now - 1_700_000_000_000L) * 1_000_000L; } public static long uptimeMillis() { return fake.World.now - 1_700_000_000_000L; } }
//FILE android/os/Build.java
package android.os;
public class Build { public static final String MANUFACTURER = System.getProperty("maker", "Xiaomi"), BRAND = "Redmi"; public static class VERSION { public static final int SDK_INT = Integer.getInteger("sdk", 34); } }
//FILE android/os/PowerManager.java
package android.os;
public final class PowerManager { public static final int PARTIAL_WAKE_LOCK = 1; public WakeLock newWakeLock(int l, String t) { return new WakeLock(); } public boolean isPowerSaveMode() { return false; } public boolean isIgnoringBatteryOptimizations(String p) { return true; }
    public final class WakeLock { public void setReferenceCounted(boolean b) { } public void acquire(long ms) { fake.World.lock = true; } public boolean isHeld() { return fake.World.lock; } public void release() { if (!fake.World.lock) throw new RuntimeException("under-locked"); fake.World.lock = false; } } }
//FILE android/os/BatteryManager.java
package android.os;
public class BatteryManager { public int getIntProperty(int p) { return fake.World.battery; } public boolean isCharging() { return fake.World.charging; } }
//FILE android/os/Vibrator.java
package android.os;
public class Vibrator { public void vibrate(VibrationEffect e, android.media.AudioAttributes a) { fake.World.buzz++; } public void vibrate(long[] p, int r, android.media.AudioAttributes a) { fake.World.buzz++; } public void cancel() { fake.World.buzz = 0; } }
//FILE android/media/AudioAttributes.java
package android.media;
public final class AudioAttributes { public static class Builder { public Builder setUsage(int u) { if (u != 4) throw new IllegalArgumentException("not the alarm channel"); return this; } public Builder setContentType(int c) { return this; } public AudioAttributes build() { return new AudioAttributes(); } } }
//FILE android/media/AudioManager.java
package android.media;
public class AudioManager { public int getStreamMaxVolume(int s) { return 7; } public int getStreamVolume(int s) { return 2; } public void setStreamVolume(int s, int v, int f) { if (s != 4) throw new IllegalArgumentException("not the alarm stream"); } }
//FILE android/location/LocationManager.java
package android.location;
public class LocationManager { public java.util.List<String> getAllProviders() { return java.util.Arrays.asList("gps", "network"); } public boolean isProviderEnabled(String p) { return true; } public void removeUpdates(LocationListener l) { fake.World.listener = null; }
    public void requestLocationUpdates(String p, long ms, float m, LocationListener l, android.os.Looper o) { fake.World.listener = l; if (p.equals("gps")) fake.World.interval = ms; } }
//FILE android/location/Location.java
package android.location;
public class Location { String p; double a, o; float c; long n; public Location(String p) { this.p = p; } public Location set(double a, double o, float c) { this.a = a; this.o = o; this.c = c; n = android.os.SystemClock.elapsedRealtimeNanos(); return this; }
    public double getLatitude() { return a; } public double getLongitude() { return o; } public boolean hasAccuracy() { return true; } public float getAccuracy() { return c; } public String getProvider() { return p; } public long getElapsedRealtimeNanos() { return n; } public long getTime() { return fake.World.now; } }
//FILE android/app/AlarmManager.java
package android.app;
public class AlarmManager { public static final int RTC_WAKEUP = 0; public static final class AlarmClockInfo { final long t; public AlarmClockInfo(long t, PendingIntent p) { this.t = t; } public long getTriggerTime() { return t; } }
    public boolean canScheduleExactAlarms() { return true; } public void setAlarmClock(AlarmClockInfo i, PendingIntent p) { set(i.t, p); } public void setAndAllowWhileIdle(int k, long t, PendingIntent p) { set(t, p); } public void cancel(PendingIntent p) { if (p.code == 10) fake.World.alarm = null; }
    private void set(long t, PendingIntent p) { if (!p.kind.equals("broadcast")) throw new IllegalArgumentException(); if (p.code == 10) { fake.World.alarmAt = t; fake.World.alarm = p.intent; fake.World.alarmSets++; } } }
//FILE android/app/PendingIntent.java
package android.app;
public final class PendingIntent { public String kind; public int code; public android.content.Intent intent; static PendingIntent of(String k, int c, android.content.Intent i, int f) { if ((f & (1 << 26)) == 0) throw new IllegalArgumentException("must be immutable"); PendingIntent p = new PendingIntent(); p.kind = k; p.code = c; p.intent = i; return p; }
    public static PendingIntent getBroadcast(android.content.Context c, int r, android.content.Intent i, int f) { return of("broadcast", r, i, f); } public static PendingIntent getActivity(android.content.Context c, int r, android.content.Intent i, int f) { return of("activity", r, i, f); } }
//FILE android/content/Intent.java
package android.content;
public class Intent { public static final String ACTION_BOOT_COMPLETED = "android.intent.action.BOOT_COMPLETED"; String a; java.util.Map<String, Object> x = new java.util.HashMap<>(); public Class<?> to; public Intent() { } public Intent(Context c, Class<?> k) { to = k; } public Intent(String a) { this.a = a; } public Intent(String a, android.net.Uri u) { this.a = a; } public Intent setAction(String s) { a = s; return this; } public String getAction() { return a; } public Intent putExtra(String k, String v) { x.put(k, v); return this; } public Intent putExtra(String k, boolean v) { x.put(k, v); return this; } public String getStringExtra(String k) { return (String) x.get(k); } public Intent addFlags(int f) { return this; } }
//FILE android/app/NotificationManager.java
package android.app;
public class NotificationManager { java.util.Set<String> ch = C; static java.util.Set<String> C = new java.util.HashSet<>(); public void createNotificationChannel(NotificationChannel c) { C.add(c.id); } public void notify(int i, Notification n) { if (n.channel != null && !C.contains(n.channel)) throw new RuntimeException("channel missing " + n.channel); fake.World.notes.put(i, n); } public void cancel(int i) { fake.World.notes.remove(i); } }
//FILE android/app/NotificationChannel.java
package android.app;
public final class NotificationChannel { String id; int imp; public android.net.Uri sound; public boolean soundSet; public NotificationChannel(String id, CharSequence n, int i) { this.id = id; imp = i; } public void setSound(android.net.Uri u, android.media.AudioAttributes a) { soundSet = a != null; } public void enableVibration(boolean b) { } public void setVibrationPattern(long[] p) { } public void setLockscreenVisibility(int v) { } }
//FILE android/app/Notification.java
package android.app;
public class Notification { public static final int FLAG_INSISTENT = 4; public int flags; public String channel, title, text; public PendingIntent full; public int progress;
    public static abstract class Style { } public static class BigTextStyle extends Style { public BigTextStyle bigText(CharSequence c) { return this; } }
    public static class Builder { Notification n = new Notification(); public Builder(android.content.Context c, String ch) { n.channel = ch; } public Builder(android.content.Context c) { } public Builder setSmallIcon(int i) { return this; } public Builder setContentTitle(CharSequence c) { n.title = "" + c; return this; } public Builder setContentText(CharSequence c) { n.text = "" + c; return this; } public Builder setStyle(Style s) { return this; } public Builder setCategory(String s) { return this; } public Builder setVisibility(int v) { return this; } public Builder setColor(int c) { return this; } public Builder setOngoing(boolean b) { return this; } public Builder setAutoCancel(boolean b) { return this; } public Builder setContentIntent(PendingIntent p) { return this; }
        public Builder setFullScreenIntent(PendingIntent p, boolean h) { n.full = p; return this; } public Builder setProgress(int m, int p, boolean i) { n.progress = p; return this; } public Builder setForegroundServiceBehavior(int b) { return this; } public Builder setOnlyAlertOnce(boolean b) { return this; } public Builder setShowWhen(boolean b) { return this; } public Builder setPriority(int p) { return this; } public Builder setSound(android.net.Uri u, android.media.AudioAttributes a) { return this; } public Builder setVibrate(long[] p) { return this; } public Notification build() { return n; } } }
//FILE org/json/JSONException.java
package org.json; public class JSONException extends Exception { public JSONException(String s) { super(s); } }
//FILE org/json/JSONArray.java
package org.json;
public class JSONArray { final java.util.List<Object> l = new java.util.ArrayList<>(); public JSONArray() { } public JSONArray(java.util.Collection<?> c) { l.addAll(c); } public JSONArray put(Object o) { l.add(o); return this; } public String toString() { StringBuilder b = new StringBuilder("["); for (Object o : l) { if (b.length() > 1) b.append(','); b.append(JSONObject.str(o)); } return b.append(']').toString(); } }
//FILE org/json/JSONObject.java
package org.json;
import java.util.*;
public class JSONObject { final Map<String, Object> m = new LinkedHashMap<>(); public JSONObject() { }
    public JSONObject(String s) throws JSONException { if (s == null) throw new NullPointerException(); int[] i = {0}; Object o = val(s, i); if (!(o instanceof JSONObject)) throw new JSONException("not an object"); m.putAll(((JSONObject) o).m); }
    private static void ws(String s, int[] i) { while (i[0] < s.length() && s.charAt(i[0]) <= ' ') i[0]++; }
    private static Object val(String s, int[] i) throws JSONException { ws(s, i); char c = s.charAt(i[0]); if (c == '{') { JSONObject o = new JSONObject(); i[0]++; ws(s, i); if (s.charAt(i[0]) == '}') { i[0]++; return o; } for (; ; ) { ws(s, i); String k = (String) val(s, i); ws(s, i); i[0]++; o.m.put(k, val(s, i)); ws(s, i); if (s.charAt(i[0]++) == '}') return o; } } if (c == '[') { JSONArray a = new JSONArray(); i[0]++; ws(s, i); if (s.charAt(i[0]) == ']') { i[0]++; return a; } for (; ; ) { a.put(val(s, i)); ws(s, i); if (s.charAt(i[0]++) == ']') return a; } }
        if (c == '"') { StringBuilder b = new StringBuilder(); for (i[0]++; s.charAt(i[0]) != '"'; i[0]++) { char d = s.charAt(i[0]); if (d == '\\') d = s.charAt(++i[0]); b.append(d); } i[0]++; return b.toString(); } int f = i[0]; while (i[0] < s.length() && ",}] ".indexOf(s.charAt(i[0])) < 0) i[0]++; String t = s.substring(f, i[0]); if (t.equals("true") || t.equals("false")) return t.equals("true"); if (t.equals("null")) return null; return Double.valueOf(t); }
    static String str(Object o) { if (o instanceof String) return '"' + ((String) o).replace("\\", "\\\\").replace("\"", "\\\"") + '"'; if (o instanceof Double && (Double) o == Math.rint((Double) o) && Math.abs((Double) o) < 1e15) return Long.toString(((Double) o).longValue()); return String.valueOf(o); }
    private JSONObject p(String k, Object v) { m.put(k, v); return this; } private static double ok(double d) throws JSONException { if (Double.isNaN(d) || Double.isInfinite(d)) throw new JSONException("Forbidden numeric value: " + d); return d; }
    public JSONObject put(String k, Object v) throws JSONException { return p(k, v); } public JSONObject put(String k, boolean v) throws JSONException { return p(k, v); } public JSONObject put(String k, int v) throws JSONException { return p(k, (double) v); } public JSONObject put(String k, long v) throws JSONException { return p(k, v); } public JSONObject put(String k, double v) throws JSONException { return p(k, ok(v)); }
    public boolean has(String k) { return m.containsKey(k); } public int optInt(String k, int d) { Object o = m.get(k); return o instanceof Number ? ((Number) o).intValue() : d; } public double optDouble(String k) { return optDouble(k, Double.NaN); } public double optDouble(String k, double d) { Object o = m.get(k); return o instanceof Number ? ((Number) o).doubleValue() : d; } public String optString(String k) { Object o = m.get(k); return o == null ? "" : o.toString(); } public boolean optBoolean(String k, boolean d) { Object o = m.get(k); return o instanceof Boolean ? (Boolean) o : d; } public long getLong(String k) throws JSONException { return ((Number) m.get(k)).longValue(); }
    public String toString() { StringBuilder b = new StringBuilder("{"); for (Map.Entry<String, Object> e : m.entrySet()) { if (b.length() > 1) b.append(','); b.append(str(e.getKey())).append(':').append(str(e.getValue())); } return b.append('}').toString(); } }
