/* =====================================================================================
   CLAUDIAN-PMO'S FAQ -- the questions a role could ask, with their answers, written once.

     "when I switch the agen off, it shifts to FAQs only that are choices and answers a role could
      ask and get answers"                                    -- the owner, 25 Nov 2026 (handbook Part 155)

   WHAT THIS IS. A short list of choices for each person, and the answer behind each: no model,
   no tokens, no database read beyond the settings the answers quote. It is the whole of
   Claudian-PMO while the switch in Settings is OFF, and it is the first thing shown while the
   switch is ON (a person who taps a choice costs nothing; one who types costs a question).

   WHO SEES WHICH. An entry is for everybody (`any`), for everybody signed in to the portal and never the phone (`portal`: a bell item
   the phone does not carry), for the holders of a screen (`tabs`: any one
   of them), or for the phone app (`call`: 'any', or 'leader' only). The admin holds every screen,
   so sees every screen's entries. This is the same rule the model is held to: a person is told
   about the screens they may open and no others.

   THE ANSWERS ARE THE SYSTEM'S RULES, in the words the handbook gives them (the Part is named
   beside each). A figure that is a setting is a PLACEHOLDER filled from Settings at the moment of
   the answer ({minSecs}, {salesCust}, {salesAmt}, {ecolPct}, {colPct}, {recPct}, {recAmt},
   {callsDay}, {advAmountsGeneral} (the general advance amounts), {advAmountsMineSw} / {advAmountsMineEn} (the clause that says whose advance amounts the asker is offered: their own
   role's, or for an admin the role of the name they pick; {advAmounts} is the asker's own role's list by itself), and {contactsSw} / {contactsEn}, the two names a person is sent to for a code): the owner changes a target in Settings and the answer follows. Swahili first in each entry, as the
   screens are; the owner reads the Swahili and corrects it (the same order of work as the
   language audit, Part 153).

   KEYS (handbook Part 163). Each entry also carries `keys`, kept in claudian-faq-keys.js (data for the matcher, left out of the language audit): the Swahili and English words a
   person would type when they want that answer. The typing box is shown to everybody; with the AI off, or no key in the host's settings, a typed question is matched to these keys,
   in memory, by the same engine that picks the knowledge cards (claudian-match.js). The test (test/claudian-faq-match.test.mjs) makes every entry find itself from its own
   question in both languages and fails on a key so common that it touches most questions. AN ENTRY ADDED HERE GETS ITS KEYS THERE, IN THE SAME COMMIT.

   WHAT THE OWNER WILL DO WITH IT: read the chats (the Hope Ai tab), see which questions people
   actually ask, and say which entries to add, change or drop. So an entry is cheap to add: one
   object below, one line of test.
   ===================================================================================== */

import { FAQ_KEYS } from './claudian-faq-keys.js';
import { loanSizesPhrase, LOAN_STEPS } from './claudian-knowledge.js';

/* =====================================================================================
   WHAT A PERSON IS TOLD, ALWAYS, WHEN A CALL DID NOT TICK THE CUSTOMER (handbook Part 165).

     "I called a customer but Amepigiwa leo did not appear" had 26 taps by 24 people ... always give them instructions of clossing app and re-opening so as to
      allow permissions or re-install the app from https://github.com/samaritantechs/hope-pmo-v2/releases/download/hope-calls-apk/HOPE-Calls.apk
                                                                                                                                 -- the owner, 26 Nov 2026

   The tick comes from a call that SYNCED, and a call reaches the system only when the app can read the phone's call log: a permission refused, never asked, or taken away by the
   phone leaves the app running and every call unseen. So the answer to this concern ends with the same instruction every time, in the words the owner gave: close the app completely and open it
   again so that it asks for its permissions (and allow them), or install it again from the release link. ONE DEFINITION: the ready answer below and the typed question the model answers
   (claudian.js appends it, exactly, whatever the model wrote) both use PERMISSIONS_HINT; the link is the app's own (app-version.json apkUrl: a test holds the two equal).
   ===================================================================================== */
export const APK_URL = 'https://github.com/samaritantechs/hope-pmo-v2/releases/download/hope-calls-apk/HOPE-Calls.apk';
export const PERMISSIONS_HINT = {
  sw: 'Ikiwa alama bado haionekani: funga programu kabisa kisha uifungue tena ili iombe ruhusa, na uzikubali. Ikiendelea, isakinishe upya kutoka hapa: ' + APK_URL,
  en: 'If it still does not appear: close the app completely and open it again so it asks for its permissions, and allow them. If it still does not, install the app again from here: ' + APK_URL,
};
/** The ready answers whose instruction goes with EVERY answer to the same concern, a typed one answered by the model included (the entry's id: its hint). */
export const ALWAYS_HINT = { 'call-not-ticked': PERMISSIONS_HINT };

const ENTRIES = [
  // ---- for everybody ----
  { id: 'portfolio-call', any: true,
    sw: { q: 'Simu ya portfolio ni nini?', a: 'Ni simu kwa namba ya mteja wa timu zako, ya mdhamini wake, au namba uliyoandika kwenye "Ana namba nyingine", ipokelewe au isipokelewe. Simu nyingine ni "nje ya portfolio". Namba moja huhesabiwa mara moja kwa siku hata ukiipigia mara nyingi, na muda wa mazungumzo ni wa simu za portfolio tu. Mteja anapata alama ya "Amepigiwa leo" simu kwa namba yake au ya mdhamini ikizidi sekunde {minSecs}.' },
    en: { q: 'What is a portfolio call?', a: 'A call, answered or not, to the number of a customer of your teams, their guarantor, or the number recorded under "Ana namba nyingine"; any other call is "nje ya portfolio". A number counts once a day however many times you dial it, and talk time counts portfolio calls only. A customer shows "Amepigiwa leo" once a call to their own or the guarantor\'s number lasts longer than {minSecs} seconds.' } },
  { id: 'targets', any: true,
    sw: { q: 'Malengo ya kampuni ni yapi?', a: 'Malengo ya kila timu: mauzo wateja {salesCust}+ na TZS {salesAmt}+ kwa siku; makusanyo ya awali (Early Col) {ecolPct}%+ kwa siku; makusanyo {colPct}%; urejeshaji {recPct}% kwa kiasi cha TZS {recAmt}+; simu za portfolio {callsDay}+ kwa siku. Njia ya kuvifikia ni simu za portfolio kila siku kwa wateja wote wa orodha yako.' },
    en: { q: 'What are the company targets?', a: 'Each team\'s targets: sales {salesCust}+ customers and TZS {salesAmt}+ a day; early collection {ecolPct}%+ a day; collection {colPct}%; recovery {recPct}% with amounts from TZS {recAmt}; portfolio calls {callsDay}+ a day. The way to reach them is portfolio calls every day to every customer on your list.' } },
  { id: 'improve', any: true,
    sw: { q: 'Nifanye nini ili kufikia malengo?', a: 'Anza na simu za portfolio: piga kila mteja wa orodha ya leo (Exp.Def, Def, Exp), andika ahadi za kulipa na uzifuatilie siku ya ahadi. Lengo ni simu {callsDay}+ kwa siku, makusanyo {colPct}% na urejeshaji {recPct}%.' },
    en: { q: 'What should I do to reach the targets?', a: 'Start with portfolio calls: call every customer on today\'s list (Exp.Def, Def, Exp), record promises to pay and follow them up on the promised day. The aim is {callsDay}+ calls a day, collection {colPct}% and recovery {recPct}%.' } },
  { id: 'reached', any: true,
    sw: { q: 'Reached % inamaanisha nini?', a: 'Ni asilimia ya namba ulizopigia ambazo mlizungumza kwa zaidi ya sekunde {minSecs}. Kwenye Ripoti ya HOPE Calls, Call Reports na slaidi za simu inahesabiwa kwa namba za portfolio pekee: wateja ulioongea nao kati ya namba za portfolio ulizopigia. Simu iliyoita bila kupokelewa, au iliyokatika ndani ya sekunde hizo, haihesabiwi kuwa imefikiwa.' },
    en: { q: 'What does Reached % mean?', a: 'The share of the numbers you rang that you spoke to for longer than {minSecs} seconds. On the Ripoti of HOPE Calls, on Call Reports and on the calls slides it is counted on portfolio numbers only: the customers you talked to out of the portfolio numbers you rang. A call that rang out, or ended inside that time, does not count as reached.' } },
  { id: 'percentages', any: true,
    sw: { q: 'Makusanyo %, Urejeshaji % na Mauzo % ni nini?', a: 'Makusanyo % = kilichokusanywa ÷ kilichotarajiwa. Urejeshaji % = kilichorejeshwa ÷ kisichokusanywa (kilichotarajiwa ambacho hakijakusanywa). Mauzo % = mauzo ÷ lengo la wiki la timu.' },
    en: { q: 'What are Collection %, Recovery % and Sales %?', a: 'Collection % = collected ÷ expected. Recovery % = recovered ÷ the uncollected (expected and not collected). Sales % = sales ÷ the team\'s weekly target.' } },
  { id: 'dc-ds', any: true,
    sw: { q: 'D.C na D.S zinamaanisha nini?', a: 'D.C = idadi ya malipo yaliyokosekana. D.S = malipo yaliyolipwa kati ya yaliyotakiwa (3-6 ni 3 kati ya 6).' },
    en: { q: 'What do D.C and D.S mean?', a: 'D.C = installments missed. D.S = installments paid of those due (3-6 is 3 of 6).' } },
  { id: 'no-access', any: true,
    sw: { q: 'Kwa nini sioni ukurasa au wateja fulani?', a: 'Unachoona kinategemea cheo chako, timu ulizopewa na kurasa ulizoruhusiwa. Ukihitaji ukurasa mwingine, mwambie admin akutikie kwenye "Nafasi na ruhusa".' },
    en: { q: 'Why can I not see a screen or some customers?', a: 'What you see depends on your role, your teams and the screens you were granted. If you need another screen, ask the admin to tick it under "Roles & access".' } },

  // Part 174 (the owner, 29 Nov: "a person who uploads current files hourly determines updates unlike our live system"; "If one needs a team or leader code - tell them to check PMO Data or Admin"):
  // the two answers the owner wrote the sense of. {contactsSw} and {contactsEn} are the two names the owner types in Settings (never in the repository); with none typed they read "PMO Data au Admin".
  { id: 'data-freshness', any: true,
    sw: { q: 'Kwa nini takwimu hazijasasishwa?', a: 'Takwimu za HOPE hufuata mafaili yanayopakiwa: anayepakia mafaili ya sasa (karibu kila saa) ndiye anayeamua yanapoonekana. Si moja kwa moja kama mfumo wa mikopo; kazi ya kuzisasisha haraka zaidi inaendelea.' },
    en: { q: 'Why are my figures not updated yet?', a: 'HOPE\'s figures follow the files that are uploaded: whoever uploads the current files (about hourly) decides when they show. They are not live like the loan system; work to update them sooner is under way.' } },
  { id: 'code-contacts', any: true,
    sw: { q: 'Naipataje msimbo wa timu au wa kiongozi?', a: 'Msimbo wa kuingia wa timu au wa kiongozi haitolewi hapa. Muulize {contactsSw}.' },
    en: { q: 'Where do I get a team or leader code?', a: 'A team\'s or a leader\'s access code is not given here. Ask {contactsEn}.' } },

  /* WHAT WE BUILD, AND THE OWNER'S OWN WORDS FOR IT (the owner, 1 Dec 2026, handbook Part 187): five staff asked the helper about the two marks beside a customer's name and about the loan sizes, and it answered about
     "Amepigiwa leo", refused, or guessed. A change that staff will see teaches the helper in the same commit. The words are mine and the owner's to correct; the facts are the system's (Parts 173, 179, 184). */
  { id: 'mark-d', any: true,
    sw: { q: 'Alama ya d kwenye wateja inamaanisha nini?', a: 'Duara dogo jekundu lenye herufi d kando ya jina au REF ya mteja linaonyesha kwamba REF hiyo ina notisi ya madai (demand notice) iliyotolewa, ya tarehe yoyote, imelipwa au la. Si D.C wala D.S (marejesho yaliyokosekana au yaliyolipwa), si hali ya mteja na si malipo: linasema tu kwamba notisi ipo.' },
    en: { q: 'What does the d mark beside a customer mean?', a: 'A small red circle with a d beside a customer\'s name or REF means a demand notice has been issued for that REF, of any date and whether or not it is cleared. It is not D.C or D.S (installments missed or paid), not a status and not a payment: it only says a notice exists.' } },
  { id: 'mark-plus', any: true,
    sw: { q: 'Alama ya + nyekundu kwenye duara inamaanisha nini?', a: 'Duara dogo jekundu lenye + ndani, kando ya jina la mteja (mara nyingi baada ya d), linaonyesha mteja wa Ufuatiliaji wa ziada (Extra followup): mteja wa zamani, au mwenye orodha ya ufuatiliaji wa ziada. Iko kwenye kadi ya mteja: weka alama kwenye kifo, ulemavu wa kudumu, notisi ya madai, broker, kesi mahakamani, kufilisika au hajulikani alipo, andika maoni na viambatisho, hifadhi. Endelea kumfuatilia kama kawaida.' },
    en: { q: 'What does the small red + in a circle mean?', a: 'A small red + in a circle beside a customer\'s name (often after the d) marks Extra followup: an old customer, or one who already has an Extra followup checklist. It is on the customer\'s card: tick death, permanent disability, demand notice, debt collector, court case, bankruptcy or disappeared, add a comment and papers, and save. Follow the customer up as usual.' } },
  { id: 'loan-sizes', any: true,
    sw: { q: 'Mikopo ya Max, Medium na Small ni kiasi gani?', a: 'Mikopo ya HOPE kwa ukubwa: ' + loanSizesPhrase({ max: 'Max loan', medium: 'Medium loan', small: 'Small loan', to: 'hadi' }) + '.' },
    en: { q: 'What are the Max, Medium and Small loans?', a: 'HOPE\'s loans by size: ' + loanSizesPhrase() + '.' } },

  /* WHAT AN ASSESSMENT IS, AND HOW A LOAN IS MADE (the owner, 3 Dec 2026, handbook Part 200): an officer asked "Nini maana ya assesment" four times and was refused four times. For EVERYBODY: the word
     is the loan system's own stage (the phone's search card of an applicant reads "unassessed" or "assessed"), and the officer who visits is who asks. The English answer is made from LOAN_STEPS
     (claudian-knowledge.js: the same words the model is given), the Swahili says the same; no number is in it (which sizes a senior reviews, a fee: the company's to say). */
  { id: 'loan-steps', any: true,
    sw: { q: 'Assessment (tathmini) ya mkopo ni nini?', a: 'Assessment (tathmini) ni ziara ya afisa kwa mwombaji kabla mkopo haujaidhinishwa: kuthibitisha biashara, kupima kiasi kinachoombwa na uwezo wa biashara, na kuthibitisha makazi ya mteja na ya mdhamini; mwisho timu inatoa pendekezo. Hatua za mkopo: ' + LOAN_STEPS.stages[0] + ' (ombi limepokelewa), ' + LOAN_STEPS.stages[1] + ' (limepangiwa timu), ' + LOAN_STEPS.stages[2] + ' hadi tathmini ikamilike, kisha ' + LOAN_STEPS.stages[3] + ', ' + LOAN_STEPS.stages[4] + ', ' + LOAN_STEPS.stages[5] + ', kisha fedha zinatolewa.' },
    en: { q: 'What is a loan assessment?', a: 'The assessment is ' + LOAN_STEPS.assessment + '. A loan\'s steps: ' + LOAN_STEPS.stages[0] + ' (application received), ' + LOAN_STEPS.stages[1] + ' (to a team), ' + LOAN_STEPS.stages[2] + ' until it is done, then ' + LOAN_STEPS.stages[3] + ', ' + LOAN_STEPS.stages[4] + ', ' + LOAN_STEPS.stages[5] + ', then disbursed.' } },

  /* THE MONTH'S STRIP ON THE PHONE'S NOTIFICATION BAR (the owner, 1 Dec 2026, handbook Part 190). For EVERYBODY, the phone included: the line is on the phone, so the phone is where people ask,
     and a phone person who is offered no answer of this was given the top bar's percentages or "figures follow the uploads" instead (measured before this was written). It states no figure. */
  { id: 'month-strip-bar', any: true,
    sw: { q: 'Mstari wa HOPE PMO kwenye upau wa arifa wa simu unaonyesha nini?', a: 'Kwa kawaida unasema Inasasisha data: app inajisasisha yenyewe, kimya, na mstari unabaki muda wote inapofanya hivyo. Kwa mwenye Dashibodi aliyeingia HOPE PMO ndani ya app, mstari wa kwanza unaonyesha mwezi huu hadi leo wa timu zake: Sales (mauzo), ECol (makusanyo ya mapema), Col (makusanyo) na Rec (marejesho), kwa asilimia. Hujisasisha takribani kila nusu saa; kistari maana yake bado hakijapimwa.' },
    en: { q: 'What does the HOPE PMO line in the phone\'s notification bar show?', a: 'Normally it says Inasasisha data / auto updating data: the app is keeping itself up to date, silently, and the line stays while it does. For someone with the Dashboard who is signed in to HOPE PMO inside the app, its first line shows this month so far for their own teams: Sales, ECol (early collection), Col (collection) and Rec (recovery), in percent. It refreshes about every half hour; a dash means not measured yet.' } },

  /* A TAP ON A NOTIFICATION OPENS THE CUSTOMER'S CARD (the owner, 2 Dec 2026, handbook Part 194). For EVERYBODY, the phone included: the bell is on both pages and the phone is where most people ask. It states no figure. */
  { id: 'bell-opens-card', any: true,
    sw: { q: 'Nikigusa taarifa kwenye kengele inafanya nini?', a: 'Taarifa inayotaja mteja ina mshale mdogo upande wa kulia: ukiigusa (kwenye kompyuta, ukibofya) kadi ya mteja huyo inafunguka, ikiwa na deni, hali, historia na fomu ya ufuatiliaji. Taarifa isiyo na mshale haitaji mteja, inasomwa tu. Mteja asiye kwenye orodha zako anapata kadi inayosema hivyo, na kwenye simu anapata ujumbe.' },
    en: { q: 'What happens when I tap a notification?', a: 'A notification that names a customer has a small arrow at its right: tap it (click, on the computer) and that customer\'s card opens, with the arrears, status, history and the follow-up form. One with no arrow names no customer and is only read. A customer who is not on your lists gets a card that says so, and on the phone a message.' } },

  /* THE STARS BESIDE A PERSON'S NAME (the owner, 12 and 13 Dec 2026, handbook Part 216). For EVERYBODY: the stars stand in the header of HOPE Calls and in the portal's sidebar, and the phone is where an officer
     asks what they are. It states no figure of anybody's: the four percentages are the fixed lines between the levels (starsFromPctOfTarget, api/_lib/stars.js: a test holds the answer to the code), and
     the two yardsticks are the ones the server measures by (an officer: the average of the officers calling today; a leader: last full week against target). */
  { id: 'stars-levels', any: true,
    sw: { q: 'Nyota kando ya jina langu zinamaanisha nini?', a: 'Ngazi tano, kila moja na rangi na neno lake: Chini sana (chini ya 50%), Chini (kuanzia 50%), Wastani (kuanzia 75%), Nzuri (kuanzia 95%), Bora (kuanzia 120%). Afisa wa HOPE Calls: wateja alioongea nao leo dhidi ya wastani wa maafisa wanaopiga leo (100% ni wastani), zinabadilika app ikiwa wazi; kiongozi: wiki kamili iliyopita dhidi ya malengo. Gusa nyota kwenye simu kuona namba. Bila nyota: bado haijapimwa.' },
    en: { q: 'What do the stars beside my name mean?', a: 'Five levels, each with its own colour and word: Chini sana (under 50%), Chini (from 50%), Wastani (from 75%), Nzuri (from 95%), Bora (from 120%). A HOPE Calls officer: customers talked to today against the average of officers calling today (100% is the average), updating while the app is open; a leader: last full week against target. Tap the stars on the phone for the numbers. No stars: not measured yet.' } },

  /* THE WEEK'S POINTS UNDER THE STARS (the owner, 22 Dec 2026, handbook Part 287). For everybody: the phone is where most people ask. It states no figure of anybody's. */
  { id: 'my-points', any: true,
    sw: { q: 'Naonaje pointi zangu za wiki hii?', a: 'Kwenye HOPE Calls gusa nyota zako juu ya skrini: chini yake kuna pointi zako za wiki hii hadi sasa (simu, kazi za kila siku, ufuatiliaji; kiongozi, pamoja na afisa wa PMO Collection, pia utendaji wa timu zake), ngazi uliyopo (BRONZE hadi PREMIUM, au chini ya BRONZE) na inayofuata. Kistari maana yake bado hakijapimwa; wiki inaisha Jumapili. Ni pointi zako tu, bila pesa. Bila nyota hakuna kadi ya kugusa.' },
    en: { q: 'Where do I see my points this week?', a: 'In HOPE Calls tap your stars at the top of the screen: under them are your own points this week so far (calls, daily tasks, follow-up; a leader, PMO Collection officers included, also their teams\' performance), the level you are at (BRONZE to PREMIUM, or below BRONZE) and the next one. A dash means not measured yet; the week ends on Sunday. Only your own points, and no money. With no stars there is no card to tap.' } },

  // ---- the phone app ----

  /* THE PAYMENT STEPS BY SMS, FROM THE CUSTOMER'S CARD (the owner, 3 Dec 2026, handbook Part 201). For EVERYBODY, the phone included: the button is on the phone's customer card (and on the portal's
     card on an Android phone), so the phone is where people ask. The six lines it writes are the owner's own; the steps stated here are held to the page's (test/pay-sms.test.mjs reads both).
     It states no figure of a person or of the company's book: the company number is the one customers pay to, in every message the owner sends. */
  { id: 'payment-steps-sms', call: 'any',
    sw: { q: 'Nitumieje mteja hatua za malipo kwa SMS?', a: 'Kwenye kadi ya mteja ya HOPE Calls (gusa jina lake) bonyeza kitufe cha SMS kando ya "Mteja". Programu ya ujumbe ya simu yako inafunguka na hatua zimeandikwa tayari, Kumb No. ikiwa REF ya mteja: piga *150*01#, chagua 4 Lipa Bili, namba ya kampuni 373337, weka kiasi, hakiki jina, weka namba ya siri. Bonyeza tuma wewe mwenyewe; mfumo haututumii kitu. Hakuna kitufe kama mteja hana namba.' },
    en: { q: 'How do I send a customer the payment steps by SMS?', a: 'On the customer\'s card in HOPE Calls (tap their name) press the SMS button beside "Mteja". Your phone\'s message app opens with the steps already written, the Kumb No. being the customer\'s REF: dial *150*01#, choose 4 Lipa Bili, company number 373337, enter the amount, check the name, enter the PIN. You press send yourself; the system sends nothing. No button if the customer has no number.' } },

  /* THE GUARANTOR'S REMINDER BY SMS, FROM THE SAME CARD (the owner, 22 Dec 2026, handbook Part 284). The phone's people, as the payment steps are: the button is on the customer's card of HOPE Calls
     (and on the portal's card on an Android phone), and "SMS button" means other things in the portal. It states no figure and no name: the message is written by the page from the row it holds. */
  { id: 'guarantor-sms', call: 'any',
    sw: { q: 'Nimtumieje mdhamini ukumbusho wa deni kwa SMS?', a: 'Kwenye kadi ya mteja ya HOPE Calls (gusa jina lake) bonyeza kitufe cha SMS kando ya "Mdhamini". Programu ya ujumbe ya simu yako inafunguka kwa namba ya mdhamini na ujumbe tayari: jina lake, jina la mteja, deni la sasa na mkopo uliobaki (vimezungushwa juu hadi 500). Unabonyeza tuma wewe mwenyewe; mfumo haututumii kitu. Hakuna kitufe kama hana namba moja sahihi au hakuna deni.' },
    en: { q: 'How do I send the guarantor a reminder by SMS?', a: 'On the customer\'s card in HOPE Calls (tap their name) press the SMS button beside "Mdhamini". Your message app opens to the guarantor with the reminder written: their name, the customer\'s name, the arrears now and the loan left (rounded up to 500). You press send yourself; the system sends nothing. No button if there is no single valid number or nothing is owed.' } },

  { id: 'call-not-ticked', call: 'any',
    sw: { q: 'Nimempigia mteja lakini hajapata alama ya "Amepigiwa leo"?', a: 'Alama inatokea simu iliyosawazishwa kwa namba ya mteja au ya mdhamini ikizidi sekunde {minSecs}, ikipigwa na mtu yeyote leo. Simu kwa "Ana namba nyingine" haileti alama hii, ingawa inahesabiwa kuwa simu ya portfolio. Fungua programu ili isawazishe, kisha angalia tena.\n\n' + PERMISSIONS_HINT.sw },
    en: { q: 'I called a customer but "Amepigiwa leo" did not appear?', a: 'The tick shows once a synced call, by anyone today, to the customer\'s own number or the guarantor\'s lasted longer than {minSecs} seconds. A call to the "Ana namba nyingine" number does not tick the customer, though it still counts as a portfolio call. Open the app so it syncs, then look again.\n\n' + PERMISSIONS_HINT.en } },
  { id: 'call-other-number', call: 'any',
    sw: { q: 'Nirekodi wapi namba nyingine ya mteja?', a: 'Kwenye kadi ya mteja (gusa jina lake) weka namba hiyo kwenye "Ana namba nyingine". Simu kwa namba hiyo zitahesabiwa kama simu za portfolio za mteja huyo.' },
    en: { q: 'Where do I record another number for a customer?', a: 'On the customer\'s card (tap the name) enter it under "Ana namba nyingine". Calls to that number then count as portfolio calls for that customer.' } },
  { id: 'call-lists', call: 'any',
    sw: { q: 'Orodha za Leo, Kesho, Def, Exp na Chr ni nini?', a: 'Leo: wateja wanaotarajiwa kulipa leo. Kesho: wa siku ya kazi inayofuata. Def: waliochelewa kulipa. Exp: mikopo iliyokwisha muda (Expired). Chr: ya muda mrefu (chronic). Exp.Def ni orodha ya wateja wa mzunguko wa siku; kila afisa anayo. Viongozi: inafunguka kwa timu nzima; Zangu (ndani ya Muhtasari) inaonyesha wako tu.' },
    en: { q: 'What are the Leo, Kesho, Def, Exp and Chr lists?', a: 'Leo: customers expected to pay today. Kesho: the next working day\'s. Def: defaulters. Exp: expired loans. Chr: chronic. Exp.Def is the day\'s expected-defaulters list; every officer has it. Leaders: it opens on the whole team; Zangu (inside Muhtasari) shows only yours.' } },
  { id: 'call-search', call: 'any',
    sw: { q: 'Namtafutaje mteja?', a: 'Tumia kisanduku cha kutafuta: andika jina, REF au namba ya simu. Kadi ya mteja inaonyesha deni, rejesho na hali yake.' },
    en: { q: 'How do I find a customer?', a: 'Use the search box: type the name, REF or phone number. The customer\'s card shows the arrears, the installment and the status.' } },
  /* EXP.DEF OPENS ON THE WHOLE TEAM (the owner, 22 Dec 2026, handbook Part 276): a leader whose list used to open on their own customers will ask where their own went.
     For a leader's phone: the button's place and name, what it does, and that the list goes back when the tab is left. No figure, no name, not a word of the write-off. */
  { id: 'expdef-phone-own', call: 'leader',
    sw: { q: 'Nitaonaje wateja wangu tu (kitufe cha Zangu)?', a: 'Exp.Def sasa inafunguka kwa timu nzima (Timu yote, Wote), na kila kadi inataja anayehusika. Ndani ya Muhtasari bonyeza Zangu kuona wateja wako tu; vidonge GMO, Manager na Bike vinachuja zaidi. Ukienda tab nyingine na kurudi, inarudi kwa timu nzima.' },
    en: { q: 'How do I see only my own customers (the Zangu button)?', a: 'Exp.Def now opens on your whole team (Timu yote, Wote), and each card names who it is assigned to. Inside Muhtasari press Zangu to see only your own; the GMO, Manager and Bike pills narrow it further. Leaving the tab and coming back returns it to the whole team.' } },
  /* THE DRIVER'S SCREEN ON THE PHONE (item 9 of the 12 Dec tasking, second step; handbook Part 279). */
  { id: 'driver-car', call: 'any',
    sw: { q: 'Dereva anatumaje kilomita, mafuta au hitilafu za gari kwenye HOPE Calls?', a: 'Gusa alama ya gari juu ya HOPE Calls: skrini ya magari inafunguka, menyu (☰) kushoto. Chagua Asubuhi, Jioni, Mafuta, Kuosha, Hitilafu, Tairi, Ajali, Vifaa au Leseni, jaza, piga picha za kamera (Vifaa na Leseni hazihitaji), Tuma. Km, kuosha na vifaa mara moja kwa siku. Simu / Calls chini ya menyu inarudi. Huoni alama? Funga app uifungue tena; bado haipo, muulize GMO.' },
    en: { q: 'How does a driver send the car\'s kilometres, fuel or a fault on HOPE Calls?', a: 'Press the car button at the top of HOPE Calls: the cars screen opens, menu (☰) on the left. Choose Morning, Evening, Fuel, Car wash, Fault, Tyre, Accident, Equipment or Licence, fill it, take the camera photos (none for equipment or licence) and Send. Km, wash and equipment are once a day. Simu / Calls at the menu foot goes back. No car button? Reopen the app; still none, ask the GMO.' } },
  /* THE CARS FOR SOMEBODY WHO DOES NOT DRIVE (the owner, 22 Dec 2026: "as admin I should see that gateway too.. or we should have it at role access"; handbook Part 281). */
  { id: 'car-watch', call: 'leader',
    sw: { q: 'Msimamizi asiyeendesha anaonaje magari ya timu zake?', a: 'Msimamizi ambaye cheo chake kina alama ya fleet (Roles & access), na admin, wanaona alama ya gari juu ya HOPE Calls. Inafungua skrini ya magari, menyu (☰) kushoto: magari ya timu zao, yote au aina moja ya ripoti, dereva, za leo au hadi siku 30 nyuma, na picha. Kuangalia tu. Kwenye kompyuta: Magari / Cars. Hakuna alama? Funga HOPE Calls uifungue tena, au muombe Admin akupe alama.' },
    en: { q: 'How does a supervisor who does not drive see the teams\' cars?', a: 'A leader whose role is ticked fleet (Roles & access), and the admin, see the car button at the top of HOPE Calls. It opens a cars screen, menu (☰) on the left: their teams\' cars, all or one kind of report, each driver, reports today or up to 30 days back, and photos. Looking only. On the computer: Magari / Cars. No car button? Close HOPE Calls and open it again, or ask the Admin for the tick.' } },
  { id: 'car-watch-tick', tabs: ['usermgmt'],
    sw: { q: 'Nampaje msimamizi ruhusa ya kuona magari?', a: 'Kwenye Roles & access weka fleet kwa cheo chake (sehemu zote), au sehemu moja moja: fleet_fuel, fleet_fault na nyingine. Ataona Magari / Cars kwenye mfumo na alama ya gari kwenye HOPE Calls (akiifungua tena), magari ya timu zake tu, kwa kuangalia. Admin anazo bila kuweka. Dereva huchaguliwa kwenye HR staff data, si hapa.' },
    en: { q: 'How do I let a supervisor see the cars?', a: 'On Roles & access tick fleet for their role (every part), or single parts such as fleet_fuel or fleet_fault: they get Magari / Cars on the computer and, when HOPE Calls is opened again, the car button, for their own teams, to look at. The admin has all. A driver is chosen on HR staff data.' } },
  /* THE CARS ON THE COMPUTER (handbook Part 283): the same tick as the phone's car button, a screen of its own for the portal. */
  { id: 'car-board', tabs: ['fleet'],
    sw: { q: 'Naona wapi magari ya timu kwenye kompyuta?', a: 'Kwenye menyu, chini ya HOPE Management, fungua Magari / Cars. Inaonyesha jana na leo, au chagua hadi siku 31: magari ya timu zako, dereva, kilomita, mafuta, kuosha, hitilafu, matairi, ajali na vifaa; Leseni inaonyesha leseni ya kila gari. Gusa ripoti kuona picha. Excel, JPG na CSV zipo.' },
    en: { q: 'Where do I see the teams\' cars on the computer?', a: 'In the menu, under HOPE Management, open Magari / Cars. It shows yesterday and today, or up to 31 days: your teams\' cars, drivers, kilometres, fuel, washes, faults, tyres, accidents and equipment; Licences shows each car\'s licence. Tap a report for its photos. Excel, JPG and CSV are there.' } },
  /* THE FAULT REPAIRS AND THE FUEL CARDS (handbook Part 285). */
  { id: 'car-records', tabs: ['fleet'],
    sw: { q: 'Naona wapi hitilafu ambazo hazijarekebishwa na kadi za mafuta?', a: 'Fungua Magari / Cars. "Hazijarekebishwa" inaonyesha kila hitilafu ambayo bado (tarehe yoyote); "Kadi za mafuta" inaonyesha kadi ya kila timu na kilichobaki. Admin tu anabadilisha hali (Inasubiri, Gereji, Imerekebishwa), gharama ya gereji au kadi: gusa safu, kisha Hifadhi.' },
    en: { q: 'Where do I see faults not yet repaired and the fuel cards?', a: 'Open Magari / Cars. "Not repaired" shows every fault still open, of any date; "Fuel cards" shows each team\'s card and what is left on it. Only the admin changes a fault\'s status (Pending, Needs garage, Resolved), its garage cost, or a card: tap the row, then Save.' } },
  /* AN ACCIDENT FROM THE PHONE (handbook Part 286): the one report that cannot wait to be looked for. */
  { id: 'driver-accident', call: 'any',
    sw: { q: 'Dereva anaripotije ajali ya gari?', a: 'Kwanza hakikisha watu wako salama. Kwenye HOPE Calls gusa alama ya gari, kisha Ajali: tarehe, saa, mahali, ulichokuwa unafanya, aina na kilichotokea, pamoja na picha 3 hadi 6, kisha Tuma. Mjulishe GMO wako pia.' },
    en: { q: 'How does a driver report a car accident?', a: 'First make sure people are safe. In HOPE Calls press the car button, then Accident: the date, time, place, what you were doing, the kind and what happened, with 3 to 6 photos, then Send. Tell your GMO as well.' } },
  { id: 'call-report', call: 'leader',
    sw: { q: 'Ripoti ya simu inaonyesha nini?', a: 'Kwa kila afisa: Simu (wateja alioongea nao: namba za portfolio alizoongea nazo zaidi ya sekunde {minSecs}, mara moja kwa siku), Majaribio chini yake (kila upigaji kwa namba za portfolio), muda wa mazungumzo ya portfolio, COL na REC (wateja haohao kwa orodha), namba nje ya portfolio na asilimia ya portfolio. Reached % ni Simu kati ya namba za portfolio zilizopigiwa.' },
    en: { q: 'What does the calls report show?', a: 'For each officer: Simu (customers talked to: portfolio numbers spoken to for longer than {minSecs} seconds, once a day), Majaribio under it (every dial to a portfolio number), portfolio talk time, COL and REC (the same customers by list), numbers outside the portfolio and the portfolio share. Reached % is Simu out of the portfolio numbers rung.' } },

  /* THE RED ROLES ON RIPOTI (the owner, 22 Dec 2026; handbook Part 270): what a leader reads when the role under a person's name is red, and by what it is measured. */
  { id: 'ripoti-red-role', call: 'leader',
    sw: { q: 'Kwa nini cheo cha mtu kinaonekana chekundu kwenye Ripoti?', a: 'Cheo chekundu kinamaanisha Simu (wateja alioongea nao) za mtu huyo ziko chini ya wastani wa cheo chake katika kampuni nzima, kwa siku zilezile. Kila cheo kinapimwa na wastani wake mwenyewe: afisa, meneja na GMO hawalinganishwi. Wastani ni wa waliopiga angalau namba moja ya portfolio; asiyepiga yeyote naye ni mwekundu. Cheo chenye watu chini ya wawili hakipimwi. Wastani wa kila cheo uko chini ya jedwali.' },
    en: { q: 'Why is a person\'s role red on Ripoti?', a: 'A red role means the person\'s Simu (customers talked to) is below the average of their role across the whole company, over the same days. Each role has its own average: officers, managers and GMOs are not compared with each other. It averages those who rang at least one portfolio number; somebody who rang nobody is red too. A role with fewer than two such people is not measured. The averages are under the table.' } },

  /* THE ZONE LIST ON RIPOTI (the owner, 22 Dec 2026: add zone to the phone's Ripoti, "i sometime need to check perfromance per zone of a gmo"). For a leader's phone: where it is, what it narrows, that a team's zone is its own or its GMO's, and that a chosen team is dropped. No figure, no name, not a word of the write-off. */
  { id: 'ripoti-zone', call: 'leader',
    sw: { q: 'Naonaje utendaji wa zone moja kwenye Ripoti?', a: 'Kwenye Ripoti chagua Zone kwenye mstari wa juu, kati ya Timu na Aina (orodha inataja GMO wa kila zone). Maafisa na jumla zinabaki za timu za zone hiyo tu (kati ya timu zako), na mstari wa chini ya jedwali unaitaja. Zone ya timu ni ile iliyoandikwa kwake, au ya GMO wake kama timu zake zote ni za zone moja. Ukichagua zone, timu uliyochagua kabla inaondoka.' },
    en: { q: 'How do I see one zone\'s performance on Ripoti?', a: 'On Ripoti choose Zone in the top row, between Team and user type (the list names each zone\'s GMO). The officers and the totals are those of that zone\'s teams only (among your own), and the line under the table names it. A team\'s zone is the one written on it, or its GMO\'s when all that GMO\'s teams share one. Choosing a zone drops a team chosen before.' } },

  /* WHO SEES WHOSE LINE ON RIPOTI (the owner, 12 Dec 2026, built 22 Dec; handbook Part 272): what a leader reads when a role is missing from their Ripoti, and where the administrator sets it. No figure, no name, not a word of the write-off. */
  { id: 'ripoti-who-sees-whom', call: 'leader',
    sw: { q: 'Kwa nini siwaoni vyeo vingine kwenye Ripoti?', a: "Kwenye Ripoti kiongozi anaona yeye mwenyewe na vyeo ambavyo cheo chake kimepewa tu: Manager anaona Officer; GMO anaona Manager, Officer na Bike. Cheo kisichowekewa kikomo kinaona vyeo vyote vya timu zake. Mstari wa chini ya jedwali unataja vyeo unavyoona. Vyeo vilivyoachwa havimo kwenye orodha, jedwali la timu wala jumla. Mabadiliko yanafanywa na msimamizi: muulize {contactsSw}." },
    en: { q: 'Why can\'t I see some roles on Ripoti?', a: "On Ripoti a leader sees themselves and only the roles their own role is given: a Manager sees Officer; a GMO sees Manager, Officer and Bike. A role with no limit sees every role of its teams. The line under the table names the roles you see. Roles left out are not in the list, the team table or the totals. The administrator changes it: ask {contactsEn}." } },
  { id: 'ripoti-visibility-setting', tabs: ['settings'],
    sw: { q: 'Ninachaguaje nani anaona nani kwenye Ripoti?', a: "Settings, kadi \"Ripoti: nani anaona nani\". Kila sehemu ni \"cheo: vyeo anavyoona\", ikitenganishwa kwa ; mfano Manager: Officer; GMO: Manager, Officer, Bike. Neno all linampa cheo kuona vyeo vyote; kistari (-) kinazima sheria yote; wazi = Manager anaona Officer, GMO anaona Manager, Officer na Bike. Msimamizi hapunguzwi kamwe. Inaanza ndani ya dakika moja." },
    en: { q: 'How do I choose who sees whom on Ripoti?', a: "Settings, the card \"Who sees whom on Ripoti\". Each part is \"role: the roles it sees\", separated by ; for example Manager: Officer; GMO: Manager, Officer, Bike. The word all lets a role see every role; a dash (-) switches the whole rule off; blank = Manager sees Officer, GMO sees Manager, Officer and Bike. An administrator is never limited. It takes effect within a minute." } },

  /* THE LEADER'S OWN STAFF ID AT HOPE CALLS' SIGN-IN (the GM report of 15 Dec 2026: "Leaders (GMOs and managers) signing in by Staff ID, their names taken from HR"; handbook Parts 238, 242, 244 and 262). For a leader's phone: the box is optional, what typing the ID changes (the portal shows HR's spelling of the name, the phone keeps the access code's), what is ignored and what is refused, and whom to ask. The two contacts are Settings rows ({contactsSw} / {contactsEn}). No figure, no name, not a word of the write-off. */
  { id: 'leader-staff-id-box', call: 'leader',
    sw: { q: 'Kisanduku cha Staff ID kwenye kuingia kwa kiongozi ni cha nini?', a: 'Staff ID inaunganisha msimbo wako na HR, na portal inaonyesha jina lako kama HR. Meneja aandike yake; wengine ni hiari. Meneja anakataliwa kwa ID isiyojulikana, isiyo active, ya mtu au jina lingine, au asipoandika HR ikiwa na kadi yake: muulize GMO wako. Wengine: ya mtu au jina lingine, iache wazi au muulize {contactsSw}. ID yako ikiwa kimakosa kwa mwingine na jina linalingana, inahamia kwako.' },
    en: { q: 'What is the Staff ID box on the leader sign-in for?', a: 'It links your code to HR, so the portal shows your name as HR spells it. A manager types theirs; for others it is optional. A manager is refused an unknown, inactive, taken or other-name ID, or none while HR holds their card: check with your GMO. Others: taken or another name is refused, so empty the box or ask {contactsEn}. Your ID wrongly on someone else moves to you if your name matches HR.' } },

  // ---- the portal, by screen ----
  { id: 'dash-arrows', tabs: ['dashboard'],
    sw: { q: 'Mishale ▲ ▼ kwenye Dashibodi inamaanisha nini?', a: 'Inalinganisha wiki hii na wiki iliyopita; nambari hafifu kando ya mshale ni ya wiki iliyopita yenyewe. Siku ambayo haijafika haina mshale kwenye kadi za maombi na mauzo.' },
    en: { q: 'What do the ▲ ▼ arrows on the Dashboard mean?', a: 'They compare this week with last week; the faint figure beside an arrow is last week\'s own. A day that has not come yet carries no arrow on the applications and sales cards.' } },
  /* THE DASHBOARD CARD "Staff ID yangu / My Staff ID" (the same order, handbook Parts 238, 244 and 262): for the holders of the Dashboard. What a leader types there, what it changes (the portal shows HR's spelling of the name, the access code still signs in, teams and screens stay), what is refused and whom to ask. No figure, no name, not a word of the write-off. */
  { id: 'my-staff-id-card', tabs: ['dashboard'],
    sw: { q: 'Kadi ya Staff ID yangu kwenye Dashibodi ni ya nini?', a: 'Ni kwa viongozi (GMO, meneja, OPM na vyeo vingine vya timu). Andika Staff ID yako mwenyewe kutoka HR kisha bonyeza Hifadhi: msimbo wako unaunganishwa na rekodi yako ya HR na jina lako kwenye portal linaonekana kama HR inavyoliandika. Bado unaingia kwa msimbo wako; timu na kurasa hazibadiliki. Isiyo kwenye orodha ya HR au isiyo active: muulize HR. Ya mtu mwingine au ya jina lisilo lako: muulize {contactsSw}.' },
    en: { q: 'What is the Staff ID yangu / My Staff ID card on the Dashboard for?', a: 'It is for leaders (GMO, manager, OPM and the other team roles). Type your own Staff ID from HR and press Hifadhi: your access code is linked to your HR record and the portal shows your name as HR spells it. You still sign in with your access code; your teams and screens do not change. An ID not on HR\'s list or inactive: ask HR. One linked to another person, or under a name unlike yours: ask {contactsEn}.' } },
  { id: 'expdef-list', tabs: ['defexp', 'expdfrep'],
    sw: { q: 'Orodha ya Expected Defaulters ya leo inatoka wapi?', a: 'Ni faili la asubuhi (initial) la siku hiyo: wateja ambao leo ni siku yao ya mzunguko. Mteja aliyelipa anabaki kwenye orodha akiwa "CLEARED" kama amerejesha. Faili la jioni (karibu saa 2 usiku) likiwa halijapakiwa, marejesho yanaonyesha 0.' },
    en: { q: 'Where does today\'s Expected Defaulters list come from?', a: 'It is the day\'s morning (initial) file: the customers whose cycle day is today. A customer who paid stays on the list as "CLEARED" with what was recovered. Until the later file (about 20:00) is uploaded, recovered shows 0.' } },
  { id: 'expdef-report', tabs: ['expdfrep'],
    sw: { q: 'Exp.Def Report inaonyesha nini?', a: 'Kwa kila kiongozi: wateja wake wa siku, wiki au mwezi, deni, kilichorejeshwa na Rec %. Siku inasomwa kutoka faili lake la asubuhi.' },
    en: { q: 'What does the Exp.Def Report show?', a: 'For each leader: their customers for the day, week or month, the amount owed, what was recovered and Rec %. A day is read from its own morning file.' } },
  { id: 'followup-record', tabs: ['followup', 'promises'],
    sw: { q: 'Nirekodije ufuatiliaji wa mteja?', a: 'Fungua mteja kwenye Defaulters Followup, weka hali ya ufuatiliaji na maoni; kama ameahidi kulipa, weka tarehe na kiasi cha ahadi. Ahadi zinaonekana kwenye Promise to Pay.' },
    en: { q: 'How do I record a follow-up?', a: 'Open the customer in Defaulters Followup, set the follow-up status and write the comment; if they promised to pay, enter the promise date and amount. Promises show on Promise to Pay.' } },
  /* AN APPROVED APPLICATION'S CARD (the owner, 22 Dec 2026; handbook Part 287): a tap on an Approved row opens the customer card, and what is written there follows the loan. */
  { id: 'approved-app-card', tabs: ['apps'],
    sw: { q: 'Naandikaje ufuatiliaji kwa ombi la mkopo lililoidhinishwa?', a: 'Fungua Loan Applications, gusa safu ya ombi lenye hali approved. Kadi ya mteja inafunguka: namba za mteja na mdhamini, na sehemu ya ufuatiliaji. Chagua hali au andika maoni, kisha Hifadhi. Yanakaa chini ya REF na docket ya mkopo huo, hivyo baadaye yanaonekana kwenye kadi yake ya Expected, kwenye mfumo na HOPE Calls. Ombi lisilo na REF halina kadi.' },
    en: { q: 'How do I leave a follow-up on an approved loan application?', a: 'Open Loan Applications and tap a row whose stage is approved. The customer card opens with the customer\'s and guarantor\'s numbers and a follow-up form. Pick a status or write a comment, then Save. It is kept under the loan\'s REF and docket, so it shows later on their Expected card, in the portal and in HOPE Calls. A row with no REF has no card.' } },
  { id: 'calls-report', tabs: ['calls'],
    sw: { q: 'Call Reports inaonyesha nini?', a: 'Kwa kila afisa: Simu (wateja alioongea nao: namba za portfolio alizoongea nazo zaidi ya sekunde {minSecs}, mara moja kwa siku), Majaribio (kila upigaji kwa namba za portfolio), muda wa mazungumzo ya portfolio, namba nje ya portfolio, asilimia ya portfolio na Reached % (Simu kati ya namba za portfolio zilizopigiwa).' },
    en: { q: 'What do the Call Reports show?', a: 'For each officer: Calls (customers talked to: portfolio numbers spoken to for longer than {minSecs} seconds, once a day), Majaribio (every dial to a portfolio number), portfolio talk time, numbers outside the portfolio, the portfolio share and Reached % (Calls out of the portfolio numbers rung).' } },
  /* THE WEEKLY REPORT'S BOARDS BY LEADER ROLE (the owner, 19 Dec 2026: "weekly reports tab - on by roles - by OPM, by gmo, by manager, by credit and by bike all had their criteria and columns";
     handbook Part 260). For the holders of the Weekly Report: what each board at its foot is ranked on, where "nobody named" comes and what it asks for, and the red name against the board's own JUMLA.
     The plan is public/mod/wkroles.js (WK_PLAN): a role changed there is changed here in the same commit. No figure of a person or of the company. */
  { id: 'weekly-by-role', tabs: ['weekly'],
    sw: { q: 'Bodi za viongozi chini ya Weekly Report zinaonyesha nini?', a: 'Weekly Report inaisha na bodi ya kila cheo, bora kwanza: GMO kwa Sales % dhidi ya lengo; Manager kwa Collection %; Credit kwa Overall % (Sales na Count 1-6); Bike kwa Recovery %; OPM kwa wastani wa Sales, Collection, Recovery. PMO COL, RECOVERY, EXPECTED zina bodi moja ya kawaida. \'hakuna / nobody named\' ni ya mwisho: timu zisizo na mtu wa cheo hicho kwenye Teams & Staff. Chini ya JUMLA ya bodi jina au % ni nyekundu.' },
    en: { q: 'What do the boards by leader at the foot of the Weekly Report show?', a: 'The Weekly Report ends with a board per leader role, best first: GMO on Sales % against target; Manager on Collection %; Credit on Overall % (Sales and Count 1-6); Bike on Recovery %; OPM on the average of Sales, Collection and Recovery %. PMO COL, RECOVERY and EXPECTED keep one plain board. \'nobody named\' is last: teams with that role blank on Teams & Staff. Below its board\'s JUMLA a name or % is red.' } },
  /* THE COMPLAINT REGISTER, AND WHAT PUTS A COMPLAINT ON THE CUSTOMER'S CARD (the owner, 12 Dec 2026, handbook Part 217: "if it is filled with customer ref no or docket no - the complaint goes to customer card
     too"). For the holders of the Complaint Register (customer service): the number box is what attaches a complaint to a customer, and the answer says so in the words the form uses. No figure. */
  { id: 'complaint-register', tabs: ['complaints'],
    sw: { q: 'Nasajili vipi lalamiko la mteja?', a: 'Kwenye Complaint Register bonyeza Malalamiko mapya; jina la mlalamikaji ni lazima. Kama ni mteja, andika REF au docket ya mteja kwenye kisanduku cha REF: lalamiko linaonekana kwenye kadi ya mteja huyo, kwenye simu na kwenye portal, juu ya historia, kwa mkopo wake wowote. Bila namba, au ukiandika maneno, halionekani kwenye kadi yoyote. Orodha inaonyesha siku 30 zilizopita; badilisha tarehe kuona za zamani.' },
    en: { q: 'How do I register a customer\'s complaint?', a: 'In the Complaint Register press New complaint; the complainant\'s name is required. If it is a customer, type the customer\'s REF or docket number in the REF box: the complaint then shows on that customer\'s card, on the phone and in the portal, above the history, on every loan of theirs. With no number, or with words in the box, it shows on no card. The list shows the last 30 days; change the dates to see older ones.' } },
  { id: 'legal-notice', tabs: ['legal'],
    sw: { q: 'Notisi ya madai inatolewa lini?', a: 'Mteja awe na D.C 2 au zaidi, au D.S 11-12, na notisi yake ya mwisho iwe imefutika (amelipa au ametoka kwenye orodha). Notisi ya pili haitolewi wakati ya kwanza haijafutika.' },
    en: { q: 'When can a demand notice be issued?', a: 'The customer must be at D.C 2 or more, or at D.S 11-12, and their last notice must be cleared (paid, or off the list). A second notice is not issued while the first is not cleared.' } },
  { id: 'deduct-earners', tabs: ['deduct'],
    sw: { q: 'Malipo ya walioripoti yanahesabiwaje?', a: 'Kila kesi ya kipekee inalipa kiasi kilichokuwa kinatumika siku kesi iliporipotiwa (admin huweka kiasi kutoka tarehe fulani). Jedwali pia linaonyesha cheo na zone ya aliyeripoti.' },
    en: { q: 'How are the reporters\' earnings worked out?', a: 'Each unique case earns the amount in force on the day it was reported (the admin sets an amount from a date). The table also shows the reporter\'s role and zone.' } },
  { id: 'advance-amounts', tabs: ['advrep', 'advfinal'],
    sw: { q: 'Nabadilishaje viwango vya advance?', a: 'Fungua Ripoti ya Advance: kwenye kadi ya "Viwango vya advance" chagua wadhifa, weka viwango ambavyo wafanyakazi wa wadhifa huo wanaweza kuomba (ongeza, badilisha au ondoa), kisha Sasisha. Wadhifa usio na orodha yake unatumia orodha ya jumla, ambayo sasa ni {advAmountsGeneral}. Meneja wa Fedha au admin tu ndio wanaobadilisha; wengine wanaona orodha. Maombi yaliyokwisha kuwasilishwa hayabadiliki.' },
    en: { q: 'How do I change the advance amounts?', a: 'Open the Advance report: on the card "Advance amounts" choose a role, set the amounts staff of that role may ask for (add, change or remove), then Update. A role with no list of its own uses the general list, now {advAmountsGeneral}. Only Finance or an admin can change them; others see the lists. Requests already filed do not change.' } },
  { id: 'advance-ask', tabs: ['advreq'],
    sw: { q: 'Naombaje advance ya mshahara?', a: 'Fungua "Omba advance". Huchagui jina: mfumo unakutambua kwa Staff ID yako (simu yako ya HOPE Calls au msimbo wako wenye Staff ID), na jina, benki, tarakimu nne za mwisho za akaunti na maombi yako ya zamani yanaonekana juu. Usipotambuliwa, skrini inakuambia cha kufanya. Chagua kiasi; viwango: {advAmountsMineSw}. Ombi moja kwa mwezi; lililokataliwa halikuzuii kuomba tena.' },
    en: { q: 'How do I request a salary advance?', a: 'Open "Advance request". You pick no name: the system knows you by your Staff ID (your HOPE Calls phone, or your sign-in code that carries it), and your name, bank, the last four digits of your account and your past requests are on top. If it does not know you, the screen says what to do. Pick an amount: {advAmountsMineEn}. One request a month; a disapproved one does not use up the month.' } },
  { id: 'advance-approve', tabs: ['advappr'],
    sw: { q: 'Nakubali vipi maombi ya advance?', a: 'Fungua "Idhini ya advance", chagua ombi moja au weka alama kwa wengi, kisha kubali au kataa kwa maoni. Fedha wakifunga mwezi (Finalize), idhini nazo zinafungwa.' },
    en: { q: 'How do I approve advance requests?', a: 'Open "Advance approval", pick one request or tick several, then approve or disapprove with a comment. Once Finance finalizes the month, approvals close too.' } },
  { id: 'advance-finalize', tabs: ['advfinal'],
    sw: { q: 'Finalize inafanya nini?', a: 'Inafunga mwezi kwa maombi mapya na kwa idhini; Reopen inaufungua tena. Ni kazi ya Fedha pekee.' },
    en: { q: 'What does Finalize do?', a: 'It closes the month for new requests and for approvals; Reopen opens it again. It is Finance\'s alone.' } },
  { id: 'leave-ask', tabs: ['leavereq'],
    sw: { q: 'Naombaje likizo?', a: 'Fungua "Omba likizo". Huchagui jina: mfumo unakutambua kwa Staff ID yako na skrini inaonyesha siku zako za mwaka, zilizotumika, zinazosubiri na zilizobaki ("Zilizobaki") na maombi yako ya zamani; usipotambuliwa inakuambia cha kufanya. Weka tarehe na sababu. Likizo ya mwaka ni siku 26 (admin anaweza kuibadilisha kwenye Ripoti ya likizo) na inaanza upya kila mwaka wa kalenda; idhini inafuata njia ileile ya advance.' },
    en: { q: 'How do I request leave?', a: 'Open "Leave request". You pick no name: the system knows you by your Staff ID and shows your annual days, the days taken and pending, the days remaining ("Remaining") and your past requests; if it does not know you it says what to do. Set the dates and the reason. Annual leave is 26 days (the admin can change it on the Leave report) and starts again each calendar year; approval follows the same route as advances.' } },
  { id: 'teams-leaders', tabs: ['teams'],
    sw: { q: 'Kiongozi wa timu anabadilishwaje?', a: 'Viongozi huchukuliwa kutoka kwenye misimbo ya kuingia (Settings): ukibadilisha jina kwenye msimbo, Teams & Staff inafuata mara moja kwa timu za msimbo huo.' },
    en: { q: 'How is a team\'s leader changed?', a: 'Leaders come from the access codes (Settings): change the name on a code and Teams & Staff follows at once for that code\'s teams.' } },
  { id: 'settings-claudian', tabs: ['settings'],
    sw: { q: 'Nawashaje Claudian-PMO?', a: 'Kwenye Settings, kadi ya Claudian-PMO: bonyeza swichi iwe ON. Inahitaji ufunguo wa API kwenye mipangilio ya seva; kikomo cha maswali kwa siku kinawekwa hapohapo. Kisanduku cha kuandika kinaonekana kwa kila mtu: AI ikiwa OFF (au hakuna ufunguo), swali lililoandikwa hujibiwa kwa jibu la kawaida linalolifaa, na yasiyopata jibu yanaorodheshwa kwenye kichupo cha Hope Ai.' },
    en: { q: 'How do I switch Claudian-PMO on?', a: 'In Settings, on the Claudian-PMO card, press the switch to ON. It needs the API key in the server\'s settings; the questions-a-day limits are set there too. The typing box is shown to everybody: with the AI OFF (or no key) a typed question is answered from the ready answer that fits it, and the ones nothing fitted are listed on the Hope Ai tab.' } },
  { id: 'hopeai-read', tabs: ['hopeai'],
    sw: { q: 'Nasomaje mazungumzo ya Claudian-PMO?', a: 'Fungua kichupo cha Hope Ai: kila mstari ni mazungumzo ya mtu mmoja kwa siku moja, yenye cheo, timu na idadi ya maswali. Gusa mstari kusoma maswali na majibu yote; chini ya orodha kuna ripoti kwa cheo, timu na siku.' },
    en: { q: 'How do I read what people asked Claudian-PMO?', a: 'Open the Hope Ai tab: each row is one person\'s chat for one day, with role, teams and the number of questions. Tap a row to read every question and answer; under the list are boards by role, team and day.' } },
  /* THE STAFF CHANGES TAB AND ITS APPROVAL AT HOPE ADMIN (the owner, 12 Dec 2026, item 15; handbook Part 263). For the holders of the tab a leader asks from, and of Hope Admin where an approver decides: what a leader can ask (move one staff to another team, or switch them off), that nothing changes until Hope Admin says yes, who reaches whom, and what a yes changes. No figure, no name, not a word of the write-off. */
  { id: 'staff-change-ask', tabs: ['staffchg'],
    sw: { q: 'Naombaje mfanyakazi ahamishwe timu au atolewe kazini?', a: 'Fungua Mabadiliko ya wafanyakazi, gusa jina la mfanyakazi, chagua Hamisha kwenda timu nyingine au Mtoe kazini, andika sababu fupi kisha Tuma. Hakuna kinachobadilika hadi Hope Admin akubali. Maombi yako na majibu yake yako chini ya orodha; ombi linalosubiri unaweza kulirudisha. Meneja anafikia wafanyakazi wa timu zake; GMO wa zone nzima, na anaweza kuomba mtu ahamie zone nyingine.' },
    en: { q: 'How do I ask that a staff be moved to another team or switched off?', a: 'Open Staff changes, tap the staff, choose Move to another team or Switch off, write a short reason and send. Nothing changes until Hope Admin says yes. Your requests and their answers are under the list; a waiting one can be taken back. A manager reaches the staff of their own teams; a GMO the whole zone, and may ask to move one to another zone.' } },
  /* A GMO SWITCHES OFF A FIELD OFFICER WHO LEFT, ON HR STAFF DATA ITSELF (the owner, 22 Dec 2026; handbook Part 274): the one thing a reader of that list may do. For the holders of
     the HR staff tab. No name, no figure, not a word of the write-off. */
  { id: 'staff-gmo-switch-off', tabs: ['advstaff'],
    sw: { q: 'GMO anamtoaje Field Officer aliyeondoka kazini?', a: "Fungua Wafanyakazi (HR), bofya jina la Field Officer wa zone yako aliyeondoka, kisha kitufe chekundu Inactive. Anatoka kwenye orodha za maombi, na hawezi kuingia tena HOPE Calls kwa Staff ID hiyo; historia yake inabaki. Ni Field Officer tu (dereva anahesabiwa hivyo), na wa zone zako tu. Kumrudisha (Active) na marekebisho mengine yote hufanywa na MANAGEMENT au admin." },
    en: { q: 'How does a GMO switch off a Field Officer who has left?', a: "Open HR staff data, tap the name of the Field Officer of your zone who has left, then the red Inactive button. They leave the request lists, and a new sign-in to HOPE Calls with that staff ID is refused; their history is kept. Field Officers only (a driver counts as one), and only of your zones. Bringing someone back (Active) and every other change is done by MANAGEMENT or an admin." } },
  /* WHERE A STAFF ID IS READ (handbook Part 291): managers and field officers are told to check with their GMO, so the GMO is told where the ID is. For the holders of HR staff data. No name, no figure, no ID. */
  { id: 'staff-id-for-sign-in', tabs: ['advstaff'],
    sw: { q: 'Mtu anaambiwa amuulize GMO kuhusu Staff ID: nitaipata wapi?', a: 'Fungua Wafanyakazi (HR) na utafute jina lake: safu ya ID ndiyo Staff ID. Aandike ID hiyo kama ilivyo, akiingia HOPE Calls. Akiwa hayupo kwenye orodha yako (kadi haina zone yako) au ni Inactive, muulize MANAGEMENT au admin; wao ndio wanaorekebisha kadi.' },
    en: { q: 'Someone is told to check with their GMO about a Staff ID: where do I find it?', a: 'Open HR staff data and search their name: the ID column is the Staff ID. They type it as it is when they sign in to HOPE Calls. If they are not on your list (the card has no zone of yours) or are Inactive, ask MANAGEMENT or an admin, who can correct the card.' } },
  /* WHO DRIVES FOR A TEAM (item 9 of the 12 Dec tasking; handbook Part 277). */
  { id: 'team-driver', tabs: ['advstaff'],
    sw: { q: 'Nawezaje kumfanya Field Officer kuwa dereva wa timu?', a: 'Fungua Wafanyakazi (HR), bofya jina la Field Officer, chagua timu, andika namba ya gari, kisha Mfanye dereva. Timu moja ina dereva mmoja: ukimchagua mwingine, wa awali anaondolewa. Cheo chake hakibadiliki: anabaki Field Officer. MANAGEMENT, admin au GMO wa zone ndio wanaochagua.' },
    en: { q: 'How do I make a Field Officer the driver of a team?', a: 'Open HR staff data, tap the Field Officer\'s name, pick the team, type the car\'s plate, then Make driver. A team has one driver: choosing another takes the mark off the old one. The role does not change: they stay a Field Officer. MANAGEMENT, an admin or the zone\'s GMO may choose.' } },
  { id: 'staff-change-approve', tabs: ['hopeadmin'],
    sw: { q: 'Nakubali au kukataa vipi maombi ya mabadiliko kwenye Hope Admin?', a: 'Kadi ya juu ya Hope Admin inaorodhesha maombi yanayosubiri, ya zamani juu. Gusa safu, soma sababu (na alama ya nje ya zone), kisha Kubali au Kataa; ukikataa andika sababu. Kubali kunabadilisha rejista ya HR mara moja: anakuwa Inactive, au timu na zone vinabadilika. Misimbo ya kuingia haiguswi. Admin, au wadhifa ulioandikwa kwenye Settings chini ya Mabadiliko ya wafanyakazi, ndio wanaoamua.' },
    en: { q: 'How do I approve or decline a staff change request at Hope Admin?', a: 'The top card of Hope Admin lists the requests waiting, oldest first. Tap a row, read the reason (and the out-of-zone flag), then Approve or Decline; a decline needs a reason. Approve changes HR\'s register at once: they become Inactive, or the team and zone change. Access codes are not touched. The admin, or a role named in Settings under Staff changes, decides.' } },
  /* THE PERFORMANCE WATCH (the owner, 12 Dec 2026, items 19 and 29; handbook Part 266). For the holder of Hope Admin: where the list is, what it is made of, when somebody is flagged, and that it only recommends. No figure of a person; no number of the owner's is suggested for a bar. */
  { id: 'watch-read', tabs: ['hopeadmin'],
    sw: { q: 'Naonaje viongozi na maafisa wenye pointi chache zaidi?', a: 'Hope Admin, kadi ya Ufuatiliaji wa utendaji: bonyeza kitufe chake. Inaorodhesha GMO, OPM, meneja na maafisa wa shambani kwa wiki zilizoisha (4, au 2 hadi 8 kwenye Settings), mwenye pointi chache kwanza, kwa pointi zile zile za ripoti ya Pointi. Wiki isiyopimwa inaonyesha mstari, si sifuri. Inapendekeza tu: haionyi wala kumtoa mtu kazini.' },
    en: { q: 'How do I see the leaders and officers with the fewest points?', a: 'At Hope Admin, the Performance watch card: press its button. It lists GMOs, OPMs, managers and field officers for the last finished weeks (4, or 2 to 8 in Settings), fewest points first, by the Points report\'s own points. A week that was not measured shows a dash, not nought. It only recommends: it warns and switches off nobody.' } },
  { id: 'watch-flag', tabs: ['hopeadmin'],
    sw: { q: 'Mtu anawekewa alama ya onyo au ya kuachishwa lini?', a: 'Andika kiwango cha pointi kwa wiki cha kila wadhifa kwenye Settings, Ufuatiliaji wa utendaji (ROLE=pointi, tenganisha kwa ;). Mtu anawekewa alama akiwa chini ya kiwango katika kila wiki iliyopimwa, na wiki mbili au zaidi: kiongozi anaonyesha Onyo, afisa Apendekezwa kuachishwa kazi. Bila kiwango hakuna anayewekewa alama. Ni pendekezo tu: mtu ndiye anayeamua.' },
    en: { q: 'When is somebody flagged with a warning or recommended for termination?', a: 'Type each role\'s weekly points bar in Settings, Performance watch (ROLE=points, separated by ;). Somebody is flagged only when under the bar in every week that was measured, and at least two: a leader reads Warning, an officer Recommended: termination. With no bar nobody is flagged. It is a recommendation only: a person decides.' } },
  /* THE PROMOTION RECOMMENDATIONS (the owner, 12 Dec 2026, item 21; handbook Part 267). For the holder of Hope Admin: how to put somebody forward and what the roles asked see, and how to read the average and close a case. For
     everybody: what the item on the portal's bell is and what to do with it. No figure of a person, not a word of the write-off; the scale is the Settings row's, said as it is (2 to 10, 5 if blank). */
  { id: 'promo-open', tabs: ['hopeadmin'],
    sw: { q: 'Nampendekezaje mtu apandishwe cheo?', a: 'Hope Admin, kadi ya Mapendekezo ya kupandishwa cheo: bonyeza kitufe chake, kisha Kesi mpya. Tafuta mtu kwenye rejista ya HR, tia alama wadhifa unaotaka kuulizwa maoni (na wadhifa anaopendekezwa, si lazima), andika maelezo kisha Fungua kesi. Kila mwenye wadhifa huo anaona kipengee kwenye kengele ya tovuti na kutoa kiwango. Mtu mmoja ana kesi moja wazi. Haimpandishi mtu: cheo kinabadilishwa Settings.' },
    en: { q: 'How do I recommend someone for promotion?', a: 'At Hope Admin, the Promotion recommendations card: press its button, then New case. Find the person in HR\'s register, tick the roles whose opinion you want (and, if you like, the role proposed), add a note and Open the case. Everybody who holds a chosen role finds an item on the portal\'s bell and rates. A person has one open case at a time. It promotes nobody: the role is changed on the access code in Settings.' } },
  { id: 'promo-read', tabs: ['hopeadmin'],
    sw: { q: 'Nasomaje wastani wa viwango na kufunga kesi ya kupandishwa cheo?', a: 'Fungua kadi ya Mapendekezo ya kupandishwa cheo, kisha gusa safu ya kesi: unaona kila kiwango na maoni pamoja na jina la aliyetoa, na wastani wa kila wadhifa. Wastani wa kesi ni wastani wa viwango vyote kwenye kipimo cha kesi (Settings, Mapendekezo ya kupandishwa cheo; 2 hadi 10, 5 ukiacha wazi). Hakuna kiwango cha kupita: wewe unaamua. Funga kesi kwa Inapendekezwa, Bado, Hapana au Imeondolewa.' },
    en: { q: 'How do I read the average and close a promotion case?', a: 'Open the Promotion recommendations card and tap a case: you see every rating with the name of who gave it and the comment, each role\'s average and the case\'s average, on the case\'s own scale (Settings, Promotion recommendations; 2 to 10, 5 if blank). There is no bar to pass: you decide. Close the case with Recommended, Not yet, No or Withdrawn.' } },
  { id: 'promo-rate', portal: true,
    sw: { q: 'Nimeulizwa kutoa kiwango kwa mtu anayependekezwa kupandishwa: nifanye nini?', a: 'Gusa kipengee kwenye kengele ya tovuti: unaona jina la mtu, wadhifa wake na maelezo ya aliyefungua. Chagua kiwango kuanzia 1 hadi kipimo cha kesi, andika maoni mafupi, kisha Hifadhi. Unaweza kubadilisha hadi kesi ifungwe. Ni maoni yako tu: hakuna anayepandishwa wala malipo, pointi au ruhusa kubadilika, na wengine wanaoulizwa hawaoni kiwango chako. Hutaulizwa kuhusu wewe mwenyewe.' },
    en: { q: 'I have a promotion recommendation on my bell: what do I do?', a: 'Tap the item on the portal\'s bell: you see the person\'s name, role and why they were put forward. Pick a rating from 1 up to the case\'s scale, add a short comment and Save. You can change it until the case is closed. It is only your opinion: nobody is promoted, no pay, points or access change, and the others who are asked do not see your rating. You are never asked about yourself.' } },
  /* THE TOP 50 FIELD OFFICERS (the owner, 26 Dec 2026; handbook Part 327). For the holder of Hope Admin: what the list is ranked by and what its Team and Zone - GMO columns show. No figure of a person. */
  { id: 'top-fifty-read', tabs: ['hopeadmin'],
    sw: { q: 'Safu za Team na Zone - GMO kwenye Top 50 zinaonyesha nini?', a: 'Hope Admin, Top 50 Maafisa wa Shambani: watu 50 wenye Reach kubwa zaidi wiki hiyo (namba za portfolio walizoongea nazo, kila moja mara moja kwa siku). Team ni timu ya mtu; kwa kiongozi ni cheo chake. Zone - GMO ni zone na GMO wa timu za mtu: HQ kwa msimbo wa timu zote ambao hautajwi na timu yoyote, dashi pasipojulikana. Mishale hubadilisha wiki; Excel na CSV zina safu zile zile.' },
    en: { q: 'What do the Team and Zone - GMO columns of the Top 50 show?', a: 'Hope Admin, Top 50 Field Officers: the 50 people with the most Reach in the week (portfolio numbers spoken to, each once a day). Team is the person\'s team; for a leader it is their role. Zone - GMO is the zone and the GMO of the person\'s teams: HQ for a code over every team that no team names, a dash when it is not known. The arrows change the week; Excel and CSV carry the same columns.' } },
  /* THE TOP 50'S ROLE SORTER (the owner, 26 Dec 2026; handbook Part 330). For the holder of Hope Admin: what the Role dropdown after the card's title does. No figure of a person. */
  { id: 'top-fifty-role', tabs: ['hopeadmin'],
    sw: { q: 'Sorter ya Cheo kwenye Top 50 inafanya nini?', a: 'Hope Admin, Top 50 Maafisa wa Shambani: kisanduku cha Cheo / Role kiko mara baada ya kichwa. "Vyeo vyote" ni orodha ya kawaida. Chagua cheo kuona 50 bora wa cheo hicho tu, wakipangwa wao kwa wao kuanzia namba 1. Simu ya msimbo wa timu huhesabiwa FIELD OFFICER. Mishale ya wiki hubaki na cheo hicho, Excel na CSV hufuata, na ukifungua tab upya hurudi vyeo vyote.' },
    en: { q: 'What does the Role dropdown beside the Top 50 title do?', a: 'Hope Admin, Top 50 Field Officers: the Cheo / Role dropdown stands right after the title. "All roles" is the usual list. Choose a role to see the top 50 of that role only, ranked among themselves from number 1. A phone on a team\'s code counts as FIELD OFFICER. The week arrows keep the role, Excel and CSV follow it, and opening the tab again goes back to all roles.' } },
  /* THE IMPREST RECORD (the owner, 12 Dec 2026, item 16; handbook Part 264). For the requester: what the average above the request form is, where it comes from (the five optional quick ticks at retirement and the admin's check), and that funding may be reduced. For the approver: what the record beside a request is, that it is advice only, and the one number in Settings. No figure of a person, not a word of the write-off. */
  { id: 'imprest-record-mine', tabs: ['impreq'],
    sw: { q: 'Rekodi ya imprest ni nini?', a: 'Ni wastani wa safari zako 5 za mwisho za imprest zilizopimwa, unaoonekana juu ya fomu ya Omba imprest. Safari hupimwa kwa visanduku vitano vya hiari vya tathmini ya haraka unavyotia alama kwenye retirement, na kwa ukaguzi wa admin (Imekaguliwa 100, Imealamishwa 0, ambayo haijakaguliwa haihesabiwi). Wastani ukiwa mdogo, ufadhili wa ombi lako lijalo unaweza kupunguzwa; mfumo wenyewe haupunguzi wala hauzuii chochote.' },
    en: { q: 'What is the imprest record?', a: 'It is the average of your last 5 scored imprest trips, shown above the request form. A trip is scored from the five optional quick self-assessment boxes you tick at retirement and from the admin\'s check (Checked 100, Flagged 0, not yet checked is left out). If the average is low, funding on your next request may be reduced; the system itself never reduces or refuses anything.' } },
  { id: 'imprest-record-approver', tabs: ['impappr'],
    sw: { q: 'Rekodi ya mwombaji kwenye idhini ya imprest inanisaidiaje kuamua?', a: 'Kwenye Idhini ya imprest, droo ya ombi inaonyesha rekodi ya mwombaji: wastani wa safari zake 5 za mwisho zilizopimwa, kila safari na tathmini yake na ukaguzi wa admin. Ni ushauri tu. Admin akiandika mstari wa chini wa wastani (%) kwenye Settings, kikundi cha Rekodi ya imprest, wastani ulio chini yake unaongeza mstari wa fikiria kuidhinisha kidogo; ukiwa tupu, ukweli tu unaonekana. Uamuzi ni wako.' },
    en: { q: 'How does the requester\'s record on Imprest approval help me decide?', a: 'On Imprest approval the request\'s drawer shows the requester\'s record: the average of their last 5 scored trips, each trip with its own ticks and the admin\'s check. It is advice only. If the admin typed a lowest average (%) in Settings, group Imprest record, an average under it adds the line consider approving less; left blank, only the facts show. The decision is yours.' } },
  /* THE RECOMMENDATIONS TAB (the owner, 12 Dec 2026, item 17; handbook Part 265). For the holders of the tab (and, for the count on the Points report, of that tab): how a weakness is logged (a person from HR's registry, a team or a zone; boxes and a comment; one press is one entry; taking back one's own), and what the Training needs card counts and what the Points report shows of it (a count only: no points, no pay). No figure of a person, not a word of the write-off. */
  { id: 'recomm-log', tabs: ['recomm'],
    sw: { q: 'Naandikaje pendekezo la udhaifu wa mtu, timu au zone?', a: 'Fungua Mapendekezo, bonyeza Pendekezo jipya, chagua mtu kutoka rejista ya HR (au timu, au zone), weka alama kwenye udhaifu ulioonekana, andika maoni mafupi kisha Hifadhi. Kubonyeza mara mbili ni pendekezo moja. Pendekezo ulilolandika unaweza kulirudisha. Ni kumbukumbu tu: haibadilishi pointi wala malipo.' },
    en: { q: 'How do I log a weakness for a person, a team or a zone?', a: 'Open Recommendations, press New recommendation, pick a person from HR\'s registry (or a team, or a zone), tick the weaknesses seen, add a short comment and Save. A double press is one entry, and you can take back your own. It is a record only: it changes no points and no pay.' } },
  /* THE WEEKLY BONUS (the owner, 24 Dec 2026; handbook Part 322). For the holders of either of the two reports: the one list both bonuses are paid from, its weeks and its Excel. No figure of a person, not a word of the write-off. */
  { id: 'weekly-bonus', tabs: ['accomrep', 'pointsrep'],
    sw: { q: 'Nalipaje bonasi za wiki (malazi na pointi)?', a: 'Fedha / Finance, Bonasi za wiki: Malazi, Pointi na Wanaostahili; kila wiki ina ripoti yake (mishale). Wanaostahili ni waliopata tu, na malazi, pointi na jumla. Wiki ikiisha, gusa jina kisha Weka "imelipwa" kulipa vyote viwili. Ripoti ya bonasi za wiki (Excel) inapakua waliopata tu. Kichupo cha ripoti yoyote kati ya hizi mbili kinafungua vyote vitatu.' },
    en: { q: 'How do I pay the weekly bonus (accommodation and points)?', a: 'Fedha / Finance, Weekly bonus: Accommodation, Points and Earners; each week has its own report (the arrows). Earners lists only those who earned, with accommodation, points and the total. Once the week is over, tap a name and Mark as paid to pay both. The Weekly bonus report (Excel) downloads the earners only. A tick on either report opens all three.' } },
  /* THE SUPERVISING VIEW OF THE ACCOMMODATION TAB, AND A WEEK THE LEADERSHIP PAPERWORK WITHHOLDS (the owner, 26 Dec 2026; handbook Part 331). The first is for the holders of either weekly
     report (the people the view is drawn for); the second for a leader too, who now reads the reason on their own card. No figure of a person, not a word of the write-off. */
  { id: 'accom-supervise', tabs: ['accomrep', 'pointsrep'],
    sw: { q: 'Nasimamiaje malazi ya viongozi wote kwenye tab ya Malazi?', a: 'Kama hujaandikishwa na una Ripoti ya malazi au ya pointi (admin siku zote), tab ya Malazi / Accommodation inakuonyesha kila kiongozi aliyeandikishwa: wiki iliyopita kamili kwa takwimu zile zile za orodha ya Fedha, kiwango cha kila wadhifa, na ukigusa safu unaona kadi ile ile anayoiona kiongozi huyo. Wiki nyingine, kulipa na kuweka viwango ni kwenye Ripoti ya malazi.' },
    en: { q: 'How do I see every leader\'s accommodation on the Accommodation tab?', a: 'If you are not enrolled and hold the Accommodation or Points report (the admin always), the Malazi / Accommodation tab shows you every enrolled leader: the last full week by the same figures as Finance\'s list, each role\'s benchmark, and a tap on a row opens the very card that leader reads. Other weeks, paying and setting the benchmarks are on the Accommodation report.' } },
  { id: 'accom-withheld', tabs: ['accom', 'accomrep', 'pointsrep'],
    sw: { q: 'Kwa nini malazi yangu hayatolewi ingawa takwimu zimefikia?', a: 'Kadi ya Malazi ikisema malazi hayatolewi, tatizo si takwimu: hati ya uteuzi na uthibitisho wa mafunzo havijakamilika vyote kwenye Hope Admin, na neema ya Jumatatu mbili imeisha. Wiki husomeka Haijafikiwa hata mauzo, makusanyo na marejesho yakifikia. Admin pekee ndiye huviweka, kwa hiyo mwombe Admin. Vikikamilika vyote viwili, wiki huhukumiwa kwa takwimu zake.' },
    en: { q: 'Why is my accommodation withheld when my figures pass?', a: 'When the Accommodation card says accommodation is withheld, the figures are not the reason: the appointment letter and the training confirmation are not both in on Hope Admin, and the two-Monday grace has ended. The week reads Not met even if sales, collection and recovery pass. Only the Admin files them, so ask the Admin. Once both are in, the week is judged on its figures.' } },
  /* CHOSEN DATES ON MONTH COMMISSION (the owner, 24 Dec 2026; handbook Part 323). For the holders of My Commission. No figure of a person. */
  { id: 'commission-dates', tabs: ['commission'],
    sw: { q: 'Naweza kuona kamisheni ya tarehe nilizochagua?', a: 'Ndiyo. Kwenye Kamisheni gusa alama inayowaka: Kamisheni ya Mwezi ina visanduku vya Kuanzia na Hadi. Chagua tarehe; majedwali yanajumlisha siku hizo tu, kwa kanuni zile zile. Wiki iliyokatwa na tarehe inahesabu siku zake za ndani tu. Gusa Mwezi mzima kurudi. Kikomo ni siku 62. Kila jedwali linapakuliwa na tarehe zake.' },
    en: { q: 'Can I see commission for dates I choose?', a: 'Yes. On Commission tap the blinking dot: Month Commission has From and To boxes. Choose the dates and the tables add up those days only, by the same rules. A week cut by a date counts only its days inside. Press Whole month to go back. The longest window is 62 days. Each table downloads with its dates.' } },
  { id: 'recomm-needs', tabs: ['recomm', 'pointsrep'],
    sw: { q: 'Mahitaji ya mafunzo kwenye Mapendekezo yanahesabiwaje?', a: 'Kadi ya Mahitaji ya mafunzo juu ya orodha inahesabu, kwa kila udhaifu, watu, timu na zone tofauti zilizotajwa ndani ya siku 90; kila mmoja anahesabiwa mara moja kwa udhaifu, hata akitajwa mara nyingi. Yaliyorudishwa hayahesabiwi. Ripoti ya pointi inaonyesha idadi tu ya udhaifu wa wiki: haibadilishi pointi.' },
    en: { q: 'How are the training needs on Recommendations counted?', a: 'The Training needs card above the list counts, for each weakness, the different people, teams and zones named in the last 90 days; each counts once per weakness however often it is named. Entries taken back do not count. The Points report shows only a count of the week\'s weaknesses beside a name; it changes no points.' } },
  /* THE VISIT CHECK (the owner, 12 Dec 2026, item 24; handbook Part 275). For whoever checks visits, takes their photos (imprest request) or reads the points: what a visit is, who checks
     it, what counts and the extra for a customer who then pays (only if the admin set that weight). No figure of a person, not a word of the write-off. */
  { id: 'visit-check', tabs: ['visitchk', 'impreq', 'pointsrep'],
    sw: { q: 'Picha za ziara ya ufuatiliaji zinahesabiwaje kwenye pointi?', a: 'Picha za mteja mmoja katika safari moja ya imprest ni ziara moja. Mwenye kichupo cha Ukaguzi wa ziara (chini ya Management, au kwenye kadi ya imprest) anaihakiki au kuikataa, ila si ziara yake mwenyewe. Kuanzia wiki ya ukaguzi wa kwanza, ziara iliyohakikiwa tu ndiyo inahesabiwa kwenye pointi; mpaka ikaguliwe inasoma Inasubiri. Mteja akilipa baada ya ziara unaweza kupata pointi za ziada, ikiwa admin ameweka uzito huo.' },
    en: { q: 'How do follow-up visit photos count for points?', a: 'The photos of one customer on one imprest trip are one visit. Whoever holds the Visit check tab (under Management, or on the imprest card) verifies or rejects it, never their own visit. From the week of the first check only a verified visit counts for points; until it is checked it reads Waiting. If the customer pays after the visit there can be extra points, if the admin set that weight.' } },
  /* THE BUNDLE REPORT (the owner, 21 Dec 2026, item 22; handbook Part 268; split in two on 22 Dec 2026, Part 271). For the people who ask for minutes or MB on Advance request and the accountants who serve them (Bundle requests, a service of Fedha / Finance): how a request is sent, why an MB request can be refused by the system, how a request is served, refused or opened again, and the two Settings lines. The people who read the usage (the tab Bundle Reports) have an answer of their own below. */
  { id: 'bundle-ask', tabs: ['advreq'],
    sw: { q: 'Naombaje dakika au MB?', a: 'Fungua Omba advance; chini ya fomu kuna kadi ya Omba dakika au MB. Chagua dakika, MB au zote mbili (hauandiki kiasi), andika maelezo ukitaka, kisha bonyeza Tuma ombi. Dakika na MB ni maombi mawili kwa wahasibu, na unaweza kuwa na ombi moja wazi kwa kila aina. Hali na sababu ya kukataliwa zinaonekana kwenye kadi hiyo.' },
    en: { q: 'How do I ask for minutes or MB?', a: 'Open Advance request; under the form there is a card, Ask for minutes or MB. Choose minutes, MB or both (you type no amount), add a note if you like, then press Send request. Minutes and MB are two requests to the accountants, and you can have one open request of each kind. The status and any reason for a refusal show on that card.' } },
  { id: 'bundle-refused', tabs: ['advreq'],
    sw: { q: 'Kwa nini ombi langu la MB limekataliwa?', a: 'Sababu, kama ipo, inaonekana chini ya ombi kwenye kadi ya Omba dakika au MB. Kwa maelezo zaidi waulize wahasibu: wanaweza kulifungua tena.' },
    en: { q: 'Why was my MB request refused?', a: 'The reason, if there is one, shows under the request on the Ask for minutes or MB card. For more, ask the accountants: they can open it again.' } },
  /* HOW A PERSON ALLOWS AUTO UPDATES (the owner, 23 Dec 2026, handbook Part 300: staff are asked only that). */
  { id: 'bundle-usage-access', tabs: ['advreq'],
    sw: { q: 'Nawezaje kuruhusu auto updates kwenye HOPE Calls?', a: 'Kwenye kadi ya Omba dakika au MB, bonyeza Ruhusu auto updates. Washa HOPE LOAN kwenye skrini inayofunguka, rudi na bonyeza Nimeruhusu. Simu ikisema App was denied access: Settings, Apps, HOPE LOAN, nukta tatu juu, Allow restricted settings, kisha jaribu tena. Kadi ikisema usasishe programu, isasishe kwanza. Huoni kitufe? Huna cha kufanya.' },
    en: { q: 'How do I allow auto updates in HOPE Calls?', a: 'On the Ask for minutes or MB card, press Allow auto updates. Switch HOPE LOAN on in the screen that opens, go back and press I have allowed. If the phone says App was denied access: Settings, Apps, HOPE LOAN, the three dots at the top, Allow restricted settings, then try again. If the card asks you to update the app, do that first. No button: nothing to do.' } },
  /* THE NOTICE ON THE PHONE'S FIRST SCREEN (handbook Part 316): the person is asked only to allow auto updates (the owner, 23 Dec 2026). */
  { id: 'calls-auto-updates', call: 'any',
    sw: { q: 'HOPE Calls inaniambia niruhusu auto updates: nafanyaje?', a: 'Bonyeza Ruhusu / Allow kwenye tangazo, washa HOPE LOAN kwenye skrini inayofunguka, kisha rudi: tangazo litaondoka lenyewe. Simu ikisema App was denied access: Mipangilio, Apps, HOPE LOAN, nukta tatu juu, Allow restricted settings, kisha bonyeza Ruhusu tena. Kama huoni tangazo hilo, huna cha kufanya.' },
    en: { q: 'HOPE Calls asks me to allow auto updates: what do I do?', a: 'Press Ruhusu / Allow on the notice, switch HOPE LOAN on in the screen that opens, then go back: the notice goes by itself. If the phone says App was denied access: open the phone\'s settings, Apps, HOPE LOAN, the three dots at the top, Allow restricted settings, then press Allow again. If you see no notice, there is nothing to do.' } },
  { id: 'bundle-serve', tabs: ['bundle'],
    sw: { q: 'Nahudumiaje au kukataaje maombi ya vifurushi?', a: 'Fungua Fedha / Finance, Maombi ya vifurushi, chagua chujio na ugonge safu ya mtu: unaona dakika (na sehemu ya portfolio) na data za siku 7 zilizopita, dakika za leo, na programu zilizotumia data nyingi mwezi huu. Bonyeza Weka alama ya imehudumiwa, au andika sababu kisha Kataa ombi; mtu anaona sababu. Ombi lililokataliwa, hata na mfumo, unaweza Kulifungua tena.' },
    en: { q: 'How do I serve or refuse a bundle request?', a: 'Open Fedha / Finance, Bundle requests, choose a filter (Not served, Served, Refused or All) and tap a person\'s row: you see the last 7 days of talk minutes (with the portfolio share) and data, today\'s minutes and the month\'s top data apps. Press Tick as served, or write a reason and press Refuse the request; the person sees it. A refused request, even by the system, can be opened again.' } },
  /* THE BUNDLE REPORTS TAB (the owner, 22 Dec 2026; handbook Part 271): the usage alone, in two parts, for whoever may open Call Reports (it rides on that tab). */
  { id: 'bundle-usage', tabs: ['calls'],
    sw: { q: 'Naona wapi dakika za maongezi na data ya simu za wafanyakazi?', a: 'Fungua Ripoti za vifurushi: Dakika za maongezi na Data ya simu (MB). Dakika: kila mtu wa timu zako leo na wiki hii, za portfolio na majaribio. Data: usomaji wa mwezi huu wa kila simu, hutumwa kila siku ikiwa auto updates imeruhusiwa, au pamoja na ombi. Mtu mmoja safu moja (gonga kuona programu); simu ambazo hazijatuma zimeorodheshwa chini na sababu. Seli tupu haijulikani. Maombi yako chini ya Fedha / Finance.' },
    en: { q: 'Where do I see the talk minutes and mobile data of staff?', a: 'Open Bundle Reports: Talk minutes and Mobile data (MB). Talk minutes shows each person of your teams today and this week, the portfolio part and the dials. Mobile data is each phone\'s month so far (daily where auto updates are allowed, or with a request), one row a person, tap for apps; phones that have not sent are listed under it, with why. A blank cell means not known. The requests are under Fedha / Finance.' } },
  { id: 'bundle-settings', tabs: ['settings'],
    sw: { q: 'Nabadilishaje orodha ya programu zinazokataza ombi la MB?', a: 'Kwenye Settings, kikundi cha Vifurushi / Bundle Report, mstari wa kwanza ni orodha ya programu, ukitenganisha kwa mkato. Tupu ni Instagram, Telegram, Facebook na TikTok; kistari (-) kinazima sheria. Mstari wa pili ni MB za chini: programu ya orodha iliyotumia chache kuliko hizo haikatazi ombi. Tupu ni bila kiwango cha chini.' },
    en: { q: 'How do I change the list of apps that refuse an MB request?', a: 'In Settings, group Vifurushi / Bundle Report, the first line is the list of apps, separated by commas. Blank means Instagram, Telegram, Facebook and TikTok; a dash (-) switches the rule off. The second line is a minimum of MB: a listed app that used less does not refuse the request. Blank means no minimum.' } },
  { id: 'upload-several-files', tabs: ['upload'],
    sw: { q: 'Naweza kupakia faili zaidi ya moja la wadaiwa kwa pamoja?', a: 'Ndiyo, kwa Wadaiwa Initial na Current (mfumo wa mikopo unatoa hadi safu 10,000 kwa faili): chagua faili zote pamoja, au moja baada ya jingine: bonyeza kisanduku cha faili tena kuongeza linalofuata (kwenye app unachagua moja moja). Faili zinaorodheshwa na kutumwa kama upload MOJA. Safu zilezile, na hakuna mteja (REF#) kwenye faili mbili, la sivyo hakitumwi kitu. Bonyeza Upload mara moja, baada ya kuongeza zote.' },
    en: { q: 'Can I upload more than one defaulters file at once?', a: 'Yes, for Defaulters Initial and Current (the loan system gives at most 10,000 rows a file): choose the parts together, or one after another: press the file box again to add the next (in the app the picker gives one file at a time). The files are listed and go as ONE upload. Same columns, and no customer (REF#) in two files, or nothing is sent. Press Upload once, after all are added.' } },
];

/** The catalogue as every reader sees it: each entry with its `keys` (claudian-faq-keys.js: the words a person types to ask for it; data for the matcher, never shown). */
export const FAQ = ENTRIES.map(e => ({ ...e, keys: FAQ_KEYS[e.id] || [] }));

const langOf = l => (String(l || '').toLowerCase().startsWith('en') ? 'en' : 'sw');

/** Whether a person may be offered an entry. A portal person holds `tabs` (the admin holds every one: the portal gives an ADMIN every tab, and
    a view-only code the whole portal); the phone app has no tabs, only `call` entries, and `leader` ones for a leader. */
export function faqAllowed(entry, subject) {
  if (entry.any) return true;
  if (!subject) return false;
  if (entry.portal) return subject.source !== 'call';
  if (subject.source === 'call') {
    if (!entry.call) return false;
    return entry.call === 'any' || (entry.call === 'leader' && !!subject.leader);
  }
  if (entry.call) return false;
  if (!entry.tabs) return false;
  if (subject.allTabs) return true;
  const have = new Set((subject.tabs || []).map(String));
  return entry.tabs.some(t => have.has(t));
}

/** The choices for a person: [{ id, q }] in their language. */
export function faqChoices(subject, lang) {
  const l = langOf(lang);
  return FAQ.filter(e => faqAllowed(e, subject)).map(e => ({ id: e.id, q: e[l].q }));
}

/** The same two names as a phrase in each language, for a ready answer: "PMO Data (Asha) or the Admin (John)"; a name that is not typed is simply left out of the phrase. */
export function contactsPhrase(c) {
  const p = c && c.pmoData ? ' (' + c.pmoData + ')' : '', a = c && c.admin ? ' (' + c.admin + ')' : '';
  return { en: 'PMO Data' + p + ' or the Admin' + a, sw: 'PMO Data' + p + ' au Admin' + a };
}

/** Fills the placeholders of an answer from the settings' figures; a placeholder with no figure is left as it is. */
export function fill(text, vars) {
  return String(text).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null && vars[k] !== '' ? String(vars[k]) : m));
}

/** The words of a ready question (for a choice, or a note): null when there is no such entry. It is the question, never the answer: it carries nothing a person must not read. */
export function faqLabel(id, lang) {
  const e = FAQ.find(x => x.id === id);
  return e ? e[langOf(lang)].q : null;
}

/** One answer, or null when the entry does not exist or the person may not be offered it (a question id cannot be used to read another screen's text). */
export function faqAnswer(id, subject, lang, vars) {
  const e = FAQ.find(x => x.id === id);
  if (!e || !faqAllowed(e, subject)) return null;
  const l = langOf(lang);
  return { id: e.id, q: e[l].q, a: fill(e[l].a, vars) };
}

