package com.samaritantechs.hopecalls;

import java.util.Random;

/**
 * The cases of MonthStrip (the rules of the month's strip on the notification bar), run on an ordinary Java machine by
 * tools/android-checks/month-strip.mjs. It lives in the app's package so that it can reach the class; it is NOT part of the
 * app (it sits under tools/, which the app's build never reads).
 */
public final class MonthStripCheck {
    private static int pass = 0, fail = 0;
    private static void check(String name, boolean cond) {
        if (cond) { pass++; System.out.println("  pass " + name); }
        else { fail++; System.out.println("  FAIL " + name); }
    }
    private static final long T0 = 1796119200000L;           // some moment
    private static final long MIN = 60 * 1000L, HOUR = 60 * MIN;
    private static final String FIGS = "Sales 84% @ ECol 91% @ Col 97% @ Rec 118%".replace('@', (char) 0xB7);

    private static MonthStrip good(String code, long at) {
        return MonthStrip.after(MonthStrip.NONE, code, 200, true, true, FIGS, "HOPE PMO - mwezi huu / this month", "Mwezi huu hadi leo, timu zako / This month so far, your teams", at);
    }

    public static void main(String[] a) {
        // ---- nothing
        check("NONE shows nothing, for anybody, at any time", !MonthStrip.NONE.shows("C1", T0) && !MonthStrip.NONE.shows("", T0) && !MonthStrip.NONE.shows(null, T0));

        // ---- an answer with figures
        MonthStrip s = good("C1", T0);
        check("an answer with a first line is held as it came", s.title.equals(FIGS) && s.text.startsWith("HOPE PMO") && s.big.contains("timu zako") && s.code.equals("C1") && s.at == T0);
        check("it shows for the person it was asked for", s.shows("C1", T0) && s.shows("C1", T0 + 30 * MIN));
        check("it shows until six hours old, and not after", s.shows("C1", T0 + 6 * HOUR - 1) && !s.shows("C1", T0 + 6 * HOUR) && !s.shows("C1", T0 + 30 * HOUR));
        check("it never shows for another code, an empty code or no code", !s.shows("C2", T0) && !s.shows("", T0) && !s.shows(null, T0) && !s.shows("c1", T0));
        check("a clock that went back before the answer does not show it", !s.shows("C1", T0 - 1) && !s.shows("C1", T0 - 5 * HOUR));

        // ---- what each answer does to what is held
        check("200 with no first line and ready: the bar goes back to its plain line", MonthStrip.after(s, "C1", 200, true, true, "", "", "", T0 + MIN) == MonthStrip.NONE);
        check("200 with no first line and NOT ready (not yet): what shows is kept", MonthStrip.after(s, "C1", 200, true, false, "", "", "", T0 + MIN) == s);
        check("a first line of blanks only is no first line", MonthStrip.after(s, "C1", 200, true, true, "  \n \t ", "x", "y", T0 + MIN) == MonthStrip.NONE);
        check("200 with a body that is not ours (ok false): what shows is kept", MonthStrip.after(s, "C1", 200, false, false, "junk", "junk", "junk", T0 + MIN) == s);
        for (int st : new int[] { 401, 403, 503, 400, 404 })
            check(st + " is a refusal: the bar goes back to its plain line", MonthStrip.after(s, "C1", st, false, false, "", "", "", T0 + MIN) == MonthStrip.NONE);
        for (int st : new int[] { 0, 500, 502, 504, 429, 301, -1 })
            check(st + " is a failure of the road: what shows is kept", MonthStrip.after(s, "C1", st, false, false, "", "", "", T0 + MIN) == s);
        check("a failure never brings back another person's strip", MonthStrip.after(s, "C2", 0, false, false, "", "", "", T0 + MIN) == MonthStrip.NONE
            && MonthStrip.after(s, "C2", 200, true, false, "", "", "", T0 + MIN) == MonthStrip.NONE);
        MonthStrip other = MonthStrip.after(s, "C2", 200, true, true, "Sales 10%", "t", "b", T0 + MIN);
        check("another person's answer replaces the strip and belongs to them", other.code.equals("C2") && other.shows("C2", T0 + MIN) && !other.shows("C1", T0 + MIN));
        check("no code at all holds nothing", MonthStrip.after(s, "", 200, true, true, FIGS, "t", "b", T0) == MonthStrip.NONE && MonthStrip.after(s, null, 200, true, true, FIGS, "t", "b", T0) == MonthStrip.NONE);
        check("nothing held before is nothing held after a failure", MonthStrip.after(null, "C1", 0, false, false, null, null, null, T0) == MonthStrip.NONE
            && MonthStrip.after(MonthStrip.NONE, "C1", 502, false, false, "", "", "", T0) == MonthStrip.NONE);
        MonthStrip newer = MonthStrip.after(s, "C1", 200, true, true, "Sales 85%", "t2", "b2", T0 + 30 * MIN);
        check("a newer answer replaces the older and restarts its six hours", newer.title.equals("Sales 85%") && newer.shows("C1", T0 + 6 * HOUR + 29 * MIN) && !newer.shows("C1", T0 + 6 * HOUR + 30 * MIN));
        check("null texts are empty texts", MonthStrip.after(MonthStrip.NONE, "C1", 200, true, true, FIGS, null, null, T0).text.equals("")
            && MonthStrip.after(MonthStrip.NONE, "C1", 200, true, true, null, null, null, T0) == MonthStrip.NONE);

        // ---- the words are made safe for one line of a bar
        check("a line has no line break, no tab and no control character", MonthStrip.line("Sales 84%\n\tECol\r\n91%\u0007 x").equals("Sales 84% ECol 91% x"));
        check("blanks run together and the ends are trimmed", MonthStrip.line("   a    b  \u00A0 c   ").equals("a b c"));
        StringBuilder longOne = new StringBuilder(); for (int i = 0; i < 500; i++) longOne.append("ab ");
        check("a line is cut at " + MonthStrip.MAX_LINE + " characters", MonthStrip.line(longOne.toString()).length() <= MonthStrip.MAX_LINE && MonthStrip.line(longOne.toString()).length() >= MonthStrip.MAX_LINE - 3);
        check("the opened text keeps a line break as one, and is cut at " + MonthStrip.MAX_BIG, MonthStrip.block("a\n\n\nb   c\r\nd").equals("a\nb c\nd") && MonthStrip.block(longOne.toString()).length() <= MonthStrip.MAX_BIG);
        check("no text is an empty text", MonthStrip.line(null).equals("") && MonthStrip.block(null).equals("") && MonthStrip.line("").equals(""));

        // ---- when to ask again
        check("the server's pace is followed: 1800 seconds is half an hour, 300 is five minutes", MonthStrip.nextDelayMs(200, true, 1800) == 30 * MIN && MonthStrip.nextDelayMs(200, true, 300) == 5 * MIN);
        check("never sooner than two minutes", MonthStrip.nextDelayMs(200, true, 1) == 2 * MIN && MonthStrip.nextDelayMs(200, true, 119) == 2 * MIN && MonthStrip.nextDelayMs(200, true, 120) == 2 * MIN);
        check("never later than six hours", MonthStrip.nextDelayMs(200, true, 6 * 3600 + 1) == 6 * HOUR && MonthStrip.nextDelayMs(200, true, 99999999L) == 6 * HOUR && MonthStrip.nextDelayMs(200, true, Long.MAX_VALUE) == 6 * HOUR);
        check("no pace named (0 or less) is half an hour", MonthStrip.nextDelayMs(200, true, 0) == 30 * MIN && MonthStrip.nextDelayMs(200, true, -5) == 30 * MIN && MonthStrip.nextDelayMs(200, true, Long.MIN_VALUE) == 30 * MIN);
        check("a refusal is asked again at the usual pace, not in a hurry", MonthStrip.nextDelayMs(401, false, 0) == 30 * MIN && MonthStrip.nextDelayMs(403, false, 5) == 30 * MIN && MonthStrip.nextDelayMs(503, false, 0) == 30 * MIN && MonthStrip.nextDelayMs(400, false, 0) == 30 * MIN);
        check("a failure of the road is asked again in five minutes", MonthStrip.nextDelayMs(0, false, 0) == 5 * MIN && MonthStrip.nextDelayMs(502, false, 1800) == 5 * MIN && MonthStrip.nextDelayMs(200, false, 1800) == 5 * MIN);
        check("the numbers the rules name", MonthStrip.EVERY_MS == 30 * MIN && MonthStrip.SOON_MS == 5 * MIN && MonthStrip.MIN_MS == 2 * MIN && MonthStrip.MAX_MS == 6 * HOUR && MonthStrip.STALE_MS == 6 * HOUR && MonthStrip.FIRST_MS == 5000L);

        // ---- total: no input makes it throw, and nothing it holds is longer than it may be
        Random r = new Random(20261201L);
        boolean threw = false, tooLong = false, wrongOwner = false;
        MonthStrip cur = MonthStrip.NONE;
        String[] codes = { "C1", "C2", "", null, "c1", "A VERY LONG CODE ".repeat(40) };
        int[] statuses = { 0, 200, 200, 200, 401, 403, 503, 400, 404, 500, 502, 504, -7, 99999 };
        for (int i = 0; i < 200000; i++) {
            try {
                String code = codes[r.nextInt(codes.length)];
                StringBuilder t = new StringBuilder();
                int n = r.nextInt(6) == 0 ? 0 : r.nextInt(400);
                for (int k = 0; k < n; k++) t.append((char) r.nextInt(0x3000));
                String title = r.nextInt(9) == 0 ? null : t.toString();
                long now = T0 + (r.nextLong() % (40 * HOUR));
                MonthStrip nx = MonthStrip.after(r.nextInt(11) == 0 ? null : cur, code, statuses[r.nextInt(statuses.length)], r.nextBoolean(), r.nextBoolean(), title, title, title, now);
                if (nx == null) threw = true;
                else {
                    if (nx.title.length() > MonthStrip.MAX_LINE || nx.text.length() > MonthStrip.MAX_LINE || nx.big.length() > MonthStrip.MAX_BIG) tooLong = true;
                    if (nx != MonthStrip.NONE && (code == null || !nx.code.equals(code))) wrongOwner = true;
                    for (int k = 0; k < nx.title.length(); k++) { char ch = nx.title.charAt(k); if (ch == '\n' || ch == '\r' || Character.isISOControl(ch)) tooLong = true; }
                    nx.shows(codes[r.nextInt(codes.length)], now + (r.nextLong() % (10 * HOUR)));
                    cur = nx;
                }
                long d = MonthStrip.nextDelayMs(statuses[r.nextInt(statuses.length)], r.nextBoolean(), r.nextLong());
                if (d < MonthStrip.MIN_MS || d > MonthStrip.MAX_MS) tooLong = true;
            } catch (Throwable e) { threw = true; }
        }
        check("two hundred thousand answers of every kind: nothing throws and nothing is ever null", !threw);
        check("and nothing held is longer than it may be, has a control character in its first line, or asks outside two minutes to six hours", !tooLong);
        check("and what is held always belongs to the code it was asked for", !wrongOwner);

        System.out.println(pass + " passed, " + fail + " failed");
        System.exit(fail == 0 ? 0 : 1);
    }
}
