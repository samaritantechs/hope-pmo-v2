/* points -- a screen of HOPE PMO's portal, split out of public/app.html and fetched the first
   time its tab opens (see modLoad_ in app.html). Plain script, no build step: every
   function here is a global exactly as it was inside app.html, and it may use any helper
   the core page defines. Bump `var BUILD` in app.html whenever this file changes -- the
   loader fetches it as /mod/points.js?v=BUILD. */

/* =====================================================================================
   THE POINTS REPORT AND ITS PILOT (handbook Part 258). The owner, 12 Dec 2026 (the tasking, item 2): medal tiers -- bronze,
   silver, gold, titanium, premium -- "configurable thresholds and weekly bonus per tier in Settings", "premium" shown as a
   WORD and not an amount in the finance report, activity-tier locking and a leadership blacklist; "we'll pilot earned points
   in the next week to determine what amount of bonus to set per points". And on 21 Dec: "And points pilot must be complete
   since it's a week+ already".

   ONE TAB, `pointsrep`, in Finance: for ONE week (the last full week when it opens, every week by the week bar's arrows) a row for
   each person with the points each source gave (calls, performance, daily tasks, follow-up photographs), the total, the level the
   ladder gives, the bonus (or the word, for PREMIUM), what a level is locked on, and whether Finance marked it paid. Under the
   table the admin sets the weights, the ladders (one for each role, or one for everybody) and the blacklist. THERE IS NO DEFAULT
   LADDER: until the admin sets one nobody is given a level or a bonus, and the pilot card says how the points are spread this
   week and where the levels could begin, which is what the owner needs in order to choose the amounts.
   Server side: api/_lib/portal-core.js's pointsReport / pointsMarkPaid / pointsKeepCalls / pointsConfigSave / pointsConfigClear;
   the pure rules in api/_lib/points.js. The week bar is the core's own (data-week-step, data-week-set), so stepping a week is the
   one definition every week screen uses.
   ===================================================================================== */

var PT_LEVELS_ = ['BRONZE', 'SILVER', 'GOLD', 'TITANIUM', 'PREMIUM'];
/* THE WORDS BELOW ARE THE ENGLISH the core's t() is asked with when they are drawn; their Swahili is in the tables (the screen speaks one language at a time: handbook
   Parts 338 and 340, the note in bonus.js). test/language-standard.test.mjs reads these four lists and holds that every word in them has its Swahili. */
var PT_SRC_ = { calls: 'Calls', performance: 'Performance', checklist: 'Tasks', followup: 'Follow-up' };
var PT_MEASURE_ = { sales: 'Sales', collection: 'Collection', recovery: 'Recovery', early: 'Early Collection' };
var PT_STATUS_ = { ok: 'Has a level', below: 'Below the first level', locked: 'Locked', noladder: 'No ladder', unmeasured: 'Not measured', blacklisted: 'Blacklisted' };
/* In the table only what needs a look is drawn, and short (the level chip already says "has a level" and the amber note says "no ladder"); the row's drawer has the whole sentence. */
var PT_STATUS_TABLE_ = { below: 'Not yet', locked: 'Locked', unmeasured: 'Not measured', blacklisted: 'Blacklisted' };
/* THIS SCREEN'S OWN WORDS IN SWAHILI, word for word from the two-language texts they replace; the words the three screens share (Role, Name, Total, Status, Paid, Yes,
   Teams, Not yet, Calls, Performance, Tasks, Follow-up, the week bar's, the sorter's, the messages of a payment) are in bonus.js, which this screen loads before it draws. */
if (typeof words_ === 'function') words_({
  'Weaknesses': 'Udhaifu', 'Level': 'Kiwango', 'Bonus (TZS)': 'Bonasi (TZS)', 'Word': 'Neno',
  'Locked': 'Kimefungwa', 'Not measured': 'Haijapimwa', 'Blacklisted': 'Amezuiwa', '{n} listed': '{n} walioorodheshwa', 'blank = not measured': 'tupu = haijapimwa',
  'Has a level': 'Ana kiwango', 'Below the first level': 'Chini ya kiwango cha kwanza', 'No ladder': 'Hakuna ngazi',
  /* the week bar's own button, and the pilot */
  'The call log is deleted after about two weeks': 'Simu zinafutwa kwenye kumbukumbu baada ya wiki mbili', 'Keep this week\'s calls': 'Hifadhi simu za wiki hii',
  'Everybody': 'Wote', 'How this week\'s points are spread, for each role.': 'Jinsi pointi za wiki hii zilivyosambaa kwa kila wadhifa.',
  'Lowest': 'Chini', 'Median': 'Kati', 'Average': 'Wastani', 'Highest': 'Juu', 'Suggested starting points:': 'Pointi za kuanzia zinazopendekezwa:',
  'Worked out from the 50th, 70th, 85th, 95th and 99th percentile of the people measured this week; the bonus amount is yours to choose.': 'Zinatokana na asilimia ya 50, 70, 85, 95 na 99 ya waliopimwa wiki hii; kiasi cha bonasi ni chako kuamua.',
  'Use them as the start of a ladder': 'Zitumie kama mwanzo wa ngazi',
  'A suggested ladder needs five or more people with points.': 'Pendekezo la ngazi linahitaji watu watano au zaidi wenye pointi.',
  'The ladder now set would cost this week:': 'Ngazi iliyowekwa ingegharimu wiki hii:', 'TZS {a} for {n} people': 'TZS {a} kwa watu {n}',
  'TZS {a} for {n} people (of them {p} in PREMIUM are paid by word, no amount)': 'TZS {a} kwa watu {n} (kati yao {p} wa PREMIUM wanalipwa kwa neno, si kiasi)',
  '{n} held back by an activity condition': '{n} wamefungwa kwa sharti la shughuli', 'The points pilot': 'Jaribio la pointi',
  'Average by role, last 3 weeks': 'Wastani kwa kila wadhifa, wiki 3 zilizopita', 'Working it out…': 'Inahesabu…', 'Nobody has points in these weeks.': 'Hakuna mwenye pointi katika wiki hizi.', '{n} people': 'watu {n}',
  'Worked out with today\'s weights; a locked week\'s own page keeps its own figures.': 'Zimehesabiwa kwa uzito wa leo; ukurasa wa wiki iliyofungwa unabaki na takwimu zake.',
  'The calls of the week of {a} are no longer held: its figures lack calls and are left out of the last column.': 'Simu za wiki ya {a} hazihifadhiwi tena: takwimu zake hazina simu na hazimo kwenye safu ya mwisho.',
  /* the card of a row */
  'not measured': 'haijapimwa', '{n} customers': '{n} wateja', '{n} dials': '{n} majaribio', '{n} on time': '{n} kwa wakati', '{n} late': '{n} kuchelewa',
  '{n} paid after the visit': '{n} walilipa baada ya ziara', '{n} waiting to be checked': '{n} zinasubiri ukaguzi',
  'the general ladder': 'ngazi ya wote', 'the general ladder at half the money (PMO office role)': 'ngazi ya wote, nusu ya kiasi (ofisi ya PMO)',
  'the {r} ladder': 'ngazi ya {r}', 'no ladder': 'hakuna ngazi', '{l} is locked.': '{l} imefungwa.',
  '{l} is locked: it needs {n} points from {s}.': '{l} imefungwa: inahitaji pointi {n} kutoka {s}.',
  'Next: {l} at {n} points ({g} more)': 'Kiwango kijacho: {l} kwa pointi {n} (zimebaki {g})',
  'Next: {l} at {n} points ({g} more), needs {m} points from {s}': 'Kiwango kijacho: {l} kwa pointi {n} (zimebaki {g}), inahitaji pointi {m} kutoka {s}',
  'At payment': 'Wakati wa kulipa', '{n} points': '{n} pointi',
  'The ladder or the amount has changed since it was paid: what was paid is what is recorded above.': 'Ngazi au kiasi kimebadilika tangu kulipa: kilicholipwa ndicho kilichorekodiwa hapo juu.',
  'On the blacklist: there is nothing to pay.': 'Yuko kwenye orodha ya waliozuiwa: hakuna cha kulipa.',
  'No level this week: there is nothing to pay.': 'Hana kiwango wiki hii: hakuna cha kulipa.',
  'Daily tasks': 'Kazi za kila siku', 'Weaknesses logged': 'Udhaifu ulioandikwa', '(information only: it changes no points)': '(habari tu: haubadilishi pointi)',
  'Total points': 'Jumla ya pointi', 'Ladder used': 'Ngazi iliyotumika', 'Why': 'Sababu',
  'Calls kept: {n} officers.': 'Simu zimehifadhiwa: {n} maafisa.', 'NOT kept: {e}': 'Hazikuhifadhiwa: {e}',
  /* the counters and the note above the list */
  'No ladder has been set: the points are shown, but nobody is given a level or a bonus. The admin sets one at the foot of this page.': 'Hakuna ngazi iliyowekwa: pointi zinaonyeshwa, lakini hakuna anayepewa kiwango wala bonasi. Admin aweke ngazi chini ya ukurasa huu.',
  'People with points': 'Watu wenye pointi', 'of {n} listed': 'kati ya {n} walioorodheshwa', 'Bonus cost': 'Gharama ya bonasi',
  '{n} in PREMIUM by word': '{n} wa PREMIUM kwa neno', 'if everyone were paid': 'ikiwa wote wangelipwa', 'People blacklisted': 'Waliozuiwa',
  /* the admin's three cards */
  'The {w} row in Settings cannot be read: it reads as not set until you save here (you are asked first) or correct it in Settings.': 'Safu ya {w} kwenye Settings haisomeki: inaonekana kama haijawekwa hadi uhifadhi hapa (utaulizwa kwanza) au uirekebishe kwenye Settings.',
  'points weights': 'uzito wa pointi', 'points ladders': 'ngazi za pointi', 'blacklist': 'orodha ya waliozuiwa',
  'This row cannot be read. Saving starts it afresh and writes over what is there. Go on?': 'Safu hii haisomeki. Kuianza upya kutafuta kilichopo. Endelea?',
  'Calls: points for each customer talked to': 'Simu: pointi kwa kila mteja', 'Performance: points for each percentage point': 'Utendaji: pointi kwa kila asilimia',
  'The most one measure may count (%)': 'Kikomo cha asilimia moja ya utendaji', 'A daily task on time': 'Kazi kwa wakati', 'A daily task late': 'Kazi kwa kuchelewa',
  'An imprest follow-up customer visited': 'Mteja wa ziara ya ufuatiliaji wa imprest',
  'Early Collection': 'Collection ya mapema', 'Sales: points for each percentage point': 'Sales: pointi kwa kila asilimia', 'Collection: points for each percentage point': 'Collection: pointi kwa kila asilimia',
  'Recovery: points for each percentage point': 'Recovery: pointi kwa kila asilimia', 'Early Collection: points for each percentage point': 'Collection ya mapema: pointi kwa kila asilimia',
  'General (every role with none of its own)': 'Wote (kila wadhifa usio na uzito wake)', 'own weights': 'uzito wake', 'Only what this role works on counts: a measure at 0 gives no points.': 'Kazi za wadhifa huu tu ndizo zinazohesabiwa: kipimo chenye 0 hakitoi pointi.',
  'This role has its own weights.': 'Wadhifa huu una uzito wake.', 'This role uses the starting values until you save.': 'Wadhifa huu unatumia thamani za kuanzia hadi uhifadhi.',
  'the weights of {r}': 'uzito wa {r}', 'Put the weights of {r} back to their starting values?': 'Rudisha uzito wa {r} kwenye thamani za kuanzia?', 'role weights': 'uzito wa nyadhifa',
  'Extra: a verified visit whose customer then paid': 'Nyongeza: mteja aliyelipa baada ya ziara iliyohakikiwa',
  'Point weights': 'Uzito wa pointi',
  'The starting values are mine, not yours: the pilot is what shows which fit.': 'Thamani za kuanzia ni zangu, si zako: jaribio ndilo linaloonyesha zipi zinafaa.',
  '(starting {n})': '(kuanzia {n})', 'Back to the starting values': 'Rudisha thamani za kuanzia', 'the weights': 'uzito',
  'Put every weight back to its starting value?': 'Rudisha uzito wote kwenye thamani za kuanzia?', 'the starting weights': 'uzito wa kuanzia',
  'The general ladder (every role with none of its own)': 'Ngazi ya wote', 'set': 'imewekwa', 'has its own': 'ina ngazi yake',
  'Activity condition': 'Sharti la shughuli', 'Points it begins at': 'Pointi za kuanzia', 'The word': 'Neno', 'Points the condition asks for': 'Pointi za sharti',
  'Level ladders': 'Ngazi za pointi', 'This ladder is set.': 'Ngazi hii imewekwa.',
  'The general ladder is not set. Fill in one or more levels, then save.': 'Ngazi ya wote haijawekwa. Jaza kiwango kimoja au zaidi kisha uhifadhi.',
  'This role has no ladder of its own: it uses the general one, if there is one. Fill in one or more levels, then save.': 'Wadhifa huu hauna ngazi yake: unatumia ngazi ya wote, kama ipo. Jaza kiwango kimoja au zaidi kisha uhifadhi.',
  'The PMO office roles (Early Collection, PMO Collection, Recovery) get half the money of the general ladder; points are counted the same. A ladder typed for the role itself is paid as typed.': 'Ofisi za PMO (Early Collection, PMO Collection, Recovery) hupata nusu ya kiasi cha ngazi ya wote; pointi zinahesabiwa vilevile. Ngazi ya wadhifa wenyewe hulipwa kama ilivyoandikwa.',
  'Begins at': 'Pointi za kuanzia', 'Bonus (TZS) or word': 'Bonasi (TZS) au neno', 'Activity condition (optional)': 'Sharti la shughuli (hiari)',
  'A level left empty is not in the ladder. PREMIUM is paid by a word, not an amount. An activity condition holds a level back until one source has given at least that many points.': 'Kiwango kisichojazwa hakimo kwenye ngazi. PREMIUM hulipwa kwa neno, si kiasi. Sharti la shughuli: kiwango kimefungwa hadi chanzo kimoja kitoe angalau pointi hizo.',
  'Take this ladder off': 'Ondoa ngazi hii',
  'The starting points are filled into the general ladder: add the bonus, then save.': 'Pointi za kuanzia zimejazwa kwenye ngazi ya wote: ongeza bonasi kisha uhifadhi.',
  'The starting points are filled into the {r} ladder: add the bonus, then save.': 'Pointi za kuanzia zimejazwa kwenye ngazi ya {r}: ongeza bonasi kisha uhifadhi.',
  'Take off the general ladder? Nobody is given a level by it any more.': 'Ondoa ngazi ya wote? Hakuna atakayepewa kiwango kwa ngazi hiyo.',
  'Take off the {r} ladder? Nobody is given a level by it any more.': 'Ondoa ngazi ya {r}? Hakuna atakayepewa kiwango kwa ngazi hiyo.',
  'the ladder is off': 'ngazi imeondolewa', 'Blacklist': 'Orodha ya waliozuiwa',
  'One name on each line, and an optional reason after "|". They are shown with their points and are given no level and no bonus.': 'Jina moja kwa kila mstari, na sababu hiari baada ya "|". Wanaonekana na pointi zao, bila kiwango wala bonasi.',
  'Empty the list': 'Futa orodha', 'the blacklist': 'orodha ya waliozuiwa', 'Empty the whole blacklist?': 'Futa orodha yote ya waliozuiwa?', 'the blacklist is empty': 'orodha imefutwa'
});
function ptStatusCls_(s){ return s === 'ok' ? 'ok' : s === 'locked' ? 'warn' : s === 'blacklisted' ? 'bad' : 'mut'; }
function ptNum_(v){ return v == null ? '—' : money(v); }
function ptPct_(v){ return v == null ? '—' : Number(v).toFixed(1) + '%'; }
function ptErr_(e){ return bonusErr_(e); }
/* What a person typed into a settings box and has not saved yet survives a repaint (a keystroke in the table's search box repaints the
   whole screen, tail included). `S.ptDraft` is emptied by every save. */
function ptDraft_(){ if (!S.ptDraft) S.ptDraft = {}; return S.ptDraft; }
function ptD_(el){
  if (!el || !el.id) return;
  ptDraft_()[el.id] = el.value;
  /* S.tail is a string the core draws again at every repaint, so it is made again from the drafts at every change: the boxes in the page are not touched (typing goes on),
     and a repaint put there by a keystroke in the table's own search box draws what was typed and not yet saved. */
  if (S.view === 'pointsrep' && S.pts) S.tail = ptTail_(S.pts);
}
function ptV_(id, saved){ var d = ptDraft_(); return Object.prototype.hasOwnProperty.call(d, id) ? d[id] : (saved == null ? '' : saved); }
function ptBox_(id){ var el = document.getElementById(id); return el ? String(el.value).trim() : ''; }
function ptIn_(id, val, extra){ return '<input id="' + id + '" value="' + esc(ptV_(id, val)) + '" oninput="ptD_(this)"' + (extra || '') + '>'; }
function ptField_(label, inner){ return '<div class="fld"><label>' + label + '</label>' + inner + '</div>'; }

/* ---- the week bar is the weekly bonus's (bonus.js), with this screen's own button: keep a finished week's calls ---- */
function ptBar_(d){
  return bonusWeekBar_(d, d.sources && d.sources.calls && d.sources.calls.state === 'live' && !d.current && !d.future && d.sources.calls.tableReady !== false && !bonusHeld_(d)
    ? ' <button class="btn sm" type="button" onclick="ptKeep_()" title="' + esc(t('The call log is deleted after about two weeks')) + '">' + esc(t('Keep this week\'s calls')) + '</button>' : '');
}

/* ---- the pilot card: how the points are spread, a ladder to start from, and what the ladder now set would cost ---- */
function ptPilot_(d){
  var dist = d.distribution || {}, keys = Object.keys(dist).sort(function(a, b){ return a === 'ALL' ? -1 : b === 'ALL' ? 1 : a < b ? -1 : 1; });
  if (!keys.length) return '';
  var rows = keys.map(function(k){
    var x = dist[k];
    return '<tr><td>' + (k === 'ALL' ? '<b>' + esc(t('Everybody')) + '</b>' : esc(k === '(none)' ? t('(role not known)') : k)) + '</td><td class="r">' + money(x.count) + '</td><td class="r">' + money(x.min) + '</td><td class="r">' + money(x.median) + '</td><td class="r">' + esc(String(x.average)) + '</td><td class="r">' + money(x.max) + '</td></tr>';
  }).join('');
  var sug = d.suggest, k = d.kpis || {}, cost = k.cost || {}, has = d.config && Object.keys(d.config.ladders || {}).length;
  var inner = '<div style="padding:12px 14px">'
    + '<div class="sub" style="margin:0 0 6px">' + esc(t('How this week\'s points are spread, for each role.')) + '</div>'
    + '<div class="scroll"><table class="tbl"><thead><tr><th>' + esc(t('Role')) + '</th><th class="r">' + esc(t('People')) + '</th><th class="r">' + esc(t('Lowest')) + '</th><th class="r">' + esc(t('Median')) + '</th><th class="r">' + esc(t('Average')) + '</th><th class="r">' + esc(t('Highest')) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
    + (sug
        ? '<div class="note" style="margin-top:10px"><b>' + esc(t('Suggested starting points:')) + '</b> '
          + sug.map(function(x){ return esc(x.level) + ' ' + money(x.min); }).join(' · ')
          + '<div class="sub" style="margin-top:4px">' + esc(t('Worked out from the 50th, 70th, 85th, 95th and 99th percentile of the people measured this week; the bonus amount is yours to choose.')) + '</div>'
          + (allowed('settings') ? '<button class="btn sm" type="button" style="margin-top:6px" onclick="ptUseSuggestion_()">' + esc(t('Use them as the start of a ladder')) + '</button>' : '') + '</div>'
        : '<div class="note mut" style="margin-top:10px">' + esc(t('A suggested ladder needs five or more people with points.')) + '</div>')
    + (has
        ? '<div class="note" style="margin-top:10px"><b>' + esc(t('The ladder now set would cost this week:')) + '</b> '
          + esc(cost.premium ? bonusT_('TZS {a} for {n} people (of them {p} in PREMIUM are paid by word, no amount)', { a: money(cost.amount), n: money(cost.people || 0), p: money(cost.premium) })
                             : bonusT_('TZS {a} for {n} people', { a: money(cost.amount), n: money(cost.people || 0) }))
          + (cost.locked ? ' · ' + esc(bonusT_('{n} held back by an activity condition', { n: money(cost.locked) })) : '') + '</div>'
        : '')
    + '<div style="margin-top:10px"><button class="btn sm" type="button" onclick="ptAvg3_(this)">' + esc(t('Average by role, last 3 weeks')) + '</button><div id="ptAvg3"></div></div>'
    + '</div>';
  return fold_('pointsPilot', t('The points pilot'), bonusT_('week of {a}', { a: d.weekOf }), inner);
}

/* ---- the three finished weeks side by side (handbook Part 360): asked only when the button is pressed, each week by the report's own rules ---- */
function ptAvg3_(btn){
  var box = document.getElementById('ptAvg3'); if (!box) return;
  btn.disabled = true;
  box.innerHTML = '<div class="sub" style="margin-top:6px">' + esc(t('Working it out…')) + '</div>';
  srv('pointsRoleAverages', {}).then(function(r){ box.innerHTML = ptAvg3Html_(r); btn.disabled = false; },
    function(e){ box.innerHTML = '<div class="note bad" style="margin-top:8px">' + esc(String((e && e.message) || e)) + '</div>'; btn.disabled = false; });
}
function ptAvg3Html_(r){
  var weeks = (r && r.weeks) || [], rows = (r && r.rows) || [];
  if (!rows.length) return '<div class="note mut" style="margin-top:8px">' + esc(t('Nobody has points in these weeks.')) + '</div>';
  var gone = weeks.filter(function(w){ return w.calls !== 'live' && w.calls !== 'kept'; });
  var cell = function(c){ return '<td class="r">' + (c ? esc(String(c.average)) + '<div class="sub">' + esc(bonusT_('{n} people', { n: money(c.people) })) + '</div>' : '—') + '</td>'; };
  var body = rows.map(function(x){
    return '<tr><td>' + (x.role === 'ALL' ? '<b>' + esc(t('Everybody')) + '</b>' : esc(x.role || t('(role not known)'))) + '</td>' + x.byWeek.map(cell).join('')
      + '<td class="r"><b>' + (x.average == null ? '—' : esc(String(x.average))) + '</b></td></tr>';
  }).join('');
  return '<div class="scroll" style="margin-top:8px"><table class="tbl"><thead><tr><th>' + esc(t('Role')) + '</th>'
    + weeks.map(function(w){ return '<th class="r">' + esc(bonusT_('week of {a}', { a: w.weekOf })) + (gone.indexOf(w) >= 0 ? ' †' : '') + '</th>'; }).join('')
    + '<th class="r">' + esc(t('Average')) + '</th></tr></thead><tbody>' + body + '</tbody></table></div>'
    + '<div class="sub" style="margin-top:6px">' + esc(t('Worked out with today\'s weights; a locked week\'s own page keeps its own figures.')) + '</div>'
    + (gone.length ? '<div class="sub" style="margin-top:4px"><span>†</span> <span>' + esc(bonusT_('The calls of the week of {a} are no longer held: its figures lack calls and are left out of the last column.', { a: gone.map(function(w){ return w.weekOf; }).join(', ') })) + '</span></div>' : '');
}

/* ---- the row's card ---- */
function ptRow_(r){
  var d = S.pts || {}, f = r.facts || {}, p = r.parts || {};
  S.ptOpen = r;
  var line = function(label, value){ return '<div class="frow"><span>' + label + '</span><b>' + value + '</b></div>'; };
  /* Each of these is HTML: every word and every value in it is escaped where it is put in. The points a source gave follow its facts in a piece of their own. */
  var gave = function(v){ return v != null ? ' <span>\u2192 ' + ptNum_(v) + '</span>' : ''; };
  var src = function(s){ return PT_SRC_[s] ? t(PT_SRC_[s]) : s; };
  var mine = r.counts && r.counts.length ? r.counts : ['sales', 'collection', 'recovery'];      // only the measures that count for this person (handbook Part 354)
  var perf = f.perf ? mine.map(function(m){ return '<span>' + esc(t(PT_MEASURE_[m])) + '</span> ' + ptPct_(f.perf[m]); }).join(' · ') : esc(t('not measured'));
  var calls = f.calls == null ? esc(t('not measured'))
    : esc(bonusT_('{n} customers', { n: money(f.calls) })) + (f.dials != null ? ' · ' + esc(bonusT_('{n} dials', { n: money(f.dials) })) : '') + (f.talkSecs != null ? ' · ' + fmtDur(Math.round(f.talkSecs)) : '');
  var tasks = f.onTime == null && f.late == null ? esc(t('not measured')) : esc(bonusT_('{n} on time', { n: money(f.onTime || 0) })) + ' · ' + esc(bonusT_('{n} late', { n: money(f.late || 0) }));
  var follow = f.followup == null ? esc(t('not measured')) : esc(bonusT_('{n} customers', { n: money(f.followup) }));
  if (f.followupPaid) follow += ' · ' + esc(bonusT_('{n} paid after the visit', { n: money(f.followupPaid) }));
  if (f.followupWaiting) follow += ' · ' + esc(bonusT_('{n} waiting to be checked', { n: money(f.followupWaiting) }));
  var level = r.blacklisted ? '—' : r.level ? esc(r.level) + (r.level === 'PREMIUM' ? ' · ' + esc(r.word || '') : r.amount != null ? ' · TZS ' + money(r.amount) : '') : '—';
  var ladder = esc(r.ladder === '*' ? t('the general ladder') : r.ladder === '*half' ? t('the general ladder at half the money (PMO office role)') : r.ladder ? bonusT_('the {r} ladder', { r: r.ladder }) : t('no ladder'));
  var locked = (r.locked || []).map(function(x){
    return '<div class="note" style="margin-top:6px">' + esc(x.need ? bonusT_('{l} is locked: it needs {n} points from {s}.', { l: x.level, n: money(x.need.min), s: src(x.need.source) }) : bonusT_('{l} is locked.', { l: x.level })) + '</div>';
  }).join('');
  var next = r.next && !r.blacklisted ? '<div class="sub" style="margin-top:6px">'
    + esc(r.next.need ? bonusT_('Next: {l} at {n} points ({g} more), needs {m} points from {s}', { l: r.next.level, n: money(r.next.min), g: money(r.next.gap), m: money(r.next.need.min), s: src(r.next.need.source) })
                      : bonusT_('Next: {l} at {n} points ({g} more)', { l: r.next.level, n: money(r.next.min), g: money(r.next.gap) })) + '</div>' : '';
  var paid = '';
  if (r.paid) {
    var now = r.level === 'PREMIUM' ? (r.word || '') : (r.amount == null ? '' : r.amount);
    var then = r.paid.word ? r.paid.word : (r.paid.amount == null ? '' : r.paid.amount);
    paid = line(esc(t('Paid')), esc(String(r.paid.at || '').replace('T', ' ').slice(0, 16)) + ' · ' + esc(r.paid.by || '—'))
      + line(esc(t('At payment')), esc(r.paid.level || '—') + ' · ' + esc(bonusT_('{n} points', { n: ptNum_(r.paid.points) })) + ' · ' + (r.paid.word ? esc(r.paid.word) : 'TZS ' + money(r.paid.amount)))
      + (String(now) !== String(then) || (r.level || '') !== (r.paid.level || '') ? '<div class="note" style="margin-top:6px">' + esc(t('The ladder or the amount has changed since it was paid: what was paid is what is recorded above.')) + '</div>' : '');
  }
  var why = d.payoutsReady === false ? esc(bonusPointsTableNote_(d.file, d.note)) : esc(d.current || d.future ? t('The week is not over: it cannot be marked paid yet.')
    : r.blacklisted ? t('On the blacklist: there is nothing to pay.') : !r.level ? t('No level this week: there is nothing to pay.') : '');
  var btn = r.paid
    ? '<button class="btn w ghost danger" id="ptPayBtn" type="button" style="margin-top:10px" onclick="ptPay_(false)">' + esc(t('Take back "paid"')) + '</button>'
    : why ? '<div class="note" style="margin-top:10px">' + why + '</div>'
    : '<button class="btn w" id="ptPayBtn" type="button" style="margin-top:10px" onclick="ptPay_(true)">' + esc(t('Mark as paid')) + '</button>';
  drawer('<h3>' + esc(r.name) + '</h3><div class="sub">' + esc(r.role || '—') + ' · ' + esc(r.teams || '—') + ' · ' + esc(bonusT_('week of {a}', { a: d.weekOf })) + '</div>'
    + '<div class="facts">'
      + line(esc(t('Calls')), calls + gave(p.calls))
      + line(esc(t('Performance')), perf + gave(p.performance))
      + line(esc(t('Daily tasks')), tasks + gave(p.checklist))
      + line(esc(t('Follow-up')), follow + gave(p.followup))
      + (r.weak > 0 ? line(esc(t('Weaknesses logged')), money(r.weak) + ' <span class="mut">' + esc(t('(information only: it changes no points)')) + '</span>') : '')
      + line(esc(t('Total points')), r.total == null ? '—' : money(r.total))
      + line(esc(t('Level')), level)
      + line(esc(t('Ladder used')), ladder)
      + line(esc(t('Status')), '<span class="chip ' + ptStatusCls_(r.status) + '">' + esc(PT_STATUS_[r.status] ? t(PT_STATUS_[r.status]) : r.status) + '</span>')
      + (r.blacklisted && r.blacklistNote ? line(esc(t('Why')), esc(r.blacklistNote)) : '')
      + paid
    + '</div>' + locked + next + btn);
}
function ptPay_(paid){
  var r = S.ptOpen, d = S.pts; if (!r || !d) return;
  var b = document.getElementById('ptPayBtn'); if (b) b.disabled = true;
  srv('pointsMarkPaid', { weekOf: d.weekOf, role: r.role, name: r.name, paid: paid })
    .then(function(){ toast(paid ? t('Marked paid.') : t('Taken back.')); closeDrawer(); render({ force: true }); })
    .catch(function(e){ if (b) b.disabled = false; ptRefused_(e); });
}
function ptKeep_(){
  var d = S.pts; if (!d) return;
  srv('pointsKeepCalls', { weekOf: d.weekOf })
    .then(function(r){ toast(bonusT_('Calls kept: {n} officers.', { n: r.kept })); render({ force: true }); })
    .catch(function(e){ toast(bonusT_('NOT kept: {e}', { e: ptErr_(e) }), true); });
}

/* ---- the screen ---- */
VIEWS.pointsrep = function(){
  return modLoad_('bonus').then(function(){ return srv('pointsReport', { weekOf: S.args.weekOf || '' }); }).then(function(d){
    S.pts = d;
    S.args.weekOf = d.weekOf;                         // the arrows step from the week SHOWN, not from the blank that means "last full week"
    S.fit = 'words';
    var k = d.kpis, notes = '';
    if (d.future) {                                   // the page says it in the language shown (the server's own note for it is still in two: handbook Part 340)
      HEAD = ptBar_(d) + '<div class="note">' + esc(t('That week has not begun yet.')) + '</div>';
      S.rows = []; S.cols = []; ONROW = null; S.foot = ''; S.tail = '';
      return;
    }
    var hasLadder = bonusHeld_(d) || (d.config && Object.keys(d.config.ladders || {}).length > 0);      // a locked week keeps its levels even if today's ladder is taken off
    notes += ptSources_(d).map(function(x){ return '<div class="sub" style="margin-top:2px">' + esc(x) + '</div>'; }).join('');
    if (d.payoutsReady === false) notes = '<div class="note bad">⚠ ' + esc(bonusPointsTableNote_(d.file, d.note)) + '</div>' + notes;
    if (!hasLadder) notes = '<div class="note">' + esc(t('No ladder has been set: the points are shown, but nobody is given a level or a bonus. The admin sets one at the foot of this page.')) + '</div>' + notes;
    HEAD = ptBar_(d)
      + '<div class="kpis">'
        + kpi(t('People with points'), money(k.people), bonusT_('of {n} listed', { n: money(k.listed) }))
        + kpi(t('Total points'), money(k.points))
        + kpi(t('Average'), k.average == null ? '—' : String(k.average))
        + kpi(t('Bonus cost'), hasLadder ? 'TZS ' + money(k.cost.amount) : '—', hasLadder ? (k.cost.premium ? bonusT_('{n} in PREMIUM by word', { n: money(k.cost.premium) }) : t('if everyone were paid')) : t('no ladder'))
        + kpi(t('Marked paid'), money(k.paid), null, k.paid ? 'good' : '')
        + kpi(t('People blacklisted'), money(k.blacklisted))
      + '</div>' + notes + bonusTable_(d.amounts) + ptPilot_(d);
    /* Each figure is read by its own key: the core draws the total row from the same columns with an object of its own that has no `parts`, and a getter
       that reached into `r.parts` threw there (found in the first real-browser run). A part that was not measured is null, so a column nobody was measured in
       has a blank total and not a nought. The copy keeps every field of the row: the card and the payment read the row they are handed. */
    S.rows = (d.rows || []).map(function(r){
      var o = {}, p = r.parts || {}, k;
      for (k in r) if (Object.prototype.hasOwnProperty.call(r, k)) o[k] = r[k];
      o.pcalls = p.calls == null ? null : p.calls; o.pperf = p.performance == null ? null : p.performance;
      o.ptasks = p.checklist == null ? null : p.checklist; o.pfollow = p.followup == null ? null : p.followup;
      o.weak = r.weak > 0 ? r.weak : null;     // the weaknesses logged on the Recommendations tab (handbook Part 265): information, never part of a total
      return o;
    });
    /* The columns that only a ladder fills (level, bonus, word, paid) are drawn only once a ladder is set: before it, the screen is what the pilot is for (what each person
       earned and from what), not four empty columns. The status column is drawn only when some row needs a look. */
    var showStatus = S.rows.some(function(r){ return !!PT_STATUS_TABLE_[r.status]; });
    S.cols = [col('role', t('Role')), col('name', t('Name')),
      col('pcalls', t('Calls'), 'num'), col('pperf', t('Performance'), 'num'), col('ptasks', t('Tasks'), 'num'), col('pfollow', t('Follow-up'), 'num'),
      col('total', t('Total'), 'num')];
    /* THE WEAKNESSES LOGGED AGAINST A PERSON THAT WEEK, on the Recommendations tab (handbook Part 265; the owner's "feeds points"): a column of its own after the total, drawn only when
       somebody has one. It is information: it is in no source, no weight and no total, so no person's points, level or bonus moves by it until the owner gives it a number. */
    if (S.rows.some(function(r){ return r.weak > 0; })) S.cols.push(col('weak', t('Weaknesses'), 'num'));
    if (hasLadder) S.cols.push(
      { key: 'level', label: t('Level'), kind: 'chip', get: function(r){ return r.blacklisted ? '' : (r.level || ''); }, chip: function(r){ return r.locked && r.locked.length ? 'warn' : r.level ? 'ok' : 'mut'; } },
      col('amount', t('Bonus (TZS)'), 'money'),
      col('word', t('Word')));
    if (showStatus) S.cols.push(
      { key: 'status', label: t('Status'), kind: 'chip', get: function(r){ return PT_STATUS_TABLE_[r.status] ? t(PT_STATUS_TABLE_[r.status]) : ''; }, chip: function(r){ return ptStatusCls_(r.status); } });
    if (hasLadder) S.cols.push(
      { key: 'paidcol', label: t('Paid'), kind: 'chip', get: function(r){ return r.paid ? t('Yes') : ''; }, chip: function(r){ return r.paid ? 'ok' : 'mut'; } });
    // The list of a person's teams is the LAST column, whichever of the columns above are drawn (handbook Part 326: "anywhere else that sounds similar since some staff have 20 teams
    // and its so vast", the owner, 26 Dec 2026).
    S.cols.push(col('teams', t('Teams')));
    ONROW = ptRow_;
    // the role sorter on the list card's title line (bonus.js: one for the three lists)
    S.listHead = bonusRoleBox_(S.rows);
    S.foot = bonusT_('{n} listed', { n: money(S.rows.length) }) + ' · ' + t('tap a row for the details and to mark it paid') + ' · ' + t('blank = not measured');
    S.tail = ptTail_(d);
  });
};

/* =====================================================================================
   THE ADMIN'S THREE CARDS, under the table (S.tail, as accom.js and deduct.js draw theirs). Each is read fresh, saved whole, and
   told in words when it was refused; a row that cannot be read is said in red and is only started afresh when the admin agrees.
   ===================================================================================== */
function ptTail_(d){ return d && d.config && allowed('settings') ? ptWeightsCard_(d) + ptLadderCard_(d) + ptBlackCard_(d) : ''; }
/** `what` is the row's name, already in the language shown. */
function ptBroken_(src, what){
  return src === 'invalid'
    ? '<div class="note bad">' + esc(bonusT_('The {w} row in Settings cannot be read: it reads as not set until you save here (you are asked first) or correct it in Settings.', { w: what })) + '</div>' : '';
}
/** `what` is what was saved, already in the language shown. */
function ptSaved_(what){ S.ptDraft = {}; toast(bonusT_('Saved: {w}.', { w: what })); render({ force: true }); }
function ptRefused_(e){ toast(bonusT_('NOT saved: {e}', { e: ptErr_(e) }), true); }
function ptAsk_(invalid){ return !invalid || confirm(t('This row cannot be read. Saving starts it afresh and writes over what is there. Go on?')); }
/** A ladder by its name: the general one, or a role's own. */
function ptLadderName_(role){ return role === '*' ? t('the general ladder') : bonusT_('the {r} ladder', { r: role }); }

var PT_WLABELS_ = [['calls', 'Calls: points for each customer talked to'],
  ['performance', 'Performance: points for each percentage point'],
  ['perfCap', 'The most one measure may count (%)'],
  ['checklist', 'A daily task on time'], ['checklistLate', 'A daily task late'],
  ['followup', 'An imprest follow-up customer visited'],
  ['followupPaid', 'Extra: a verified visit whose customer then paid']];
/* THE WEIGHTS OF EACH ROLE (handbook Part 354; the owner, 29 Dec 2026: "infact i should set the Point weights by role as we set accomodation benchmarks" · "but put the initials there"): one role at a time,
   its boxes already holding its starting values (what the role works on: the other measures at 0), and the general ones every role starts from. */
var PT_RLABELS_ = [['calls', 'Calls: points for each customer talked to'], ['sales', 'Sales: points for each percentage point'], ['collection', 'Collection: points for each percentage point'],
  ['recovery', 'Recovery: points for each percentage point'], ['early', 'Early Collection: points for each percentage point'], ['perfCap', 'The most one measure may count (%)'],
  ['checklist', 'A daily task on time'], ['checklistLate', 'A daily task late'], ['followup', 'An imprest follow-up customer visited'], ['followupPaid', 'Extra: a verified visit whose customer then paid']];
function ptWRole_(d){ return S.ptWRole || (d.roles || [])[0] || '*'; }
function ptWeightsCard_(d){
  var role = ptWRole_(d), one = role !== '*', saved = (d.config.roleWeights || {})[role];
  var w = one ? Object.assign({}, (d.config.roleStarts || {})[role], saved) : (d.config.weights || {}), def = (one ? (d.config.roleStarts || {})[role] : d.config.defaults) || {};
  var pre = one ? 'ptR_' : 'ptW_', src = d.config.source || {};
  var opts = '<option value="*"' + (one ? '' : ' selected') + '>' + esc(t('General (every role with none of its own)')) + '</option>'
    + (d.roles || []).map(function(r){ return '<option value="' + esc(r) + '"' + (role === r ? ' selected' : '') + '>' + esc(r) + ((d.config.roleWeights || {})[r] ? ' · ' + esc(t('own weights')) : '') + '</option>'; }).join('');
  return '<div class="card" id="ptWeightsCard"><div class="card-h">' + esc(t('Point weights')) + '<span class="sub">' + esc(t('admin only')) + '</span></div><div style="padding:12px 14px">'
    + ptBroken_(src.weights, t('points weights')) + ptBroken_(src.roleWeights, t('role weights'))
    + '<div class="fld" style="max-width:420px;margin:0 0 6px"><label for="ptWeightsRole">' + esc(t('Role')) + '</label><select id="ptWeightsRole" onchange="ptWeightsPick_(this.value)">' + opts + '</select></div>'
    + (one ? '<div class="sub" style="margin:0 0 4px">' + esc(saved ? t('This role has its own weights.') : t('This role uses the starting values until you save.')) + '</div>'
      + '<div class="sub" style="margin:0 0 8px">' + esc(t('Only what this role works on counts: a measure at 0 gives no points.')) + '</div>'
      : '<div class="sub" style="margin:0 0 8px">' + esc(t('The starting values are mine, not yours: the pilot is what shows which fit.')) + '</div>')
    + '<div class="facts" style="max-width:640px">'
    + (one ? PT_RLABELS_ : PT_WLABELS_).map(function(p){ return ptField_(esc(t(p[1])) + ' <span class="sub">' + esc(bonusT_('(starting {n})', { n: def[p[0]] })) + '</span>', ptIn_(pre + p[0], w[p[0]], ' type="number" min="0" step="any"')); }).join('')
    + '</div><button class="btn" type="button" onclick="ptWeightsSave_()">' + esc(t('Save')) + '</button>'
    + ((one ? saved : src.weights !== 'none') ? '<button class="btn ghost" type="button" style="margin-left:6px" onclick="ptWeightsClear_()">' + esc(t('Back to the starting values')) + '</button>' : '')
    + '</div></div>';
}
function ptWeightsRedraw_(){ var c = document.getElementById('ptWeightsCard'); if (c && S.pts && S.pts.config) { c.outerHTML = ptWeightsCard_(S.pts); S.tail = ptTail_(S.pts); } }
function ptWeightsPick_(role){
  S.ptWRole = role || '*';
  var dr = ptDraft_(); Object.keys(dr).forEach(function(k){ if (k.indexOf('ptR_') === 0) delete dr[k]; });
  ptWeightsRedraw_();
  var sel = document.getElementById('ptWeightsRole'); if (sel) sel.focus();
}
function ptWeightsSave_(){
  var d = S.pts, role = ptWRole_(d), one = role !== '*', weights = {};
  (one ? PT_RLABELS_ : PT_WLABELS_).forEach(function(p){ weights[p[0]] = ptBox_((one ? 'ptR_' : 'ptW_') + p[0]); });
  var src = d.config.source || {}, invalid = (one ? src.roleWeights : src.weights) === 'invalid';
  if (!ptAsk_(invalid)) return;
  srv('pointsConfigSave', one ? { what: 'roleWeights', role: role, weights: weights, overwriteUnreadable: invalid ? true : undefined }
                              : { what: 'weights', weights: weights, overwriteUnreadable: invalid ? true : undefined })
    .then(function(){ ptSaved_(one ? bonusT_('the weights of {r}', { r: role }) : t('the weights')); }).catch(ptRefused_);
}
function ptWeightsClear_(){
  var d = S.pts, role = ptWRole_(d), one = role !== '*';
  if (!confirm(one ? bonusT_('Put the weights of {r} back to their starting values?', { r: role }) : t('Put every weight back to its starting value?'))) return;
  var invalid = !one && d.config.source && d.config.source.weights === 'invalid';
  srv('pointsConfigClear', one ? { what: 'roleWeights', role: role } : { what: 'weights', overwriteUnreadable: invalid ? true : undefined })
    .then(function(){ ptSaved_(one ? bonusT_('the weights of {r}', { r: role }) : t('the starting weights')); }).catch(ptRefused_);
}

function ptLadderRole_(){ return S.ptRole || '*'; }
function ptLadderCard_(d){
  var roles = d.roles || [], ladders = d.config.ladders || {}, role = ptLadderRole_();
  var by = {}; (ladders[role] || []).forEach(function(x){ by[x.level] = x; });
  var opts = '<option value="*"' + (role === '*' ? ' selected' : '') + '>' + esc(t('The general ladder (every role with none of its own)')) + (ladders['*'] ? ' · ' + esc(t('set')) : '') + '</option>'
    + roles.map(function(r){ return '<option value="' + esc(r) + '"' + (role === r ? ' selected' : '') + '>' + esc(r) + (ladders[r] ? ' · ' + esc(t('has its own')) : '') + '</option>'; }).join('');
  var src = function(id, sel){
    return '<select id="' + id + '" onchange="ptD_(this)" aria-label="' + esc(t('Activity condition')) + '"><option value="">—</option>'
      + ['calls', 'performance', 'checklist', 'followup'].map(function(s){ return '<option value="' + s + '"' + (sel === s ? ' selected' : '') + '>' + esc(t(PT_SRC_[s])) + '</option>'; }).join('') + '</select>';
  };
  var rows = PT_LEVELS_.map(function(L){
    var x = by[L] || {}, need = x.need || {};
    var pre = 'ptL_' + L + '_';
    return '<tr><td><b>' + L + '</b></td>'
      + '<td>' + ptIn_(pre + 'min', x.min, ' type="number" min="0" step="1" style="width:90px" aria-label="' + esc(t('Points it begins at')) + '"') + '</td>'
      + '<td>' + (L === 'PREMIUM' ? ptIn_(pre + 'word', x.word, ' maxlength="20" style="width:120px" placeholder="PREMIUM" aria-label="' + esc(t('The word')) + '"') : ptIn_(pre + 'bonus', x.bonus, ' type="number" min="0" step="1" style="width:110px" aria-label="' + esc(t('Bonus (TZS)')) + '"')) + '</td>'
      + '<td>' + src(pre + 'src', ptV_(pre + 'src', need.source || '')) + ' ' + ptIn_(pre + 'nmin', need.min, ' type="number" min="1" step="1" style="width:80px" aria-label="' + esc(t('Points the condition asks for')) + '"') + '</td></tr>';
  }).join('');
  return '<div class="card" id="ptLadderCard"><div class="card-h">' + esc(t('Level ladders')) + '<span class="sub">' + esc(t('admin only')) + '</span></div><div style="padding:12px 14px">'
    + ptBroken_(d.config.source && d.config.source.ladders, t('points ladders'))
    + '<div class="fld" style="max-width:520px;margin:0 0 8px"><label for="ptLadderRole">' + esc(t('Role')) + '</label><select id="ptLadderRole" onchange="ptLadderPick_(this.value)" aria-label="' + esc(t('Role')) + '">' + opts + '</select></div>'
    + (ladders[role] ? '<div class="sub" style="margin:0 0 8px">' + esc(t('This ladder is set.')) + '</div>'
                     : '<div class="note" style="margin:0 0 8px">' + esc(role === '*' ? t('The general ladder is not set. Fill in one or more levels, then save.') : t('This role has no ladder of its own: it uses the general one, if there is one. Fill in one or more levels, then save.')) + '</div>')
    + ((d.amounts || []).some(function(a){ return a.role === role && a.half; }) || role === '*'
        ? '<div class="note" style="margin:0 0 8px">' + esc(t('The PMO office roles (Early Collection, PMO Collection, Recovery) get half the money of the general ladder; points are counted the same. A ladder typed for the role itself is paid as typed.')) + '</div>'
        : '')
    + '<div class="scroll"><table class="tbl"><thead><tr><th>' + esc(t('Level')) + '</th><th>' + esc(t('Begins at')) + '</th><th>' + esc(t('Bonus (TZS) or word')) + '</th><th>' + esc(t('Activity condition (optional)')) + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
    + '<div class="sub" style="margin:6px 0 8px">' + esc(t('A level left empty is not in the ladder. PREMIUM is paid by a word, not an amount. An activity condition holds a level back until one source has given at least that many points.')) + '</div>'
    + '<button class="btn" type="button" onclick="ptLadderSave_()">' + esc(t('Save')) + '</button>'
    + (ladders[role] ? '<button class="btn ghost" type="button" style="margin-left:6px" onclick="ptLadderClear_()">' + esc(t('Take this ladder off')) + '</button>' : '')
    + '</div></div>';
}
function ptLadderRedraw_(){ var c = document.getElementById('ptLadderCard'); if (c && S.pts && S.pts.config) { c.outerHTML = ptLadderCard_(S.pts); S.tail = ptTail_(S.pts); } }
function ptLadderPick_(role){
  S.ptRole = role || '*';
  var dr = ptDraft_(); Object.keys(dr).forEach(function(k){ if (k.indexOf('ptL_') === 0) delete dr[k]; });
  ptLadderRedraw_();
  var s = document.getElementById('ptLadderRole'); if (s) s.focus();
}
function ptUseSuggestion_(){
  var sug = S.pts && S.pts.suggest; if (!sug) return;
  var dr = ptDraft_(); Object.keys(dr).forEach(function(k){ if (k.indexOf('ptL_') === 0) delete dr[k]; });
  sug.forEach(function(x){ dr['ptL_' + x.level + '_min'] = String(x.min); });
  ptLadderRedraw_();
  var c = document.getElementById('ptLadderCard'); if (c && c.scrollIntoView) c.scrollIntoView();
  toast(ptLadderRole_() === '*' ? t('The starting points are filled into the general ladder: add the bonus, then save.') : bonusT_('The starting points are filled into the {r} ladder: add the bonus, then save.', { r: ptLadderRole_() }));
}
function ptLadderSave_(){
  var d = S.pts, role = ptLadderRole_(), levels = [];
  PT_LEVELS_.forEach(function(L){
    var pre = 'ptL_' + L + '_';
    var min = ptBox_(pre + 'min'), bonus = L === 'PREMIUM' ? '' : ptBox_(pre + 'bonus'), word = L === 'PREMIUM' ? ptBox_(pre + 'word') : '';
    var nsrc = ptBox_(pre + 'src'), nmin = ptBox_(pre + 'nmin');
    if (min === '' && bonus === '' && word === '' && nsrc === '' && nmin === '') return;              // a level with nothing typed is not in this ladder
    levels.push({ level: L, min: min, bonus: bonus, word: word, needSource: nsrc, needMin: nmin });
  });
  var invalid = d.config.source && d.config.source.ladders === 'invalid';
  if (!ptAsk_(invalid)) return;
  srv('pointsConfigSave', { what: 'ladder', role: role, levels: levels, overwriteUnreadable: invalid ? true : undefined })
    .then(function(){ ptSaved_(ptLadderName_(role)); }).catch(ptRefused_);
}
function ptLadderClear_(){
  var role = ptLadderRole_();
  if (!confirm(role === '*' ? t('Take off the general ladder? Nobody is given a level by it any more.') : bonusT_('Take off the {r} ladder? Nobody is given a level by it any more.', { r: role }))) return;
  srv('pointsConfigClear', { what: 'ladder', role: role })
    .then(function(){ ptSaved_(t('the ladder is off')); }).catch(ptRefused_);
}

function ptBlackText_(d){ return (d.config.blacklist || []).map(function(e){ return e.name + (e.note ? ' | ' + e.note : ''); }).join('\n'); }
function ptBlackCard_(d){
  var list = d.config.blacklist || [];
  return '<div class="card" id="ptBlackCard"><div class="card-h">' + esc(t('Blacklist')) + '<span class="sub">' + esc(t('admin only')) + '</span></div><div style="padding:12px 14px">'
    + ptBroken_(d.config.source && d.config.source.blacklist, t('blacklist'))
    + '<div class="sub" style="margin:0 0 6px">' + esc(t('One name on each line, and an optional reason after "|". They are shown with their points and are given no level and no bonus.')) + '</div>'
    + '<textarea id="ptBlackText" rows="6" style="width:100%;max-width:640px" oninput="ptD_(this)">' + esc(ptV_('ptBlackText', ptBlackText_(d))) + '</textarea>'
    + '<div style="margin-top:8px"><button class="btn" type="button" onclick="ptBlackSave_()">' + esc(t('Save')) + '</button>'
    + (list.length ? '<button class="btn ghost" type="button" style="margin-left:6px" onclick="ptBlackClear_()">' + esc(t('Empty the list')) + '</button>' : '') + '</div>'
    + '</div></div>';
}
function ptBlackSave_(){
  var d = S.pts, text = (document.getElementById('ptBlackText') || {}).value || '';
  var invalid = d.config.source && d.config.source.blacklist === 'invalid';
  if (!ptAsk_(invalid)) return;
  srv('pointsConfigSave', { what: 'blacklist', list: text, overwriteUnreadable: invalid ? true : undefined })
    .then(function(){ ptSaved_(t('the blacklist')); }).catch(ptRefused_);
}
function ptBlackClear_(){
  if (!confirm(t('Empty the whole blacklist?'))) return;
  var invalid = S.pts.config.source && S.pts.config.source.blacklist === 'invalid';
  if (!ptAsk_(invalid)) return;
  srv('pointsConfigClear', { what: 'blacklist', overwriteUnreadable: invalid ? true : undefined })
    .then(function(){ ptSaved_(t('the blacklist is empty')); }).catch(ptRefused_);
}
