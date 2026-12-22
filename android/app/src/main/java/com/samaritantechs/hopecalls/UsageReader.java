package com.samaritantechs.hopecalls;

import android.app.AppOpsManager;
import android.app.usage.NetworkStats;
import android.app.usage.NetworkStatsManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.net.ConnectivityManager;
import android.net.Uri;
import android.os.Build;
import android.os.Process;
import android.provider.Settings;

/**
 * THE ANDROID HALF OF THE PHONE'S READING OF MOBILE DATA USE (handbook Part 269).
 *
 *   "(22) Bundle Report: ... shows ... the month's top-5 app MB usage; auto-rejects an MB request when the number one app is
 *    Instagram/Telegram/Facebook/TikTok." -- the owner, 12 December 2026, the tasking, item 22
 *
 * The request card on the Advance request screen (public/mod/advance.js) asks, through HopeCallsBridge, for this month's mobile data use of each
 * app. This class asks Android for the counters (NetworkStatsManager, the same ones the phone's own Data usage screen reads) and hands them to
 * AppUsage, which holds every rule that decides (what is counted, how it is ranked and written: plain Java, run on an ordinary machine by
 * tools/android-checks/app-usage.mjs). Nothing here decides anything but whether Android lets it read.
 *
 * THE PERMISSION. Android keeps per-app counters behind a special switch that only the person can turn on, under Settings, Apps, Special app access,
 * Usage access. The manifest only lets this app be listed there (PACKAGE_USAGE_STATS); openSettings() takes the person to the screen. Nothing is read
 * without it: getAppUsage answers {"error":"permission"}. QUERY_ALL_PACKAGES lets the app name the other apps (Android 11 and later hide them).
 *
 * WHAT IT READS: the bytes each app used on the SIM's own data (never Wi-Fi), between two moments the page names, and the names of the apps. It never
 * reads what an app sent or received, a message, a call, a number or a place. What leaves the phone is what the person sees on the card before they
 * press Send: the biggest apps and their MB.
 *
 * ANDROID 9 AND OLDER cannot be read by an app that does not hold the phone-state permission (the counters need the SIM's subscriber id there), and this
 * app does not ask for it: they answer "unavailable", never an empty list. hasAccess() says true there, so that the person is not sent to a settings
 * screen that could not help.
 *
 * NOTHING HERE THROWS: every method answers, whatever Android does, and none of them starts a thread, a service or a permission question. The bridge
 * calls them on the web view's own thread, which is not the screen's.
 */
@SuppressWarnings("deprecation")
final class UsageReader {
    private UsageReader() { }

    /**
     * True when the page may go on and read: the person has switched Usage access on for this app, OR this Android cannot give the reading at all
     * (a switch could not help it: getAppUsage then says "unavailable", which the card tells in its own words).
     */
    static boolean hasAccess(Context ctx) {
        try {
            if (ctx == null) return false;
            if (!AppUsage.sdkCanRead(Build.VERSION.SDK_INT)) return true;
            AppOpsManager ops = (AppOpsManager) ctx.getSystemService(Context.APP_OPS_SERVICE);
            if (ops == null) return false;
            int uid = Process.myUid();
            String pkg = ctx.getPackageName();
            int mode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                    ? ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, uid, pkg)
                    : ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, uid, pkg);
            if (mode == AppOpsManager.MODE_DEFAULT) {
                return ctx.checkSelfPermission(android.Manifest.permission.PACKAGE_USAGE_STATS) == PackageManager.PERMISSION_GRANTED;
            }
            return mode == AppOpsManager.MODE_ALLOWED;
        } catch (Throwable t) {
            return false;
        }
    }

    /** Opens Android's Usage access screen, at this app's own entry where the phone has one and at the list where it has not. Answers whether any screen opened. */
    static boolean openSettings(Context ctx) {
        if (ctx == null) return false;
        try {
            ctx.startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, Uri.parse("package:" + ctx.getPackageName())));
            return true;
        } catch (Throwable ignored) {
            /* some phones have no screen for one app: the list is next */
        }
        try {
            ctx.startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS));
            return true;
        } catch (Throwable ignored) {
            return false;
        }
    }

    /**
     * The apps that used the most mobile data between the two moments (epoch milliseconds), as AppUsage writes them: {"apps":[...]}; or one of
     * {"error":"permission"} (the switch is off), {"error":"range"} (the two moments make no window) and {"error":"unavailable"} (this Android, or
     * this phone, cannot give it).
     */
    static String read(Context ctx, double sinceMs, double untilMs, int max) {
        try {
            if (ctx == null) return AppUsage.error(AppUsage.ERR_UNAVAILABLE);
            if (!AppUsage.sdkCanRead(Build.VERSION.SDK_INT)) return AppUsage.error(AppUsage.ERR_UNAVAILABLE);
            if (!hasAccess(ctx)) return AppUsage.error(AppUsage.ERR_PERMISSION);
            if (!AppUsage.rangeOk(sinceMs, untilMs)) return AppUsage.error(AppUsage.ERR_RANGE);
            NetworkStatsManager nsm = (NetworkStatsManager) ctx.getSystemService(Context.NETWORK_STATS_SERVICE);
            if (nsm == null) return AppUsage.error(AppUsage.ERR_UNAVAILABLE);
            final PackageManager pm = ctx.getPackageManager();
            AppUsage.Sums sums = new AppUsage.Sums();
            /* a null subscriber id is "every mobile network" from Android 10 on, which is as far back as this reads */
            NetworkStats stats = nsm.querySummary(ConnectivityManager.TYPE_MOBILE, null, (long) sinceMs, (long) untilMs);
            if (stats == null) return AppUsage.error(AppUsage.ERR_UNAVAILABLE);
            try {
                NetworkStats.Bucket bucket = new NetworkStats.Bucket();
                while (stats.hasNextBucket()) {
                    if (!stats.getNextBucket(bucket)) break;
                    sums.add(bucket.getUid(), bucket.getRxBytes() + bucket.getTxBytes());
                }
            } finally {
                stats.close();
            }
            return AppUsage.answer(sums, new AppUsage.Namer() {
                public String[] names(int uid) { return namesOf(pm, uid); }
            }, max);
        } catch (SecurityException e) {
            return AppUsage.error(AppUsage.ERR_PERMISSION);
        } catch (Throwable t) {
            return AppUsage.error(AppUsage.ERR_UNAVAILABLE);
        }
    }

    /** The package and the label the phone shows for the first package that runs under a uid; null when none does. A label that cannot be had is the package name. */
    private static String[] namesOf(PackageManager pm, int uid) {
        String[] pkgs = pm.getPackagesForUid(uid);
        if (pkgs == null || pkgs.length == 0 || pkgs[0] == null) return null;
        String pkg = pkgs[0];
        String label = pkg;
        try {
            ApplicationInfo info = pm.getApplicationInfo(pkg, 0);
            CharSequence shown = pm.getApplicationLabel(info);
            if (shown != null) label = shown.toString();
        } catch (Throwable ignored) {
            /* the package name stands in for a label that cannot be had */
        }
        return new String[] { pkg, label };
    }
}
