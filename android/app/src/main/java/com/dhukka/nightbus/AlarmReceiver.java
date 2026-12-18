package com.dhukka.nightbus;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;

/**
 * Android itself calls this at the booked time, even if the phone has killed the app.
 * If the trip is still running it decides what to do; if not, this rings on its own.
 */
public final class AlarmReceiver extends BroadcastReceiver {
    static final String BOOKED = "booked", TEST = "test"; static final int WAKE_ID = 2; private static final String CHANNEL = "backup1";

    @Override public void onReceive(Context c, Intent in) {
        if (TEST.equals(in.getAction())) { ring(c, "test"); return; }
        if (Intent.ACTION_BOOT_COMPLETED.equals(in.getAction())) { // a phone that restarts forgets every booked alarm, so book ours again
            if (!Store.of(c).getBoolean("trip", false)) return; if (Store.over(c)) { Store.of(c).edit().putBoolean("trip", false).commit(); return; }
            book(c, BOOKED, Math.max(Store.of(c).getLong("book", 0), System.currentTimeMillis() + 2 * TripEngine.MIN)); return;
        }
        TripService s = TripService.live;
        if (s != null) s.onBooked(); else if (Store.of(c).getBoolean("trip", false)) ring(c, "stopped");
    }

    private static PendingIntent booking(Context c, String action) { return PendingIntent.getBroadcast(c, TEST.equals(action) ? 11 : 10, new Intent(c, AlarmReceiver.class).setAction(action), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT); }

    /** Books (or moves) the alarm with Android. The alarm-clock kind gets through power saving better than any other. */
    static void book(Context c, String action, long when) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE); PendingIntent open = PendingIntent.getActivity(c, 12, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        try {
            if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) { am.setAlarmClock(new AlarmManager.AlarmClockInfo(when, open), booking(c, action)); return; }
        } catch (SecurityException ignored) { /* permission taken away: fall through to the next best */ }
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, booking(c, action));
    }

    static void cancel(Context c) { ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).cancel(booking(c, BOOKED)); ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).cancel(WAKE_ID); }

    /** Rings without any running service: Android plays the sound over and over until the person reacts. */
    static void ring(Context c, String reason) {
        Store.of(c).edit().putString("reason", reason).commit();
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE); Uri sound = Uri.parse(ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + c.getPackageName() + "/" + R.raw.alarm); long[] buzz = {0, 700, 250, 700, 250, 1000, 500};
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, Store.pick(c, "Backup alarm", "जगेडा अलार्म"), NotificationManager.IMPORTANCE_HIGH);
            ch.setSound(sound, Ringer.ALARM); ch.enableVibration(true); ch.setVibrationPattern(buzz); ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC); nm.createNotificationChannel(ch); b = new Notification.Builder(c, CHANNEL);
        } else b = new Notification.Builder(c).setSound(sound, Ringer.ALARM).setVibrate(buzz).setPriority(Notification.PRIORITY_MAX);
        Notification n = dress(c, b).build(); n.flags |= Notification.FLAG_INSISTENT; nm.notify(WAKE_ID, n);
    }

    /** The look shared by the normal alarm and the backup one. */
    static Notification.Builder dress(Context c, Notification.Builder b) {
        PendingIntent full = PendingIntent.getActivity(c, 13, new Intent(c, AlarmActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return b.setSmallIcon(R.drawable.ic_bus).setContentTitle(Store.pick(c, "Wake up", "उठ्नुहोस्")).setContentText(text(c)).setStyle(new Notification.BigTextStyle().bigText(text(c))).setCategory(Notification.CATEGORY_ALARM)
            .setVisibility(Notification.VISIBILITY_PUBLIC).setColor(0xFFE8364F).setOngoing(true).setAutoCancel(false).setContentIntent(full).setFullScreenIntent(full, true);
    }

    static String text(Context c) {
        android.content.SharedPreferences s = Store.of(c); boolean ne = Store.ne(c); String d = s.getString(ne ? "ne" : "en", ""), r = s.getString("reason", "near"), km = s.getString("km", "?"), min = s.getString("min", "?"); int b = s.getInt("battery", 0);
        switch (r) {
            case "test": return ne ? "अलार्म यसरी बज्छ। बन्द गर्न थिचिराख्नुहोस्।" : "This is how it will sound. Hold the button to stop.";
            case "lost": return ne ? "केही बेरदेखि GPS छैन। " + d + " नजिक हुन सक्छ। बाहिर हेर्नुहोस् वा सोध्नुहोस्।" : "No GPS for a while, so " + d + " could be close. Look outside or ask.";
            case "stopped": return ne ? d + " भन्दा " + km + " किमी अगाडि फोनले एप बन्द गर्‍यो। नजिक पुगिसकेको हुन सक्छ।" : "Your phone closed the app " + km + " km before " + d + ". You could be close now.";
            case "battery": return ne ? "ब्याट्री " + b + "% मात्र छ। चार्ज गर्नुहोस् वा कसैलाई उठाइदिन भन्नुहोस्।" : "Phone at " + b + "%. It may die before " + d + ". Plug in, or ask someone to wake you.";
            case "dying": return ne ? "ब्याट्री सकिन लाग्यो (" + b + "%)। " + d + " " + km + " किमी। सहचालकलाई उठाइदिन भन्नुहोस्।" : "Phone at " + b + "% and about to die. " + km + " km to " + d + ". Ask the conductor to wake you.";
            case "passed": return ne ? d + " कटिसकेको हुन सक्छ। चालकलाई अहिल्यै भन्नुहोस्।" : "You may have gone past " + d + ". Tell the driver now.";
            case "wrong": return ne ? "बस " + d + " भन्दा टाढा जाँदैछ। सहचालकलाई सोध्नुहोस्।" : "The bus has been moving away from " + d + " for a while. Ask the conductor.";
            case "soon2": return ne ? "अब तपाईंको ठाउँ आउँदैछ। " + d + " " + km + " किमी। झोला लिएर ढोकातिर जानुहोस्।" : "Your stop is next. " + km + " km to " + d + ". Take your bags and go to the door.";
            case "soon7": return ne ? d + " करिब ७ मिनेटमा। तयार हुनुहोस्।" : d + " in about 7 min. Get ready.";
            case "soon5": return ne ? d + " करिब ५ मिनेटमा। सामान मिलाउनुहोस्।" : d + " in about 5 min. Pack your things.";
            default: return ne ? d + " करिब " + min + " मिनेटमा। " + km + " किमी बाँकी।" : d + " in about " + min + " min. " + km + " km to go.";
        }
    }
}
