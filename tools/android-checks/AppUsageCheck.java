package com.samaritantechs.hopecalls;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;
import java.util.Set;

/**
 * The cases of AppUsage (the rules of the phone's reading of mobile data use, app by app), run on an ordinary Java machine by
 * tools/android-checks/app-usage.mjs. It lives in the app's package so that it can reach the class; it is NOT part of the app
 * (it sits under tools/, which the app's build never reads).
 *
 * It also PRINTS what the class writes for a few phones, as lines that begin "JSON <name> ": the runner reads them with JSON.parse and hands
 * them to the SERVER's own rule (api/_lib/bundle.js, cleanUsage), and compares them with the file kept beside this one
 * (app-usage-samples.json), which the regular test run reads in turn: so what the phone writes and what the server accepts cannot drift apart.
 */
public final class AppUsageCheck {
    private static int pass = 0, fail = 0;
    private static void check(String name, boolean cond) {
        if (cond) { pass++; System.out.println("  pass " + name); }
        else { fail++; System.out.println("  FAIL " + name); }
    }

    private static final long MB = AppUsage.BYTES_PER_MB;

    /** A small JSON reader for these cases only. It reads what the page's JSON.parse reads and refuses what that refuses (a raw control character in a string, a bad escape, text after the end). */
    private static final class Json {
        private final String s;
        private int i = 0;
        private Json(String s) { this.s = s; }
        static Object parse(String s) {
            Json j = new Json(s);
            Object v = j.value();
            j.ws();
            if (j.i != s.length()) throw new IllegalArgumentException("text after the end");
            return v;
        }
        private void ws() { while (i < s.length() && (s.charAt(i) == ' ' || s.charAt(i) == '\n' || s.charAt(i) == '\r' || s.charAt(i) == '\t')) i++; }
        private void expect(char c) { if (i >= s.length() || s.charAt(i) != c) throw new IllegalArgumentException("expected " + c + " at " + i); i++; }
        private Object value() {
            ws();
            if (i >= s.length()) throw new IllegalArgumentException("nothing here");
            char c = s.charAt(i);
            if (c == '{') {
                i++;
                Map<String, Object> m = new LinkedHashMap<>();
                ws();
                if (i < s.length() && s.charAt(i) == '}') { i++; return m; }
                while (true) {
                    ws();
                    String k = str();
                    ws();
                    expect(':');
                    m.put(k, value());
                    ws();
                    if (i < s.length() && s.charAt(i) == ',') { i++; continue; }
                    expect('}');
                    return m;
                }
            }
            if (c == '[') {
                i++;
                List<Object> l = new ArrayList<>();
                ws();
                if (i < s.length() && s.charAt(i) == ']') { i++; return l; }
                while (true) {
                    l.add(value());
                    ws();
                    if (i < s.length() && s.charAt(i) == ',') { i++; continue; }
                    expect(']');
                    return l;
                }
            }
            if (c == '"') return str();
            if (c == '-' || (c >= '0' && c <= '9')) {
                int st = i;
                if (s.charAt(i) == '-') i++;
                while (i < s.length() && s.charAt(i) >= '0' && s.charAt(i) <= '9') i++;
                return Long.valueOf(s.substring(st, i));
            }
            throw new IllegalArgumentException("unexpected " + c);
        }
        private String str() {
            expect('"');
            StringBuilder sb = new StringBuilder();
            while (true) {
                if (i >= s.length()) throw new IllegalArgumentException("a string is not closed");
                char c = s.charAt(i++);
                if (c == '"') return sb.toString();
                if (c < 0x20) throw new IllegalArgumentException("a raw control character in a string");
                if (c != '\\') { sb.append(c); continue; }
                char e = s.charAt(i++);
                switch (e) {
                    case '"': sb.append('"'); break;
                    case '\\': sb.append('\\'); break;
                    case '/': sb.append('/'); break;
                    case 'b': sb.append('\b'); break;
                    case 'f': sb.append('\f'); break;
                    case 'n': sb.append('\n'); break;
                    case 'r': sb.append('\r'); break;
                    case 't': sb.append('\t'); break;
                    case 'u': sb.append((char) Integer.parseInt(s.substring(i, i + 4), 16)); i += 4; break;
                    default: throw new IllegalArgumentException("a bad escape");
                }
            }
        }
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> appsOf(String json) {
        Map<String, Object> m = (Map<String, Object>) Json.parse(json);
        return (List<Map<String, Object>>) (List<?>) m.get("apps");
    }
    private static boolean valid(String json) { try { Json.parse(json); return true; } catch (RuntimeException e) { return false; } }

    private static AppUsage.App app(String pkg, String name, long mb) { return new AppUsage.App(pkg, name, mb * MB); }
    private static List<AppUsage.App> list(AppUsage.App... a) { List<AppUsage.App> l = new ArrayList<>(); for (AppUsage.App x : a) l.add(x); return l; }
    private static String joined(List<AppUsage.App> l) { StringBuilder sb = new StringBuilder(); for (AppUsage.App a : l) sb.append(sb.length() > 0 ? "," : "").append(a.app); return sb.toString(); }
    private static String repeat(char c, int n) { StringBuilder sb = new StringBuilder(); for (int i = 0; i < n; i++) sb.append(c); return sb.toString(); }

    /** A phone's namer from a table; counts how often it was asked. */
    private static AppUsage.Namer namer(final Map<Integer, String[]> table, final int[] asked) {
        return new AppUsage.Namer() { public String[] names(int uid) { asked[0]++; return table.get(uid); } };
    }

    /** The same JSON with every character past plain ASCII written as a backslash, the letter u and four hex digits: the same text for JSON.parse, and the same bytes on every machine whatever its language setting. */
    private static String ascii(String json) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < json.length(); i++) {
            char c = json.charAt(i);
            if (c < 0x7F) sb.append(c);
            else sb.append("\\u").append(String.format("%04x", (int) c));
        }
        return sb.toString();
    }

    public static void main(String[] args) {
        // ---- the numbers the rules name (the server's own are held equal by the test run)
        check("the numbers the rules name", AppUsage.BYTES_PER_MB == 1048576L && AppUsage.MAX_APPS == 300 && AppUsage.MAX_NAME == 40 && AppUsage.MAX_PKG == 120
            && AppUsage.MAX_DEFAULT == 60 && AppUsage.FIRST_SDK == 29 && AppUsage.NAMES_SPARE == 10);

        // ---- megabytes
        check("nothing, or less than nothing, is no MB", AppUsage.mbOf(0) == 0 && AppUsage.mbOf(-1) == 0 && AppUsage.mbOf(Long.MIN_VALUE) == 0);
        check("under half a MB is nought, half a MB is one", AppUsage.mbOf(524287) == 0 && AppUsage.mbOf(524288) == 1 && AppUsage.mbOf(1048575) == 1 && AppUsage.mbOf(MB) == 1);
        check("a MB and a half is two (half rounds up), and a whole number is itself", AppUsage.mbOf(1572863) == 1 && AppUsage.mbOf(1572864) == 2 && AppUsage.mbOf(3 * MB) == 3 && AppUsage.mbOf(4000 * MB) == 4000);
        check("the biggest number of bytes does not overflow (its remainder is over half a MB, so it rounds up)", AppUsage.mbOf(Long.MAX_VALUE) == Long.MAX_VALUE / MB + 1 && AppUsage.mbOf(Long.MAX_VALUE) > 0);

        // ---- which uids are apps
        check("Android's negative uids (removed apps, tethering, all) are not apps", !AppUsage.countsAsApp(-1) && !AppUsage.countsAsApp(-4) && !AppUsage.countsAsApp(-5) && !AppUsage.countsAsApp(Integer.MIN_VALUE));
        check("root, the system and every app's uid are", AppUsage.countsAsApp(0) && AppUsage.countsAsApp(1000) && AppUsage.countsAsApp(10123) && AppUsage.countsAsApp(1010123) && AppUsage.countsAsApp(Integer.MAX_VALUE));

        // ---- adding the buckets of one uid
        AppUsage.Sums s1 = new AppUsage.Sums();
        s1.add(10001, 100); s1.add(10001, 200); s1.add(10001, 300); s1.add(10002, 50);
        check("the buckets of one uid are added", s1.bytesOf(10001) == 600 && s1.bytesOf(10002) == 50 && s1.size() == 2 && s1.bytesOf(99999) == 0);
        AppUsage.Sums s2 = new AppUsage.Sums();
        s2.add(-4, 999); s2.add(-5, 999); s2.add(-1, 999); s2.add(10001, 0); s2.add(10001, -7); s2.add(10002, Long.MIN_VALUE);
        check("a bucket of no app, or of no bytes, adds nothing", s2.size() == 0 && s2.bytesOf(-4) == 0 && s2.bytesOf(10001) == 0);
        AppUsage.Sums s3 = new AppUsage.Sums();
        s3.add(10001, Long.MAX_VALUE); s3.add(10001, Long.MAX_VALUE); s3.add(10001, 5);
        check("a sum never wraps round", s3.bytesOf(10001) == Long.MAX_VALUE);
        AppUsage.Sums s4 = new AppUsage.Sums();
        s4.add(10005, 10); s4.add(10003, 30); s4.add(10004, 30); s4.add(10001, 5); s4.add(10002, 40);
        check("the biggest are listed biggest first, ties by the smaller uid", s4.biggest(10).toString().equals("[10002, 10003, 10004, 10005, 10001]") && s4.biggest(3).toString().equals("[10002, 10003, 10004]"));
        check("none, or a negative number, of the biggest is none; more than there are is all", s4.biggest(0).isEmpty() && s4.biggest(-3).isEmpty() && s4.biggest(5).size() == 5 && s4.biggest(500).size() == 5);

        // ---- names
        check("a name is one plain line: blanks run together and the ends are trimmed", AppUsage.name("  Insta \t\n  gram  ", 40).equals("Insta gram") && AppUsage.name("a" + (char) 7 + "b", 40).equals("a b"));
        check("no name is no name", AppUsage.name(null, 40).equals("") && AppUsage.name("", 40).equals("") && AppUsage.name(" \t\n ", 40).equals(""));
        check("the odd blanks are blanks (no-break space, line and paragraph separators, ideographic space)",
            AppUsage.name("a" + (char) 0xA0 + "b" + (char) 0x2028 + "c" + (char) 0x2029 + "d" + (char) 0x3000 + "e", 40).equals("a b c d e"));
        check("a name is cut at 40 characters", AppUsage.name(repeat('a', 90), 40).equals(repeat('a', 40)) && AppUsage.name("word word word word word word word word word word word", 40).length() <= 40);
        check("a cut never leaves a blank at the end", !AppUsage.name("word word word word word word word word word word word", 40).endsWith(" ") && !AppUsage.name(repeat('a', 39) + " bbbb", 40).endsWith(" "));
        String smile = new String(Character.toChars(0x1F600));
        check("a pair of surrogates is never cut in half (one that fits stays, one that does not is left out whole)",
            AppUsage.name(repeat('a', 38) + smile + "zz", 40).equals(repeat('a', 38) + smile) && AppUsage.name(repeat('a', 39) + smile, 40).equals(repeat('a', 39)));
        check("half of a pair, alone, is a blank", AppUsage.name("a" + (char) 0xD800 + "b", 40).equals("a b") && AppUsage.name("a" + (char) 0xDC00, 40).equals("a"));
        check("letters of other languages are kept", AppUsage.name("Caf" + (char) 0xE9 + " " + (char) 0x4E2D + (char) 0x6587, 40).equals("Caf" + (char) 0xE9 + " " + (char) 0x4E2D + (char) 0x6587));

        // ---- package names
        check("a plain package name is kept", AppUsage.pkgOf("com.instagram.android").equals("com.instagram.android") && AppUsage.pkgOf("org.telegram.messenger").equals("org.telegram.messenger") && AppUsage.pkgOf("a-b_c.D1").equals("a-b_c.D1"));
        check("a package name of 120 characters is kept, of 121 is none", AppUsage.pkgOf(repeat('a', 120)).length() == 120 && AppUsage.pkgOf(repeat('a', 121)).equals(""));
        check("a package name that is not the plain kind is none", AppUsage.pkgOf("a b").equals("") && AppUsage.pkgOf("a/b").equals("") && AppUsage.pkgOf("a:b").equals("") && AppUsage.pkgOf("a\"b").equals("")
            && AppUsage.pkgOf("a" + (char) 0xE9).equals("") && AppUsage.pkgOf("").equals("") && AppUsage.pkgOf(null).equals(""));

        // ---- an app from what the phone gave
        AppUsage.App a1 = AppUsage.appOf("com.facebook.katana", "  Facebook ", 5 * MB);
        check("an app takes its package name and its cleaned label", a1.pkg.equals("com.facebook.katana") && a1.app.equals("Facebook") && a1.bytes == 5 * MB && a1.mb() == 5);
        check("with no label the package name is the name", AppUsage.appOf("com.x.y", null, MB).app.equals("com.x.y") && AppUsage.appOf("com.x.y", "   ", MB).app.equals("com.x.y"));
        check("a package name that is not plain is dropped and its text is still a name when there is no label", AppUsage.appOf("bad pkg/x", "Real", MB).pkg.equals("") && AppUsage.appOf("bad pkg/x", "Real", MB).app.equals("Real") && AppUsage.appOf("bad pkg/x", null, MB).app.equals("bad pkg/x"));

        // ---- the ranking
        List<AppUsage.App> clones = AppUsage.rank(list(new AppUsage.App("com.x.app", "X", 400 * 1024), new AppUsage.App("com.x.app", "X", 400 * 1024)), 60);
        check("two uids of one package are ONE app, added before the rounding (two of 0.39 MB are one of 1 MB)", clones.size() == 1 && clones.get(0).mb() == 1 && AppUsage.mbOf(400 * 1024) == 0);
        check("an app that rounds to nought is left out, one that rounds to one is kept", AppUsage.rank(list(new AppUsage.App("a", "A", 524287), new AppUsage.App("b", "B", 524288)), 60).size() == 1
            && AppUsage.rank(list(new AppUsage.App("a", "A", 524287), new AppUsage.App("b", "B", 524288)), 60).get(0).app.equals("B"));
        check("ranked by MB, then name without regard to case, then package name, whatever order they came in",
            joined(AppUsage.rank(list(app("p1", "bravo", 50), app("p4", "alpha", 50), app("p3", "Zulu", 60), app("p2", "Alpha", 50)), 60)).equals("Zulu,Alpha,alpha,bravo")
            && joined(AppUsage.rank(list(app("p2", "Alpha", 50), app("p4", "alpha", 50), app("p3", "Zulu", 60), app("p1", "bravo", 50)), 60)).equals("Zulu,Alpha,alpha,bravo"));
        check("the name is compared without regard to case: alpha comes before Beta, though a capital letter sorts first by its code",
            joined(AppUsage.rank(list(app("p1", "Beta", 50), app("p2", "alpha", 50)), 60)).equals("alpha,Beta")
            && joined(AppUsage.rank(list(app("p2", "alpha", 50), app("p1", "Beta", 50)), 60)).equals("alpha,Beta"));
        List<AppUsage.App> sameName = AppUsage.rank(list(app("b.twin", "Twin", 50), app("a.twin", "Twin", 50)), 60);
        check("two apps of one name and one size are told apart by their package name, the smaller first, whichever came first",
            sameName.size() == 2 && sameName.get(0).pkg.equals("a.twin") && sameName.get(1).pkg.equals("b.twin"));
        List<AppUsage.App> eight = new ArrayList<>();
        for (int i = 1; i <= 8; i++) eight.add(app("p" + i, "A" + i, i * 10));
        check("the first max are kept: 5 of 8, 1 of 8, all 8 when more are asked", joined(AppUsage.rank(eight, 5)).equals("A8,A7,A6,A5,A4") && AppUsage.rank(eight, 1).size() == 1 && AppUsage.rank(eight, 50).size() == 8);
        List<AppUsage.App> many = new ArrayList<>();
        for (int i = 1; i <= 350; i++) many.add(app("p" + i, "A" + i, i));
        check("nothing sensible asked is the default of 60, and more than the server takes is 300",
            AppUsage.rank(many, 0).size() == 60 && AppUsage.rank(many, -5).size() == 60 && AppUsage.rank(many, 1000).size() == 300 && AppUsage.rank(many, 300).size() == 300 && AppUsage.rank(many, 301).size() == 300 && AppUsage.rank(many, 2).size() == 2);
        check("with no package name, the same name in another case is the same app", AppUsage.rank(list(new AppUsage.App("", "Chrome", 3 * MB), new AppUsage.App("", "chrome", 4 * MB)), 60).size() == 1
            && AppUsage.rank(list(new AppUsage.App("", "Chrome", 3 * MB), new AppUsage.App("", "chrome", 4 * MB)), 60).get(0).mb() == 7);
        check("a row of no name and no package, of no bytes, a null row and a null list are all harmless",
            AppUsage.rank(list(new AppUsage.App("", "", 9 * MB), new AppUsage.App("p", "P", 0), new AppUsage.App("q", "Q", -4), null, app("r", "R", 2)), 60).size() == 1 && AppUsage.rank(null, 60).isEmpty());

        // ---- what is written for the page
        check("the shape the page reads", AppUsage.json(list(app("com.a", "A", 5))).equals("{\"apps\":[{\"pkg\":\"com.a\",\"app\":\"A\",\"mb\":5}]}")
            && AppUsage.json(list(app("com.a", "A", 5), app("", "B b", 2))).equals("{\"apps\":[{\"pkg\":\"com.a\",\"app\":\"A\",\"mb\":5},{\"pkg\":\"\",\"app\":\"B b\",\"mb\":2}]}"));
        check("no apps, and no list, are an empty list", AppUsage.json(new ArrayList<AppUsage.App>()).equals("{\"apps\":[]}") && AppUsage.json(null).equals("{\"apps\":[]}"));
        String nasty = "q\"uo\\te" + (char) 7 + "x" + (char) 0x2028 + (char) 0x2029 + "y" + (char) 0x7F + "z" + (char) 0xE9 + smile;
        String nastyJson = AppUsage.json(list(new AppUsage.App("com.n.n", nasty, 9 * MB)));
        boolean rawControl = false;
        for (int i = 0; i < nastyJson.length(); i++) { char c = nastyJson.charAt(i); if (c < 0x20 || c == 0x7F || c == 0x2028 || c == 0x2029) rawControl = true; }
        check("a quote, a backslash, control characters and the line separators are escaped: no raw control character, and the text reads back as it was", !rawControl && valid(nastyJson)
            && appsOf(nastyJson).get(0).get("app").equals(nasty));
        check("letters of other languages and emoji are written as they are", nastyJson.contains("" + (char) 0xE9) && nastyJson.contains(smile));
        check("an error is one of the three words", AppUsage.error("permission").equals("{\"error\":\"permission\"}") && AppUsage.error("range").equals("{\"error\":\"range\"}") && AppUsage.error("unavailable").equals("{\"error\":\"unavailable\"}"));
        check("any other word, or none, is \"unavailable\"", AppUsage.error("boom").equals("{\"error\":\"unavailable\"}") && AppUsage.error(null).equals("{\"error\":\"unavailable\"}") && AppUsage.error("a\"b").equals("{\"error\":\"unavailable\"}"));

        // ---- the window and the Android version
        check("a window that can be read", AppUsage.rangeOk(1, 2) && AppUsage.rangeOk(1.7e12, 1.8e12));
        check("a window that cannot: none, backwards, the same moment, before the beginning of time, not a number, no end", !AppUsage.rangeOk(0, 5) && !AppUsage.rangeOk(-1, 5) && !AppUsage.rangeOk(5, 5) && !AppUsage.rangeOk(5, 4)
            && !AppUsage.rangeOk(Double.NaN, 5) && !AppUsage.rangeOk(5, Double.NaN) && !AppUsage.rangeOk(1, Double.POSITIVE_INFINITY) && !AppUsage.rangeOk(Double.NEGATIVE_INFINITY, 5));
        check("Android 10 and later can be read; 9 and older cannot", !AppUsage.sdkCanRead(23) && !AppUsage.sdkCanRead(28) && AppUsage.sdkCanRead(29) && AppUsage.sdkCanRead(30) && AppUsage.sdkCanRead(35) && !AppUsage.sdkCanRead(0) && !AppUsage.sdkCanRead(-1));
        check("the biggest uid it will look up", AppUsage.clampMax(0) == 60 && AppUsage.clampMax(-1) == 60 && AppUsage.clampMax(1) == 1 && AppUsage.clampMax(60) == 60 && AppUsage.clampMax(300) == 300 && AppUsage.clampMax(301) == 300 && AppUsage.clampMax(Integer.MAX_VALUE) == 300);

        // ---- the whole answer for a phone
        AppUsage.Sums phone = new AppUsage.Sums();
        phone.add(10001, 3000 * MB); phone.add(10001, 400 * MB);         // Instagram: two buckets
        phone.add(10002, 1500 * MB);                                     // WhatsApp
        phone.add(10003, 800 * MB);                                      // Chrome
        phone.add(10004, 640 * MB);                                      // Facebook
        phone.add(10005, 50 * MB);                                       // TikTok
        phone.add(10006, 20 * MB);                                       // YouTube
        phone.add(10007, 100 * 1024);                                    // a sliver
        phone.add(-5, 9000 * MB);                                        // tethering: not an app
        Map<Integer, String[]> table = new HashMap<>();
        table.put(10001, new String[] { "com.instagram.android", "Instagram" });
        table.put(10002, new String[] { "com.whatsapp", "WhatsApp" });
        table.put(10003, new String[] { "com.android.chrome", "Chrome" });
        table.put(10004, new String[] { "com.facebook.katana", "Facebook" });
        table.put(10005, new String[] { "com.zhiliaoapp.musically", "TikTok" });
        table.put(10006, new String[] { "com.google.android.youtube", "YouTube" });
        table.put(10007, new String[] { "com.tiny.app", "Tiny" });
        int[] asked = { 0 };
        String typical = AppUsage.answer(phone, namer(table, asked), 60);
        List<Map<String, Object>> rowsTyp = appsOf(typical);
        check("the whole answer: the biggest first, buckets added, tethering left out, the sliver left out, names and packages as the phone gave them",
            rowsTyp.size() == 6 && rowsTyp.get(0).get("app").equals("Instagram") && ((Long) rowsTyp.get(0).get("mb")).longValue() == 3400L && rowsTyp.get(0).get("pkg").equals("com.instagram.android")
            && rowsTyp.get(1).get("app").equals("WhatsApp") && rowsTyp.get(5).get("app").equals("YouTube") && ((Long) rowsTyp.get(5).get("mb")).longValue() == 20L);
        check("names were asked for only the apps that were counted (seven uids: tethering never reached the namer)", asked[0] == 7);

        AppUsage.Sums odd = new AppUsage.Sums();
        odd.add(1013, 5000 * MB); odd.add(10001, 300 * MB); odd.add(10002, 200 * MB); odd.add(10003, 100 * MB); odd.add(10004, 90 * MB);
        Map<Integer, String[]> oddTable = new HashMap<>();
        oddTable.put(10001, new String[] { "com.only.package" });
        oddTable.put(10002, new String[] {});
        final Set<Integer> throwAt = new HashSet<>(); throwAt.add(10003);
        AppUsage.Namer shaky = new AppUsage.Namer() { public String[] names(int uid) { if (throwAt.contains(uid)) throw new SecurityException("no"); return oddTable.get(uid); } };
        String unnamed = AppUsage.answer(odd, shaky, 60);
        List<Map<String, Object>> rowsOdd = appsOf(unnamed);
        check("a uid nothing runs under is a row named \"uid N\", ranked by what it used and never taken for an app",
            rowsOdd.get(0).get("app").equals("uid 1013") && rowsOdd.get(0).get("pkg").equals("") && ((Long) rowsOdd.get(0).get("mb")).longValue() == 5000L);
        check("a namer that gives only a package name names the app by it; one that gives nothing, or throws, gives \"uid N\"",
            rowsOdd.get(1).get("app").equals("com.only.package") && rowsOdd.get(2).get("app").equals("uid 10002") && rowsOdd.get(3).get("app").equals("uid 10003") && rowsOdd.get(4).get("app").equals("uid 10004"));
        check("no phone and no namer are an empty answer, or all unnamed", AppUsage.answer(null, null, 60).equals("{\"apps\":[]}") && AppUsage.answer(new AppUsage.Sums(), null, 60).equals("{\"apps\":[]}")
            && appsOf(AppUsage.answer(odd, null, 60)).get(0).get("app").equals("uid 1013"));

        AppUsage.Sums crowd = new AppUsage.Sums();
        for (int i = 0; i < 500; i++) crowd.add(10000 + i, (long) (i + 1) * MB);
        int[] askedCrowd = { 0 };
        AppUsage.Namer plain = new AppUsage.Namer() { public String[] names(int uid) { askedCrowd[0]++; return new String[] { "com.app" + uid, "App " + uid }; } };
        String top = AppUsage.answer(crowd, plain, 60);
        check("names are asked for the biggest 70 only when 60 are wanted", askedCrowd[0] == 70 && appsOf(top).size() == 60 && appsOf(top).get(0).get("app").equals("App 10499"));
        askedCrowd[0] = 0;
        AppUsage.answer(crowd, plain, 5000);
        check("and never for more than 300, whatever is asked", askedCrowd[0] == 300);
        askedCrowd[0] = 0;
        AppUsage.answer(crowd, plain, 0);
        check("nothing sensible asked is the usual 60 (70 looked up)", askedCrowd[0] == 70);

        AppUsage.Sums twins = new AppUsage.Sums();
        twins.add(10010, 200 * MB); twins.add(1010010, 300 * MB); twins.add(10011, 100 * MB);
        Map<Integer, String[]> twinTable = new HashMap<>();
        twinTable.put(10010, new String[] { "com.twin.app", "Twin" });
        twinTable.put(1010010, new String[] { "com.twin.app", "Twin" });
        twinTable.put(10011, new String[] { "com.other.app", "Other" });
        String twinJson = AppUsage.answer(twins, namer(twinTable, new int[] { 0 }), 60);
        check("one package in two profiles is one app with both added", appsOf(twinJson).size() == 2 && appsOf(twinJson).get(0).get("app").equals("Twin") && ((Long) appsOf(twinJson).get(0).get("mb")).longValue() == 500L);

        // ---- total: no input makes it throw, and what is written is always the shape the page reads
        Random r = new Random(20261222L);
        boolean threw = false, badShape = false, badOrder = false, badName = false, badPkg = false, dup = false;
        char[] odds = { 'a', 'Z', ' ', '\t', '\n', '"', '\\', (char) 7, (char) 0xE9, (char) 0x2028, (char) 0xA0, (char) 0xD800, (char) 0xDC00, '/', '.', '-', '_', '0' };
        for (int run = 0; run < 3000; run++) {
            try {
                AppUsage.Sums sums = new AppUsage.Sums();
                int n = r.nextInt(80);
                for (int k = 0; k < n; k++) {
                    int uid = r.nextInt(8) == 0 ? -r.nextInt(9) : 10000 + r.nextInt(400);
                    long bytes = r.nextInt(6) == 0 ? (r.nextBoolean() ? Long.MAX_VALUE : -r.nextInt(5000)) : (long) r.nextInt(2000) * r.nextInt(2000) * 1000L;
                    sums.add(uid, bytes);
                }
                final long seed = r.nextLong();
                AppUsage.Namer rnd = new AppUsage.Namer() {
                    public String[] names(int uid) {
                        Random q = new Random(seed ^ uid);
                        int kind = q.nextInt(6);
                        if (kind == 0) return null;
                        if (kind == 1) throw new IllegalStateException("x");
                        if (kind == 2) return new String[0];
                        StringBuilder p = new StringBuilder(), l = new StringBuilder();
                        for (int k = q.nextInt(30); k > 0; k--) p.append(odds[q.nextInt(odds.length)]);
                        for (int k = q.nextInt(80); k > 0; k--) l.append(odds[q.nextInt(odds.length)]);
                        return kind == 3 ? new String[] { p.toString() } : new String[] { q.nextBoolean() ? "com.p" + (uid % 7) : p.toString(), l.toString() };
                    }
                };
                int max = r.nextInt(450) - 20;
                String out = AppUsage.answer(sums, rnd, max);
                if (!valid(out)) { badShape = true; continue; }
                List<Map<String, Object>> rows = appsOf(out);
                if (rows.size() > AppUsage.clampMax(max)) badShape = true;
                long prev = Long.MAX_VALUE;
                Set<String> seen = new HashSet<>();
                for (Map<String, Object> row : rows) {
                    long mb = ((Long) row.get("mb")).longValue();
                    String name = (String) row.get("app"), pkg = (String) row.get("pkg");
                    if (mb < 1 || mb > prev) badOrder = true;
                    prev = mb;
                    if (name.length() > 40 || name.startsWith(" ") || name.endsWith(" ") || name.contains("  ")) badName = true;
                    for (int k = 0; k < name.length(); k++) {
                        char c = name.charAt(k);
                        if (c < 0x20 || c == 0x7F || c == 0x2028 || c == 0x2029) badName = true;
                        if (Character.isHighSurrogate(c)) { if (k + 1 >= name.length() || !Character.isLowSurrogate(name.charAt(k + 1))) badName = true; k++; }
                        else if (Character.isLowSurrogate(c)) badName = true;
                    }
                    if (name.isEmpty() && pkg.isEmpty()) badName = true;
                    if (!pkg.equals(AppUsage.pkgOf(pkg))) badPkg = true;
                    if (!seen.add(pkg.isEmpty() ? "n:" + name.toLowerCase(Locale.ROOT) : "p:" + pkg)) dup = true;
                }
            } catch (Throwable t) { threw = true; }
        }
        check("three thousand phones of every kind: nothing throws", !threw);
        check("and what is written is always valid, never longer than asked, never under 1 MB, biggest first", !badShape && !badOrder);
        check("and every name is a short plain line and every package name the plain kind, and no app is in the list twice", !badName && !badPkg && !dup);

        // ---- what the page and the server are given: kept in app-usage-samples.json, read by the runner and by the regular tests
        System.out.println("JSON typical " + ascii(typical));
        System.out.println("JSON unnamed " + ascii(unnamed));
        System.out.println("JSON twins " + ascii(twinJson));
        AppUsage.Sums odder = new AppUsage.Sums();
        odder.add(10001, 700 * MB); odder.add(10002, 600 * MB);
        Map<Integer, String[]> odderTable = new HashMap<>();
        odderTable.put(10001, new String[] { "com.n.n", nasty });
        odderTable.put(10002, new String[] { "bad pkg/x", "  Tik" + (char) 0xA0 + "Tok \t Lite " + repeat('x', 60) });
        String nastyAnswer = AppUsage.answer(odder, namer(odderTable, new int[] { 0 }), 60);
        check("what the phone makes of nasty names: cleaned to one plain line each, the quote and the backslash kept (and escaped), a package name that is not plain dropped", valid(nastyAnswer)
            && appsOf(nastyAnswer).get(0).get("app").equals("q\"uo\\te x y z" + (char) 0xE9 + smile) && appsOf(nastyAnswer).get(1).get("pkg").equals("")
            && ((String) appsOf(nastyAnswer).get(1).get("app")).startsWith("Tik Tok Lite xxxx") && ((String) appsOf(nastyAnswer).get(1).get("app")).length() == 40);
        System.out.println("JSON nasty " + ascii(nastyAnswer));
        System.out.println("JSON crowd " + ascii(top));
        System.out.println("JSON empty " + AppUsage.json(null));
        System.out.println("JSON permission " + AppUsage.error("permission"));
        System.out.println("JSON unavailable " + AppUsage.error("unavailable"));
        for (String j : new String[] { typical, unnamed, twinJson, nastyAnswer, top }) check("what is printed for the runner is valid", valid(j));

        System.out.println(pass + " passed, " + fail + " failed");
        System.exit(fail == 0 ? 0 : 1);
    }
}
