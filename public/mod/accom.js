/* accom -- a screen of HOPE PMO's portal, split out of public/app.html and fetched the first
   time its tab opens (see modLoad_ in app.html). Plain script, no build step: every
   function here is a global exactly as it was inside app.html, and it may use any helper
   the core page defines. Bump `var BUILD` in app.html whenever this file changes -- the
   loader fetches it as /mod/accom.js?v=BUILD. */

/* =====================================================================================
   WEEKLY ACCOMMODATION (handbook Part 218). The owner, 12 Dec 2026:

     "Managers request weekly accommodation but that must be on performance conditions
      benchmark so when a role marked for weekly accommodation user, they'll always see their
      progress and can automatically go to weekly accommodation report if they meet set
      targets unless they don't -- so finance manager will be granted accommodation tab and
      only get weekly list there that is automated like from gmos and managers who achieved
      the last week benchmark set for accommodation -- they pay that every Monday using last
      week report."

   TWO TABS. `accom` is a leader's own progress against their role's benchmark -- last FULL
   week's sales, collection and recovery for their own teams, against whatever the admin has
   set for their role (nothing, if the role is not enrolled). `accomrep` is Finance's
   automated weekly list of everyone enrolled, company-wide, with Mark as paid; for the admin
   it also carries the benchmark settings card, under the board (S.tail, the same hook
   deduct.js's commission settings card uses). `accomrep` is one of the three screens of the
   weekly bonus (bonus.js): every week has its own list, chosen by the week bar (handbook Part 322).
   Server side: api/_lib/portal-core.js's accommodationMine / accommodationReport /
   accommodationMarkPaid / accommodationBenchGet / accommodationBenchSave /
   accommodationBenchClear; the pure rule in api/_lib/accommodation.js.
   ===================================================================================== */

/** true / false / null -> a chip class, the same three-state reading accomMet uses: a real
    pass is good, a real miss is bad, "not measured yet" is a plain chip, never a false pass. */
function accomMetCls_(v){ return v === true ? 'ok' : v === false ? 'bad' : 'mut'; }
function accomMetWord_(v){ return v === true ? t('Met') : v === false ? t('Not met') : t('Not measured yet'); }
function accomPctChip_(v, pass){ return v == null ? '<span class="chip mut">—</span>' : '<span class="chip ' + (pass === true ? 'ok' : pass === false ? 'bad' : 'mut') + '">' + esc(v.toFixed(1)) + '%</span>'; }
/** A list cell: a row's percentage to one decimal, '' where nothing was measured; the total row's average arrives already written ('~84.3', accomAvg_). */
function accomPct_(v){ return v == null ? '' : typeof v === 'string' ? v : v.toFixed(1); }
/** The total row of a percentage column: the AVERAGE of the rows that were measured, written '~' (the page's mark for an average), nothing where nobody was. */
function accomAvg_(rows, c){
  var seen = rows.map(function(r){ return r[c.key]; }).filter(function(v){ return v != null; });
  if (seen.length) return '~' + (seen.reduce(function(s, v){ return s + Number(v); }, 0)/seen.length).toFixed(1);
}

/* THE LEADER'S OWN TAB: not enrolled (their role has no benchmark, or their role is not one of
   the seven that can be), or this week so far against last full week's benchmark. One person,
   one week -- no table, the same shape My Commission's own screen has for a figure that is
   nobody else's.

   AND THE SUPERVISING VIEW OF THIS TAB (handbook Part 331). The owner, 26 Dec 2026:
     "am the admin and i cant supervise / crosscheck (Malazi / Accommodation: Wadhifa wako hauingii kwenye malazi ya kila wiki. /
      Your role does not take part in weekly accommodation.)"
   A person whose own role is not enrolled was shown that one line and nothing else, so the admin, who answers for the whole scheme, could not see what any leader's
   tab says. Now a person who is not enrolled AND may open Finance's list (the admin always; a role ticked for the Accommodation report or the Points report: the
   server's own gate on accommodationReport, nothing new) is shown EVERY enrolled leader here:
     * the last full week, the one each leader's own card judges, by Finance's list's own rows (accommodationReport with no week asked for: ONE working out, kept for
       the minute, so this list and Finance's cannot differ, and a leader's own card is worked out the same way);
     * each role's benchmark as the admin's card holds it (accommodationBenchGet), the roles with none named as not enrolled;
     * a tap on a row opens THAT leader's card, drawn by the builder their own tab uses (accomCardBody_).
   Nothing is worked out here and nothing is written: marking paid, the other weeks and the benchmarks stay on the Accommodation report, one button away. Anybody else
   who is not enrolled reads the line they always read. A read that fails is the screen's ordinary failure (the core keeps a good screen up and says so otherwise). */

/** WHY A LEADER WHOSE FIGURES PASS READS "NOT MET": the leadership paperwork (Hope Admin: the appointment letter and the training confirmation) withholds the week once
    its grace has ended. The server has always sent the state beside the verdict (onboarding, handbook Part 219) and no screen said it. '' when that is not the reason. */
function accomBlockedNote_(o, locked){
  if (!o || o.state !== 'blocked') return '';
  return '<div class="note bad" style="margin-top:8px">'
    + esc(locked ? t('Accommodation is withheld: the appointment letter and the training confirmation were not both in when this week was locked.')
      : o.deadline ? bonusT_('Accommodation is withheld: the appointment letter and the training confirmation are not both in on Hope Admin (the grace ended {d}). Once both are in, the week is judged on its figures.', { d: o.deadline })
                     : t('Accommodation is withheld: the appointment letter and the training confirmation are not both in on Hope Admin. Once both are in, the week is judged on its figures.')) + '</div>';
}
/** THE LEADER'S CARD, ONE BUILDER: the verdict, why it is withheld if the paperwork withholds it, the three figures against the role's benchmark, the amount, the teams.
    `d` is accommodationMine's answer on the leader's own tab, and the same fields taken from the leader's row of Finance's list in the supervising drawer. */
function accomCardBody_(d){
  var b = d.bench || {}, per = d.per || {};
  var tone = function(v){ return accomMetCls_(v) === 'ok' ? 'good' : accomMetCls_(v) === 'bad' ? 'bad' : ''; };
  var pct = function(v){ return v == null ? '\u2014' : v.toFixed(1) + '%'; };
  var bar_ = function(v){ return v == null ? null : bonusT_('target {n}%', { n: v }); };
  var teams = d.teams && d.teams.join ? d.teams.join(', ') : String(d.teams || '');
  var weekNote = bonusWeekNote_(d.weekState, d.weekNote);          // the server's note about the week, in the language shown (bonus.js)
  if (d.lockedOut) return '<div class="note">' + esc(t('This week is locked and you are not on its list.')) + '</div>';
  return '<div class="note' + (d.met === true ? '' : d.met === false ? ' bad' : '') + '">'
      + esc(d.met === true ? bonusT_('Met — accommodation of TZS {n} is expected Monday.', { n: money(b.amount) }) : accomMetWord_(d.met)) + '</div>'
    + accomBlockedNote_(d.onboarding, d.locked)
    + (weekNote ? '<div class="note bad" style="margin-top:8px">⚠ ' + esc(weekNote) + '</div>' : '')
    + '<div class="kpis" style="margin-top:10px">'
      + kpi(t('Sales'), pct(d.sales), bar_(b.sales), tone(per.sales))
      + kpi('Early Col', pct(d.early), bar_(b.early), tone(per.early))
      + kpi(t('Collection'), pct(d.collection), bar_(b.collection), tone(per.collection))
      + kpi(t('Recovery'), pct(d.recovery), bar_(b.recovery), tone(per.recovery))
      + kpi(t('Weekly amount'), 'TZS ' + money(b.amount), b.early != null ? t('if all four are met') : t('if all three are met'))
    + '</div>'
    + (teams ? '<div class="sub" style="margin-top:8px">' + esc(bonusT_('Teams: {t}', { t: teams })) + '</div>' : '');
}
/** What the tab says of the person's OWN role when it is not enrolled: the two lines it always had, as TEXT in the language shown (whoever draws it escapes it). */
function accomOwnWords_(d){
  return d.role
    ? bonusT_('Your role ({r}) has no accommodation benchmark set by the admin, so you are not enrolled in the weekly payout.', { r: d.role })
    : t('Your role does not take part in weekly accommodation.');
}
function accomOwnNote_(d){ return '<div class="note">' + esc(accomOwnWords_(d)) + '</div>'; }
/** A tab of cards only: no list, no row handler, nothing under it (a visit that drew the supervising list before must not leave it behind). */
function accomNoList_(){ S.rows = []; S.cols = []; ONROW = null; S.foot = ''; S.tail = ''; }
/* bonus.js is loaded first on every road of this tab (handbook Part 340): the words the three screens share and the helper that puts a figure into a phrase live there, and
   a leader's own card speaks the language chosen like the lists do. It is fetched once for a version of the page, beside the request the tab always made. */
VIEWS.accom = function(){
  return Promise.all([srv('accommodationMine', {}), modLoad_('bonus')]).then(function(both){
    var d = both[0];
    S.accomMine = d;
    if (d.enrolled) {
      accomNoList_();
      HEAD = '<div class="card"><div class="card-h">🏠 ' + esc(t('Accommodation')) + '<span class="sub">' + esc(d.role) + ' · ' + esc(bonusT_('week of {a}', { a: d.week })) + '</span></div>'
        + '<div style="padding:12px 14px">' + accomCardBody_(d) + '</div></div>';
      return;
    }
    if (!allowed('accomrep')) {                    // nobody else's accommodation is theirs to read: the line the tab always showed
      accomNoList_();
      HEAD = '<div class="card"><div class="card-h">🏠 ' + esc(t('Accommodation')) + '</div>'
        + '<div style="padding:12px 14px">' + accomOwnNote_(d) + '</div></div>';
      return;
    }
    return Promise.all([srv('accommodationReport', {}), srv('accommodationBenchGet', {})]).then(function(a){ accomWatchDraw_(d, a[0] || {}, a[1] || {}); });
  });
};

/* ---- the supervising view: everybody's week on the leaders' own tab (the note above VIEWS.accom) ---- */
/** The columns of a list of enrolled leaders: Finance's report and the supervising view draw the same ones.
    The list of a leader's teams is the LAST column (handbook Part 326: "anywhere else that sounds similar since some staff have 20 teams and its so vast", the owner, 26 Dec 2026).
    The percentages' total row is their AVERAGE, and Early Col stands before Collection (the owner, 29 Dec 2026: "at grand total should show average performances of sales, col and rec - add early col col
    before collection please"; handbook Part 355). A figure nobody measured is left out of the average, and is an empty cell in the sheet (never a nought). */
function accomCols_(){
  var pc = function(key, label){ return {key: key, label: label, kind: 'num', total: accomAvg_, blank: true, get: function(r){ return accomPct_(r[key]); }}; };
  return [col('role', t('Role')), col('name', t('Name')),
    pc('sales', t('Sales')), pc('early', 'Early Col'), pc('collection', t('Collection')), pc('recovery', t('Recovery')),
    {key: 'met', label: t('Status'), kind: 'chip', get: function(r){ return !r.name ? '' : r.met === true ? t('Met') : r.met === false ? t('Not met') : t('Not yet'); }, chip: function(r){ return accomMetCls_(r.met); }},
    col('amount', t('Amount'), 'money'),
    {key: 'paid', label: t('Paid'), kind: 'chip', get: function(r){ return !r.name ? '' : r.paid ? t('Yes') : t('No'); }, chip: function(r){ return r.paid ? 'ok' : 'mut'; }},
    col('teams', t('Teams'))];
}
/* THE TWO LISTS' OWN WORDS IN SWAHILI (the lists speak one language at a time: handbook Part 338, the note in bonus.js), word for word from the two-language labels
   they replace; the words the three lists share (Role, Name, Status, Paid, Yes, No, Teams, Not yet, Sales, Collection, Recovery, the week, the sorter's) are in
   bonus.js, which both lists load before they draw. */
if (typeof words_ === 'function') words_({
  'Amount': 'Kiasi', 'Met': 'Imefikiwa', 'Not met': 'Haijafikiwa', '{n} enrolled': '{n} wameandikishwa', '{n} met the benchmark': '{n} wamefikia kiwango',
  'tap a row to see their card': 'gusa safu kuona kadi yake', 'tap a row to mark paid or take it back': 'gusa safu kuweka imelipwa au kubatilisha',
  /* a leader's card */
  'Not measured yet': 'Bado haijapimwa',
  'Accommodation is withheld: the appointment letter and the training confirmation are not both in on Hope Admin. Once both are in, the week is judged on its figures.': 'Malazi hayatolewi: hati ya uteuzi na uthibitisho wa mafunzo havijakamilika kwenye Hope Admin. Vikikamilika, wiki huhukumiwa kwa takwimu zake.',
  'Accommodation is withheld: the appointment letter and the training confirmation are not both in on Hope Admin (the grace ended {d}). Once both are in, the week is judged on its figures.': 'Malazi hayatolewi: hati ya uteuzi na uthibitisho wa mafunzo havijakamilika kwenye Hope Admin (neema iliisha {d}). Vikikamilika, wiki huhukumiwa kwa takwimu zake.',
  'Accommodation is withheld: the appointment letter and the training confirmation were not both in when this week was locked.': 'Malazi hayatolewi: hati ya uteuzi na uthibitisho wa mafunzo havikuwa vimekamilika wiki hii ilipofungwa.',
  'This week is locked and you are not on its list.': 'Wiki hii imefungwa na hauko kwenye orodha yake.',
  'target {n}%': 'kiwango {n}%', 'Met \u2014 accommodation of TZS {n} is expected Monday.': 'Imefikiwa \u2014 malazi ya TZS {n} yanatarajiwa Jumatatu.',
  'Weekly amount': 'Malipo ya wiki', 'if all three are met': 'ikiwa yote yametimia', 'if all four are met': 'ikiwa yote manne yametimia', 'Teams: {t}': 'Timu: {t}',
  'total row: ~ is the average': 'safu ya jumla: ~ ni wastani',
  'Your role ({r}) has no accommodation benchmark set by the admin, so you are not enrolled in the weekly payout.': 'Wadhifa wako ({r}) haujawekewa kiwango cha malazi na admin, kwa hiyo huingii kwenye malipo ya kila wiki.',
  'Your role does not take part in weekly accommodation.': 'Wadhifa wako hauingii kwenye malazi ya kila wiki.',
  /* the supervising view */
  'Weekly amount (TZS)': 'Malipo ya wiki (TZS)', 'People': 'Watu', 'Not enrolled, no benchmark: {l}': 'Hawajaandikishwa, hawana kiwango: {l}', 'supervising': 'usimamizi',
  'You supervise: here is everyone enrolled, for the last full week (the same one their own cards show), by the same figures as Finance\'s list. Tap a row to see their card.': 'Unasimamia: hapa kuna kila aliyeandikishwa, kwa wiki iliyopita kamili (ile ile ya kadi zao), kwa takwimu zile zile za orodha ya Fedha. Gusa safu kuona kadi yake.',
  'The accommodation benchmarks row in Settings cannot be read: every role shows with no benchmark.': 'Safu ya viwango vya malazi kwenye Settings haisomeki: kila wadhifa unaonekana bila kiwango.',
  'roles with a benchmark: {n}': 'nyadhifa zenye kiwango: {n}', 'TZS {n} on Monday': 'TZS {n} Jumatatu', 'Did not meet it': 'Hawajafikia',
  '{n} of them withheld by Hope Admin': '{n} kati yao wamezuiwa na Hope Admin',
  'Nobody is enrolled for that week: no role has a benchmark, or nobody holds a role that has one.': 'Hakuna aliyeandikishwa wiki hiyo: hakuna wadhifa wenye kiwango, au hakuna mtu mwenye wadhifa wenye kiwango.',
  'Accommodation report: other weeks, paying and the benchmarks': 'Ripoti ya malazi: wiki nyingine, kulipa na viwango',
  'This is the card this person reads on their own Accommodation tab. Paying is done on the Accommodation report.': 'Hii ndiyo kadi anayoiona mtu huyu kwenye Malazi yake. Kulipa hufanyika kwenye Ripoti ya malazi.',
  /* Finance's list */
  'Payout for the week': 'Kiasi cha wiki hiyo', 'if everyone who met it is paid': 'ikiwa wote waliofikia wamelipwa',
  'The week is not over: this is so far, nothing is paid yet.': 'Wiki bado haijaisha: hii ni hadi sasa, hakuna cha kulipa bado.',
  'An earlier week: judged by the benchmarks set today.': 'Wiki ya zamani: viwango vya malazi ni vya leo.',
  /* the admin's benchmark card */
  'The accommodation benchmarks row in Settings cannot be read: every role shows with no benchmark until you save here or correct it in Settings.': 'Safu ya viwango vya malazi kwenye Settings haisomeki: kila wadhifa unaonekana bila kiwango hadi uhifadhi hapa au uirekebishe kwenye Settings.',
  'has a benchmark': 'ina kiwango', 'Accommodation benchmark': 'Kiwango cha malazi', 'Role {r} is enrolled.': 'Wadhifa {r} ameandikishwa.',
  'Each person in this role is judged on the results of the team their phone is registered to; a phone not used since that week began is left out.': 'Kila mtu wa wadhifa huu anapimwa kwa matokeo ya timu ambayo simu yake imesajiliwa; simu isiyotumika tangu wiki hiyo ianze haiwekwi.',
  'Role {r} is not enrolled: fill in and save to enrol.': 'Wadhifa {r} hajaandikishwa: jaza na uhifadhi ili aandikishwe.',
  'Sales target (%)': 'Sales (%)', 'Collection target (%)': 'Collection (%)', 'Recovery target (%)': 'Recovery (%)', 'Early Col target (%, blank: not judged)': 'Early Col (%, tupu: haihukumiwi)',
  'Remove from accommodation': 'Ondoa kwenye malazi',
  'Remove {r} from accommodation? They are not enrolled again until a new benchmark is set.': 'Ondoa {r} kwenye malazi? Hataandikishwa tena hadi kiwango kipya kiwekwe.',
  '{r}: removed.': '{r}: ameondolewa.', 'NOT removed: {e}': 'Haikuondolewa: {e}'
});
/** The line under either list: the week, how many are enrolled, how many met the benchmark, and what a tap does (`tap`: the words, already in the language shown). */
function accomFoot_(from, to, n, met, tap){
  return bonusT_('Week {a} \u2192 {b}', { a: from, b: to }) + ' \u00b7 ' + bonusT_('{n} enrolled', { n: money(n) }) + ' \u00b7 ' + bonusT_('{n} met the benchmark', { n: money(met) }) + ' \u00b7 ' + tap
    + ' \u00b7 ' + t('total row: ~ is the average');
}
/** Each role and the bar it is judged by, as the admin's card holds them; a role with none is not enrolled. `n` = how many of the list each role has. */
function accomBenchLines_(b, n){
  var bench = b.bench || {}, on = [], off = [];
  (b.roles || []).forEach(function(r){ (bench[r] ? on : off).push(r); });
  var rows = on.map(function(r){
    var x = bench[r];
    return '<tr><td><b>' + esc(r) + '</b></td><td class="r">' + esc(x.sales) + '%</td><td class="r">' + (x.early != null ? esc(x.early) + '%' : '\u2014') + '</td><td class="r">' + esc(x.collection) + '%</td><td class="r">' + esc(x.recovery) + '%</td>'
      + '<td class="r">' + money(x.amount) + '</td><td class="r">' + money(n[r] || 0) + '</td></tr>';
  }).join('');
  return (on.length
      ? '<div class="scroll" style="margin-top:10px"><table class="tbl" id="accomWatchBench"><thead><tr><th>' + esc(t('Role')) + '</th><th class="r">' + esc(t('Sales')) + '</th><th class="r">' + 'Early Col' + '</th><th class="r">' + esc(t('Collection')) + '</th>'
        + '<th class="r">' + esc(t('Recovery')) + '</th><th class="r">' + esc(t('Weekly amount (TZS)')) + '</th><th class="r">' + esc(t('People')) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      : '')
    + (off.length ? '<div id="accomWatchOff" style="margin-top:8px;font-size:12px;line-height:1.45;color:var(--mut)">' + esc(bonusT_('Not enrolled, no benchmark: {l}', { l: off.join(', ') })) + '</div>' : '');
}
function accomWatchDraw_(mine, rep, b){
  var rows = rep.rows || [], met = 0, miss = 0, wait = 0, held = 0, owed = 0, n = {}, withBench = 0;
  (b.roles || []).forEach(function(r){ if ((b.bench || {})[r]) withBench++; });
  rows.forEach(function(r){
    if (r.met === true) { met++; owed += r.amount || 0; } else if (r.met === false) miss++; else wait++;
    if (r.onboarding && r.onboarding.state === 'blocked') held++;
    n[r.role] = (n[r.role] || 0) + 1;
  });
  // what a row's drawer needs of this answer goes WITH the row handler: the core remembers a screen by its rows and its handler, and a list drawn again from memory
  // must open the card of the week it shows
  var ctx = { week: rep.weekOf, bench: b.bench || {}, weekNote: rep.weekNote || null, weekState: rep.weekState || null };
  var weekNote = bonusWeekNote_(rep.weekState, rep.weekNote);       // the server's two notes, in the language shown (bonus.js)
  HEAD = '<div class="card" id="accomWatchCard"><div class="card-h">\ud83c\udfe0 ' + esc(t('Accommodation')) + '<span class="sub">' + esc(t('supervising')) + ' \u00b7 '
      + esc(bonusT_('week of {a}', { a: rep.weekOf + ' \u2192 ' + rep.weekEnd })) + '</span></div>'
    + '<div style="padding:12px 14px">'
    + '<div class="note">' + esc(t('You supervise: here is everyone enrolled, for the last full week (the same one their own cards show), by the same figures as Finance\'s list. Tap a row to see their card.')) + '</div>'
    + '<div id="accomWatchOwn" style="margin-top:6px;font-size:12px;line-height:1.45;color:var(--mut)">' + esc(accomOwnWords_(mine)) + '</div>'
    + (b.source === 'invalid' ? '<div class="note bad" style="margin-top:8px">' + esc(t('The accommodation benchmarks row in Settings cannot be read: every role shows with no benchmark.')) + '</div>' : '')
    + (weekNote ? '<div class="note bad" style="margin-top:8px">\u26a0 ' + esc(weekNote) + '</div>' : '')
    + (rep.payoutsReady === false ? '<div class="note bad" style="margin-top:8px">\u26a0 ' + esc(bonusAccomTableNote_(rep.payoutsFile, rep.note)) + '</div>' : '')
    + '<div class="kpis" style="margin-top:10px">'
      + kpi(t('Enrolled'), money(rows.length), bonusT_('roles with a benchmark: {n}', { n: money(withBench) }))
      + kpi(t('Met the benchmark'), money(met), bonusT_('TZS {n} on Monday', { n: money(owed) }), met ? 'good' : '')
      + kpi(t('Did not meet it'), money(miss), held ? bonusT_('{n} of them withheld by Hope Admin', { n: money(held) }) : null, miss ? 'bad' : '')
      + kpi(t('Not measured yet'), money(wait), null)
    + '</div>'
    + accomBenchLines_(b, n)
    + (rows.length ? '' : '<div class="note" style="margin-top:10px">' + esc(t('Nobody is enrolled for that week: no role has a benchmark, or nobody holds a role that has one.')) + '</div>')
    + '<div style="margin-top:10px"><button class="btn sm ghost" type="button" onclick="return accomWatchReport_()">'
      + esc(t('Accommodation report: other weeks, paying and the benchmarks')) + '</button></div>'
    + '</div></div>';
  S.tail = '';
  if (!rows.length) { S.rows = []; S.cols = []; ONROW = null; S.foot = ''; return; }
  S.rows = rows;
  S.cols = accomCols_();
  ONROW = function(r){ accomWatchRow_(r, ctx); };
  S.listHead = bonusRoleBox_(rows);          // the role sorter of the three lists (bonus.js)
  S.foot = accomFoot_(rep.weekOf, rep.weekEnd, rows.length, met, t('tap a row to see their card'));
}
function accomWatchReport_(){ go('accomrep'); return false; }
/** One leader of the supervising list: their own card (the builder of their own tab), and under it what only a supervisor is shown: whether Finance has marked the week paid. */
function accomWatchRow_(r, w){
  w = w || {};
  drawer('<h3>' + esc(r.name) + '</h3><div class="sub">' + esc(r.role) + ' \u00b7 ' + esc(bonusT_('week of {a}', { a: w.week || '' })) + '</div>'
    + '<div style="margin-top:10px">' + accomCardBody_({ bench: (w.bench || {})[r.role] || { amount: r.amount }, met: r.met, per: r.per, onboarding: r.onboarding, weekNote: w.weekNote, weekState: w.weekState,
        sales: r.sales, early: r.early, collection: r.collection, recovery: r.recovery, teams: r.teams, locked: !!(w.lock && w.lock.state === 'locked') }) + '</div>'
    + '<div class="facts" style="margin-top:10px"><div class="frow"><span>' + esc(t('Paid')) + '</span>'
      + (r.paid ? '<b>' + esc((r.paidAt || '').replace('T', ' ').slice(0, 16)) + ' \u00b7 ' + esc(r.paidBy || '\u2014') + '</b>' : '<span class="chip mut">' + esc(t('No')) + '</span>') + '</div></div>'
    + '<div class="sub" style="margin-top:8px">' + esc(t('This is the card this person reads on their own Accommodation tab. Paying is done on the Accommodation report.')) + '</div>');
}

/* FINANCE'S AUTOMATED WEEKLY LIST: every enrolled leader, company-wide; tap a row to mark
   it paid or take that back; the admin's own benchmark card sits under the board. */
function accomRepRow_(r){
  drawer('<h3>' + esc(r.name) + '</h3><div class="sub">' + esc(r.role) + ' · ' + esc(r.teams || '—') + '</div>'
    + '<div class="facts">'
      + '<div class="frow"><span>' + esc(t('Sales')) + '</span>' + accomPctChip_(r.sales, r.per ? r.per.sales : null) + '</div>'
      + '<div class="frow"><span>' + 'Early Col' + '</span>' + accomPctChip_(r.early, r.per ? r.per.early : null) + '</div>'
      + '<div class="frow"><span>' + esc(t('Collection')) + '</span>' + accomPctChip_(r.collection, r.per ? r.per.collection : null) + '</div>'
      + '<div class="frow"><span>' + esc(t('Recovery')) + '</span>' + accomPctChip_(r.recovery, r.per ? r.per.recovery : null) + '</div>'
      + '<div class="frow"><span>' + esc(t('Status')) + '</span><span class="chip ' + accomMetCls_(r.met) + '">' + esc(accomMetWord_(r.met)) + '</span></div>'
      + '<div class="frow"><span>' + esc(t('Amount')) + '</span><b>TZS ' + money(r.amount) + '</b></div>'
      + (r.paid ? '<div class="frow"><span>' + esc(t('Paid')) + '</span><b>' + esc((r.paidAt || '').replace('T', ' ').slice(0, 16)) + ' · ' + esc(r.paidBy || '—') + '</b></div>' : '')
    + '</div>'
    + accomBlockedNote_(r.onboarding, !!(S.accomRep && S.accomRep.lock && S.accomRep.lock.state === 'locked'))
    + (S.accomRep && S.accomRep.payoutsReady === false
        ? '<div class="note bad" style="margin-top:8px">' + esc(bonusAccomTableNote_(S.accomRep.payoutsFile, S.accomRep.note)) + '</div>'
        : S.accomRep && S.accomRep.current && !r.paid
        ? '<div class="note" style="margin-top:8px">' + esc(t('The week is not over: it cannot be marked paid yet.')) + '</div>'
        : '<button class="btn w' + (r.paid ? ' ghost danger' : '') + '" id="accomPayBtn" style="margin-top:10px">'
          + esc(r.paid ? t('Take back "paid"') : t('Mark as paid')) + '</button>'));
  if (!(S.accomRep && S.accomRep.payoutsReady === false)) {
    var btn = document.getElementById('accomPayBtn');
    if (btn) btn.onclick = function(){ accomMarkPaid_(r, !r.paid); };
  }
}
function accomMarkPaid_(r, paid){
  var week = (S.accomRep || {}).week;
  srv('accommodationMarkPaid', { periodStart: week, role: r.role, name: r.name, paid: paid })
    .then(function(){ toast(paid ? t('Marked paid.') : t('Taken back.')); closeDrawer(); render({ force: true }); })
    .catch(function(e){ toast(bonusT_('NOT saved: {e}', { e: bonusErr_(e) }), true); });
}
VIEWS.accomrep = function(){
  return modLoad_('bonus').then(function(){ return srv('accommodationReport', { weekOf: S.args.weekOf || '' }); }).then(function(d){
    S.accomRep = d;
    S.args.weekOf = d.weekOf;                     // the arrows step from the week shown, not from the blank that means "last full week"
    if (d.future) {                               // the page says it in the language shown (the server's own note for it is still in two: handbook Part 340)
      HEAD = bonusWeekBar_(d) + '<div class="note">' + esc(t('That week has not begun yet.')) + '</div>';
      S.rows = []; S.cols = []; ONROW = null; S.foot = ''; S.tail = '';
      return;
    }
    var rows = d.rows || [];
    var met = rows.filter(function(r){ return r.met === true; });
    var owed = met.reduce(function(s, r){ return s + (r.amount || 0); }, 0);
    var soFar = d.current ? t('so far') : null;
    var weekNote = bonusWeekNote_(d.weekState, d.weekNote);       // the server's note about the week, in the language shown (bonus.js)
    HEAD = bonusWeekBar_(d)
      + '<div class="kpis">'
      + kpi(t('Enrolled'), money(rows.length), bonusT_('week of {a}', { a: d.weekOf }))
      + kpi(t('Met the benchmark'), money(met.length), soFar, met.length ? 'good' : '')
      + kpi(t('Payout for the week'), 'TZS ' + money(owed), soFar || t('if everyone who met it is paid'))
      + kpi(t('Marked paid'), money(rows.filter(function(r){ return r.paid; }).length), null)
      + '</div>'
      + (d.current ? '<div class="note bad">' + esc(t('The week is not over: this is so far, nothing is paid yet.')) + '</div>' : '')
      + (d.weekOf < d.lastFull && !bonusHeld_(d) ? '<div class="note">' + esc(t('An earlier week: judged by the benchmarks set today.')) + '</div>' : '')
      + (bonusAccomOpenNote_(d) ? '<div class="note">' + esc(bonusAccomOpenNote_(d)) + '</div>' : '')
      + (d.payoutsReady === false ? '<div class="note bad">\u26a0 ' + esc(bonusAccomTableNote_(d.payoutsFile, d.note)) + '</div>' : '')
      + (weekNote ? '<div class="note bad">\u26a0 ' + esc(weekNote) + '</div>' : '')
      + bonusTable_(d.amounts);
    S.rows = rows;
    S.cols = accomCols_();
    ONROW = accomRepRow_;
    S.listHead = bonusRoleBox_(rows);        // the role sorter of the three lists (bonus.js)
    S.foot = accomFoot_(d.weekOf, d.weekEnd, rows.length, met.length, t('tap a row to mark paid or take it back'));
    if (allowed('settings')) {
      return srv('accommodationBenchGet', {}).then(function(b){ S.accomBench = b; S.tail = accomBenchPanel_(b); });
    }
    S.tail = '';
  });
};

/* THE ADMIN'S BENCHMARK CARD, under the board -- one role at a time, the same shape
   deduct.js's own commission-settings card (dedRatesPanel_) uses for a fixed set of fields.
   A role with no benchmark reads "not enrolled"; saving fills the four boxes in, and the
   role is enrolled from that save. */
function accomBenchPanel_(b){
  var roles = b.roles || [], bench = b.bench || {};
  var chosen = S.accomBenchRole || roles[0] || '';
  var cur = bench[chosen] || null;
  var broken = b.source === 'invalid'
    ? '<div class="note bad">' + esc(t('The accommodation benchmarks row in Settings cannot be read: every role shows with no benchmark until you save here or correct it in Settings.')) + '</div>'
    : '';
  var pick = '<div class="fld" style="max-width:420px;margin:0 0 6px"><label for="accomBenchRole">' + esc(t('Role')) + '</label><select id="accomBenchRole" aria-label="' + esc(t('Role')) + '">'
    + roles.map(function(r){ return '<option value="' + esc(r) + '"' + (chosen === r ? ' selected' : '') + '>' + esc(r) + (bench[r] ? ' · ' + esc(t('has a benchmark')) : '') + '</option>'; }).join('')
    + '</select></div>';
  var fld = function(id, label, val){ return '<div class="fld"><label>' + esc(label) + '</label><input id="' + id + '" type="number" min="0" step="1" value="' + esc(val == null ? '' : val) + '"></div>'; };
  return '<div class="card" id="accomBenchCard"><div class="card-h">' + esc(t('Accommodation benchmark')) + '<span class="sub">' + esc(t('admin only')) + '</span></div>'
    + '<div style="padding:12px 14px">' + broken + pick
    + ((b.phoneRoles || []).indexOf(chosen) >= 0 ? '<div class="sub" style="margin:0 0 8px">' + esc(t('Each person in this role is judged on the results of the team their phone is registered to; a phone not used since that week began is left out.')) + '</div>' : '')
    + (cur ? '<div class="sub" style="margin:0 0 8px">' + esc(bonusT_('Role {r} is enrolled.', { r: chosen })) + '</div>'
           : '<div class="note" style="margin:0 0 8px">' + esc(bonusT_('Role {r} is not enrolled: fill in and save to enrol.', { r: chosen })) + '</div>')
    + '<div class="facts" style="max-width:520px">'
      + fld('accomBenchSales', t('Sales target (%)'), cur && cur.sales)
      + fld('accomBenchEarly', t('Early Col target (%, blank: not judged)'), cur && cur.early)
      + fld('accomBenchCollection', t('Collection target (%)'), cur && cur.collection)
      + fld('accomBenchRecovery', t('Recovery target (%)'), cur && cur.recovery)
      + fld('accomBenchAmount', t('Weekly amount (TZS)'), cur && cur.amount)
    + '</div>'
    + '<button class="btn" type="button" id="accomBenchSave">' + esc(t('Save')) + '</button>'
    + (cur ? '<button class="btn ghost" type="button" id="accomBenchClear" style="margin-left:6px">' + esc(t('Remove from accommodation')) + '</button>' : '')
    + '</div></div>';
}
/* THE CARD'S HANDLERS: at every paint (wireForms, the core's), and again when the card is drawn anew on the page. Assignments only: safe to repeat. */
function wireAccomBench_(){
  var role = document.getElementById('accomBenchRole');
  if (role) role.onchange = function(e){ accomBenchChange_(e); };
  var save = document.getElementById('accomBenchSave');
  if (save) save.onclick = function(){ accomBenchSave_(); };
  var clear = document.getElementById('accomBenchClear');
  if (clear) clear.onclick = function(){ accomBenchClear_(); };
}
/* THE CARD IS DRAWN AGAIN WHEN ANOTHER ROLE IS CHOSEN, AND IT MUST BE WIRED AGAIN (the owner, 24 Dec 2026: the setting "doesnt recover the data saved for the roles after rechoosing another role": the card replaced on the page
   had boxes that did nothing, so a second choice left the first role's figures in them). S.tail is made again too, so that a repaint draws the role now chosen. */
function accomBenchRedraw_(){
  var html = accomBenchPanel_(S.accomBench || {});
  S.tail = html;
  var c = document.getElementById('accomBenchCard'); if (c) { c.outerHTML = html; wireAccomBench_(); }
}
function accomBenchChange_(e){
  var t = e.target; if (!t || t.id !== 'accomBenchRole') return;
  S.accomBenchRole = t.value; accomBenchRedraw_();
  var s = document.getElementById('accomBenchRole'); if (s) s.focus();
}
function accomBenchSave_(){
  var role = (document.getElementById('accomBenchRole') || {}).value;
  var bench = { sales: (document.getElementById('accomBenchSales') || {}).value, early: (document.getElementById('accomBenchEarly') || {}).value, collection: (document.getElementById('accomBenchCollection') || {}).value,
    recovery: (document.getElementById('accomBenchRecovery') || {}).value, amount: (document.getElementById('accomBenchAmount') || {}).value };
  srv('accommodationBenchSave', { role: role, bench: bench })
    .then(function(r){ toast(bonusT_('Saved: {w}.', { w: role })); S.accomBench.bench[role] = r.bench; accomBenchRedraw_(); render({ force: true }); })
    .catch(function(e){ toast(bonusT_('NOT saved: {e}', { e: bonusErr_(e) }), true); });
}
function accomBenchClear_(){
  var role = (document.getElementById('accomBenchRole') || {}).value;
  if (!confirm(bonusT_('Remove {r} from accommodation? They are not enrolled again until a new benchmark is set.', { r: role }))) return;
  srv('accommodationBenchClear', { role: role })
    .then(function(){ toast(bonusT_('{r}: removed.', { r: role })); delete S.accomBench.bench[role]; accomBenchRedraw_(); render({ force: true }); })
    .catch(function(e){ toast(bonusT_('NOT removed: {e}', { e: bonusErr_(e) }), true); });
}
