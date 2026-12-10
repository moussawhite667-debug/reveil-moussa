package com.moussa.reveil;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;

/**
 * Stockage des réveils.
 * La PWA pousse ses réveils ici via window.Native.setAlarms(json) :
 * Android les programme alors avec AlarmManager.setExactAndAllowWhileIdle.
 */
public class AlarmStore {

    // garde-fou : le pont JavaScript ne peut pas remplir le stockage
    private static final int MAX_ALARMS = 64;
    private static final int MAX_LABEL = 80;

    private static final String PREF = "reveil_moussa";
    private static final String KEY = "alarms";

    public static void save(Context ctx, List<Alarm> alarms) {
        if (alarms != null && alarms.size() > MAX_ALARMS) {
            alarms = alarms.subList(0, MAX_ALARMS);
        }
        JSONArray arr = new JSONArray();
        for (Alarm a : alarms) {
            try {
                JSONObject o = new JSONObject();
                o.put("id", a.id);
                o.put("hour", a.hour);
                o.put("minute", a.minute);
                o.put("label", a.label);
                o.put("days", a.days);
                o.put("enabled", a.enabled);
                arr.put(o);
            } catch (Exception ignored) { }
        }
        prefs(ctx).edit().putString(KEY, arr.toString()).apply();
    }

    public static List<Alarm> load(Context ctx) {
        List<Alarm> out = new ArrayList<>();
        String raw = prefs(ctx).getString(KEY, "[]");
        try {
            JSONArray arr = new JSONArray(raw);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                out.add(new Alarm(
                        o.optInt("id", i + 1),
                        o.optInt("hour", 7),
                        o.optInt("minute", 0),
                        o.optString("label", "Réveil"),
                        o.optString("days", "1,2,3,4,5"),
                        o.optBoolean("enabled", true)));
            }
        } catch (Exception ignored) { }
        if (out.isEmpty()) {
            out.add(new Alarm(1, 6, 30, "Réveil du matin", "1,2,3,4,5", true));
        }
        return out;
    }

    /** petit drapeau de diagnostic (alarmes exactes présentes ou non) */
    public static void setFlag(Context ctx, String key, String value) {
        prefs(ctx).edit().putString("flag_" + key, value).apply();
    }

    public static String getFlag(Context ctx, String key) {
        return prefs(ctx).getString("flag_" + key, "");
    }

    public static void setSnoozeUntil(Context ctx, long when) {
        prefs(ctx).edit().putLong("snooze", when).apply();
    }

    public static long snoozeUntil(Context ctx) {
        return prefs(ctx).getLong("snooze", 0L);
    }

    public static void setTimeoutAction(Context ctx, String action) {
        prefs(ctx).edit().putString("lastAction", action).apply();
    }

    public static String takeAction(Context ctx) {
        String a = prefs(ctx).getString("lastAction", null);
        prefs(ctx).edit().remove("lastAction").apply();
        return a;
    }

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getApplicationContext().getSharedPreferences(PREF, Context.MODE_PRIVATE);
    }

    /** calcule la prochaine occurrence d'un réveil */
    public static Calendar nextOccurrence(Alarm a) {
        Calendar now = Calendar.getInstance();
        for (int i = 0; i < 8; i++) {
            Calendar c = (Calendar) now.clone();
            c.add(Calendar.DAY_OF_YEAR, i);
            c.set(Calendar.HOUR_OF_DAY, a.hour);
            c.set(Calendar.MINUTE, a.minute);
            c.set(Calendar.SECOND, 0);
            c.set(Calendar.MILLISECOND, 0);
            if (c.getTimeInMillis() <= now.getTimeInMillis()) continue;
            if (a.runsOn(c.get(Calendar.DAY_OF_WEEK) - 1)) return c;
        }
        Calendar c = (Calendar) now.clone();
        c.add(Calendar.DAY_OF_YEAR, 1);
        c.set(Calendar.HOUR_OF_DAY, a.hour);
        c.set(Calendar.MINUTE, a.minute);
        c.set(Calendar.SECOND, 0);
        return c;
    }
}
