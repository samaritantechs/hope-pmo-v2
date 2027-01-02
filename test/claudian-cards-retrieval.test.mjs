/* THE KNOWLEDGE CARDS FIND WHAT STAFF ASK (handbook Part 159, addendum 1).

     "So I believe Claudian-PMO has both knowledge from this chat and db to know how we really deal with everything well"   -- the owner, 25 Nov 2026

   The cards are only worth what the keys find. A key is a TRIGGER: one that only one card has brings that card by itself, so a key that is too loose fills the model's
   few lines with a card nobody needed and a key that is too narrow leaves the question to the model's own guess. This file holds the measured state of the keys on
   test/fixtures/claudian-cards-questions.json, with the REAL picker (pickFrom) and the real cards:

     SUITE  160 questions written by agents that had never seen a card, with the independent judges' label of which card answers each. The keys were NOT drawn from them:
            this is the honest measure (about two questions in three that have a card find it; before the widening it was three in five).
     OWN    1,224 questions (twelve for each of the 102 cards) written by agents that saw only the cards (the 288 of the 24 cards added in Part 196 are nine each from an agent
            that saw only their texts and three each from the writer, the Abnormal desk card's twelve all the writer's; the keys were tuned on the ones they missed: in-sample too). The keys were drawn from them, so a card finding its own questions says the
            keys are consistent, and a WRONG card put first says a key is too loose: it is not a measure of how strangers are served.
     NOT ABOUT HOPE  a recipe, football, a greeting: how many still get a card.

   The floors sit a few questions under what was measured, so that a change to a key that costs a few questions is seen and one that costs many fails. If a floor has to
   move, the reason goes in the same commit (CHAT.md section 7). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const K = await import('../api/_lib/claudian-cards.js');
const FX = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures', 'claudian-cards-questions.json'), 'utf8'));
const FAQ = JSON.parse(fs.readFileSync(path.join(HERE, 'fixtures', 'claudian-faq-questions.json'), 'utf8'));

const LEADER_TABS = ['dashboard', 'defexp', 'expdfrep', 'weekly', 'reports', 'assignments', 'followup', 'promises', 'calls', 'perf', 'fureport', 'expected', 'apps', 'commission', 'bonusplan', 'checklist', 'advreq', 'leavereq', 'impreq', 'par'];
const ADMIN = { source: 'portal', allTabs: true, tabs: [], leader: false };
const PHONE_LEADER = { source: 'call', allTabs: false, tabs: [], leader: true };
const PHONE_OFFICER = { source: 'call', allTabs: false, tabs: [], leader: false };
const PORTAL_LEADER = { source: 'portal', allTabs: false, tabs: LEADER_TABS, leader: false };
/** Who asked, by the group the question was written for (the same people the independent judges were told). */
const subjectOf = (group, q) => {
  if (group === 'officers') return PHONE_OFFICER;
  if (group === 'leaders') return q.phone ? PHONE_LEADER : PORTAL_LEADER;
  return ADMIN;
};
const ids = (subject, q) => K.pickCards(subject, q).map(c => c.id);
const byId = new Map(K.CARDS.map(c => [c.id, c]));

/** The measures, worked out once. */
const M = (() => {
  let judged = 0, hit = 0;
  const missed = [];
  for (const r of FX.suite) {
    if (!r.best || r.gap || !byId.has(r.best)) continue;
    judged++;
    if (ids(subjectOf(r.group, r), r.q).includes(r.best)) hit++; else missed.push(r.q);
  }
  let own = 0, self = 0, first = 0, wrongFirst = 0, none = 0;
  const perCard = {};
  for (const [id, qs] of Object.entries(FX.own)) {
    const c = byId.get(id);
    const subject = c && c.where === 'phone' ? PHONE_LEADER : ADMIN;   // the person who may be sent the card; the admin is sent every card, so every other card can compete
    perCard[id] = 0;
    for (const q of qs) {
      own++;
      const got = ids(subject, q);
      if (got.includes(id)) { self++; perCard[id]++; }
      if (got[0] === id) first++; else if (got.length) wrongFirst++;
      if (!got.length) none++;
    }
  }
  const off = [];
  for (const r of FX.suite) if (['offtopic', 'other', 'action'].includes(r.area)) off.push({ q: r.q, subject: subjectOf(r.group, r) });
  for (const q of FAQ.offtopic) off.push({ q, subject: ADMIN });
  const offHits = off.filter(o => ids(o.subject, o.q).length);
  return { judged, hit, missed, own, self, first, wrongFirst, none, perCard, off: off.length, offHits: offHits.length };
})();

test('THE FIXTURE IS WHOLE: 160 judged questions, twelve questions for each of the cards, every label a card that exists, and no personal name or long number', () => {
  assert.equal(FX.suite.length, 160);
  assert.deepEqual(Object.keys(FX.own).sort(), K.CARDS.map(c => c.id).sort(), 'the cards and the fixture must name the same cards: a new card gets its twelve questions');
  for (const [id, qs] of Object.entries(FX.own)) assert.equal(qs.length, 12, id + ' has ' + qs.length + ' questions');
  for (const r of FX.suite) {
    assert.ok(typeof r.q === 'string' && r.q.trim().length > 3, 'a question');
    if (r.best) assert.ok(byId.has(r.best), 'the judges named a card that does not exist: ' + r.best);
  }
  const text = JSON.stringify(FX);
  for (const name of ['Asha', 'Rehema', 'Neema', 'Mrisho', 'Kisanga', 'Mwakyusa']) assert.ok(!text.includes(name), 'a personal name is in the fixture: ' + name);
  assert.ok(!/\d{9,}/.test(text), 'a long run of digits (a phone, an account, a national ID) is in the fixture');
  assert.ok(M.judged >= 100, 'only ' + M.judged + ' of the 160 have a card the judges named');
});

test('A STRANGER\'S QUESTION FINDS ITS CARD: of the judged questions that have a card, two in three are given it (the keys were not drawn from these questions)', () => {
  assert.ok(M.hit >= 68, M.hit + ' of ' + M.judged + ' found the judges\' card (measured 71; before the widening 64 of 108); missed: ' + JSON.stringify(M.missed.slice(0, 5)));
});

test('THE CARDS FIND THEIR OWN QUESTIONS, AND ANOTHER CARD IS NOT PUT FIRST TOO OFTEN: the keys are consistent (in-sample for the keys, so this is a check, not a promise)', () => {
  // Part 196 (2 Dec): 24 cards and 288 questions were added (twelve each), so the floors rose with them. Measured on 1,224 questions: 941 found their own card (77%: the 78 older
  // cards still find the same 723 of 936, none lost, and the 24 new ones 218 of 288), 751 first, 405 with another card first (the admin is sent every card, so the new cards
  // compete with the old ones for the same screens: a PAR question finds the PAR card first, an upload question the upload card), 68 with no card.
  // Part 215 (12 Dec): the card calls-report-names and its twelve questions were added. Measured before it, on 1,284 questions of 107 cards: 989 found, 780 first, 435 with another
  // card first, 69 with none. With it, on 1,296 of 108: 1,000 found (its own 11 of 12), 785 first, 442 with another card first, 69 with none. The ONE floor that moved is "another
  // card first", 440 to 447, and this is the reason: in six of the new card's twelve questions its sibling of the same screen, calls-report-reading, is put first (the question says
  // "ripoti" and "afisa", which are that card's keys) and BOTH cards are sent, and the twelfth is left with no key of its own on purpose. No older question changed its cards
  // (tools/claudian-cards-compare.mjs: 4 of 14,784 pairs differ, 3 of them toward the new card, none pushed out, one pair of admin cards changed places).
  assert.ok(M.self >= 905, M.self + ' of ' + M.own + ' questions found their own card (measured 941 = 77%; before the 24 new cards 657 of 864 = 76%)');
  assert.ok(M.first >= 715, M.first + ' had their own card FIRST (measured 751)');
  // Part 217 (13 Dec): the card reports-complaints-list (the Complaint Register's 30-day window and its team box, moved out of reports-complaints when that card took the
  // REF-or-docket rule) and its twelve questions were added. Measured before it, on 1,308 questions of 109 cards: 1,012 found, 796 first, 443 with another card first, 69 with
  // none. With it, on 1,320 of 110: 1,023 found (its own 11 of 12), 796 first, 455 with another card first, 69 with none. The ONE ceiling that moved is "another card first",
  // 447 to 460, and the reason is Part 215's again: in eleven of the new card's twelve questions its sibling of the same screen is put first (a question about complaints says
  // "lalamiko" or "complaint", which are that card's keys) and BOTH cards are sent. No older question lost a card (tools/claudian-cards-compare.mjs: 4 of 15,084 pairs differ,
  // all four the sibling's own questions about the window and the team box, which now get the new card as well; none pushed out, no weight moved).
  // Part 218 (14 Dec): the two Weekly Accommodation cards (hr-accommodation-leader, hr-accommodation-report) and their 24 questions were added. Measured before them, on 1,320
  // questions of 110 cards: 1,023 found, 796 first, 455 with another card first, 69 with none. With them, on 1,344 of 112: 1,033 found (their own 6 and 4 of 12), 801 first, 470
  // with another card first, 73 with none. BOTH ceilings moved: a brand-new topic has no sibling card of the same screen to share the load with (every other recent addition did),
  // so several of its own questions are won outright by an existing report/weekly/imprest card whose ordinary words ("report", "weekly", "paid") it also carries, and four of the
  // twenty-four carry no keyed topic word of their own at all and find nothing. tools/claudian-cards-compare.mjs --baseline <the file as it stood before this Part>: 2,526
  // questions x 6 personas = 15,156 pairs; 7 differ, and NONE of the 7 is toward or because of either new card -- adding any card raises N, the card count the weight formula
  // divides by, which alone can tip an existing close tie between two UNRELATED older cards: six of the seven are hr-imprest-request and hr-imprest-retire swapping which comes
  // first for the same two Swahili retirement questions (both still returned, just reordered), and one is hr-advance-closed alone where hr-imprest-retire used to ride with it too
  // (for "ni advance ngapi zimelipwa mwezi uliopita"); hr-advance-closed's own place as the first card is unchanged in all seven.
  // Part 219 (14 Dec): the card admin-leader-onboarding and its twelve questions were added. Measured before it, on 1,344 questions
  // of 112 cards: 1,033 found, 801 first, 470 with another card first, 73 with none. With it, on 1,356 of 113: 1,039 found (its
  // own 6 of 12), 806 first, 477 with another card first, 73 with none. "Another card first" rose by 7 and "none" did not move
  // at all -- tools/claudian-cards-compare.mjs --baseline <the file before this Part>: 15,300 pairs, 6 differ, 0 toward the new
  // card, 0 pushed out: the SAME pre-existing hr-imprest-request/hr-imprest-retire order-swap Part 218's own addendum already
  // explains (adding any card raises N, the weight divisor, which alone can tip an existing close tie between two unrelated
  // older cards); by that tool's own wider fixture the figure actually FELL, 478 to 477, so the +7 here is this file's OWN
  // twelve new questions finding an existing report/weekly/imprest card first (they carry ordinary words such as "training",
  // "report", "new" that card already keys on), not a loss suffered by any older question.
  // Part 220 (14 Dec): the card hr-finance-summary and its twelve questions were added -- a landing screen with no rule of its own,
  // built to name three others (Part 220's own words: "each figure reused from its own screen's own report"), so its OWN validation
  // questions mostly carry the words those other screens already own ("advance", "imprest", "accommodation"). Measured before it,
  // on 1,356 questions of 113 cards: 1,039 found, 806 first, 477 with another card first, 73 with none. With it, on 1,368 of 114:
  // 1,042 found (its own 3 of 12: hr-advance-closed, hr-advance-report, hr-imprest-approve and others outrank it on the rest,
  // exactly the Part 218 pattern -- a brand-new topic sharing no sibling card of the same screen to divide the load with), 809
  // first, 485 with another card first, 74 with none. tools/claudian-cards-compare.mjs --baseline <the file before this Part>:
  // 15,372 pairs x 6 personas, 1 differs, 0 toward the new card, 0 pushed out: the SAME pre-existing admin-access-codes /
  // admin-team-code-handsets order-swap Parts 218 and 219 already explain (adding any card raises N, the weight divisor, which
  // alone can tip an existing close tie between two unrelated older cards, both still returned, just reordered); no older
  // question lost a card. The card still clears the "at least 3 of its own 12" floor below, by exactly 3.
  // 14 Dec 2026 (the owner's privacy order, section 2): the card calls-privacy-names and its twelve questions were added -- a
  // cross-cutting rule with no screen of its own to share the load with, exactly the Part 218/220 pattern again (a landing-rule
  // card's own validation questions mostly lose to whichever existing screen card ("customer sheet", "complaint") already owns
  // the ordinary word they carry). Measured before it, on 1,368 questions of 114 cards: 1,042 found, 809 first, 485 with another
  // card first, 74 with none. With it, on 1,380 of 115: 1,045 found (its own 3 of 12), 810 first, 495 with another card first, 75
  // with none. tools/claudian-cards-compare.mjs --baseline <the file before this card>: 15,444 pairs x 6 personas, 1 differs, 0
  // toward the new card, 0 pushed out: the SAME pre-existing admin-access-codes / admin-team-code-handsets order-swap Parts 218,
  // 219 and 220 already explain; no older question lost a card. The card still clears the "at least 3 of its own 12" floor below,
  // by exactly 3.
  // 14 Dec 2026 (the HR-data-completion prompt, handbook Part 224): the card calls-hr-data-prompt and its twelve questions were
  // added. The first draft's keys included a bare "missing" and a bare "kamilisha" -- both words another card already held as its
  // own ("missing" is hr-request-name-missing's own trigger; "kamilisha" is inside the Swahili "hajakamilisha", a verb form of an
  // unrelated hr-advance-closed question), and sharing either lowered its weight enough to push the older card's own questions
  // below MIN_CARD_SCORE: the SAME mistake Part 196's own lesson warns against ("a word the siblings of one screen share cannot
  // send any of them alone... never give to a NEW card a plain word that an OLDER card holds as its own trigger"), caught by
  // tools/claudian-cards-compare.mjs before it shipped (it showed two older questions losing a card they used to find) and fixed
  // by dropping both words -- neither was needed by any of this card's own twelve questions in the first place. Measured before
  // it, on 1,380 questions of 115 cards: 1,045 found, 810 first, 495 with another card first, 75 with none. With it, on 1,392 of
  // 116: 1,053 found (its own 8 of 12), 818 first, 495 with another card first (unchanged), 79 with none. tools/claudian-cards-
  // compare.mjs --baseline <the file before this card>: 15,516 pairs x 6 personas, 2 differ, both the new card joining an
  // existing answer, 0 pushed out, 0 weight-shift side effects at all -- the cleanest addition of the run.
  // 14 Dec 2026 (the FO Training and Feedback tabs, handbook Part 227, the 12 Dec tasking's item 5): the cards calls-training-
  // feedback (the phone side, Mafunzo) and hr-fo-feedbacks (the portal side) and their 24 questions were added -- a brand-new
  // topic with no sibling card of the same screen to divide the load with, exactly the Part 218/220/224 pattern: most of its own
  // validation questions lose to an existing card that already owns an ordinary word they also carry ("report", "update",
  // "feedback" and the like). Measured before them, on 1,392 questions of 116 cards: 1,053 found, 818 first, 495 with another
  // card first, 79 with none. With them, on 1,416 of 118: 1,062 found (their own 5 and 4 of 12), 821 first, 508 with another card
  // first, 87 with none. tools/claudian-cards-compare.mjs --baseline <the file before these two cards>: 15,588 pairs x 6
  // personas, 12 differ, ALL 12 toward the new cards, 0 pushed out, 0 weight-shift side effects (no older question lost a card or
  // changed which one came first).
  // 14 Dec 2026 (the Imprest check tab, item 7 of the 12 Dec standing order): the card hr-imprest-check and its twelve questions
  // were added -- a fourth imprest screen, but a new RULE on that screen (an admin's review, never a lock on the next request)
  // with no sibling card to share the load with, the Part 218/220/224/227 pattern again: several of its own questions lose to
  // hr-imprest-retire or hr-imprest-request, which already own "imprest", "retirement" and feedback-adjacent words. Measured
  // before it, on 1,416 questions of 118 cards: 1,062 found, 821 first, 508 with another card first, 87 with none. With it, on
  // 1,428 of 119: 1,066 found (its own 4 of 12), 823 first, 518 with another card first, 87 with none (UNCHANGED -- every one
  // of its twelve questions found at least one card, none lost outright). tools/claudian-cards-compare.mjs --baseline <the file
  // before this card>: 15,732 pairs x 6 personas, 7 differ, ALL 7 toward the new card, 0 pushed out, 0 weight-shift side effects.
  // 20 Dec 2026 (pictures only from a follow-up imprest, handbook Part 243): the card calls-followup-pictures and its twelve
  // questions were added (where a picture of a customer or a guarantor is taken now, and why the phone's sheet has no camera).
  // Measured before it, on 1,428 questions of 119 cards: 1,066 found, 823 first, 518 with another card first, 87 with none. With
  // it, on 1,440 of 120: 1,078 found (its own 12 of 12), 831 first, 522 with another card first, 87 with none (UNCHANGED). The ONE
  // ceiling that moved is "another card first", 518 to 522: in four of the new card's twelve questions an older card that owns a
  // word of the question is put first and BOTH are sent (calls-customer-sheet for the camera buttons on the sheet,
  // hr-imprest-retire twice for a picture after the retirement, calls-followup-statuses for the follow-up list).
  // tools/claudian-cards-compare.mjs --baseline <the file before this card>: 15,804 pairs x 6 personas, 0 differ: no older
  // question changed its cards, none was pushed out and no weight moved.
  // 21 Dec 2026 (a NIDA belongs to one staff, handbook Part 252): the card hr-staff-nida and its twelve questions were added (what
  // happens when a staff is added whose NIDA is already on a card, the merge prompt, why a card cannot be edited to another's NIDA).
  // Measured before it, on 1,440 questions of 120 cards: 1,080 found, 834 first, 520 with another card first, 86 with none. With it,
  // on 1,452 of 121: 1,090 found (its own 10 of 12), 838 first, 528 with another card first, 86 with none (UNCHANGED). The ONE
  // ceiling that moved is "another card first", 522 to 528 (520 was the measure of the state before it, the ceiling carried two
  // of slack): in eight of the new card's twelve questions the card of its own screen, hr-staff-register, which owns the words
  // staff, nida and ongeza, is put first and BOTH are sent. tools/claudian-cards-compare.mjs --baseline <the file before this
  // card>: 15,876 pairs x 6 personas, 0 differ, so no older question changed its cards and none was pushed out; and
  // tools/claudian-cards-keyfp.mjs: no key of the new card touches a question written for another card.
  // 21 Dec 2026 (the Advance request screen knows who is asking, handbook Part 255): the card hr-request-own-profile and its twelve
  // questions were added (why a recognised person picks no name, what is on top of the screen, how to be recognised, why the account shows four
  // digits). Measured before it, on 1,464 questions of 122 cards: 1,102 found, 844 first, 534 with another card first, 86 with none. With it, on
  // 1,476 of 123: 1,111 found (its own 9 of 12), 846 first, 544 with another card first, 86 with none (UNCHANGED). The ONE ceiling that moved is
  // "another card first", 534 to 544: of the new card's twelve questions it is first in 2, second behind an older card of the same screen in 7
  // (hr-request-name-missing or hr-request-route, which own the words advance, jina, orodha and request: BOTH are sent), and not sent in 3 (one key
  // of the new card weighs under half of those two cards' keys together, the rule of pickFrom). tools/claudian-cards-compare.mjs --baseline <the
  // file before this card>: 16,020 pairs x 6 personas, 0 differ, so no older question changed its cards and none was pushed out; and
  // tools/claudian-cards-keyfp.mjs: no key of the new card touches a question written for another card. Its first draft did: 'tambuli' is inside
  // 'utambulisho' (identification) and 'yanatambuliwa', and 'automatically' sat in a question about ticking a box; all three were taken out before
  // this was measured.
  // 21 Dec 2026 (Funds and Finance are ONE menu tab each, handbook Part 256): the card hr-funds-finance-tabs and its twelve questions were added (where the
  // advance, imprest and accommodation tabs went, what the buttons at the top of the screen are, who decides which service a role sees) and the card
  // hr-finance-summary was reworded (it is the first service of the Finance tab). Measured before it, on 1,476 questions of 123 cards: 1,111 found, 846 first,
  // 544 with another card first, 86 with none. With it, on 1,488 of 124: 1,118 found (its own 7 of 12), 850 first, 552 with another card first, 86 with none
  // (UNCHANGED). The ONE ceiling that moved is "another card first", 544 to 552: five of the new card's twelve questions are won by an older card of the same
  // screens (hr-request-route, hr-imprest-approve, hr-imprest-request, hr-imprest-check and hr-request-name-missing own the words advance, imprest and request)
  // and in two of those the new card still rides second. tools/claudian-cards-compare.mjs --baseline <the file before this card>: 16,092 pairs x 6 personas,
  // 4 differ, ALL 4 toward the new card, 0 pushed out, 0 weight-shift side effects; and tools/claudian-cards-keyfp.mjs: no key of the new card touches two
  // questions written for another card (a first draft of kwenye_finance did: two of hr-finance-summary's own questions, so it was taken out).
  // 21 Dec 2026 (the points pilot, handbook Part 258): the cards hr-points-report, hr-points-setup and hr-points-calls-kept and their thirty-six questions were added (what the
  // Points report shows and why nobody has a level until a ladder is set; the admin's Weights, Ladder and Blacklist cards and the pilot; why a week's call points
  // can be gone, and the button that keeps them), and the card hr-funds-finance-tabs now names the points report among Finance's services. Measured before them, on 1,488
  // questions of 124 cards: 1,118 found, 850 first, 552 with another card first, 86 with none. With them, on 1,524 of 127: 1,148 found (their own 12, 11 and 7 of 12), 868
  // first, 570 with another card first, 86 with none (UNCHANGED). The ONE ceiling that moved is "another card first", 552 to 570: of the new cards' 36 questions 18 are
  // won by an older card that owns an ordinary word of the question (reports-commission owns bonus, bonasi and ladder; legal-phone-grand and calls-report-reading own
  // calls and simu; hr-imprest-request owns imprest) and in most of those the new card still rides second. tools/claudian-cards-compare.mjs --baseline <the file before
  // them>: 16,164 pairs x 6 personas, 6 differ, none toward a new card and none pushed out: all six are an ORDER only, the two imprest questions whose two cards swap
  // places for three personas because there are three more cards (N moves every weight a little: Parts 196 and 215); and tools/claudian-cards-keyfp.mjs: no key touches a
  // question written for another card but 'pointi' and 'points', which the new cards' own sibling questions share. Two first-draft keys were taken out because of it:
  // 'futwa' (it is inside 'inafutwa', and sharing it lowered the weight of admin-clean-old-reports' own key until that card lost its place in two questions) and
  // 'zimefutwa' (it forgives one slip, so it brought the new card for a question about a leader name that 'limefutwa').
  // 21 Dec 2026 (the Weekly Report's boards by leader role, handbook Part 260): the card reports-weekly-by-role and its twelve questions were added (what the boards at the foot of
  // the Weekly Report are ranked on, where the "nobody named" row comes and what it asks for, the red name against that board's own JUMLA, and the plain board the three roles
  // without a plan of their own keep). Measured before it, on 1,524 questions of 127 cards: 1,148 found, 868 first, 570 with another card first, 86 with none. With it, on 1,536 of 128:
  // 1,160 found (its own 12 of 12), 879 first (its own 10; one older question, the accommodation benchmark against the weekly report's target, now has its own card first because
  // the shared key "weekly" weighs less), 571 with another card first (its own 2), 86 with none (UNCHANGED). The ONE ceiling that moved is "another card first", 570 to 571: of its
  // twelve, the question about a red name on the leader boards says "viongozi" (admin-leaders-sync owns it) and the one about the credit board says "overall" and "wachambuzi"
  // (reports-count-1-6 owns them); both cards are sent, the new one second. tools/claudian-cards-compare.mjs --baseline <the file before it>: 16,380 pairs x 6 personas, 9 differ: two
  // are the question the independent suite labelled for defaulters-assignment-screen ("nobody named" on the Weekly Report), which now brings the new card first (that suite's
  // found count 72 to 71, floor 68), six are the two imprest questions whose two cards swap places for three personas because there is one more card (N moves every weight a
  // little: Parts 196, 215 and 258 say the same), and one is an ORDER only (the accommodation question above). tools/claudian-cards-keyfp.mjs: no key of the new card touches a
  // question written for another card but "weekly" (a stem, shared on purpose so that a role board's question about the weekly report is not lost to its sibling cards: alone it
  // weighs under the line) and "kwa_gmo" once (a customer who moved from one GMO to a Bike officer: the card is not first there). First-draft keys taken out because of it: "bodi" (it is inside "dashibodi", and four dashboard questions brought
  // the card), "jekundu" alone (the red mark of the d and the + beside a customer's name), "kwa_opm" (five questions of the imprest chain say "kwa OPM kwanza") and "kwa_bike" and
  // "leader_board" (it brought the card for the Exp.Def report's own leader boards), and "by_role" (it touched a question about a GMO who carries many teams).
  // 21 Dec 2026 (the leader staff-ID link taught to the helper, handbook Part 262): the cards hr-my-staff-id-card (the Dashboard card "Staff ID yangu / My Staff ID") and
  // calls-leader-staff-id-box (the optional Staff ID box on HOPE Calls' leader sign-in) and their twenty-four questions were added. Measured before them, on 1,536 questions of 128
  // cards: 1,160 found, 879 first, 571 with another card first, 86 with none. With them, on 1,560 of 130: 1,180 found (their own 10 of 12 each), 893 first (their own 5 and 10; one
  // older question, "Staff ID yangu niiweke wapi ili advance ijue mimi ni nani" of hr-request-own-profile, now has the new web card first and its own second), 581 with another card
  // first, 86 with none (UNCHANGED). The ONE ceiling that moved is "another card first", 571 to 581: nine of the 24 new questions have another card first (the admin, who these questions
  // are put to for the web card, is sent both new cards, so the phone card wins two of the web card's) and the tenth is the older question above. The older cards that win the rest own an
  // ordinary word of the question: reports-dash-arrows owns "dashboard", hr-staff-register owns "staff" and "inactive", admin-access-codes owns "code" and "access", hr-request-name-missing
  // owns "jina", deduct-new-case owns "badili", defaulters-leader-own-list-and-code owns "code" and "leader", calls-portfolio-rule owns "isiyo"; in five of the nine the new card still
  // rides second. tools/claudian-cards-compare.mjs --baseline <the file before them>: 16,698 pairs x 6 personas, 110 differ, ALL toward a new card, 0 weight-shift side effects, 12
  // where an older card was pushed out (nine questions, all about the Staff ID link itself: an ID already linked to another person, one not on HR's list, the box on the leader sign-in, the
  // name on the phone; an older card had answered them by an accident of "linked", "another person" or "leader": hr-request-own-profile, deduct-new-case, admin-leaders-sync,
  // admin-access-codes, hr-device-lock and hr-request-name-missing); the independent suite 71 found before and after (lost 0, gained 0); the phone officer persona 0 changes (officers get
  // neither card). tools/claudian-cards-keyfp.mjs: "staff_id" (the web card only) touches three older questions (two of calls-report-names about an officer who signs in with no Staff ID,
  // one of hr-request-own-profile: the new card rides after the first two and before the third); "unganish", "linked", "another_person" and "mtu_mwingine" are shared on purpose (a key two or
  // more cards hold weighs 0.86 or less, under the line of 0.95, and brings nothing alone). First-draft keys taken out because of the tool and the compare: "staff_id_yangu" and "my_staff_id"
  // (the sole keys of hr-request-own-profile: sharing them lowered its weight until that card lost two of its own questions), "jina_la_hr" (the sole key of calls-report-names), "utambulisho"
  // alone (it touched an HR question about a Staff ID made for a new staff member), and "leader_sign_in", "leader_login" and "kuingia_kwa_kiongozi" (a phone leader who asked how to make a
  // leader code, or who had forgotten one, was handed the Staff ID box card, which answers neither). The 24 questions are the writer's own (in-sample, like the twelve of every card): the
  // independent suite is the measure of strangers, and it did not move.
  // 21 Dec 2026 (the Staff changes tab and its approval at Hope Admin taught to the helper, handbook Part 263): the cards hr-staff-change-ask (the tab a leader asks from) and
  // admin-staff-change-approve (the top card of Hope Admin, where an approver says yes or no) and their twenty-four questions were added. Measured before them, on 1,560 questions of
  // 130 cards: 1,180 found, 893 first, 581 with another card first, 86 with none. With them, on 1,584 of 132: 1,202 found (their own 11 of 12 each), 909 first (their own 7 and 9),
  // 589 with another card first, 86 with none (UNCHANGED). The ONE ceiling that moved is "another card first", 581 to 589: eight of the 24 new questions have an older card first
  // (five of the asking card's, three of the approving card's) and NO older question lost its place. The older cards that win own an ordinary word of the question:
  // defaulters-rotation-owner-role owns "hamish" (it is that card's SOLE key: sharing it lowered its weight until it lost its own questions, so the new card holds "kuhamish", "ahamish",
  // "mhamish", "ahamie" and "uhamisho" instead, and an older card of the same word still goes first when a question says "ahamishwe" or "kuhamisha"), admin-audit-log owns "change" and "changes",
  // hr-request-route owns "request" and "approve", admin-leaders-sync owns "staff" and "manager", hr-request-name-missing owns "mabadiliko"; in six of the eight the new card still rides second
  // or third. tools/claudian-cards-compare.mjs --baseline <the file before them>: 17,010 pairs x 6 personas, 26 differ, ALL toward a new card (the admin persona only: nobody else is
  // sent them), 0 weight-shift side effects, 1 where an older card was pushed out (a ready-answer question about approving a move at Hope Admin, which defaulters-rotation-owner-role and
  // admin-leader-onboarding had answered by an accident of "hamish" and "hope admin"); the independent suite 71 found before and after (lost 0, gained 0).
  // tools/claudian-cards-keyfp.mjs: no key of the new cards touches a question written for another card but "kubali" and "kataa" (generic verbs the approving card holds on purpose: several older
  // cards hold them, so each weighs under the line of 0.95 and brings nothing alone), and "another_zone" once (a NIDA that belongs to a staff card of another zone: the new card is not sent there).
  // First-draft keys taken out because of the tools: "hamish" and "hope_admin" (the sole keys of defaulters-rotation-owner-role and admin-leader-onboarding: sharing them made those cards lose
  // their own questions), "switch_off" (it brought the card for the training switch and the system switch), "ameondoka" and "zone_nyingine" (they leaked into unrelated
  // questions) and the long first texts (a third card of 370 characters is skipped, not cut, when the 1,100-character budget is full: the two texts are now about 300). The 24 questions are the
  // writer's own (in-sample, like the twelve of every card): the independent suite is the measure of strangers, and it did not move.
  // 21 Dec 2026 (the imprest record, handbook Part 264): the cards hr-imprest-record (the average above the request form and beside a request, the five optional quick ticks at retirement) and
  // admin-imprest-record-line (the one number in Settings under Imprest record) and their 24 questions were added, and the text of hr-imprest-retire gained one clause (the optional ticks).
  // Measured before them, on 1,584 questions of 132 cards: 1,202 found, 909 first, 589 with another card first, 86 with none. With them, on 1,608 of 134: 1,225 found (their own 11 and 12 of 12),
  // 918 first, 604 with another card first, 86 with none (UNCHANGED). The ONE ceiling that moved is "another card first", 589 to 604, and this is the reason: fifteen of the 24 new questions
  // have another card ahead of the new one, and in fourteen of them the new card still rides second or third (the one miss is a question that says "retirement" and "imprest", which the retirement
  // card holds three times over). The older cards that go first own an ordinary word of the question: hr-imprest-retire owns "retirement" and "retire", hr-imprest-request "imprest", "safari" and
  // "request", hr-request-route "approver" and "request", calls-loan-assessment "tathmini", reports-count-1-6 "wastani" (and goes ahead of the Settings card on every question that says
  // "wastani" or "average", on a tie of one key each, because it comes first in the list). NO older question lost a card: tools/claudian-cards-compare.mjs --baseline <the file before them>: 17,322 pairs
  // x 6 personas, 71 differ, ALL of them toward a new card (the admin, the portal leader and the HR persona only: the other three are never sent them), 0 where an older card was pushed out, 0 weight-shift
  // side effects; the independent suite 71 found before and after (lost 0, gained 0). tools/claudian-cards-keyfp.mjs: no key of the new cards touches a question written for another card; the first
  // draft's "kupunguzwa" did (four questions of hr-imprest-approve and the Iliyonasia card, by the one slip a long key forgives: "kupunguza"), and is now the phrase "unaweza_kupunguzwa" exactly as the page says it.
  // The new keys are phrases ("imprest_record", "wastani_wa_imprest", "tathmini_ya_haraka", "self_assessment") and three words nothing else holds ("ufadhili", "funding", "jitathmin"); no key an older card
  // holds was taken by them, because sharing one that only an older card has would have lowered its weight under the line (Part 196's lesson). The 24 questions are the writer's own (in-sample, like the
  // twelve of every card): the independent suite is the measure of strangers, and it did not move.
  // 21 Dec 2026 (the Recommendations tab, handbook Part 265): the cards hr-recomm-log (how a weakness is logged, who can be named, taking an entry back, the Training needs, the Points report's count) and
  // admin-recomm-boxes (the one Settings line, the weakness boxes) and their 24 questions were added, and the card hr-points-report gained one sentence (a Weaknesses count changes no points).
  // Measured before them, on 1,608 questions of 134 cards: 1,225 found, 918 first, 604 with another card first, 86 with none. With them, on 1,632 of 136: 1,252 found (their own 12 of 12 and 12 of 12, and
  // three older questions of hr-points-calls-kept, which now find their own card), 928 first, 618 with another card first, 86 with none (UNCHANGED). The ONE ceiling that moved is "another card first",
  // 604 to 618, and this is the reason: fourteen of the 24 new questions have another card ahead of the new one, and in all fourteen the new card is still sent. Eight are the Settings card's own: its
  // questions say "udhaifu", "mapendekezo", "recommendation" and "weakness", which the tab's card owns, so the tab's card goes first and the Settings card rides second or third (the two are about the
  // same boxes and both are sent). Six have an older card of the same words first: deduct-cards-hr owns "pendekez" (the suggestion box of the deduction form: it fires on every "pendekezo"),
  // admin-audit-log owns "changed" and "changes" (a question that says "change" forgives the one slip), deduct-new-case owns "badili". NO older question lost its own card: tools/claudian-cards-compare.mjs
  // --baseline <the file before them>: 17,634 pairs x 6 personas, 31 differ, 24 of them toward a new card (the admin only: the other five personas are never sent them), 2 where an older card was pushed
  // out of a question of the new ready answers (the new card rides first and an irrelevant older one, deduct-cards-hr or admin-clean-old-reports, leaves), 7 where the extra sentence of the points card
  // (38 characters, the 1,100-character budget of a third card) moved a pick (three questions about calls missing from a week now bring hr-points-calls-kept, the card that answers them; two lose a
  // third card of the same screen; two are questions of the new ready answers); the independent suite 71 found before and after (lost 0, gained 0). tools/claudian-cards-keyfp.mjs: no key of the new cards
  // touches a question written for an older card. The first draft's did: "pendekeza" (seven, among them the points pilot's "inapendekeza ladder"), "hifadhi" (seventeen), "rudisha", "visanduku" and
  // "kisanduku" (seven each) and "twelve_boxes" (the day slide's twelve boxes), all taken out; the three first-draft ready-answer keys "inahesabiwa", "yanahesabiwa" and "hesabiwaje" made the earners' question of the
  // deductions tie with the new answer and are out too. A verb a person types with a prefix ("kurudisha pendekezo") is a phrase that holds the prefixed word ("kurudisha_pendekezo"), not a stem
  // that every question about giving something back would touch. The 24 questions are the writer's own (in-sample, like the twelve of every card): the independent suite is the measure of
  // strangers, and it did not move.
  // 21 Dec 2026 (the Performance watch, handbook Part 266): the card admin-performance-watch (the Hope Admin card that lists GMOs, OPMs, managers and field officers by their points over the last finished
  // weeks, and flags only against a bar the owner types in Settings) and its twelve questions were added. Measured before it, on 1,632 questions of 136 cards: 1,252 found, 928 first, 618 with another
  // card first, 86 with none. With it, on 1,644 of 137: 1,264 found (its own 12 of 12), 931 first, 627 with another card first, 86 with none (UNCHANGED). The ONE ceiling that moved is "another card
  // first", 618 to 627, and this is the reason: nine of the twelve new questions have another card ahead of the new one, and in all nine the new card is still sent. They are questions about the
  // list's own subject in the words of the older cards: admin-leaders-sync owns "viongozi" and "managers" (a question about leaders or managers), calls-followup-statuses and
  // defaulters-followup-status-rules "ufuatiliaji", calls-top-bar "performance", deduct-cards-hr "pendekez" (the question "afisa anapendekezwa kuachishwa kazi lini" says it),
  // reports-commission "kiwango" and "meneja", admin-audit-log "change". NO older question lost its own card: tools/claudian-cards-compare.mjs --baseline <the file before it>: 17,946 pairs (2,991
  // questions, six kinds of person), 21 differ, all 21 toward the new card and for the admin only (the other five kinds of person are never sent it), none where an older card was pushed out, no weight
  // moved; the independent suite 71 found before and after (lost 0, gained 0). tools/claudian-cards-keyfp.mjs: no key of the new card touches a question written for an older card. The card's first
  // text (363 characters) left it out of one of its own twelve questions altogether (two long cards ahead of it used the 1,100-character budget of an answer's cards, so a third of that length did
  // not fit): it is 332 characters now and fits behind any two. The 12 questions are the writer's own (in-sample, like the twelve of every card): the independent suite is the measure of strangers, and it did not move.
  // 22 Dec 2026 (the promotion recommendations, handbook Part 267): the two cards admin-promotion-cases (the Hope Admin card that puts one person forward and asks chosen roles, shows the ratings
  // and the average, and closes the case) and admin-promotion-asked (what the asked person sees on the portal's bell and how the rating works) and their 24 questions were added. Measured before
  // them, on 1,644 questions of 137 cards: 1,264 found, 931 first, 627 with another card first, 86 with none. With them, on 1,668 of 139: 1,288 found (their own 12 of 12 and 12 of 12), 950 first,
  // 632 with another card first, 86 with none (UNCHANGED). The ONE ceiling that moved is "another card first", 627 to 632, and this is the reason: five of the 24 new questions have another card
  // ahead of the new one. Three of them are the asked person's questions with the sibling card of the same feature first (both share the words of a promotion, and the admin is sent every card; a
  // person who is only asked never holds Hope Admin, so is sent the asked card alone, which tools/claudian-cards-compare.mjs shows for the portal leader, HR and lawyer personas); one is an older card
  // that owns a word of the question (admin-audit-log "change", on "does a promotion recommendation change the person's role or pay"); one is deduct-new-case, which owns "kesi" ("naweza kubadilisha
  // kiwango nilichotoa kabla kesi ya kupandishwa haijafungwa"). NO older question lost its own card: tools/claudian-cards-compare.mjs --baseline <the file before them>: 18,258 pairs (3,043 questions,
  // six kinds of person), 87 differ, all 87 toward a new card and for the people who may be sent it; 26 of them push an older card out, and all 26 are new promotion questions (the bell card of a
  // customer is no longer the answer to a question about a promotion item on the bell, which is right); none is a question written for an older card, no weight moved; the independent suite 71 found
  // before and after (lost 0, gained 0). tools/claudian-cards-keyfp.mjs: the stem "pandish" touches one older question (the leader-onboarding card's "Nimempandisha meneja mpya wiki hii ..."), which
  // does not reach the weight of a card on that word alone and is given the same cards as before. The 24 questions are the writer's own (in-sample, like the twelve of every card): the independent
  // suite is the measure of strangers, and it did not move.
  // 22 Dec 2026 (who sees whose line on the phone's Ripoti, handbook Part 272): the cards admin-ripoti-visibility (the Settings card where the rule is typed, for the holders of Settings; it stands
  // BEFORE the phone's card, so that a question about changing the rule goes to the card that says where) and calls-ripoti-who-sees-whom (what a leader is shown on Ripoti, for the phone) and their 24
  // questions were added. Measured before them, on 1,728 questions of 144 cards: 1,348 found, 1,010 first, 632 with another card first, 86 with none. With them, on 1,752 of 146: 1,372 found (their own
  // 12 of 12 and 12 of 12), 1,034 first, 632 with another card first, 86 with none: NO CEILING MOVED. Compared question by question with main (a scratch check, not kept): the same questions put to the cards of main
  // and to these, for five kinds of person: 8,640 pairs of an older card's own question, 0 differ; the independent suite, 640 pairs of four kinds of person, 0 differ. A first draft of the two cards used ordinary words as keys and took older questions from their own cards: every key of the two cards is a phrase now, and the comparison above is of the cards as they stand. The 24 questions are the writer's own (in-sample, like the twelve of every card): the independent suite is the measure of strangers, and it did not move.
  // 22 Dec 2026 (a GMO switches off a Field Officer on HR staff data, handbook Part 274): the card hr-staff-gmo-switch-off (it stands BEFORE hr-staff-register, the card of the same screen) and its 12
  // questions were added, and the register card's sentence about who only reads now names the one thing a GMO may do (377 to 378 characters; none of its keys changed). Every key of the new card is a
  // phrase. Measured before, on 1,752 questions of 146 cards: 1,372 found, 1,034 first, 632 with another card first, 86 with none. With it, on 1,764 of 147: 1,384 found (its own 12 of 12), 1,047 first,
  // 631 with another card first, 86 with none: NO CEILING MOVED, and the one that fell is NOT tightened, because it fell by a tie and a tie can fall back: tools/claudian-cards-compare.mjs --baseline
  // <the file before it>: 19,746 pairs (3,291 questions, six kinds of person), 15 differ. 14 are toward the new card, for the admin and HR (the people who may be sent it), all 14 questions of this
  // change; in one of them an older card is pushed out of the three (legal-cannot-issue, on "where is the red button to switch off a field officer": right). The 15th has no new card in it: on
  // "nikibadilisha msimbo wa timu afisa wote wataondolewa kwenye simu zao" the cards admin-access-codes and admin-team-code-handsets each touch three keys of the same three weights, added in a
  // different order: on main the two sums were the same number exactly (2.6450275537697596) and the card earlier in the file stood first; with one more card in the list every weight moved a
  // little, the two sums now differ in their last digit (2.6454818567512794 and 2.64548185675128), and the question's OWN card (admin-team-code-handsets) stands first, for the admin only. Both
  // cards are sent before and after. The independent suite: 71 found before and after (lost 0, gained 0). The 12 questions are the writer's own (in-sample, like the twelve of every
  // card): the independent suite is the measure of strangers, and it did not move.
  // 22 Dec 2026 (a team's driver is chosen on HR staff data, handbook Part 277): the card hr-team-driver (it stands BEFORE hr-staff-register) and its 12 questions were added. Every key is a phrase.
  // Measured before it, on 1,776 questions of 148 cards: 637 with another card first, 86 with none. With it, on 1,788 of 149: 642 with another card first (five of the new card's own twelve, the new card
  // still sent), 86 with none (UNCHANGED). tools/claudian-cards-compare.mjs --baseline <the file before it>: no older question lost a card; 6 pairs differ, all the imprest request and retirement cards
  // changing places on the two questions they have always tied on. The 12 questions are the writer's own (in-sample): the independent suite is the measure of strangers, and it did not move (71 found).
  // 22 Dec 2026 (the guarantor's SMS button, handbook Part 284): the card calls-guarantor-sms and its 12 questions were added. Every key is a phrase that names the guarantor or the second button.
  // Measured before it, on 1,824 questions of 152 cards: 643 with another card first, 87 with none. With it, on 1,836 of 153: 650 with another card first (seven of the new card's own
  // twelve, the new card still sent in all of them), 87 with none (UNCHANGED). tools/claudian-cards-compare.mjs --baseline <the file before it>: 60 of 20,544 pairs differ, every one has the
  // new card in it, no older question lost its own card (one guarantor question of the admin and the lawyer, whose third card was an unrelated legal card, now has this card instead). The
  // 12 questions are the writer's own (in-sample): the independent suite is the measure of strangers, and it did not move (71 found before and after).
  // Part 285 (22 Dec): calls-car-records (fault repairs and fuel cards) and its twelve questions: 12 of 12 found, 11 first, one more with another card first -- "who can change
  // the number of a fuel card", where admin-audit-log owns "changed". No other question's picks changed (tools/claudian-cards-compare.mjs).
  // Part 286 (22 Dec): calls-car-more and calls-driver-more (the drivers' tyre, accident, equipment and licence reports) and their 24 questions: all 24 found, 20 first; in the other four
  // the sibling car card goes first and the new card rides with it. No older question lost a card and no weight moved (tools/claudian-cards-compare.mjs: 16 pairs differ, all the new cards').
  // Part 287 (22 Dec): reports-approved-app-card (an Approved row on Loan Applications opens the customer card) and its twelve questions: 12 of 12 found, 3 first; in the other nine an older
  // card of the same words goes first and the new card still rides with it: hr-request-route (it owns "approve", "idhini", "ombi" and "request") in eight, reports-dash-applications in one.
  // "loan_application" was added to reports-dash-applications so that the words of the screen send neither card alone. Measured before it, on 1,872 questions of 156 cards: 1,491 found,
  // 1,130 first, 655 with another card first, 87 with none. With it, on 1,884 of 157: 1,503 found, 1,133 first, 664 with another card first, 87 with none (UNCHANGED). The ONE ceiling that
  // moved is "another card first", 655 to 664, the nine above. tools/claudian-cards-compare.mjs: no older question lost its card. The 12 questions are the writer's own (in-sample): the
  // independent suite is the measure of strangers, and it did not move (71 found before and after).
  // Part 308 (23 Dec): the card admin-vacant-seat and its twelve questions. Measured before it, on 1,896 questions of 158 cards: 1,510 found, 1,142 first, 667 with another card
  // first, 87 with none. With it, on 1,908 of 159: 1,521 found (its own 11 of 12), 1,144 first, 677 with another card first, 87 with none. The ONE ceiling that moved is "another
  // card first", 667 to 677: in ten of the new card's twelve questions a sibling admin card goes first (admin-access-codes owns "msimbo" and "access code", admin-leaders-sync
  // "kiongozi") and the new card is sent with it; the access codes card names the Vacant tick itself.
  // Part 322 (24 Dec): the card hr-weekly-bonus (the Weekly bonus: its three screens and the earners' sheet) and its twelve questions: 11 of 12 found. In seven of them an older card goes first
  // (reports-commission owns "bonus" and "bonasi", a dashboard card the others) and the new card is still sent with it. tools/claudian-cards-compare.mjs against main: no older question lost its
  // card; the one answer that changed for an old question is that the Performance watch question no longer also brings hr-points-report (it held only by "wiki mbili", the key of the
  // Both-weeks sheet, now gone). The ONE ceiling that moved is "another card first", 677 to 682.
  // Part 323 (24 Dec): the card reports-commission-dates (the From and To boxes on Month Commission) and its twelve questions: 10 of 12 found. In three, an older card goes first:
  // the report periods card ("start date and end date on monthly commissions") and the month widgets card ("the From and To boxes on month commission"), where the new card is
  // still sent, and the dashboard arrows card ("the middle of a week"), where it is not. No older question lost a card and no weight moved (tools/claudian-cards-compare.mjs:
  // 0 pairs differ). Two ceilings moved: "another card first", 682 to 685, and "no card at all", 87 to 88: one new question ("Nataka kamisheni kuanzia tarehe 25 hadi 24") says
  // only "kamisheni" and two numbers; a key on "kamisheni kuanzia" would also take the question about changing the PMO deduction reporters' amount from a date.
  // Part 327 (26 Dec): the card admin-top50-field-officers (the Top 50 Field Officers at Hope Admin: the week's most Reach, the Team column that shows a leader's role, the Zone - GMO
  // column) and its twelve questions: 12 of 12 found, 3 first. In the other nine an older card that owns an ordinary word of the question goes first, or ties with it and stands earlier
  // in the list, and the new card is still sent with it (admin-leaders-sync owns "kiongozi" and "manager", the two Hope Admin cards "hope admin", reports-dash-arrows "wiki iliyopita",
  // legal-reprint-letter "download"). Measured before it, on 1,944 questions of 162 cards: 1,555 found, 1,171 first, 685 with another card first, 88 with none. With it, on 1,956 of
  // 163: 1,567 found, 1,174 first, 694 with another card first, 88 with none (UNCHANGED). The ONE ceiling that moved is "another card first", 685 to 694, the nine above. Every key is
  // a phrase (and the one word "top50"), none an older card holds: tools/claudian-cards-compare.mjs against main, 0 of 21,432 pairs differ, so no older question changed its cards and
  // no weight moved. The card is 343 characters on purpose: at 377 it was left out of two of its own questions as the THIRD card, because three cards carry 1,100 characters at most.
  // Part 330 (26 Dec): the card admin-top50-role-sorter (the Role dropdown after the Top 50's title: one role's own top 50) and its twelve questions: 11 of 12 found, none first. A
  // question about the sorter names the Top 50 too, so the Top 50's own card is touched by the same question and, standing earlier in the list, goes first on the tie; the new card is
  // sent with it (that is the answer a person wants: both). The one question that does not find it ("dropdown ya cheo kwenye hope admin iko wapi") is taken by three older cards that
  // own "dropdown" and "hope admin". Measured before it, on 1,956 questions of 163 cards: 1,567 found, 1,174 first, 694 with another card first, 88 with none. With it, on 1,968 of
  // 164: 1,578 found, 1,174 first, 706 with another card first, 88 with none (UNCHANGED). The ONE ceiling that moved is "another card first", 694 to 706: the new card's own twelve.
  // Every key is a phrase none of the older cards holds; every fixture question was put to six kinds of person with the cards of main and with these: the only pairs that differ are the
  // new card's own questions (no older question changed its cards and no weight moved), and nobody without Hope Admin, and no phone, is ever sent it. The card is 306 characters so
  // that it fits as the third card. The twelve questions are its writer's own (no other reader wrote any): a check that the keys are consistent, not a promise.
  // Part 331 (26 Dec): the cards hr-accommodation-supervise (the supervising view of the Accommodation tab: every enrolled leader, for a person who is not enrolled and holds the
  // Accommodation or Points report) and hr-accommodation-withheld (a week the leadership paperwork withholds, and that the card now says so), twelve questions each: 11 of 12 found
  // and 5 first, and 11 of 12 found and 8 first. The questions are asked as the admin, who is sent every card: in six of the supervising card's an older card that owns an ordinary
  // word of the question goes first, or ties with it and stands earlier in the list (admin-leaders-sync three times on "kiongozi", "viongozi" and "manager", calls-car-watch twice
  // on "supervis", defaulters-leader-own-list-and-code once on "wangu") and the new card is sent with it; in one ("Naweza kulipa malazi kutoka kwenye orodha ya usimamizi?") three
  // older cards that each own a word for paying take the three places (deduct-cards-hr, hr-imprest-retire and the report's own hr-accommodation-report). Of the withheld card's,
  // three have an older card first and the new one beside it (calls-top-bar "takwimu", legal-reprint-letter "letter", admin-leader-onboarding "hope admin") and one, which quotes
  // the letter and the training, is taken by three older cards (calls-training-feedback "mafunzo", defaulters-cleared-stay-on-list "kamili", admin-leader-onboarding "hati ya
  // uteuzi"). Measured before them, on 1,968 questions of 164 cards: 1,578 found, 1,174 first, 706 with another card first,
  // 88 with none. With them, on 1,992 of 166: 1,600 found, 1,187 first, 717 with another card first, 88 with none (UNCHANGED). The ONE ceiling that moved is "another card first", 706
  // to 717: the eleven above, all the new cards' own. Every key is a phrase or a word none of the older cards holds (the first draft shared "supervis", "appointment_letter" and
  // "hati_ya_uteuzi" with older cards and took their cards away from five older questions: those keys were taken out, and "usimamizi", "hayatolewi" and "hauingii" were made phrases
  // because a long single word also forgives one slip and touched "msimamizi", "hawatolewi"). Every fixture question was put to eight kinds of person with the cards of main and with
  // these (28,960 pairs): the only pairs that differ are the new cards' own questions; no leader, HR clerk, lawyer or phone is ever sent the supervising card, and no lawyer or phone
  // the withheld one. The twenty-four questions are their writer's own (no other reader wrote any): a check that the keys are consistent, not a promise.
  // Part 333 (26 Dec): the card reports-annual-by-month (Annual Rep month by month: a month's sheet names that month's leaders, when a PMO's months begin, the deck's ranking of every
  // team, GMO, OPM, manager and PMO) and its twelve questions: 12 of 12 found, 2 first. In the other ten an older card that owns an ordinary word of the question goes first, or ties with it and stands
  // earlier in the list, and the new card is sent with it: reports-annual-reading five times (a question about the Annual report names it: "annual rep", "annual report"),
  // reports-present-slides twice ("slide", "powerpoint"), calls-followup-statuses once ("mpya"), defaulters-rotation-owner-role once ("timu nyingine") and reports-leader-reports once
  // ("leaders report"). Measured before it, on the cards of main, 1,992 questions of 166 cards: 1,599 found (the note of Part 331 above says 1,600; measured again today it is 1,599),
  // 1,187 first, 717 with another card first, 88 with none. With it, on 2,004 of 167: 1,611 found, 1,189 first, 727 with another card first, 88 with none (UNCHANGED). The ONE ceiling
  // that moved is "another card first", 717 to 727: the ten above, all the new card's own. Every key is a phrase none of the older cards holds. Two drafts were put right by
  // tools/claudian-cards-compare.mjs before this shipped: "no_pmo" was also a key of admin-vacant-seat, and sharing it took that card away from one of its own questions (a shared key
  // weighs less for both cards); "tarehe_ya_kuanza" brought this card to a question about the Abnormal Payments tab's From and To dates, so the start-date keys now name the PMO or HR
  // ("hr_start", "pmo_start", "kuanza_ya_pmo"). As shipped, 3,620 questions x 6 kinds of person = 21,720 pairs: 6 differ and none involves the new card: they are the two Swahili
  // retirement questions for which hr-imprest-request and hr-imprest-retire change places for the admin, a portal leader and HR (both cards are still sent, one of the two questions is
  // each card's own, so no measure moved): the close tie that Parts 218 and 219 above already describe, tipped again by the card count going from 166 to 167. No phone, and nobody
  // without Annual Rep, is ever sent the card. The card is 348 characters so that it fits as the third card. The twelve questions are their writer's own (no other reader wrote any):
  // a check that the keys are consistent, not a promise.
  // Part 334 (26 Dec): the cards calls-shared-code-staff-id (a code several people share: each person signs in with the code and their own Staff ID, in HOPE Calls and on the portal; for
  // everybody on the portal and for a leader's phone, never an officer's) and admin-shared-code-roles (the Settings box that names the roles that share one code: for the holders of
  // Settings) and their twenty-four questions: 24 of 24 found, 13 first. In the other eleven an older card that owns an ordinary word of the question goes first, or ties with the new
  // card and stands earlier in the list, and the new card is sent with it: hr-my-staff-id-card six times (a question about a Staff ID names it: "staff id"), admin-access-codes four
  // times ("msimbo", "code", "access code") and deduct-new-case once. Measured before them, on the cards of main, 2,004 questions of 167 cards: 1,611 found, 1,189 first, 727 with
  // another card first, 88 with none. With them, on 2,028 of 169: 1,635 found, 1,202 first, 738 with another card first, 88 with none (UNCHANGED). The ONE ceiling that moved is
  // "another card first", 727 to 738: the eleven above, all the new cards' own. Every key is a phrase none of the older cards holds. FOUR drafts were put right by
  // tools/claudian-cards-compare.mjs before this shipped: the stem "lazimish" brought the admin's card to a question about the app-only roles, "own_staff_id" brought the staff's card
  // to a question about the Dashboard's My Staff ID card, "msimbo_mmoja" to a question about two teams and one team code, and "watu_wengi" to a question about a deduction case with
  // several accused ("watuhumiwa wengi": a phrase key's part of four letters touches the start of a longer word). AND THE THREE OLDER CARDS THIS CHANGE REWORDS
  // (calls-leader-staff-id-box, hr-request-name-missing, admin-team-code-handsets) ARE KEPT AT EXACTLY THE LENGTH THEY HAD (370, 380 and 368): three characters shorter, the first one
  // let a tied card of 380 characters in as the third for a lawyer and pushed hr-my-staff-id-card out (the picker fills by score and skips what does not fit, so a SHORTER card moves
  // what is sent as surely as a longer one). As shipped, 3,632 questions x 6 kinds of person = 21,792 pairs: 6 differ and none involves a new card: the two Swahili retirement
  // questions for which hr-imprest-request and hr-imprest-retire change places again for the admin, a portal leader and HR (both cards are still sent; the close tie that Parts 218,
  // 219 and 333 above already describe, tipped back by the card count going from 167 to 169). A question that says "access code" is led by admin-access-codes for an admin (three of
  // its keys, 2.73, against 1 for a single key of a new card, and a card under half the first is not sent): the new cards ride there only when two of their keys are touched, which
  // is why the admin's card holds "one_access_code". No officer's phone is ever sent the staff's card, and nobody without Settings the admin's. The cards are 337 and 334 characters
  // so that each fits as the third card. The twenty-four questions are their writer's own (no other reader wrote any): a check that the keys are consistent, not a promise.
  // Part 338 (28 Dec): the cards admin-language-switch (the EN / SW button at the top of the portal: one language at a time, English first, remembered on the device, what follows it so
  // far; for everybody on the portal, never a phone) and hr-weekly-bonus-role-box (the Role box on the title line of the Weekly bonus lists; for the holders of either weekly report) and
  // their twenty-four questions: 12 of 12 found and 9 first, and 7 of 12 found and 6 first. Of the language card's, three have an older card first and the new one beside it:
  // admin-audit-log (a question that says "change" touches its "changed" and "changes" by the one slip a long key forgives), admin-roles-access ("ukurasa") and deduct-new-case
  // ("badili"). Of the box's: one has admin-audit-log first, on "change" again, and the new card second; four are taken by older cards that own an ordinary word of the question and the
  // new card is not sent (deduct-earners "earner", admin-leaders-sync "manager", hr-weekly-bonus "weekly bonus" and "bonus report", hr-request-name-missing "role", "wadhifa", "orodha"
  // and "list", reports-commission "bonus" and "bonasi", deduct-new-case "badili", hr-points-report "points", admin-top50-role-sorter "all roles on the"): each of the four names a list or
  // a choice already made and never the box; and one ("Nikichagua GMO kwenye orodha ya malazi, Excel ya orodha inafuata?") carries no word that only the box has and finds nothing.
  // Measured before them, on the cards of main, 2,028 questions of 169 cards: 1,635 found, 1,202 first, 738 with another card first, 88 with none. With them, on 2,052 of 171: 1,654
  // found, 1,217 first, 746 with another card first, 89 with none. BOTH ceilings moved, by the new cards' own questions alone: "another card first" 738 to 746 (the eight above) and
  // "none" 88 to 89 (the one above). The box's own keys name the BOX or a choice of role ("role_box", "the_role_box", "role_sorter", "wadhifa_mmoja", "kisanduku_cha_wadhifa",
  // "nyadhifa_mbili"). THE FIRST DRAFT ALSO HELD EACH LIST'S NAME AND "all_roles", and tools/claudian-cards-compare.mjs showed them bringing the card to three older questions that are not
  // about the box (where Finance's accommodation list comes from; whether one ladder covers all roles; going back to all roles on the Top 50). "all_roles" was taken out, and the six
  // list names ("orodha_ya_pointi", "points_list", "orodha_ya_wanaostahili", "earners_list", "orodha_ya_malazi", "accom_list") are now each SHARED with the one sibling card of that list
  // (hr-points-report, hr-weekly-bonus, hr-accommodation-report): a key two cards hold weighs 0.87, under the line of 0.95, so a list's name brings neither card alone and, beside a key
  // of the box, lifts the box over the cards that own an ordinary word (it is what puts the box first for "Role sorter kwenye orodha ya pointi", the owner's own way of naming it). The
  // three siblings GAINED two keys each and lost none, and their texts are untouched (the lengths decide what fits as the third card). As shipped, 3,656 questions x 6 kinds of person =
  // 21,936 pairs: 12 differ, all toward the language card and all of them the same three questions for the four kinds of portal person (in which language the helper answers; how to make
  // it English): the card says the helper follows the button, and for one of the three it pushes out two older cards that had ridden there by an accident of "badili" and "claudian"
  // (deduct-new-case, admin-hopeai-tab). No weight moved, no older question lost its own card, the independent suite 72 found before and after, and no phone is ever sent either card.
  // tools/claudian-cards-keyfp.mjs: "lugha", "kiingereza" and "kubadili_lugha" touch those same three questions and nothing else; "role_sorter" touches one question of the Top 50's own
  // sorter, where the box ties at one key with three older cards that stand earlier in the list and is not sent; "orodha_ya_malazi" touches one of the accommodation report's (0.87: not
  // sent). The cards are 336 and 340 characters so that each fits as the third card. The twenty-four questions are their writer's own (no other reader wrote any): a check that the keys
  // are consistent, not a promise.
  // Part 342 (28 Dec): the card hr-role-follows-code (the role on a person's HR record follows the access code they sign in with: what else follows, where a role is really changed, and
  // the red "name does not match" mark beside an access code; for the holders of HR staff data or of User management, never a phone) and its twelve questions: 10 of 12 found, 6 first.
  // In four an older card that owns an ordinary word of the question goes first and the new card is sent with it: admin-access-codes twice ("misimbo", "misimbo_ya_kuingia", "msimbo"),
  // admin-audit-log once ("changed", and "changes" by the one slip a long key forgives) and legal-cannot-issue once ("kitufe", with hr-my-staff-id-card on "staff_id"). Two are not found: "Nani amebadilisha wadhifa wa mfanyakazi wangu
  // kwenye rejista?" (hr-request-name-missing and hr-staff-register own three ordinary words of it, "wadhifa", "mfanyakazi" and "rejista", and a card under half the first is not sent)
  // and "What does name does not match beside an access code mean?" (admin-access-codes leads with three keys, "code", "access" and "access_code", against the new card's one phrase).
  // Measured before it, on the cards of main, 2,052 questions of 171 cards: 1,654 found, 1,217 first, 746 with another card first, 89 with none. With it, on 2,064 of 172: 1,664
  // found, 1,223 first, 752 with another card first, 89 with none (UNCHANGED). The ONE ceiling that moved is "another card first", 746 to 752: the six above, all the new card's own.
  // Every key is a phrase no older card holds. ONE draft key was taken out after tools/claudian-cards-compare.mjs: "role_chang" brought the card to "How often does the owner role
  // change?" (a question about the defaulters' rotation). As shipped, 3,680 questions x 6 kinds of person = 22,080 pairs: NONE differs outside the new card's own questions, the
  // independent suite finds 72 before and after, and tools/claudian-cards-keyfp.mjs shows no key of the card touching a question written for another card. THE OLDER CARD THIS
  // CHANGE REWORDS (hr-request-name-missing: a sign-in, not an edit by HR, is now the way out of "HR holds another role") IS KEPT AT EXACTLY THE 380 CHARACTERS IT HAD. The card is
  // 337 characters so that it fits as the third card. The twelve questions are their writer's own (no other reader wrote any): a check that the keys are consistent, not a promise.
  // Part 350 (29 Dec): the card calls-number-not-removable (nothing removes a saved follow-up or number) and its twelve questions were added (173 cards, 2,076 questions). The ONE
  // ceiling that moved is "another card first", 752 to 755: three of the new card's twelve ("there is no delete button for my comment", "can the system remove a follow up I logged by
  // mistake", "where do I edit a saved comment") are led by older cards that own those words; the card finds 9 of its own 12 and no older question lost or changed its card
  // (tools/claudian-cards-compare.mjs: every pair that differs is the new card's).
  // Part 352 (29 Dec): the card hr-bonus-week-lock (the Monday lock of the weekly bonus; for the holders of the Accommodation tab and either weekly report) and its twelve questions
  // (174 cards, 2,088 questions). The ONE ceiling that moved is "another card first", 755 to 763: eight of the new card's twelve say "lock" or "locked" alone or ordinary words that
  // older cards own (the phone lock card above all), so an older card goes first and the new one rides with it; all twelve find it, no older question lost or changed its card
  // and no weight moved (tools/claudian-cards-compare.mjs). The words "lock" and "locked" alone are NOT keys of the new card: a key two cards share weighs under the line, and
  // sharing them would stop the phone lock card answering its own questions. The questions are their writer's own.
  // Part 371 (2 Jan): the card calls-two-phones (one person on two phones is one line on Report, Call Reports and the calls slide) and its twelve questions (175 cards, 2,100
  // questions). The ONE ceiling that moved is "another card first", 763 to 768: five of the new card's twelve are led by older cards that own ordinary words of the question
  // (legal-reprint-letter, hr-device-lock, calls-portfolio-rule, calls-tick-amepigiwa-leo, legal-phone-grand) and the new one rides with it in four; it finds 11 of its own 12.
  // No older question lost or changed its card and no weight moved (tools/claudian-cards-compare.mjs: every pair that differs is the new card's), the independent suite finds 75
  // before and after, and "simu zote" and "simu zangu" are deliberately NOT keys: in Swahili they mean "all calls" and "my calls" as often as phones.
  assert.ok(M.wrongFirst <= 768, M.wrongFirst + ' had another card first (measured 768 since the card of handbook Part 371, as said above; 763 since the card of handbook Part 352, as said above; 755 since the card of handbook Part 350; 752 since the card of handbook Part 342; 746 since the cards of handbook Part 338, as said above; 738 since the cards of handbook Part 334, as said above; 727 since the card of handbook Part 333, as said above; 717 since the cards of handbook Part 331, as said above; 706 since the card of handbook Part 330, as said above; 694 since the card of handbook Part 327, as said above; 685 since the card of handbook Part 323, as said above; 682 since the card of handbook Part 322; 677 since the card of handbook Part 308; 667 since the card of handbook Part 288, calls-points-under-stars: in three of its twelve questions an older card goes first (calls-sync-call-log, and calls-stars-levels twice, which owns the stars words) and the new card is still sent in all twelve; tools/claudian-cards-compare.mjs: no older question lost or changed its card and no weight moved; 664 since the card of handbook Part 287, reports-approved-app-card, as said above; 655 since the cards of handbook Part 286, calls-car-more and calls-driver-more, as said above; 651 since the card of handbook Part 285, calls-car-records; 650 since the card of handbook Part 284, calls-guarantor-sms: seven of its twelve questions have an older card of the same words first (calls-portfolio-rule owns "mdhamini", calls-payment-steps-sms owns the sms button) and the new card is still sent in all twelve; 643 before it; 642 since the card of handbook Part 277, hr-team-driver: in five of its twelve questions an older card that owns an ordinary word of the question (legal-lawyer-credit owns "assign", hr-staff-register "register", deduct-new-case "another" and "badili") goes first and the new card still rides with it, all twelve find it; 637 since the card of handbook Part 275: in six of its twelve questions an older card that owns an ordinary word of the question (legal-phone-grand, legal-issue-steps, calls-followup-statuses, defaulters-cleared-stay-on-list, hr-imprest-check) goes first and the new card still rides with it, all twelve find it and no older question lost a card; 631 since the card of handbook Part 274, by a tie that fell the other way, so the ceiling stayed; 632 before it, by the two promotion cards of handbook Part 267: five of their 24 questions have another card first, three of them the sibling card of the same feature (the admin is sent both; a person who is only asked is sent the asked card alone), one an older card of the same words (admin-audit-log owns "change") and one deduct-new-case (owns "kesi"), and no older question lost its card; 627 before them, by the Performance watch card of handbook Part 266: nine of its twelve questions have an older card of the same words first (admin-leaders-sync owns "viongozi" and "managers", calls-followup-statuses "ufuatiliaji", calls-top-bar "performance", deduct-cards-hr "pendekez", reports-commission "kiwango" and "meneja", admin-audit-log "change"), the new card is still sent in all nine and no older question lost its card; 618 before it, by the two Recommendations cards of handbook Part 265: fourteen of their 24 questions have another card first, eight of them the tab\'s own card on the Settings card\'s questions and six an older card of the same words (deduct-cards-hr owns "pendekez", admin-audit-log "changed" and "changes", deduct-new-case "badili"), and no older question lost its own card; 604 before them, by the two imprest-record cards of handbook Part 264: fifteen of their 24 questions have an older card of the same words first (hr-imprest-retire owns "retirement", hr-imprest-request "imprest" and "safari", hr-request-route "approver", calls-loan-assessment "tathmini", reports-count-1-6 "wastani"), and no older question lost its place; 589 before them, by the two staff-change cards of handbook Part 263: eight of their 24 questions have an older card of the same words first (defaulters-rotation-owner-role owns "hamish", admin-audit-log owns "change", hr-request-route owns "request" and "approve", admin-leaders-sync owns "staff" and "manager", hr-request-name-missing owns "mabadiliko"), and no older question lost its place; 581 before them, by the two staff-ID cards of handbook Part 262: nine of their 24 questions have a card of the same words first, two of them the other new card, and one older question of hr-request-own-profile now has the new web card first; 571 before them, by the card reports-weekly-by-role: two of its twelve questions have an older card of the same words first (admin-leaders-sync owns "viongozi", reports-count-1-6 owns "overall" and "wachambuzi"); 570 before it, by the three points cards: their questions that name bonus, bonasi, ladder, simu or imprest are won by the older cards that own those words; 552 before them, by the card hr-funds-finance-tabs: its older siblings of the same screens go first for five of its twelve questions; 544 before it, by the card hr-request-own-profile: its older siblings of the same screen go first for seven of its twelve questions; 534 before it, by the card hr-fo-training: the phone card of the same feature goes first for the questions that say Mafunzo, Roles & access for the one about ticking and the team code handsets for the one about the team code; 528 before it, by the card hr-staff-nida; 522 before it, by the card calls-followup-pictures; 518 before it, by the card hr-imprest-check; 508 before it, by the cards of handbook Part 227; 495 unchanged by the card of Part 224; 485 before the card of Part 220\'s successor (the privacy order); 477 before the card of Part 220; 470 before the card of Part 219; 455 before the cards of Part 218; 443 before the card of Part 217; 435 before the card of Part 215; 405 at Part 196)');
  assert.ok(M.none <= 89, M.none + ' found no card at all (measured 89 since the cards of handbook Part 338, as said above, and unchanged by the card of handbook Part 342; 88 since the card of handbook Part 323, as said above; unchanged by the card calls-followup-pictures and by the card hr-imprest-check; measured 87, by the cards of handbook Part 227; 79 before them; 75 before the card of Part 224; 74 before the card of the privacy order; 73 before the card of Part 220; unchanged by the card of Part 219; 69 before the cards of Part 218)');
  const weak = Object.entries(M.perCard).filter(([, n]) => n < 3);
  assert.deepEqual(weak, [], 'a card that finds fewer than three of its own twelve questions has keys nobody types: ' + JSON.stringify(weak));
});

test('A QUESTION THAT IS NOT ABOUT HOPE DOES NOT BRING A CARD: a recipe, football, a greeting (one of the 88 gets a card by an ordinary word; before the widening, 25)', () => {
  assert.ok(M.offHits <= 24, M.offHits + ' of ' + M.off + ' got a card (measured 21; before 25)');
  // the two accidents the keys had: "naomba" (please) holds the stem "omba" (to ask), and "chapati" holds the stem "chap" (to print)
  assert.deepEqual(ids(ADMIN, 'naomba mapishi ya pilau'), []);
  assert.deepEqual(ids(ADMIN, 'give me a recipe for chapati'), []);
  assert.deepEqual(ids(ADMIN, 'naomba kujua mapishi ya chai'), []);
});

test('A KEY THAT BRINGS A CARD BY ITSELF IS A TOPIC, NOT A FUNCTION WORD: a key only one card has touches at most 7% of all the questions in the fixtures ("nini", "what", "how" would touch 8 to 13%)', () => {
  const flat = o => (Array.isArray(o) ? o.flatMap(flat) : (o && typeof o === 'object' ? Object.values(o).flatMap(flat) : (typeof o === 'string' ? [o] : [])));
  const pool = [...FX.suite.map(r => r.q), ...Object.values(FX.own).flat(), ...flat(FAQ.entries), ...flat(FAQ.uncovered), ...flat(FAQ.offtopic)].map(q => K.wordsOf(q));
  assert.ok(pool.length >= 1500, 'the pool of questions is ' + pool.length);
  const df = new Map();
  for (const c of K.CARDS) for (const k of new Set(c.keys)) df.set(k, (df.get(k) || 0) + 1);
  const loose = [];
  for (const [k, d] of df) {
    if (d !== 1 || K.COMMON_WORDS.has(k)) continue;
    const n = pool.filter(t => K.keyHit(t, k, true)).length;
    if (n > 0.07 * pool.length) loose.push(k + ' touches ' + n + ' of ' + pool.length);
  }
  assert.deepEqual(loose, [], 'a key only one card has is enough to bring that card; these touch too many questions to be a topic');
});

test('THE WORDS A PERSON REALLY TYPES FIND THE CARD: ten of the 160, kept by their exact text, so that a key edit that loses one is seen by name', () => {
  const KEPT = [
    ['Mteja ameandikwa Amepigiwa leo ila mimi sijampigia hata mara moja, imekuaje?', 'calls-tick-amepigiwa-leo'],
    ['Mteja amelipa deni lote lkn bado yupo kwenye Exp.Def, kwanini hajatoka?', 'defaulters-cleared-stay-on-list'],
    ['Mimi ni bike officer, kwa nini Leo na Kesho hazipo kwenye app yangu? Naona Exp.Def, Def, Exp na Chr tu.', 'defaulters-bike-officer-phone'],
    ['What does Early Col mean?', 'reports-dash-collection'],
    ['How is the fine on a demand notice worked out, and is there a grace period?', 'legal-fine'],
    ['imprest request not submitting', 'hr-imprest-request'],
    ['advnce yangu ya mwezi uliopita inasema Expired nifanyeje sasa', 'hr-advance-closed'],
    ['As the auditor, where do I see who changed a setting and when?', 'admin-audit-log'],
    ['uplod ya pili ya siku ileile inajumlisha au inabadilisha ya kwanza?', 'admin-upload-redo'],
    ['On PMO Deduction, what is the difference between Proposed and Deducted?', 'deduct-cards-hr'],
  ];
  const lost = [];
  for (const [q, id] of KEPT) {
    const row = FX.suite.find(r => r.q === q);
    assert.ok(row, 'the fixture no longer holds the question: ' + q);
    assert.equal(row.best, id, 'the judges\' card for the question changed: ' + q);
    const got = ids(subjectOf(row.group, row), q);
    if (!got.includes(id)) lost.push(q + ' -> ' + (got.join(',') || '(no card)') + ' (wanted ' + id + ')');
  }
  assert.deepEqual(lost, [], 'a question that found its card no longer does');
});
