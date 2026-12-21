/* THE TRAINING AND FEEDBACK SCREEN, AND THE FO FEEDBACKS TAB (handbook Part 227). The owner, 12 Dec 2026, the tasking, item 5:
   "new 'Training and Feedback' tab for FOs + a separate 'FO Feedbacks' tab."

   TWO TABLES, TWO PLAIN WRITES, NO SHARED RULE TO DUPLICATE. fo_training is a short list of training notes management posts; every field
   officer reads it on the Training screen (a tab of HOPE Calls when this was built; since handbook Part 254, 21 Dec 2026, a tab of the SYSTEM,
   VIEWS.footrain in public/mod/fofeedback.js, served by foTraining and foFeedbackSend in portal-core.js; the call door's own two functions below
   are kept as they were for a page that has not reloaded). fo_feedback is one row for every piece of feedback an
   officer sends back from that same screen -- never a second definition of a category or a limit, since neither side of this feature reads
   or writes the SAME operation the other side does (the phone writes feedback and reads training; the portal writes training and reads
   feedback), so there is nothing here for call-extra.js's own wrapper pattern to earn its keep on. This file holds only what both doors would
   otherwise have typed twice: the fixed category words, the text limits, and the one test for "the migration has not been run yet"
   (db/RUN-ME-110), read the exact way writeoff.js's own tableMissing and accommodation_payouts' accomPayoutsMissing_ already are.

   Who is enrolled: every field officer, by design -- this is not a benchmark-gated program like Accommodation, so there is no per-role
   setting to read here at all. The leader side (Teams & Staff, the access codes) is untouched; the screen answers to a plain team-code
   sign-in, the same device lookup every call makes. */

export const FO_FEEDBACK_CATEGORIES = ['Mafunzo / Training', 'Pendekezo / Suggestion', 'Wasiwasi / Concern', 'Nyingine / Other'];
export const FO_FEEDBACK_MSG_MAX = 2000;
export const FO_TRAINING_TITLE_MAX = 160;
export const FO_TRAINING_BODY_MAX = 4000;

/** "The table is not there yet" -- db/RUN-ME-110 not run. The exact words PostgREST and Postgres use for no other kind of failure either
    table could meet (writeoff.js's own tableMissing, portal-core.js's accomPayoutsMissing_: the same test, the same reason). */
export const foFeedbackMissing = e => /does not exist|schema cache/i.test(String((e && e.message) || e || ''));
export const FO_FEEDBACK_FILE = 'db/RUN-ME-110-fo-training-and-feedback.sql';
export const FO_FEEDBACK_NOTE = 'Skrini ya Mafunzo na Maoni bado haijawashwa: jedwali halijawekwa kwenye hifadhidata (' + FO_FEEDBACK_FILE + ').'
  + ' / The Training and Feedback screen is not switched on yet: the table is not in the database (' + FO_FEEDBACK_FILE + ').';

/** A category typed on the feedback form, or null for anything that is not one of the fixed words -- the same "a free-text column cannot
    be counted" reasoning the complaint register's own CX_CATEGORIES already states. */
export function foFeedbackCategory(v) {
  const s = String(v == null ? '' : v).trim();
  return FO_FEEDBACK_CATEGORIES.includes(s) ? s : null;
}
