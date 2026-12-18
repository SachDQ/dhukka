package com.dhukka.nightbus;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Insets;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.media.AudioManager;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Shows the screens from web/ and answers their questions about this phone. The app has no internet permission at all. */
public final class MainActivity extends Activity implements LocationListener {
    private WebView web; private LocationManager lm; private volatile Location where; private boolean looking;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); lm = (LocationManager) getSystemService(LOCATION_SERVICE); FrameLayout f = new FrameLayout(this); f.setBackgroundColor(0xFF0A1029); web = new WebView(this); web.setBackgroundColor(0xFF0A1029); f.addView(web, new FrameLayout.LayoutParams(-1, -1)); setContentView(f);
        f.setOnApplyWindowInsetsListener((v, i) -> {
            if (Build.VERSION.SDK_INT >= 30) { Insets s = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime()); v.setPadding(s.left, s.top, s.right, s.bottom); return WindowInsets.CONSUMED; }
            v.setPadding(i.getSystemWindowInsetLeft(), i.getSystemWindowInsetTop(), i.getSystemWindowInsetRight(), i.getSystemWindowInsetBottom()); return i.consumeSystemWindowInsets();
        });
        web.getSettings().setJavaScriptEnabled(true); web.getSettings().setDomStorageEnabled(true); web.getSettings().setTextZoom(100); web.addJavascriptInterface(new Bridge(), "DhukkaNative"); web.loadUrl("file:///android_asset/index.html"); resume(getIntent());
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); resume(i); }

    /** The phone's back button goes back one screen, like the arrow. During a trip it only hides the app; the trip goes on. */
    @Override public void onBackPressed() {
        web.evaluateJavascript("window.dhukkaBack?dhukkaBack():'leave'", v -> {
            String r = v == null ? "" : v.replace("\"", "");
            if ("done".equals(r)) return; if ("hide".equals(r)) { moveTaskToBack(true); return; }
            MainActivity.super.onBackPressed();
        });
    }

    /** A trip the phone killed is started again as soon as the app is open. */
    private void resume(Intent i) {
        SharedPreferences s = Store.of(this); if (TripService.live != null || !s.getBoolean("trip", false)) return;
        if (Store.over(this)) { s.edit().putBoolean("trip", false).commit(); AlarmReceiver.cancel(this); return; }
        try { if (s.getString("ask", "").length() > 2 && has(Manifest.permission.ACCESS_FINE_LOCATION)) { AlarmReceiver.cancel(this); run(new Intent(this, TripService.class).setAction("again")); } } catch (RuntimeException ignored) { }
    }

    private void run(Intent i) { if (Build.VERSION.SDK_INT >= 26) startForegroundService(i); else startService(i); }

    private boolean has(String p) { return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }

    @Override protected void onResume() { super.onResume(); look(); tell(); }
    @Override protected void onPause() { super.onPause(); lm.removeUpdates(this); looking = false; }
    @Override public void onRequestPermissionsResult(int c, String[] p, int[] r) { super.onRequestPermissionsResult(c, p, r); looking = false; look(); tell(); }

    private void tell() { web.evaluateJavascript("window.onDhukka&&onDhukka()", null); }

    private void look() { // only while the app is open and no trip is running
        if (looking || TripService.live != null || !has(Manifest.permission.ACCESS_FINE_LOCATION)) return; looking = true;
        for (String p : new String[]{LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER}) try {
            if (!lm.getAllProviders().contains(p)) continue; Location l = lm.getLastKnownLocation(p); if (l != null && System.currentTimeMillis() - l.getTime() < 120000 && where == null) where = l; lm.requestLocationUpdates(p, 2000, 0f, this, Looper.getMainLooper());
        } catch (RuntimeException ignored) { }
    }

    @Override public void onLocationChanged(Location l) { Location w = where; if (w == null || l.getAccuracy() <= w.getAccuracy() * 1.5f || l.getTime() - w.getTime() > 30000) { where = l; tell(); } }
    @Override public void onProviderEnabled(String p) { tell(); }
    @Override public void onProviderDisabled(String p) { tell(); }
    @Override public void onStatusChanged(String p, int s, Bundle b) { }

    private static String brand() { return (Build.MANUFACTURER + " " + Build.BRAND).toLowerCase(Locale.US); }

    /** The setting each brand hides, in the words its own menus use. Null where nothing extra is needed. */
    private static String[] brandNote() {
        String b = brand();
        if (xiaomi(b)) return new String[]{"Turn on Autostart, set battery to No restrictions, and lock the app in recent apps", "Autostart अन, ब्याट्री No restrictions, र recent apps मा लक गर्नुहोस्"};
        if (b.contains("oppo") || b.contains("realme") || b.contains("oneplus")) return new String[]{"Allow auto launch and background activity, and turn off Sleep standby optimisation", "Auto launch र background activity अन, Sleep standby optimisation अफ गर्नुहोस्"};
        if (b.contains("vivo") || b.contains("iqoo")) return new String[]{"Allow Autostart and high background power use, and turn off Sleep mode", "Autostart र high background power अन, Sleep mode अफ गर्नुहोस्"};
        if (b.contains("samsung")) return new String[]{"Set battery to Unrestricted, and add the app to Never sleeping apps", "ब्याट्री Unrestricted र Never sleeping apps मा राख्नुहोस्"};
        if (b.contains("huawei") || b.contains("honor")) return new String[]{"App launch: manage by hand, and allow all three switches", "App launch मा तीनवटै स्विच अन गर्नुहोस्"};
        if (b.contains("tecno") || b.contains("infinix") || b.contains("itel")) return new String[]{"Allow auto-start in Phone Master and lock the app in recent apps", "Phone Master मा auto-start अन र recent apps मा लक गर्नुहोस्"};
        return null;
    }

    /** Xiaomi and Vivo keep one more switch: without it the alarm rings but its screen stays behind the lock. */
    private static String[] lockNote() {
        String b = brand();
        if (xiaomi(b)) return new String[]{"Under Other permissions, allow Show on Lock screen and pop-ups in the background", "Other permissions मा Show on Lock screen र background pop-up अन गर्नुहोस्"};
        if (b.contains("vivo") || b.contains("iqoo")) return new String[]{"Under Permissions, allow Display on lock screen and background pop-ups", "Permissions मा Display on lock screen र background pop-up अन गर्नुहोस्"};
        return null;
    }

    private static boolean xiaomi(String b) { return b.contains("xiaomi") || b.contains("redmi") || b.contains("poco"); }

    private void lockSettings() {
        Intent mi = new Intent("miui.intent.action.APP_PERM_EDITOR").putExtra("extra_pkgname", getPackageName());
        if (xiaomi(brand()) && (open(new Intent(mi).setClassName("com.miui.securitycenter", "com.miui.permcenter.permissions.PermissionsEditorActivity")) || open(mi))) return; open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, me()));
    }

    private static boolean silent(Context c) { return ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).getCurrentInterruptionFilter() == NotificationManager.INTERRUPTION_FILTER_NONE; }

    private boolean open(Intent i) { try { startActivity(i); return true; } catch (RuntimeException e) { return false; } }
    private Uri me() { return Uri.fromParts("package", getPackageName(), null); }

    private void brandSettings() {
        String[][] known = {{"com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"}, {"com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity"}, {"com.oplus.safecenter", "com.oplus.safecenter.startupapp.view.StartupAppListActivity"}, {"com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"}, {"com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.BgStartUpManager"}, {"com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"}, {"com.samsung.android.lool", "com.samsung.android.sm.battery.ui.BatteryActivity"}};
        for (String[] k : known) if (open(new Intent().setComponent(new ComponentName(k[0], k[1])))) return; open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, me()));
    }

    /** Everything web/driver.js may ask for. These calls arrive on a background thread. */
    private final class Bridge {
        private final Context c = getApplicationContext();

        @JavascriptInterface public String state() {
            try { JSONObject o = new JSONObject(TripService.snapshot); if (o.has("tFix")) o.put("fixAge", (System.currentTimeMillis() - o.getLong("tFix")) / 1000); return o.toString(); } catch (JSONException e) { return "{}"; }
        }

        @JavascriptInterface public String where() { Location l = where; return l == null ? "null" : "{\"lat\":" + l.getLatitude() + ",\"lon\":" + l.getLongitude() + ",\"acc\":" + Math.round(l.getAccuracy()) + "}"; }

        @JavascriptInterface public String checks() {
            JSONArray a = new JSONArray(); NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE); PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE); AudioManager am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE); BatteryManager bm = (BatteryManager) c.getSystemService(Context.BATTERY_SERVICE); SharedPreferences s = Store.of(c);
            try {
                String crash = s.getString("crash", null); if (crash != null) a.put(new JSONObject().put("id", "crash").put("ok", false).put("note", crash.split("\n")[0]));
                a.put(new JSONObject().put("id", "loc").put("ok", has(Manifest.permission.ACCESS_FINE_LOCATION)).put("must", true));
                Location l = where; a.put(new JSONObject().put("id", "gps").put("ok", l != null && lm.isProviderEnabled(LocationManager.GPS_PROVIDER)).put("must", true).put("val", l == null ? "" : "± " + Math.round(l.getAccuracy()) + " m"));
                a.put(new JSONObject().put("id", "note").put("ok", nm.areNotificationsEnabled() && (Build.VERSION.SDK_INT < 34 || nm.canUseFullScreenIntent())).put("must", true));
                int v = Math.round(100f * am.getStreamVolume(AudioManager.STREAM_ALARM) / am.getStreamMaxVolume(AudioManager.STREAM_ALARM)); a.put(new JSONObject().put("id", "vol").put("ok", v >= 60 && !silent(c)).put("val", v + "%").put("note", silent(c) ? "Do Not Disturb is set to total silence" : "").put("noteNe", silent(c) ? "Do Not Disturb ले सबै आवाज बन्द गरेको छ" : ""));
                a.put(new JSONObject().put("id", "bat").put("ok", pm.isIgnoringBatteryOptimizations(c.getPackageName())));
                a.put(new JSONObject().put("id", "saver").put("ok", !pm.isPowerSaveMode()).put("note", "It cuts GPS when the screen is off").put("noteNe", "यसले स्क्रिन अफ हुँदा GPS बन्द गर्छ"));
                int p = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY); boolean full = p >= 40 || bm.isCharging(); a.put(new JSONObject().put("id", "pct").put("ok", full).put("val", p + "%").put("note", full ? "" : p + "%. Charge it, or take a power bank").put("noteNe", full ? "" : p + "%। चार्ज गर्नुहोस् वा पावर ब्यांक लिनुहोस्"));
                String[] n = brandNote(); if (n != null) a.put(new JSONObject().put("id", "brand").put("ok", s.getBoolean("brand", false)).put("note", n[0]).put("noteNe", n[1]));
                n = lockNote(); if (n != null) a.put(new JSONObject().put("id", "lock").put("ok", s.getBoolean("lock", false)).put("note", n[0]).put("noteNe", n[1]));
            } catch (JSONException ignored) { }
            return a.toString();
        }

        @JavascriptInterface public void fix(final String id) {
            runOnUiThread(() -> {
                switch (id) {
                    case "loc": if (Store.of(c).getBoolean("askedLoc", false) && !shouldShowRequestPermissionRationale(Manifest.permission.ACCESS_FINE_LOCATION)) open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, me())); else { Store.of(c).edit().putBoolean("askedLoc", true).apply(); requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, 1); } break;
                    case "gps": if (!lm.isProviderEnabled(LocationManager.GPS_PROVIDER)) open(new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)); else { look(); say("Stand near a window for a minute", "एक मिनेट झ्याल नजिक बस्नुहोस्"); } break;
                    case "note":
                        if (Build.VERSION.SDK_INT >= 33 && !has(Manifest.permission.POST_NOTIFICATIONS) && !Store.of(c).getBoolean("askedNote", false)) { Store.of(c).edit().putBoolean("askedNote", true).apply(); requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 2); }
                        else if (Build.VERSION.SDK_INT >= 34 && has(Manifest.permission.POST_NOTIFICATIONS) && open(new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, me()))) { break; }
                        else if (Build.VERSION.SDK_INT < 26 || !open(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()))) open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, me())); break;
                    case "vol": if (silent(c)) { if (!open(new Intent("android.settings.ZEN_MODE_SETTINGS"))) open(new Intent(Settings.ACTION_SOUND_SETTINGS)); break; } AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE); try { am.setStreamVolume(AudioManager.STREAM_ALARM, am.getStreamMaxVolume(AudioManager.STREAM_ALARM), AudioManager.FLAG_SHOW_UI); } catch (RuntimeException e) { open(new Intent(Settings.ACTION_SOUND_SETTINGS)); } break;
                    case "bat": if (!open(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, me()))) open(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)); break;
                    case "saver": open(new Intent(Settings.ACTION_BATTERY_SAVER_SETTINGS)); break;
                    case "pct": say("Charge the phone or take a power bank", "फोन चार्ज गर्नुहोस् वा पावर ब्यांक लिनुहोस्"); break;
                    case "brand": Store.of(c).edit().putBoolean("brand", true).apply(); brandSettings(); break;
                    case "lock": Store.of(c).edit().putBoolean("lock", true).apply(); lockSettings(); break;
                    case "crash": share(Store.of(c).getString("crash", "")); Store.of(c).edit().remove("crash").apply(); break;
                    default: break;
                }
                tell();
            });
        }

        @JavascriptInterface public void start(final String json) {
            runOnUiThread(() -> {
                try { JSONObject o = new JSONObject(json); Location l = where; if (l != null) o.put("fromLat", l.getLatitude()).put("fromLon", l.getLongitude()); lm.removeUpdates(MainActivity.this); looking = false; run(new Intent(c, TripService.class).setAction(TripService.START).putExtra("trip", o.toString())); }
                catch (JSONException | RuntimeException e) { say("Could not start: " + e.getMessage(), "सुरु भएन: " + e.getMessage()); }
            });
        }

        @JavascriptInterface public void stop() { runOnUiThread(() -> { Store.of(c).edit().putBoolean("trip", false).commit(); AlarmReceiver.cancel(c); if (TripService.live != null) startService(new Intent(c, TripService.class).setAction(TripService.STOP)); web.postDelayed(MainActivity.this::look, 1500); }); }

        @JavascriptInterface public void ack() { runOnUiThread(() -> { if (TripService.live != null) startService(new Intent(c, TripService.class).setAction(TripService.ACK)); }); }

        @JavascriptInterface public void test(int seconds) { AlarmReceiver.book(c, AlarmReceiver.TEST, System.currentTimeMillis() + seconds * 1000L); say("Lock the phone now", "अब फोन लक गर्नुहोस्"); }

        @JavascriptInterface public void share(final String text) { runOnUiThread(() -> open(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null))); }

        @JavascriptInterface public void locate() { runOnUiThread(MainActivity.this::look); }

        @JavascriptInterface public void alarm(final String json) { runOnUiThread(() -> { if (TripService.live != null) try { startService(new Intent(c, TripService.class).setAction(TripService.ALARM).putExtra("alarm", json)); } catch (RuntimeException ignored) { } }); }

        /** Opens the dialler with the number typed in; the person presses call. No phone permission needed. */
        @JavascriptInterface public void call(final String num) { runOnUiThread(() -> open(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + num.replaceAll("[^0-9+]", ""))))); }

        @JavascriptInterface public void lang(String l) { Store.of(c).edit().putString("lang", "ne".equals(l) ? "ne" : "en").apply(); }

        private void say(final String en, final String ne) { runOnUiThread(() -> Toast.makeText(c, Store.pick(c, en, ne), Toast.LENGTH_LONG).show()); }
    }
}
