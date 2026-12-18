package com.dhukka.nightbus;
import android.app.Application; import android.content.Intent; import android.location.Location; import fake.World; import java.io.*; import java.util.*; import org.json.JSONObject;
/** Drives the real TripService, AlarmReceiver and TripEngine through simulated nights. */
public class Ride {
    static TripService svc; static Application app = new Application(); static int failed;
    static void check(boolean ok, String what) { if (!ok) { failed++; System.out.println("  FAILED: " + what); } }
    static String phase() { try { return new JSONObject(TripService.snapshot).optString("phase"); } catch (Exception e) { return "?"; } }
    static String reason() { return String.valueOf(World.prefs.get("reason")); }
    static void start(String action, String json) { if (svc == null) { svc = new TripService(); svc.onCreate(); } Intent i = action == null ? null : new Intent(app, TripService.class).setAction(action); if (json != null) i.putExtra("trip", json); World.stopped = false; svc.onStartCommand(i, 0, 1); if (World.stopped) { svc.onDestroy(); svc = null; } }
    static void kill() { World.die(); TripService.live = null; TripService.snapshot = "{}"; svc = null; }
    /** One ten-second step of the world. */
    static void step(long t, double la, double lo, boolean gps) {
        World.now = t; World.run(); if (World.listener != null && gps && t - World.lastFix >= World.interval) { World.lastFix = t; World.listener.onLocationChanged(new Location("gps").set(la, lo, 12)); }
        if (World.alarm != null && World.alarmAt <= t) { Intent a = World.alarm; World.alarm = null; new AlarmReceiver().onReceive(app, a); } if (World.stopped && svc != null) { svc.onDestroy(); svc = null; World.stopped = false; }
    }
    static boolean ringing() { android.app.Notification n = World.notes.get(AlarmReceiver.WAKE_ID); return n != null && n.full != null && (World.buzz > 0 || (n.flags & 4) != 0); }

    public static void main(String[] a) throws Exception {
        List<String> all = new ArrayList<>(); BufferedReader r = new BufferedReader(new InputStreamReader(new FileInputStream(a[0]), "UTF-8")); for (String l; (l = r.readLine()) != null; ) all.add(l);
        double[] least = {999, 999, 999}; int[] n = {0, 0, 0}, notes = {0, 0, 0}; int sets = 0, k = 0; Random rnd = new Random(5); Map<String, Integer> why = new TreeMap<>();
        for (int p = 0; p < all.size(); k++) {
            String[] h = all.get(p).split(" "); int len = Integer.parseInt(h[1]), from = p + 1; String dest = h[2]; p += len + 1; int mode = k % 3; // 0 normal, 1 killed half-way, 2 GPS gone for good
            World.reset(); World.lastFix = 0; svc = null; String[] f = all.get(from).split(" "); long t0 = World.now = 1_800_000_000_000L + k * 100_000_000L; int cut = from + (int) (len * (.3 + .4 * rnd.nextDouble())); Long rang = null; String first = ""; boolean again = false, door = false;
            start(TripService.START, "{\"i\":" + dest + ",\"lat\":0,\"lon\":0,\"en\":\"Testville (Test)\",\"ne\":\"x\",\"lead\":20,\"big\":true,\"lang\":\"en\",\"fromLat\":" + f[0] + ",\"fromLon\":" + f[1] + "}"); check("ride".equals(phase()) && World.foreground && World.lock && World.alarm != null, "trip did not start cleanly " + phase());
            for (int i = from; i < from + len; i++) {
                f = all.get(i).split(" "); long t = t0 + (i - from) * 10000L; if (mode == 1 && i == cut) { kill(); if (k % 4 == 1) { long was = World.alarmAt; World.alarm = null; new AlarmReceiver().onReceive(app, new Intent(Intent.ACTION_BOOT_COMPLETED)); check(World.alarm != null && World.alarmAt >= was && World.alarmAt <= Math.max(was, World.now) + 130000, "a phone that restarts must book the alarm again"); } if (k % 2 == 0) { World.refuseForeground = true; start(null, null); check(svc == null && World.alarm != null, "restart refused by Android must keep the booked alarm"); World.refuseForeground = false; } }
                step(t, Double.parseDouble(f[0]), Double.parseDouble(f[1]), !f[2].equals("0") && !(mode == 2 && i > cut));
                android.app.Notification nudge = World.notes.remove(3); if (nudge != null) { check(nudge.full == null, "a 7 or 5 minute reminder must not take over the screen"); notes[mode]++; }
                if (ringing()) {
                    String why1 = reason(); if (rang == null) { rang = t; first = why1; why.merge(mode + " " + why1, 1, Integer::sum); } if (why1.equals("soon2")) door = true; check(!AlarmReceiver.text(app).contains("?"), "unfinished words: " + AlarmReceiver.text(app));
                    if (why1.equals("stopped")) { check(TripService.live == null, "stopped while alive"); AlarmReceiver.cancel(app); start("again", null); check("ride".equals(phase()), "trip did not resume " + phase()); again = true; } else { start(TripService.ACK, null); check(!ringing() && World.buzz == 0, "still ringing after the button"); check(phase().equals(why1.equals("near") || why1.equals("soon2") ? "awake" : "ride") || phase().equals("awake"), "odd screen after " + why1 + ": " + phase()); }
                }
            }
            double notice = rang == null ? -1 : (t0 + len * 10000L - rang) / 60000.0; least[mode] = Math.min(least[mode], notice); n[mode]++; sets += World.alarmSets; check(notice > 5, "mode " + mode + " trip " + k + " notice " + notice + " " + first);
            if (mode == 1 && again) check("awake".equals(phase()) || World.prefs.get("reason").equals("near") || World.prefs.get("reason").equals("soon2"), "after resuming, the proper alarm never came: " + reason());
            if (svc != null) { start(TripService.STOP, null); check(!World.foreground && !World.lock && World.alarm == null && World.listener == null && Boolean.FALSE.equals(World.prefs.get("trip")), "did not clean up"); }
        }
        // a trip left open by mistake is dropped the next day, and a refused restart after the alarm still leaves an alarm booked
        World.reset(); svc = null; World.now = 1_850_000_000_000L; World.prefs.put("trip", true); World.prefs.put("ask", "{\"i\":3,\"en\":\"T\",\"ne\":\"x\"}"); World.prefs.put("book", World.now - 7 * 3600000L); new AlarmReceiver().onReceive(app, new Intent(Intent.ACTION_BOOT_COMPLETED)); check(World.alarm == null && Boolean.FALSE.equals(World.prefs.get("trip")), "yesterday's trip must not ring today");
        World.reset(); World.prefs.put("trip", true); World.prefs.put("ask", "{\"i\":3,\"en\":\"T\",\"ne\":\"x\"}"); World.prefs.put("book", World.now - 60000L); World.refuseForeground = true; start("again", null); check(World.alarm != null && World.alarmAt == World.now + 600000L, "refused restart must leave an alarm ten minutes ahead"); World.refuseForeground = false;
        // battery warning, then the real alarm later
        World.reset(); svc = null; String[] h = all.get(0).split(" "); int len = Integer.parseInt(h[1]); String[] f = all.get(1).split(" "); World.now = 1_900_000_000_000L; World.lastFix = 0; long t0 = World.now; List<String> seen = new ArrayList<>(); start(TripService.START, "{\"i\":" + h[2] + ",\"en\":\"T\",\"ne\":\"x\",\"lead\":20,\"big\":true,\"fromLat\":" + f[0] + ",\"fromLon\":" + f[1] + "}");
        for (int i = 1; i <= len; i++) { f = all.get(i).split(" "); World.battery = i > len / 3 ? 14 : 80; step(t0 + i * 10000L, Double.parseDouble(f[0]), Double.parseDouble(f[1]), true); if (ringing()) { seen.add(reason()); start(TripService.ACK, null); } } check(seen.size() >= 2 && seen.get(0).equals("battery") && seen.contains("near"), "battery then near, got " + seen); if (svc != null) start(TripService.STOP, null);
        // nobody answers: the noise stops after 20 minutes, the red screen stays, and the next event rings again
        World.reset(); svc = null; World.now = 2_000_000_000_000L; World.lastFix = 0; t0 = World.now; f = all.get(1).split(" "); start(TripService.START, "{\"i\":" + h[2] + ",\"en\":\"T\",\"ne\":\"x\",\"lead\":45,\"big\":true,\"fromLat\":" + f[0] + ",\"fromLon\":" + f[1] + "}"); long began = 0; boolean quiet = false, second = false;
        for (int i = 1; i <= len; i++) { f = all.get(i).split(" "); step(t0 + i * 10000L, Double.parseDouble(f[0]), Double.parseDouble(f[1]), true); if (World.buzz > 0 && began == 0) began = World.now; if (began > 0 && World.buzz == 0) { check(World.now - began >= 20 * 60000L && World.notes.containsKey(2), "went quiet too soon"); quiet = true; } if (quiet && World.buzz > 0) second = reason().equals("soon2"); } check(quiet && second, "quiet " + quiet + ", rang again at the stop " + second); if (svc != null) start(TripService.STOP, null);
        System.out.println(k + " nights through the real service. Least warning (asked for 20 min): normal " + least[0] + ", app killed " + least[1] + ", GPS gone " + least[2] + ". Alarm moved " + sets / k + " times a night. Reminder notes on normal nights: " + notes[0] + " in " + n[0] + ". First alarm by kind: " + why + (failed == 0 ? "  ALL CHECKS PASSED" : "  " + failed + " FAILED")); System.exit(failed == 0 ? 0 : 1);
    }
}
