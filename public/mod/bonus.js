/* bonus -- a screen of HOPE PMO's portal, split out of public/app.html and fetched the first
   time one of the Weekly bonus tabs opens (see modLoad_ in app.html). Plain script, no build
   step: every function here is a global exactly as it was inside app.html, and it may use any
   helper the core page defines. Bump `var BUILD` in app.html whenever this file changes -- the
   loader fetches it as /mod/bonus.js?v=BUILD. */

/* =====================================================================================
   THE WEEKLY BONUS (handbook Part 322). The owner, 24 Dec 2026:
     "First of all each week must have its own report" ... "Finance manager should depend on one report to pay off both accomodation and points so we have to combine that nav and grant it to all access codes that were
      granted any - inside it there is both two reports but eporting the final payments report" ... "at both views there is still the export weekly bonus report (that combines both and provides of earners only)"
     ... "set a table which is amounts earning by role"
   One service of Finance (grp_bonus) with three screens: the accommodation report (accom.js), the points report (points.js) and the earners (here). This file holds what the three share -- the week bar, the Excel of
   the earners, the table of what each role can earn, the words for a source that was not read -- and the earners' list. accom.js and points.js load it before they draw.
   Server side: api/_lib/portal-core.js's bonusReport, which lays the two reports' own rows side by side; nothing about who earns is worked out here. ES5: the Android app's older web views read it.
   ===================================================================================== */

var BN_LEVELS_ = ['BRONZE', 'SILVER', 'GOLD', 'TITANIUM', 'PREMIUM'];
/* The reason a server refusal gives. The server writes it in both languages, so it is cut to the one shown BEFORE it goes into a sentence of the page's own: put in uncut, the words
   before it ("NOT saved: ") are taken for the first blank of a message that begins with one ("{1} lazima iwe nambari ...") and are lost in English. */
function bonusErr_(e){ var x = String((e && e.message) || e); return typeof window !== 'undefined' && window.LX && LX.cut ? LX.cut(x, S.lang === 'sw' ? 'sw' : 'en') : x; }

/* =====================================================================================
   THE THREE LISTS SPEAK ONE LANGUAGE AT A TIME, AND EACH HAS A ROLE SORTER (handbook Part 338). The owner, 28 Dec 2026:
     "Role sorter on Orodha / List at ripoti ya pointing please" ... "At bonus earners too.. the lists are confusing me" ...
     "Have the headers in English only and I fact build the Sw and English tables so someone who needs sw the top switch should work. And that's how simple
      I'll be determining which vocabs to change" ... "The language issue is a whole system issue.. so going foward we really have a two language standard
      that's not mixed but my loan vocabs in English shouldn't change"
   THE WORDS. A list's words (its headers, the words in its cells, the line under it, its sorter) are written in English where they are used, through the core's
   t('...'); the table below is the Swahili of each, taken word for word from the two-language label it replaces (a label whose English half lacked the unit its
   Swahili half carried says "(TZS)" now, so neither language loses what the label said). THE OWNER'S LOAN WORDS (Sales, Collection, Recovery) ARE THE SAME IN BOTH
   LANGUAGES: test/language-standard.test.mjs holds that no table ever gives one another word. The core opens in English; the top switch gives Swahili and draws the
   screen again. An older core page still open (no words_) shows the English and is replaced at its next quiet moment.
   SINCE HANDBOOK PART 340 EVERYTHING THESE THREE FILES WRITE IS IN ONE LANGUAGE: the week bar, the counters, the notes, the folds, the cards a row opens, the
   admin's cards, the messages and the questions a button asks. A text that carries a figure is ONE phrase with the figure's place marked ({n}), so that neither
   language is cut around it. Where one English phrase stood beside two Swahili ones on two screens, one Swahili is kept (the handbook lists them). The four
   notes the server writes onto these screens (a table that is not installed, a week as it was saved, a week that could not be worked out, a week that has not
   begun) are said HERE too, from the fact the server sends beside each (bonusWeekNote_ and its two neighbours below). What still arrives in two languages is
   the reason the server gives when it REFUSES a save, and the menu's own names: the next steps of the same order.
   ===================================================================================== */
if (typeof words_ === 'function') words_({
  'Role': 'Wadhifa', 'Name': 'Jina', 'Teams': 'Timu', 'Place': 'Timu', 'Status': 'Hali', 'Total': 'Jumla', 'Paid': 'Imelipwa', 'Yes': 'Ndiyo', 'No': 'Hapana', 'Partly': 'Sehemu',
  'Not yet': 'Bado',
  'Sales': 'Sales', 'Collection': 'Collection', 'Recovery': 'Recovery', 'Sales %': 'Sales %', 'Collection %': 'Collection %', 'Recovery %': 'Recovery %',
  'Accommodation bonus (TZS)': 'Malazi TZS', 'Points from calls': 'Pointi za simu', 'Points from everything else': 'Pointi nyingine',
  'Points bonus (TZS)': 'Bonasi ya pointi TZS', 'PREMIUM word': 'Neno la PREMIUM', 'Total bonus (TZS)': 'Jumla ya bonasi TZS',
  'All roles': 'Nyadhifa zote', '(role not known)': '(wadhifa haujulikani)',
  'Week {a} \u2192 {b}': 'Wiki {a} \u2192 {b}', '{n} earners': '{n} waliopata',
  'tap a row for the details and to mark it paid': 'gusa safu kuona maelezo na kuweka "imelipwa"',
  /* the week bar of the three screens */
  'Week starting Monday': 'Wiki (Jumatatu)', 'previous week': 'Wiki iliyopita', 'next week': 'Wiki ijayo', 'Not begun': 'Wiki bado haijaanza',
  'This week: not over yet': 'Wiki hii: bado haijaisha', 'Last full week': 'Wiki iliyopita kamili', 'An earlier week': 'Wiki ya zamani',
  'Back to the last full week': 'Rudi wiki iliyopita kamili', 'Weekly bonus report (Excel)': 'Ripoti ya bonasi za wiki (Excel)',
  /* words more than one of the three screens says */
  'week of {a}': 'wiki ya {a}', 'so far': 'hadi sasa', 'Accommodation': 'Malazi', 'Calls': 'Simu', 'Performance': 'Utendaji', 'Tasks': 'Kazi', 'Follow-up': 'Ufuatiliaji',
  'People': 'Watu', 'paid': 'imelipwa', 'Mark as paid': 'Weka "imelipwa"', 'Take back "paid"': 'Batilisha "imelipwa"', 'Marked paid.': 'Imewekwa imelipwa.',
  'Taken back.': 'Imebatilishwa.', 'NOT saved: {e}': 'Haikuhifadhiwa: {e}', 'Saved: {w}.': 'Imehifadhiwa: {w}.', 'Save': 'Hifadhi', 'admin only': 'admin pekee',
  'Marked paid': 'Wamewekwa imelipwa', 'Enrolled': 'Wameandikishwa', 'Met the benchmark': 'Wamefikia kiwango',
  'The week is not over: it cannot be marked paid yet.': 'Wiki bado haijaisha: haiwezi kuwekwa "imelipwa".',
  /* what the week was made of */
  'Calls: kept ({n} officers).': 'Simu: zimehifadhiwa ({n} maafisa).',
  'Calls: read live from the call log, which holds this week until {d}.': 'Simu: zinasomwa moja kwa moja kwenye kumbukumbu ya simu; kumbukumbu inazishikilia hadi {d}.',
  'Calls: the call board did not answer, so the call points were not measured.': 'Simu: ubao wa simu haukujibu, kwa hiyo pointi za simu hazikupimwa.',
  'Calls: the call board has no portfolio figures (RUN-ME-092 is not run), so the call points were not measured.': 'Simu: ubao wa simu hauna takwimu za portfolio (RUN-ME-092 haijaendeshwa), kwa hiyo pointi za simu hazikupimwa.',
  'Calls: this week\'s calls were deleted from the call log and were never kept; they are gone.': 'Simu: za wiki hii zimeshafutwa kwenye kumbukumbu ya simu na hazikuhifadhiwa; hazipo.',
  'The table of kept calls is not there ({f}): nothing can be kept.': 'Jedwali la simu zilizohifadhiwa halipo ({f}): hakuna kinachohifadhiwa.',
  '{s}: the source is missing, its points were not measured.': '{s}: chanzo hakipo, pointi zake hazikupimwa.',
  '{s}: the source is unreadable, its points were not measured.': '{s}: chanzo hakikusomeka, pointi zake hazikupimwa.',
  'Follow-up: photos count without being verified until {f} is run.': 'Ufuatiliaji: picha zinahesabiwa bila kuhakikiwa hadi {f} iendeshwe.',
  'Follow-up: photos count without being verified until the first visit is checked on the Visit check tab.': 'Ufuatiliaji: picha zinahesabiwa bila kuhakikiwa mpaka ziara ya kwanza ihakikiwe kwenye kichupo cha Ukaguzi wa ziara.',
  'Follow-up: this week is from before checking began (week of {a}), so photos count without being verified.': 'Ufuatiliaji: wiki hii ni ya kabla ya ukaguzi kuanza (wiki ya {a}), kwa hiyo picha zinahesabiwa bila kuhakikiwa.',
  'Follow-up: the payments of that week are no longer kept, so the extra for a customer who paid was not worked out.': 'Ufuatiliaji: malipo ya wiki hiyo hayapo tena, kwa hiyo nyongeza ya aliyelipa haikuhesabiwa.',
  'Follow-up: the payments could not be read just now, so the extra for a customer who paid was not worked out.': 'Ufuatiliaji: malipo hayakusomeka sasa, kwa hiyo nyongeza ya aliyelipa haikuhesabiwa.',
  /* the notes the server also writes (portal-core.js: ACCOM_PAYOUTS_NOTE, ACCOM_SAVED_NOTE, ACCOM_WEEK_NOTE, POINTS_NOTE): each is the server's own sentence, half for half */
  'Whether a payout was marked paid is not recorded yet: the table is not in the database ({f}). The benchmark and the week itself still read correctly.': 'Hali ya "imelipwa" bado hairekodiwi: jedwali halijawekwa kwenye hifadhidata ({f}). Kiwango na uhai wa wiki bado vinaonekana sahihi.',
  'An older week: the percentages are the ones saved at the time, and may not cover the whole week.': 'Wiki ya zamani: asilimia ni zile zilizohifadhiwa wakati huo, na huenda hazikuhifadhi wiki nzima.',
  'Last week\'s figures could not be worked out in full just now, so some percentages are left blank; open it again in a minute.': 'Takwimu za wiki nzima iliyopita hazikuweza kukamilishwa sasa hivi, kwa hiyo baadhi ya asilimia zimeachwa wazi; fungua tena baada ya dakika moja.',
  'The points tables are not in the database yet ({f}): the points are worked out live, but nothing is kept and nothing can be marked paid.': 'Majedwali ya pointi bado hayapo ({f}): pointi zinahesabiwa moja kwa moja lakini hakuna kinachohifadhiwa wala kuwekwa "imelipwa".',
  /* what each role can earn */
  'half': 'nusu', 'own ladder': 'ngazi yake', 'Most in a week': 'Juu kabisa kwa wiki', 'What each role can earn': 'Kiasi kwa kila wadhifa', 'TZS a week': 'TZS kwa wiki',
  'TZS. Accommodation needs all three: sales (S), collection (C) and recovery (R).': 'TZS. Malazi yanahitaji sales (S), collection (C) na recovery (R) yote yatimie.',
  'TZS. Accommodation needs every target set for the role: sales (S), early col (E), collection (C) and recovery (R).': 'TZS. Malazi yanahitaji kila kiwango kilichowekwa kwa wadhifa: sales (S), early col (E), collection (C) na recovery (R).',
  'Under each level\'s money are the points it begins at.': 'Chini ya kiasi cha kila ngazi ni pointi inapoanzia.',
  '"half": the office roles of the three PMO units, on the general ladder.': '"nusu": wadhifa wa ofisi za PMO (Early Collection, PMO Collection, Recovery) kwenye ngazi ya wote.',
  /* the earners: the file, the card of a row, the counters */
  'Week: {a} \u2192 {b}.': 'Wiki: {a} \u2192 {b}.', 'Week: {a} \u2192 {b} (not over yet).': 'Wiki: {a} \u2192 {b} (bado haijaisha).',
  'Earners only: accommodation (all three targets met) or a points bonus.': 'Waliopata tu: malazi (malengo yote matatu yametimia) au bonasi ya pointi.',
  'PREMIUM is a word, not an amount: it is not in the totals.': 'PREMIUM ni neno, si kiasi: halimo kwenye jumla.',
  'Preparing the weekly bonus report\u2026': 'Inatayarisha ripoti ya bonasi\u2026', 'Nobody earned a bonus that week.': 'Hakuna aliyepata bonasi wiki hiyo.',
  'Did not load: {e}': 'Haikupatikana: {e}', 'Accommodation: {r}': 'Malazi: {r}', 'Points: {l}': 'Pointi: {l}', 'Points': 'Pointi',
  'Mark as paid (TZS {n})': 'Weka "imelipwa" (TZS {n})', 'Only part was saved: {e}': 'Sehemu tu imehifadhiwa: {e}',
  'That week has not begun yet.': 'Wiki hiyo bado haijaanza.', 'Earners': 'Waliopata bonasi', 'Points bonus': 'Pointi', 'Total to pay': 'Jumla ya kulipa',
  'Still to pay': 'Bado kulipwa', '{n} fully paid': '{n} wameshalipwa',
  'The week is not over: this is so far, nothing can be marked paid yet.': 'Wiki bado haijaisha: hii ni hadi sasa, hakuna cha kuweka "imelipwa".',
  'An earlier week: judged by the benchmarks and ladders set today.': 'Wiki ya zamani: viwango vya malazi na ngazi ni vya leo.',
  /* the Monday lock (handbook Part 352) */
  'Locked {d}': 'Imefungwa {d}', 'Locked by {n}': 'Imefungwa na {n}', 'the system': 'mfumo', 'Locks on Monday at 4 am': 'Itafungwa Jumatatu saa 10 alfajiri',
  'Not locked yet': 'Bado haijafungwa', 'Not locked: run {f}': 'Haijafungwa: endesha {f}', 'Lock again': 'Funga upya', 'Locked again.': 'Imefungwa upya.',
  'Lock last week\'s accommodation again with the figures and benchmarks of now? What was marked paid stays as it is.': 'Funga upya malazi ya wiki iliyopita kwa takwimu na viwango vya sasa? Kilichowekwa "imelipwa" kinabaki kama kilivyo.',
  'Locked on {d}: these are the figures as they stood then.': 'Imefungwa {d}: hizi ni takwimu kama zilivyokuwa wakati huo.',
  /* the points are open (handbook Part 365) */
  'Points are not locked: they follow today\'s levels and weights.': 'Pointi hazijafungwa: zinafuata ngazi na uzito wa leo.',
  'Calls: saved on {d}.': 'Simu: zilihifadhiwa {d}.',
  /* so is accommodation while it is tested (handbook Part 367) */
  'Accommodation is not locked: it follows today\'s benchmarks.': 'Malazi hayajafungwa: yanafuata viwango vya leo.'
});
/** A phrase with its figures put in: bonusT_('{n} earners', { n: 3 }). */
function bonusT_(k, o){ return t(k).replace(/\{(\w+)\}/g, function(m, x){ return o && o[x] != null ? o[x] : m; }); }

/* ---- A NOTE THE SERVER ALSO WRITES, SAID IN THE LANGUAGE SHOWN (handbook Part 340). The server sends the FACT beside its two-language note (the file a missing table needs, which of its
   two notes about a week it is) and the page writes the words from the table above. An answer from before the facts were sent carries the note alone and is drawn as it comes: nothing is
   ever left unsaid. Each of the three answers TEXT ('' when there is nothing to say): whoever draws it escapes it. ---- */
/** The table that records an accommodation payment is not there: `file` is the file that makes it. */
function bonusAccomTableNote_(file, note){
  return file ? bonusT_('Whether a payout was marked paid is not recorded yet: the table is not in the database ({f}). The benchmark and the week itself still read correctly.', { f: file }) : (note || '');
}
/** The points tables are not there. */
function bonusPointsTableNote_(file, note){
  return file ? bonusT_('The points tables are not in the database yet ({f}): the points are worked out live, but nothing is kept and nothing can be marked paid.', { f: file }) : (note || '');
}
/** What the server says of a week's percentages: 'saved' (an older week, as it was saved then) or 'late' (they could not be worked out in full just now). */
function bonusWeekNote_(state, note){
  return state === 'saved' ? t('An older week: the percentages are the ones saved at the time, and may not cover the whole week.')
    : state === 'late' ? t('Last week\'s figures could not be worked out in full just now, so some percentages are left blank; open it again in a minute.')
    : (note || '');
}
/** Why nothing can be marked paid on the earners' screen: the accommodation's table first, as the screen always said it, else the points'. */
function bonusNoTableNote_(d){
  return d.accomNote ? bonusAccomTableNote_(d.accomFile, d.accomNote) : d.pointsNote ? bonusPointsTableNote_(d.file, d.pointsNote) : '';
}

/* ---- THE ROLE SORTER, on the list card's own title line (the core draws S.listHead there, after the title) ----
   One dropdown: "All roles" first, then EXACTLY what the list's Role column says, each with how many rows say it, so the numbers add up to the list and nothing
   is filed by a rule the screen does not show: an earner who carries two roles reads "GMO + MANAGER" in the column and is under that very entry; a row with no
   role is under "(role not known)", last. Choosing narrows the list through the core's own filter (a data-filter box narrows on the row property of its name:
   `rolef`, written on each row here because the filter cannot choose an empty cell), so the count beside the title, the totals row and the Excel, CSV and JPG
   are of the role chosen. The choice goes with the week arrows and is forgotten when the tab is opened again (the core's S.filters); a role chosen that no row
   of the week shown carries stays in the box at nought, so the person sees what is chosen and can go back. The counters above the list stay the whole
   company's. The box is not drawn into the JPG (class nojpg): a picture of a dropdown is not data, and every row says its role. */
var BN_ROLE_NONE_ = '-';
function bonusRoleBox_(rows){
  var n = {}, keys = [], chosen = (S.filters && S.filters.rolef) || '';
  (rows || []).forEach(function(r){
    var k = String(r.role == null ? '' : r.role).trim() || BN_ROLE_NONE_;
    r.rolef = k;
    if (!Object.prototype.hasOwnProperty.call(n, k)) { n[k] = 0; keys.push(k); }
    n[k]++;
  });
  if (chosen && !Object.prototype.hasOwnProperty.call(n, chosen)) { n[chosen] = 0; keys.push(chosen); }
  if (!keys.length) return '';
  keys.sort(function(a, b){ return (a === BN_ROLE_NONE_) - (b === BN_ROLE_NONE_) || (a < b ? -1 : a > b ? 1 : 0); });
  return '<span class="nojpg" style="display:inline-flex;align-items:center;gap:6px;font-weight:400;font-size:12.5px;color:var(--mut)">'
    + '<label for="bnRole">' + esc(t('Role')) + '</label>'
    + '<select id="bnRole" data-filter="rolef" style="max-width:240px;padding:4px 6px;border:1.5px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);font:inherit">'
    + '<option value="">' + esc(t('All roles')) + ' (' + money((rows || []).length) + ')</option>'
    + keys.map(function(k){
        return '<option value="' + esc(k) + '"' + (k === chosen ? ' selected' : '') + '>' + esc(k === BN_ROLE_NONE_ ? t('(role not known)') : k) + ' (' + money(n[k]) + ')</option>';
      }).join('')
    + '</select></span>';
}

/* ---- THE MONDAY LOCK (handbook Part 352): a finished week's figures as they stood, said on the week bar of the three screens. The admin can lock LAST WEEK again (a late file or call, levels meant for that week).
   NO SCREEN LOCKS A WEEK, NOT EVEN BY ITS ARROWS (Part 356): only the nightly job does. ---- */
function bonusHeld_(d){ return !!(d && d.lock && d.lock.state === 'locked'); }
function bonusLockChip_(d){
  var k = d.lock || {}, admin = typeof allowed === 'function' && allowed('settings');
  var of = k.only === 'accom' ? t('Accommodation') + ': ' : k.only === 'points' ? t('Points') + ': ' : '';      // on the earners' list, while one report is open, the lock is the other's alone
  if (k.state === 'locked') return ' <span class="chip ok" title="' + esc(bonusT_('Locked by {n}', { n: k.by === 'auto' ? t('the system') : k.by || '\u2014' })) + '">' + esc(of + bonusT_('Locked {d}', { d: eatDt_(k.at) })) + '</span>'
    + (admin && d.weekOf === d.lastFull ? ' <button class="btn sm ghost" type="button" data-week="' + esc(d.weekOf) + '" onclick="bonusLockAgain_(this)">' + esc(t('Lock again')) + '</button>' : '');
  if (k.state === 'waiting') return ' <span class="chip mut">' + esc(of + t('Locks on Monday at 4 am')) + '</span>';
  if (k.state === 'due') return ' <span class="chip warn">' + esc(of + t('Not locked yet')) + '</span>';
  if (k.state === 'unready' && admin) return ' <span class="chip warn">' + esc(bonusT_('Not locked: run {f}', { f: k.file })) + '</span>';
  return '';
}
function bonusLockAgain_(btn){
  if (!confirm(t('Lock last week\'s accommodation again with the figures and benchmarks of now? What was marked paid stays as it is.'))) return;
  btn.disabled = true;
  srv('bonusLockAgain', { weekOf: btn.getAttribute('data-week') }).then(function(){ toast(t('Locked again.')); render({ force: true }); })
    .catch(function(e){ btn.disabled = false; toast(bonusT_('NOT saved: {e}', { e: bonusErr_(e) }), true); });
}

/* ---- the week bar of all three screens: the core's own wiring (data-week-step, data-week-set) ---- */
function bonusWeekBar_(d, extra){
  var chip = d.future ? '<span class="chip warn">' + esc(t('Not begun')) + '</span>'
    : d.current ? '<span class="chip warn">' + esc(t('This week: not over yet')) + '</span>'
    : d.weekOf === d.lastFull ? '<span class="chip ok">' + esc(t('Last full week')) + '</span>'
    : '<span class="chip mut">' + esc(t('An earlier week')) + '</span>';
  var atEnd = d.weekOf >= d.thisWeek;
  return bar('<label style="font-size:12px;color:var(--mut)">' + esc(t('Week starting Monday')) + '</label>'
    + '<button class="btn sm ghost" data-week-step="-1" title="' + esc(t('previous week')) + '">\u25c0</button>'
    + '<span class="chip" style="font-weight:600">' + esc(d.weekOf) + ' \u2192 ' + esc(d.weekEnd) + '</span>'
    + '<button class="btn sm ghost" data-week-step="1" title="' + esc(t('next week')) + '"' + (atEnd ? ' disabled' : '') + '>\u25b6</button>'
    + chip + bonusLockChip_(d)
    + (d.weekOf !== d.lastFull ? ' <button class="btn sm ghost" data-week-set="">' + esc(t('Back to the last full week')) + '</button>' : '')
    + (d.future ? '' : ' <button class="btn sm" type="button" onclick="bonusExport_(this)">' + esc(t('Weekly bonus report (Excel)')) + '</button>')
    + (extra || ''));
}

/* ---- what the week was made of, said once, in words: every source that could not be read or is not kept. Each line is TEXT in the language shown (a date and a
   file's name put in as they are): whoever draws one into the page escapes it, and the Excel writes it as it is. ---- */
function ptSources_(d){
  var s = d.sources || {}, out = [], c = s.calls || {}, held = bonusHeld_(d) && !(d.lock && d.lock.only === 'accom');
  if (held) out.push(bonusT_('Locked on {d}: these are the figures as they stood then.', { d: eatDt_(d.lock.at) }));
  if (d.pointsOpen && !d.current && !d.future) out.push(t('Points are not locked: they follow today\'s levels and weights.'));
  if (c.state === 'record') out.push(bonusT_('Calls: saved on {d}.', { d: eatDt_(c.at) }));
  else if (c.state === 'kept') out.push(bonusT_('Calls: kept ({n} officers).', { n: money(c.keptRows) }));
  else if (c.state === 'live') { if (!held) out.push(bonusT_('Calls: read live from the call log, which holds this week until {d}.', { d: d.callsKeptUntil })); }
  else if (c.state === 'late') out.push(t('Calls: the call board did not answer, so the call points were not measured.'));
  else if (c.state === 'nopf') out.push(t('Calls: the call board has no portfolio figures (RUN-ME-092 is not run), so the call points were not measured.'));
  else out.push(t('Calls: this week\'s calls were deleted from the call log and were never kept; they are gone.'));
  if (c.tableReady === false) out.push(bonusT_('The table of kept calls is not there ({f}): nothing can be kept.', { f: d.file }));
  [['performance', t('Performance')], ['checklist', t('Tasks')], ['followup', t('Follow-up')], ['people', t('People')]].forEach(function(p){
    var x = s[p[0]];
    if (x && x.state && x.state !== 'ok') out.push(x.state === 'missing' ? bonusT_('{s}: the source is missing, its points were not measured.', { s: p[1] })
      : bonusT_('{s}: the source is unreadable, its points were not measured.', { s: p[1] }));
  });
  // the follow-up visits (handbook Part 275): photos count unchecked until the table is there and somebody checks, and in the weeks before that; the extra for a
  // customer who paid needs the payments of that week
  var fu = s.followup || {}, extra = d.config && d.config.weights && d.config.weights.followupPaid > 0;
  if (fu.state === 'ok' && fu.ready === false) out.push(bonusT_('Follow-up: photos count without being verified until {f} is run.', { f: fu.file }));
  if (fu.state === 'ok' && fu.ready && !fu.since) out.push(t('Follow-up: photos count without being verified until the first visit is checked on the Visit check tab.'));
  if (fu.state === 'ok' && fu.ready && fu.since && !fu.verified) out.push(bonusT_('Follow-up: this week is from before checking began (week of {a}), so photos count without being verified.', { a: fu.since }));
  if (fu.state === 'ok' && fu.ready && extra && fu.paid === 'gone') out.push(t('Follow-up: the payments of that week are no longer kept, so the extra for a customer who paid was not worked out.'));
  if (fu.state === 'ok' && fu.ready && extra && fu.paid === 'failed') out.push(t('Follow-up: the payments could not be read just now, so the extra for a customer who paid was not worked out.'));
  return out;
}
/* While accommodation is not locked (Part 367), said of last week; an earlier week has its own line. */
function bonusAccomOpenNote_(d){ return d.accomOpen && d.weekOf === d.lastFull ? t('Accommodation is not locked: it follows today\'s benchmarks.') : null; }
/* The same words for the earners, with what the accommodation and the payments could not say. */
function bonusNotes_(d){
  return [d.payoutsReady === false ? bonusNoTableNote_(d) : null, bonusWeekNote_(d.accomWeekState, d.accomWeekNote), bonusAccomOpenNote_(d)].filter(Boolean).concat(ptSources_(d));
}

/* ---- WHAT EACH ROLE CAN EARN IN A WEEK ("set a table which is amounts earning by role"), from the two rules that pay: the server reads them, this only lays them out ---- */
function bonusTable_(amounts){
  if (!amounts || !amounts.length) return '';
  var rows = amounts.map(function(a){
    var acc = a.accommodation, top = 0, by = {};
    (a.levels || []).forEach(function(l){ by[l.level] = l; if (l.level !== 'PREMIUM' && l.bonus > top) top = l.bonus; });
    var most = (acc ? acc.amount : 0) + top;
    return '<tr><td><b>' + esc(a.role) + '</b>' + (a.half ? ' <span class="chip warn">' + esc(t('half')) + '</span>' : a.own ? ' <span class="chip mut">' + esc(t('own ladder')) + '</span>' : '') + '</td>'
      + '<td class="r">' + (acc ? money(acc.amount) + '<div class="sub">S ' + acc.sales + '% \u00b7 ' + (acc.early != null ? 'E ' + acc.early + '% \u00b7 ' : '') + 'C ' + acc.collection + '% \u00b7 R ' + acc.recovery + '%</div>' : '\u2014') + '</td>'
      + BN_LEVELS_.map(function(name){
          var l = by[name];
          return '<td class="r">' + (l ? (name === 'PREMIUM' ? esc(l.word || 'PREMIUM') : money(l.bonus)) + '<div class="sub">' + money(l.min) + ' pts</div>' : '\u2014') + '</td>';
        }).join('')
      + '<td class="r"><b>' + (most ? money(most) : '\u2014') + '</b></td></tr>';
  }).join('');
  var inner = '<div class="scroll"><table class="tbl"><thead><tr><th>' + esc(t('Role')) + '</th><th class="r">' + esc(t('Accommodation')) + '</th>'
    + BN_LEVELS_.map(function(n){ return '<th class="r">' + n + '</th>'; }).join('')
    + '<th class="r">' + esc(t('Most in a week')) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
    + '<div style="margin-top:6px;font-size:12px;color:var(--mut)"><span>' + esc(amounts.some(function(a){ return a.accommodation && a.accommodation.early != null; })
        ? t('TZS. Accommodation needs every target set for the role: sales (S), early col (E), collection (C) and recovery (R).')
        : t('TZS. Accommodation needs all three: sales (S), collection (C) and recovery (R).')) + '</span> '
    + '<span>' + esc(t('Under each level\'s money are the points it begins at.')) + '</span> '
    + '<span>' + esc(t('"half": the office roles of the three PMO units, on the general ladder.')) + '</span></div>';
  return fold_('bonusAmounts', t('What each role can earn'), t('TZS a week'), inner);
}

/* ---- THE WEEKLY BONUS REPORT, the earners only ("this has fewer data just the people roles places sales, col, rec, - their bonus amount, points (with a coulmn or two if from calls and from evrything else) - their
   bonus amounts then total bonus earned") ---- */
function bonusPct_(key, label){ return { key: key, label: label, kind: 'pct', dec: 1, total: false }; }
function bonusCols_(rows){
  var cols = [col('name', t('Name')), col('role', t('Role')),
    bonusPct_('sales', t('Sales %')), bonusPct_('collection', t('Collection %')), bonusPct_('recovery', t('Recovery %')),
    col('accomAmount', t('Accommodation bonus (TZS)'), 'money'),
    col('pointsCalls', t('Points from calls'), 'num'), col('pointsOther', t('Points from everything else'), 'num'),
    col('pointsAmount', t('Points bonus (TZS)'), 'money')];
  if (rows.some(function(r){ return r.word; })) cols.push(col('word', t('PREMIUM word')));
  cols.push(col('total', t('Total bonus (TZS)'), 'money'));
  /* THE PLACE (a leader's teams, which can be twenty) IS THE LAST COLUMN, after the total (handbook Part 326: "anywhere else that sounds similar since some staff have 20 teams
     and its so vast", the owner, 26 Dec 2026). On 24 Dec the owner listed it third ("the people roles places sales, col, rec ..."): the later order moves it, on the screen
     and in the Excel alike, and the owner was told. */
  cols.push(col('place', t('Place')));
  return cols;
}
function bonusTotals_(rows){
  var t = { accomAmount: 0, pointsCalls: null, pointsOther: null, pointsAmount: 0, total: 0 };
  rows.forEach(function(r){
    t.accomAmount += r.accomAmount || 0; t.pointsAmount += r.pointsAmount || 0; t.total += r.total || 0;
    ['pointsCalls', 'pointsOther'].forEach(function(k){ if (r[k] != null) t[k] = (t[k] || 0) + r[k]; });
  });
  return t;
}
function bonusBoard_(d){
  var wk = { a: d.weekOf, b: d.weekEnd };
  var foot = [d.current ? bonusT_('Week: {a} \u2192 {b} (not over yet).', wk) : bonusT_('Week: {a} \u2192 {b}.', wk),
    t('Earners only: accommodation (all three targets met) or a points bonus.')];
  if (d.rows.some(function(r){ return r.word; })) foot.push(t('PREMIUM is a word, not an amount: it is not in the totals.'));
  return { title: 'Weekly bonus ' + d.weekOf + ' to ' + d.weekEnd, rows: d.rows, cols: bonusCols_(d.rows),
    xls: { blank: true, total: bonusTotals_(d.rows), foot: foot.concat(bonusNotes_(d)) } };
}
/** The week's file, whichever of the three screens asked for it: the server's earners, in the one board exporter. */
function bonusExport_(btn){
  if (btn) btn.disabled = true;
  toast(t('Preparing the weekly bonus report\u2026'));
  return srv('bonusReport', { weekOf: S.args.weekOf || '' }).then(function(d){
    if (btn) btn.disabled = false;
    if (!(d.rows || []).length) { toast(t('Nobody earned a bonus that week.'), true); return; }
    BOARDS.bonusX = bonusBoard_(d);
    exportBoard('bonusX', 'xls');
  }).catch(function(e){
    if (btn) btn.disabled = false;
    toast(bonusT_('Did not load: {e}', { e: bonusErr_(e) }), true);
  });
}

/* ---- THE EARNERS: a row a person, the pieces that make the total, and "paid" for them all at once ---- */
function bonusRow_(r){
  var d = S.bonus || {};
  S.bnOpen = r;
  var line = function(label, value){ return '<div class="frow"><span>' + label + '</span><b>' + value + '</b></div>'; };
  var done = function(p){ return p ? ' <span class="chip ok">' + esc(t('paid')) + '</span>' : ''; };
  var pct = function(v){ return v == null ? '\u2014' : Number(v).toFixed(1) + '%'; };
  var pieces = r.accom.map(function(a){ return line(esc(bonusT_('Accommodation: {r}', { r: a.role })), 'TZS ' + money(a.amount) + done(a.paid)); });
  if (r.points) pieces.push(line(esc(r.points.level ? bonusT_('Points: {l}', { l: r.points.level }) : t('Points')), (r.points.word ? esc(r.points.word) : 'TZS ' + money(r.points.amount)) + done(r.points.paid)));
  var unpaid = r.accom.filter(function(a){ return !a.paid; }).length + (r.points && !r.points.paid ? 1 : 0);
  var paidAny = r.accom.some(function(a){ return a.paid; }) || !!(r.points && r.points.paid);
  var owed = r.accom.reduce(function(t, a){ return t + (a.paid ? 0 : a.amount); }, 0) + (r.points && !r.points.paid ? r.points.amount : 0);
  var ready = d.payoutsReady !== false;
  var btns = '';
  if (unpaid && ready && !d.current && !d.future) btns += '<button class="btn w" id="bnPayBtn" type="button" style="margin-top:10px" onclick="bonusPay_(true)">' + esc(bonusT_('Mark as paid (TZS {n})', { n: money(owed) })) + '</button>';
  else if (unpaid) btns += '<div class="note" style="margin-top:10px">' + esc(ready ? t('The week is not over: it cannot be marked paid yet.') : bonusNoTableNote_(d)) + '</div>';
  if (paidAny && ready) btns += '<button class="btn w ghost danger" type="button" style="margin-top:8px" onclick="bonusPay_(false)">' + esc(t('Take back "paid"')) + '</button>';
  drawer('<h3>' + esc(r.name) + '</h3><div class="sub">' + esc(r.role || '\u2014') + ' \u00b7 ' + esc(r.place || '\u2014') + ' \u00b7 ' + esc(bonusT_('week of {a}', { a: d.weekOf })) + '</div>'
    + '<div class="facts">'
      + line(esc(t('Sales')), pct(r.sales)) + line(esc(t('Collection')), pct(r.collection)) + line(esc(t('Recovery')), pct(r.recovery))
      + pieces.join('')
      + line(esc(t('Total')), 'TZS ' + money(r.total))
    + '</div>' + btns);
}
/* Every piece of the person that is not yet in the state asked for, one after another, by the two reports' own functions. A part that was refused is said, and the screen is read again. */
function bonusPay_(paid){
  var r = S.bnOpen, d = S.bonus; if (!r || !d) return;
  var btn = document.getElementById('bnPayBtn'); if (btn) btn.disabled = true;
  var asks = [];
  r.accom.forEach(function(a){ if (!!a.paid !== paid) asks.push(['accommodationMarkPaid', { periodStart: d.weekOf, role: a.role, name: a.name, paid: paid }]); });
  if (r.points && !!r.points.paid !== paid) asks.push(['pointsMarkPaid', { weekOf: d.weekOf, role: r.points.role, name: r.points.name, paid: paid }]);
  var done = 0;
  var next = function(){
    if (done >= asks.length) return Promise.resolve();
    return srv(asks[done][0], asks[done][1]).then(function(){ done++; return next(); });
  };
  var again = function(){ closeDrawer(); render({ force: true }); };
  return next().then(function(){ toast(paid ? t('Marked paid.') : t('Taken back.')); again(); })
    .catch(function(e){ toast(done ? bonusT_('Only part was saved: {e}', { e: bonusErr_(e) }) : bonusT_('NOT saved: {e}', { e: bonusErr_(e) }), true); again(); });
}

VIEWS.bonusearn = function(){
  return srv('bonusReport', { weekOf: S.args.weekOf || '' }).then(function(d){
    S.bonus = d;
    S.args.weekOf = d.weekOf;                     // the arrows step from the week shown, not from the blank that means "last full week"
    S.fit = 'words';
    S.tail = '';
    if (d.future) {
      HEAD = bonusWeekBar_(d) + '<div class="note">' + esc(t('That week has not begun yet.')) + '</div>';
      S.rows = []; S.cols = []; ONROW = null; S.foot = '';
      return;
    }
    var k = d.kpis;
    HEAD = bonusWeekBar_(d)
      + '<div class="kpis">'
        + kpi(t('Earners'), money(k.earners), bonusT_('week of {a}', { a: d.weekOf }))
        + kpi(t('Accommodation'), 'TZS ' + money(k.accommodation))
        + kpi(t('Points bonus'), 'TZS ' + money(k.points))
        + kpi(t('Total to pay'), 'TZS ' + money(k.total), d.current ? t('so far') : null)
        + kpi(t('Still to pay'), 'TZS ' + money(k.unpaid), bonusT_('{n} fully paid', { n: money(k.paid) }), k.unpaid ? '' : 'good')
      + '</div>'
      + (d.current ? '<div class="note bad">' + esc(t('The week is not over: this is so far, nothing can be marked paid yet.')) + '</div>' : '')
      + (d.weekOf < d.lastFull && !bonusHeld_(d) ? '<div class="note">' + esc(t('An earlier week: judged by the benchmarks and ladders set today.')) + '</div>' : '')
      + bonusNotes_(d).map(function(x){ return '<div style="margin-top:2px;font-size:12px;color:var(--mut)">' + esc(x) + '</div>'; }).join('')
      + bonusTable_(d.amounts);
    S.rows = d.rows || [];
    // On the screen the Paid chip is added, and the place stays the LAST column after it (bonusCols_ ends with the place: handbook Part 326).
    var bnCols = bonusCols_(S.rows), bnPlace = bnCols.pop();
    S.cols = bnCols.concat([{ key: 'paidState', label: t('Paid'), kind: 'chip', get: function(r){ return r.paidState === 'paid' ? t('Yes') : r.paidState === 'part' ? t('Partly') : ''; },
      chip: function(r){ return r.paidState === 'paid' ? 'ok' : r.paidState === 'part' ? 'warn' : 'mut'; } }, bnPlace]);
    ONROW = bonusRow_;
    S.listHead = bonusRoleBox_(S.rows);
    S.foot = bonusT_('Week {a} \u2192 {b}', { a: d.weekOf, b: d.weekEnd }) + ' \u00b7 ' + bonusT_('{n} earners', { n: money(S.rows.length) }) + ' \u00b7 ' + t('tap a row for the details and to mark it paid');
  });
};
