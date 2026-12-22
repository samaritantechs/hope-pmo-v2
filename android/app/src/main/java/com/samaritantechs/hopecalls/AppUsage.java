package com.samaritantechs.hopecalls;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;

/**
 * THE PHONE'S READING OF MOBILE DATA USE, APP BY APP -- what is counted, what is left out, how it is ranked and how it is written for the page.
 *
 *   "(22) Bundle Report: ... shows minutes usage (as Ripoti does) and the month's top-5 app MB usage; auto-rejects an MB request when the
 *    number one app is Instagram/Telegram/Facebook/TikTok." -- the owner, 12 December 2026, the tasking, item 22
 *
 * The request card on the Advance request screen (public/mod/advance.js) asks the app, through the bridge, for the apps that used the most
 * mobile data between the first of the month and now. UsageReader.java is the Android half: it asks Android for the counters. THIS class is
 * everything that DECIDES, and nothing in it touches Android, so it is compiled and RUN on an ordinary machine by
 * tools/android-checks/app-usage.mjs (every rule below has a case there, and what it writes is handed to the server's own rule that reads it).
 *
 * THE RULES.
 *   - MOBILE data only (never Wi-Fi): the bundles the owner pays for are the SIM's.
 *   - Android's counters arrive in many buckets for one uid (by state, by metering, by roaming): they are ADDED, per uid.
 *   - Only an app counts: a negative uid is not one (Android uses them for traffic of removed apps, of tethering and for "all"), so it is left out.
 *   - A uid is named by its package and the label the phone shows; a uid nothing runs under is still a row, named "uid N" (a big reading that
 *     nobody can name must be seen by the accountants, not hidden: and it can never be taken for a listed app).
 *   - Two uids of ONE package (an app cloned into a second profile) are one app: their bytes are added.
 *   - MB are whole numbers, rounded to the nearest, 1 MB = 1,048,576 bytes (the phone's own Data usage screen counts so). An app that rounds to
 *     nought is left out. Ranked by MB, then name. At most what the page asked for (default 60, never over the 300 the server takes).
 *   - A name is a short plain line of at most 40 characters; the package name is kept only if it is the plain kind (letters, digits, dot, dash,
 *     underscore, at most 120): the numbers here are the server's own (api/_lib/bundle.js, cleanUsage), and a test holds them equal.
 *   - Names are looked up for the biggest uids only (the page's number and ten more), so that a phone with hundreds of apps is not asked for
 *     hundreds of labels.
 *   - Android 9 and older (before API 29) cannot give a mobile reading without the phone-state permission this app does not ask for: they answer
 *     "unavailable" and NEVER an empty list (an empty list would say that nothing was used).
 *
 * Everything here is total: no input, null included, makes it throw.
 */
final class AppUsage {
    private AppUsage() { }

    static final long BYTES_PER_MB = 1024L * 1024L;
    static final int MAX_DEFAULT = 60;          // what the card asks for
    static final int MAX_APPS = 300;            // the most the server takes (it ranks them and keeps ten)
    static final int NAMES_SPARE = 10;          // names are looked up for this many more uids than the page asked for
    static final int MAX_NAME = 40;
    static final int MAX_PKG = 120;
    static final int FIRST_SDK = 29;            // before it the mobile counters need a permission this app does not ask for
    static final String ERR_PERMISSION = "permission";
    static final String ERR_UNAVAILABLE = "unavailable";
    static final String ERR_RANGE = "range";

    /** Names the app that runs under a uid: { package name, label the phone shows }, or null when nothing runs under it. The Android half asks the package manager. */
    interface Namer { String[] names(int uid); }

    /** One app as it is ranked: its package name (blank when there is none), the name shown, and its bytes. */
    static final class App {
        final String pkg, app;
        final long bytes;
        App(String pkg, String app, long bytes) { this.pkg = pkg == null ? "" : pkg; this.app = app == null ? "" : app; this.bytes = bytes; }
        long mb() { return mbOf(bytes); }
    }

    /** The bytes counted for each uid. */
    static final class Sums {
        private final TreeMap<Integer, Long> byUid = new TreeMap<>();

        /** Adds the bytes of one bucket to its uid; a bucket of no app, or of no bytes, adds nothing; a sum never wraps round. */
        void add(int uid, long bytes) {
            if (!countsAsApp(uid) || bytes <= 0) return;
            Long cur = byUid.get(uid);
            long before = cur == null ? 0L : cur.longValue();
            long sum = before + bytes;
            byUid.put(uid, sum < before ? Long.MAX_VALUE : sum);
        }

        long bytesOf(int uid) { Long v = byUid.get(uid); return v == null ? 0L : v.longValue(); }

        int size() { return byUid.size(); }

        /** The `n` uids that used the most, the biggest first (ties by uid, the smaller first). */
        List<Integer> biggest(int n) {
            List<Integer> all = new ArrayList<>(byUid.keySet());
            Collections.sort(all, new Comparator<Integer>() {
                public int compare(Integer a, Integer b) {
                    int c = Long.compare(bytesOf(b.intValue()), bytesOf(a.intValue()));
                    return c != 0 ? c : Integer.compare(a.intValue(), b.intValue());
                }
            });
            return n >= all.size() ? all : new ArrayList<>(all.subList(0, Math.max(0, n)));
        }
    }

    /** Whether a uid is an app's. Android's own negative uids (removed apps, tethering, all) are not. */
    static boolean countsAsApp(int uid) { return uid >= 0; }

    /** Whole MB, rounded to the nearest (half up); nought for nothing or less; never overflows. */
    static long mbOf(long bytes) {
        if (bytes <= 0) return 0L;
        long whole = bytes / BYTES_PER_MB, rest = bytes % BYTES_PER_MB;
        return rest >= BYTES_PER_MB / 2 ? whole + 1 : whole;
    }

    /** The number of apps asked for, held inside what makes sense: nothing sensible asked is the default, more than the server takes is what it takes. */
    static int clampMax(int max) { return max < 1 ? MAX_DEFAULT : Math.min(max, MAX_APPS); }

    /** Whether the page's window is one that can be read: real numbers, the end after the start, and both after the beginning of time. */
    static boolean rangeOk(double sinceMs, double untilMs) {
        return !Double.isNaN(sinceMs) && !Double.isNaN(untilMs) && !Double.isInfinite(sinceMs) && !Double.isInfinite(untilMs) && sinceMs > 0 && untilMs > sinceMs;
    }

    /** Whether this Android can give the mobile reading at all (see the class note). */
    static boolean sdkCanRead(int sdk) { return sdk >= FIRST_SDK; }

    /** A name as a short plain line: no control character, no run of blanks, nothing at the ends, at most `max` characters, never half of a pair of surrogates. Null is nothing. */
    static String name(String raw, int max) {
        if (raw == null) return "";
        StringBuilder sb = new StringBuilder();
        boolean gap = false;
        int i = 0;
        while (i < raw.length()) {
            int cp = raw.codePointAt(i);
            int n = Character.charCount(cp);
            i += n;
            boolean blank = Character.isISOControl(cp) || Character.isWhitespace(cp) || Character.isSpaceChar(cp) || (cp >= 0xD800 && cp <= 0xDFFF);
            if (blank) { gap = sb.length() > 0; continue; }
            if (sb.length() + n + (gap ? 1 : 0) > max) break;
            if (gap) sb.append(' ');
            gap = false;
            sb.appendCodePoint(cp);
        }
        return sb.toString();
    }

    /** A package name only if it is the plain kind the server keeps; anything else is no package name. */
    static String pkgOf(String raw) {
        if (raw == null || raw.isEmpty() || raw.length() > MAX_PKG) return "";
        for (int i = 0; i < raw.length(); i++) {
            char c = raw.charAt(i);
            boolean ok = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '.' || c == '_' || c == '-';
            if (!ok) return "";
        }
        return raw;
    }

    /** An app from what the phone gave: the package name and the label it shows (with no label, the package name is the name). */
    static App appOf(String pkg, String label, long bytes) {
        String p = pkgOf(pkg), n = name(label, MAX_NAME);
        if (n.isEmpty()) n = name(pkg, MAX_NAME);
        return new App(p, n, bytes);
    }

    /** The ranking: the same app added up (by package; with none, by name read in lower case), those that round to under 1 MB left out, the rest by MB (then name), the first `max` kept. */
    static List<App> rank(List<App> rows, int max) {
        Map<String, App> by = new HashMap<>();
        List<String> order = new ArrayList<>();
        if (rows != null) for (App a : rows) {
            if (a == null || a.bytes <= 0 || (a.pkg.isEmpty() && a.app.isEmpty())) continue;
            String key = a.pkg.isEmpty() ? "n:" + a.app.toLowerCase(Locale.ROOT) : "p:" + a.pkg;
            App cur = by.get(key);
            if (cur == null) { by.put(key, a); order.add(key); continue; }
            long sum = cur.bytes + a.bytes;
            by.put(key, new App(cur.pkg, cur.app, sum < cur.bytes ? Long.MAX_VALUE : sum));
        }
        List<App> kept = new ArrayList<>();
        for (String k : order) { App a = by.get(k); if (a.mb() >= 1) kept.add(a); }
        Collections.sort(kept, new Comparator<App>() {
            public int compare(App a, App b) {
                int c = Long.compare(b.mb(), a.mb());
                if (c != 0) return c;
                c = a.app.compareToIgnoreCase(b.app);
                return c != 0 ? c : a.pkg.compareTo(b.pkg);
            }
        });
        int n = clampMax(max);
        return kept.size() > n ? new ArrayList<>(kept.subList(0, n)) : kept;
    }

    private static final char[] HEX = "0123456789abcdef".toCharArray();

    /** A string as a JSON string's inside: quote, backslash, control characters and the two line separators escaped (as a backslash, the letter u and four hex digits, written by hand so that no language setting can change them), the rest as it is. */
    static String esc(String s) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; s != null && i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '"') sb.append("\\\"");
            else if (c == '\\') sb.append("\\\\");
            else if (c < 0x20 || c == 0x7F || c == 0x2028 || c == 0x2029)
                sb.append("\\u").append(HEX[(c >> 12) & 15]).append(HEX[(c >> 8) & 15]).append(HEX[(c >> 4) & 15]).append(HEX[c & 15]);
            else sb.append(c);
        }
        return sb.toString();
    }

    /** The answer the page reads: {"apps":[{"pkg":"...","app":"...","mb":123}, ...]}, the biggest first. */
    static String json(List<App> ranked) {
        StringBuilder sb = new StringBuilder("{\"apps\":[");
        boolean first = true;
        if (ranked != null) for (App a : ranked) {
            if (a == null) continue;
            if (!first) sb.append(',');
            first = false;
            sb.append("{\"pkg\":\"").append(esc(a.pkg)).append("\",\"app\":\"").append(esc(a.app)).append("\",\"mb\":").append(a.mb()).append('}');
        }
        return sb.append("]}").toString();
    }

    /** An answer that is a refusal to read: {"error":"permission"}, {"error":"unavailable"} or {"error":"range"}; any other word is "unavailable". */
    static String error(String code) {
        String c = ERR_PERMISSION.equals(code) || ERR_RANGE.equals(code) ? code : ERR_UNAVAILABLE;
        return "{\"error\":\"" + c + "\"}";
    }

    /** The whole answer for what was counted: the biggest uids named (a uid nobody can name is "uid N"), ranked and written. */
    static String answer(Sums sums, Namer namer, int max) {
        List<App> rows = new ArrayList<>();
        if (sums != null) {
            for (Integer boxed : sums.biggest(Math.min(MAX_APPS, clampMax(max) + NAMES_SPARE))) {
                int uid = boxed.intValue();
                String[] n = null;
                try { n = namer == null ? null : namer.names(uid); } catch (RuntimeException e) { n = null; }
                long bytes = sums.bytesOf(uid);
                if (n == null || n.length < 1) rows.add(appOf("", "uid " + uid, bytes));
                else rows.add(appOf(n[0], n.length > 1 ? n[1] : "", bytes));
            }
        }
        return json(rank(rows, max));
    }
}
