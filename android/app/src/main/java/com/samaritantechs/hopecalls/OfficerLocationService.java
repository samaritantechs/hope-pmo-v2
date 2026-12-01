package com.samaritantechs.hopecalls;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.Looper;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * "can we track were they are by the devices without lockapp ... it's a few cars with car
 * tracks so if the apps could handle following were they are is a positive thing" -- officers
 * who do not carry the separate device-lock app, but who allow location, are followed the same
 * way a locked handset already is: a beat every few minutes, landing on the same access_codes
 * row that officerLocationsList (Settings) reads.
 *
 * Plain android.location.LocationManager, not a Play Services FusedLocationProviderClient --
 * this project carries no Play Services dependency anywhere and one screen's location feature
 * is not worth starting one. Posts straight to the same /api/portal { code, fn: 'officerBeat' }
 * this app's own web side calls, with HttpURLConnection -- there is no other networking library
 * in this codebase either.
 *
 * Runs ONLY while an officer is signed in -- started and stopped by
 * MainActivity.startOrStopLocationService_, itself driven by HopeCallsBridge.setOfficerCode,
 * itself called from app.html at sign-in, sign-out and code change. Nothing here decides on its
 * own to start tracking somebody.
 *
 * A foreground service (the persistent notification this posts) is the ONLY way a plain
 * LocationManager keeps delivering fixes once the app is off screen -- without one, Android
 * itself stops the callbacks within minutes, silently, no crash. Whether it keeps working while
 * the app is in the background a second layer down -- truly backgrounded, not just off screen --
 * additionally depends on ACCESS_BACKGROUND_LOCATION being granted; without it Android simply
 * stops delivering fixes the moment the app leaves the foreground, and resumes the moment it is
 * granted or the app is reopened. Both are safe, silent degradations this class does not need to
 * detect or react to itself.
 *
 * THE MONTH'S STRIP (1 December 2026): "take a monthly strip of performance sales, early col, col
 * and rec at notification bar". The one line this service keeps in the bar now carries the month
 * so far of the signed-in person's own teams. The server works the figures out and writes the
 * words (portal function `monthStrip`); MonthStrip.java holds every rule about what is shown,
 * when it is dropped and when to ask again, and is plain Java that is run on its own. This class
 * only gives it a clock, one small request about twice an hour, and the bar. Nothing about the
 * strip can stop this service or the app: every step is guarded, and a strip that cannot be had
 * leaves the bar saying what it always said.
 */
public class OfficerLocationService extends Service implements LocationListener {
    /* THE NOTIFICATION IS COMPULSORY; ITS WORDING IS NOT.
       Android will not run a location service in the background without a persistent
       notification -- there is no permission, flag or build setting that removes it. What
       can be chosen is what it says and how loud it is:
         "Bro we can't have notification on handset that we are reporting device location.
          If it's a compulsory policy then at least say 'Hope pmo is auto updating data'."
       So it says exactly that, on a channel of MINIMUM importance (collapsed to a line in
       the shade, no status-bar icon on most handsets, never a sound or a buzz). A NEW channel
       id on purpose: Android freezes a channel's importance the moment it is first created,
       so lowering the old "officer_location" channel from LOW to MIN would have changed nothing
       on the phones already running it. */
    private static final String CHANNEL_ID = "hope_pmo_sync";
    private static final int NOTIF_ID = 4471;
    // "were they are" only needs to be roughly current, not live-tracked to the second -- once
    // every five minutes (or sooner, once they have actually moved 50m) is a fix a supervisor
    // can act on without asking a phone that is mostly sitting in a pocket to burn its battery
    // reporting a position that has not changed.
    private static final long MIN_TIME_MS = 5 * 60 * 1000L;
    private static final float MIN_DISTANCE_M = 50f;

    private HandlerThread thread;
    private LocationManager lm;
    private SharedPreferences prefs;

    /* THE MONTH'S STRIP: a clock, a request and the bar (the rules are MonthStrip's). */
    private static final long STRIP_TICK_MS = 5 * 60 * 1000L;   // how often the clock is looked at; an ask is made only when one is due
    private static final String PLAIN_TITLE = "HOPE PMO";
    private static final String PLAIN_TEXT = "Inasasisha data / auto updating data";
    private Handler handler;                                     // on this service's own thread
    private volatile MonthStrip strip = MonthStrip.NONE;         // what the bar shows beyond its plain line
    private volatile long stripNextAt = 0L;                      // wall clock: when the next ask is due
    private volatile boolean stripAsking = false;                // one ask at a time
    private volatile boolean channelReady = false;
    private final Runnable stripTick = new Runnable() {
        @Override public void run() {
            try { maybeAskStrip_(); } catch (Throwable ignored) { /* never out of here */ }
            try { if (handler != null) handler.postDelayed(this, STRIP_TICK_MS); } catch (Throwable ignored) { /* the thread is going */ }
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        prefs = getSharedPreferences("hopecalls", MODE_PRIVATE);
        startForeground(NOTIF_ID, buildNotification_());
        thread = new HandlerThread("officer-location");
        thread.start();
        try { handler = new Handler(thread.getLooper()); } catch (Throwable ignored) { /* no clock: the bar keeps its plain line */ }
        lm = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
        requestUpdates_();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        // Every sign-in, change of code and restart passes here: the strip is asked for afresh, and
        // nobody is shown the month of whoever was signed in before.
        try { stripSignIn_(); } catch (Throwable ignored) { /* the strip never stops a start */ }
        // If the OS kills this process under memory pressure, restart it (null intent) rather
        // than leaving tracking silently off until the app is next opened by hand.
        return START_STICKY;
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public void onDestroy() {
        try { if (lm != null) lm.removeUpdates(this); } catch (SecurityException ignored) {}
        try { if (handler != null) handler.removeCallbacksAndMessages(null); } catch (Throwable ignored) { /* going anyway */ }
        if (thread != null) thread.quitSafely();
        super.onDestroy();
    }

    private void requestUpdates_() {
        boolean fine = ContextCompat.checkSelfPermission(this, android.Manifest.permission.ACCESS_FINE_LOCATION)
                == PackageManager.PERMISSION_GRANTED;
        boolean coarse = ContextCompat.checkSelfPermission(this, android.Manifest.permission.ACCESS_COARSE_LOCATION)
                == PackageManager.PERMISSION_GRANTED;
        if (!fine && !coarse) { stopSelf(); return; }   // nothing to track with -- do not sit in the tray for nothing
        Looper looper = thread.getLooper();
        try {
            if (lm.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, MIN_TIME_MS, MIN_DISTANCE_M, this, looper);
            }
            if (lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                lm.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, MIN_TIME_MS, MIN_DISTANCE_M, this, looper);
            }
        } catch (SecurityException ignored) {
            // permission pulled out from under a running service -- nothing here can force the
            // dialog back open; the next sign-in retries via startOrStopLocationService_.
        }
    }

    @Override
    public void onLocationChanged(Location loc) {
        beat_(loc);
        // A fix wakes a sleeping phone, which the clock above does not: an ask that is due goes out now.
        try { maybeAskStrip_(); } catch (Throwable ignored) { /* the strip never stops a beat */ }
    }

    @Override public void onStatusChanged(String provider, int status, Bundle extras) {}
    @Override public void onProviderEnabled(String provider) {}
    @Override public void onProviderDisabled(String provider) {}

    private void beat_(Location loc) {
        final String code = prefs.getString("officerCode", "");
        if (code.isEmpty()) { stopSelf(); return; }   // signed out from underneath a running beat
        final String base = MainActivity.resolveStartUrl(prefs);
        final double lat = loc.getLatitude(), lng = loc.getLongitude();
        final boolean hasAcc = loc.hasAccuracy();
        final float acc = loc.getAccuracy();
        final long at = loc.getTime();
        new Thread(() -> {
            try {
                JSONObject args = new JSONObject();
                args.put("lat", lat);
                args.put("lng", lng);
                if (hasAcc) args.put("locAcc", acc);
                args.put("locAt", at);
                JSONObject body = new JSONObject();
                body.put("code", code);
                body.put("fn", "officerBeat");
                body.put("args", args);

                URL url = new URL(base.replaceAll("/+$", "") + "/api/portal");
                HttpURLConnection c = (HttpURLConnection) url.openConnection();
                c.setRequestMethod("POST");
                c.setRequestProperty("Content-Type", "application/json");
                c.setConnectTimeout(15000);
                c.setReadTimeout(15000);
                c.setDoOutput(true);
                try (OutputStream out = c.getOutputStream()) {
                    out.write(body.toString().getBytes(StandardCharsets.UTF_8));
                }
                c.getResponseCode();   // drain the response -- this beat is fire-and-forget either way
                c.disconnect();
            } catch (Exception ignored) {
                // one missed beat is nothing -- the next fix, minutes away, tries again
            }
        }).start();
    }

    /** A sign-in, a change of code or a restart: nobody is shown another person's month, and the strip is asked for soon. */
    private void stripSignIn_() {
        String code = prefs == null ? "" : prefs.getString("officerCode", "");
        MonthStrip s = strip;
        if (s != MonthStrip.NONE && !s.code.equals(code)) { strip = MonthStrip.NONE; showStrip_(); }
        stripNextAt = System.currentTimeMillis() + MonthStrip.FIRST_MS;
        if (handler != null) {
            handler.removeCallbacks(stripTick);
            handler.postDelayed(stripTick, MonthStrip.FIRST_MS + 500L);
        }
    }

    /** Ask for the month's strip when an ask is due. Runs on this service's own thread (its clock, and every position fix). */
    private void maybeAskStrip_() {
        if (stripAsking || prefs == null) return;
        long now = System.currentTimeMillis();
        long wait = stripNextAt - now;
        if (wait > 0 && wait <= MonthStrip.MAX_MS) return;     // not due yet (and a clock that was set back is not waited out for ever)
        final String code = prefs.getString("officerCode", "");
        if (code.isEmpty()) return;                            // signed out from underneath: the beat's own check stops the service
        final String base = MainActivity.resolveStartUrl(prefs);
        stripAsking = true;
        stripNextAt = now + MonthStrip.SOON_MS;                // whatever happens below, the next ask is at most five minutes away
        try {
            new Thread(() -> askStrip_(code, base), "month-strip").start();
        } catch (Throwable t) {
            stripAsking = false;
        }
    }

    /** One small request, off the service's thread. The answer decides what the bar shows and when to ask again. Nothing gets out of here. */
    private void askStrip_(String code, String base) {
        try {
            int status = 0;
            boolean ok = false, ready = false;
            String title = "", text = "", big = "";
            long again = 0L;
            HttpURLConnection c = null;
            try {
                JSONObject body = new JSONObject();
                body.put("code", code);
                body.put("fn", "monthStrip");
                body.put("args", new JSONObject());
                c = (HttpURLConnection) new URL(base.replaceAll("/+$", "") + "/api/portal").openConnection();
                c.setRequestMethod("POST");
                c.setRequestProperty("Content-Type", "application/json");
                c.setConnectTimeout(15000);
                c.setReadTimeout(20000);
                c.setDoOutput(true);
                try (OutputStream out = c.getOutputStream()) {
                    out.write(body.toString().getBytes(StandardCharsets.UTF_8));
                }
                status = c.getResponseCode();
                if (status == 200) {
                    StringBuilder sb = new StringBuilder();
                    try (BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), StandardCharsets.UTF_8))) {
                        char[] buf = new char[1024];
                        int n;
                        while ((n = r.read(buf)) > 0 && sb.length() < 16384) sb.append(buf, 0, n);
                    }
                    JSONObject j = new JSONObject(sb.toString());
                    ok = j.optBoolean("ok", false);
                    ready = j.optBoolean("ready", false);
                    title = str_(j, "title");
                    text = str_(j, "text");
                    big = str_(j, "big");
                    again = j.optLong("again", 0L);
                }
            } catch (Exception e) {
                // no network, a timeout, a body that is not ours: `status` and `ok` say which, and MonthStrip keeps what shows
            } finally {
                if (c != null) { try { c.disconnect(); } catch (Throwable ignored) { /* closed already */ } }
            }
            long now = System.currentTimeMillis();
            // An answer for somebody who has since signed out, or been replaced on this handset, is dropped.
            if (prefs != null && code.equals(prefs.getString("officerCode", ""))) {
                strip = MonthStrip.after(strip, code, status, ok, ready, title, text, big, now);
                stripNextAt = now + MonthStrip.nextDelayMs(status, ok, again);
            }
            showStrip_();
        } catch (Throwable ignored) {
            // nothing about a strip may ever take the service, or the app, down
        } finally {
            stripAsking = false;
        }
    }

    /** A text of the answer, "" when it is missing or null (org.json would hand back the word "null"). */
    private static String str_(JSONObject j, String key) {
        return (j == null || j.isNull(key)) ? "" : j.optString(key, "");
    }

    /** Redraw the bar's one entry: the strip when there is one for the person signed in, else the plain line it always had. */
    private void showStrip_() {
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(NOTIF_ID, buildNotification_());
        } catch (Throwable ignored) { /* a bar that cannot be redrawn keeps what it shows */ }
    }

    private Notification buildNotification_() {
        if (!channelReady && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = getSystemService(NotificationManager.class);
            NotificationChannel ch = new NotificationChannel(CHANNEL_ID, "HOPE PMO",
                    NotificationManager.IMPORTANCE_MIN);
            ch.setDescription("HOPE PMO inasasisha data / HOPE PMO is auto updating data.");
            ch.setSound(null, null);
            ch.enableVibration(false);
            ch.setShowBadge(false);
            if (nm != null) {
                nm.createNotificationChannel(ch);
                // The old, louder channel is retired so it cannot linger in the phone's
                // notification settings beside the new one.
                nm.deleteNotificationChannel("officer_location");
                channelReady = true;
            }
        }
        Intent tap = new Intent(this, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(this, 0, tap,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        /* THE STRIP, WHEN THERE IS ONE FOR THE PERSON SIGNED IN: the four figures are the FIRST line (a quiet
           entry is often folded to its first line alone), the second says it is the month, and pulled open it
           says whose month and keeps the plain line. Otherwise exactly what the bar always said. */
        MonthStrip s = strip;
        boolean on = false;
        try { on = prefs != null && s.shows(prefs.getString("officerCode", ""), System.currentTimeMillis()); } catch (Throwable ignored) { /* plain */ }
        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(on ? s.title : PLAIN_TITLE)
                .setContentText(on && !s.text.isEmpty() ? s.text : PLAIN_TEXT)
                .setPriority(NotificationCompat.PRIORITY_MIN)
                .setSilent(true)
                .setOnlyAlertOnce(true)
                .setShowWhen(false)
                .setOngoing(true)
                .setContentIntent(pi);
        if (on) b.setStyle(new NotificationCompat.BigTextStyle().bigText((s.big.isEmpty() ? s.text : s.big) + "\n" + PLAIN_TEXT));
        return b.build();
    }
}
