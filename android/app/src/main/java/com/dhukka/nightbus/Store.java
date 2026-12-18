package com.dhukka.nightbus;

import android.app.Application;
import android.content.Context;
import android.content.SharedPreferences;
import java.io.PrintWriter;
import java.io.StringWriter;

/** Small notes that must outlive the app being killed, and the record of any crash. */
public final class Store extends Application {
    static SharedPreferences of(Context c) { return c.getSharedPreferences("dhukka", Context.MODE_PRIVATE); }

    static boolean ne(Context c) { return "ne".equals(of(c).getString("lang", "en")); }

    static String pick(Context c, String en, String ne) { return ne(c) ? ne : en; }

    /** A trip whose alarm time passed more than six hours ago is over, even if nobody told the app. */
    static boolean over(Context c) { return System.currentTimeMillis() - of(c).getLong("book", 0) > 6 * 60 * TripEngine.MIN; }

    @Override public void onCreate() {
        super.onCreate();
        final Thread.UncaughtExceptionHandler old = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((t, e) -> {
            StringWriter w = new StringWriter(); e.printStackTrace(new PrintWriter(w)); String s = w.toString();
            of(this).edit().putString("crash", s.substring(0, Math.min(3000, s.length()))).commit();
            if (old != null) old.uncaughtException(t, e);
        });
    }
}
