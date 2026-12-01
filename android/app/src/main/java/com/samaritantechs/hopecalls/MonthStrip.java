package com.samaritantechs.hopecalls;

/**
 * THE MONTH'S STRIP ON THE NOTIFICATION BAR -- what it shows, when it is dropped, when to ask again.
 *
 *   "... better take a monthly strip of performance sales, early col, col and rec at notification
 *    bar inapakia data" -- the owner, 1 December 2026
 *
 * The line this app keeps in the notification bar while it keeps itself up to date
 * (OfficerLocationService: "Inasasisha data / auto updating data") carries the month so far of
 * the signed-in person's own teams. The SERVER works the figures out and writes the words
 * (portal function `monthStrip`: the JUMLA of the person's own Orodha, month side); this app
 * only prints what it is given, so a wording or a pace changes with a deploy of the site and
 * never needs a new app.
 *
 * Everything that DECIDES is in this class, and nothing in it touches Android: it is plain Java,
 * so it is compiled and run on an ordinary machine by tools/android-checks/month-strip.mjs
 * (every rule below has a case there). The service only wires a clock, a request and the bar to it.
 *
 * THE RULES.
 *   - A strip belongs to the access code it was asked for. Another person signing in on this
 *     handset never sees the last one's figures: a strip of another code shows nothing.
 *   - Figures older than STALE_MS are not shown: a bar that cannot reach the server goes back to
 *     its plain line rather than keep saying a morning's figures at night.
 *   - 200 with a first line: show it. 200 with none and ready: the server says there is nothing
 *     to show for this person now, so the bar goes back to its plain line. 200 and NOT ready
 *     ("not yet": the server's reading was not there in time): keep what shows, ask again soon.
 *   - 401, 403 and 503 are a refusal (signed out, the system closed, the screen not held, or a
 *     handset that is to be told nothing): the bar goes back to its plain line, quietly. So does
 *     400 or 404 (a server from before this function existed).
 *   - Anything else (no network, 500, 502, 504) is a failure of the road, not an answer: keep
 *     what shows until it is stale, and ask again in a few minutes.
 *   - The server names the pace (`again`, seconds); it is held between MIN_MS and MAX_MS so that
 *     no answer can make a handset ask in a loop or go silent for a day.
 *
 * NOTHING HERE CAN STOP THE SERVICE OR THE APP: every method is total (no exception for any
 * input, null included), and the service calls them inside its own guards as well.
 */
final class MonthStrip {
    static final long EVERY_MS = 30 * 60 * 1000L;        // the pace when the server names none
    static final long SOON_MS = 5 * 60 * 1000L;          // after a failure of the road
    static final long FIRST_MS = 5 * 1000L;              // the first ask after a sign-in or a start
    static final long MIN_MS = 2 * 60 * 1000L;           // the server's pace is held between these two
    static final long MAX_MS = 6 * 60 * 60 * 1000L;
    static final long STALE_MS = 6 * 60 * 60 * 1000L;    // figures older than this are not shown
    static final int MAX_LINE = 96, MAX_BIG = 320;       // what a line and the opened text may hold

    static final MonthStrip NONE = new MonthStrip("", "", "", "", 0L);

    final String code;    // whose figures these are
    final String title;   // the bar's first line: the four figures
    final String text;    // its second line
    final String big;     // what it says when pulled open
    final long at;        // when they came (wall clock)

    private MonthStrip(String code, String title, String text, String big, long at) {
        this.code = code; this.title = title; this.text = text; this.big = big; this.at = at;
    }

    /** Is there a strip to show for the person signed in now? */
    boolean shows(String codeNow, long nowMs) {
        if (title.isEmpty() || code.isEmpty() || codeNow == null || !code.equals(codeNow)) return false;
        long age = nowMs - at;
        return age >= 0 && age < STALE_MS;
    }

    /**
     * What to hold after an answer.
     * @param prev   what was held
     * @param code   the access code the request was made for
     * @param status the HTTP status, or 0 when no answer came at all
     * @param ok     the answer's `ok` (false when the body was not ours)
     * @param ready  the answer's `ready`
     */
    static MonthStrip after(MonthStrip prev, String code, int status, boolean ok, boolean ready,
                            String title, String text, String big, long nowMs) {
        String c = code == null ? "" : code;
        MonthStrip held = (prev == null || !prev.code.equals(c)) ? NONE : prev;   // another person's strip is nobody's
        if (c.isEmpty()) return NONE;
        if (status == 200 && ok) {
            String t = line(title);
            if (!t.isEmpty()) return new MonthStrip(c, t, line(text), block(big), nowMs);
            return ready ? NONE : held;
        }
        if (refused(status)) return NONE;
        return held;
    }

    /** How long until the next ask. */
    static long nextDelayMs(int status, boolean ok, long againSeconds) {
        if (status == 200 && ok) {
            if (againSeconds <= 0) return EVERY_MS;
            long ms = againSeconds >= MAX_MS / 1000L ? MAX_MS : againSeconds * 1000L;   // never past the ceiling, and no overflow on a huge number
            return ms < MIN_MS ? MIN_MS : ms;
        }
        if (refused(status)) return EVERY_MS;      // a refusal is an answer: nothing to hurry for
        return SOON_MS;
    }

    /** A refusal, or a server that does not know the function: the bar shows its plain line. */
    static boolean refused(int status) {
        return status == 401 || status == 403 || status == 503 || status == 400 || status == 404;
    }

    /** One line for the bar: no line breaks, no control characters, blanks run together, cut to MAX_LINE. */
    static String line(String s) { return clean(s, MAX_LINE, false); }

    /** The opened text: the same, but a line break is kept as one. */
    static String block(String s) { return clean(s, MAX_BIG, true); }

    private static String clean(String s, int max, boolean keepBreaks) {
        if (s == null) return "";
        StringBuilder b = new StringBuilder();
        boolean gap = false, lineGap = false;
        for (int i = 0; i < s.length() && b.length() < max; i++) {
            char ch = s.charAt(i);
            boolean brk = ch == '\n' || ch == '\r' || ch == '\u2028' || ch == '\u2029';
            if (brk || ch == ' ' || ch == '\t' || ch == '\u00A0' || Character.isISOControl(ch)) {
                gap = true;
                if (brk && keepBreaks) lineGap = true;
                continue;
            }
            if (gap && b.length() > 0) b.append(lineGap ? '\n' : ' ');
            gap = false; lineGap = false;
            b.append(ch);
        }
        return b.length() > max ? b.substring(0, max) : b.toString();
    }
}
