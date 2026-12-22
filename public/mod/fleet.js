/* fleet -- a screen of HOPE PMO's portal, split out of public/app.html and fetched the first
   time its tab opens (see modLoad_ in app.html). Plain script, no build step: every
   function here is a global exactly as it was inside app.html, and it may use any helper
   the core page defines. Bump `var BUILD` in app.html whenever this file changes -- the
   loader fetches it as /mod/fleet.js?v=BUILD. */

/* =====================================================================================
   THE CARS, ON THE COMPUTER (22 Dec 2026, handbook Part 283):
     "But as admin I should see that gateway too.. or we should have it at role access so that I allow those who aren't drivers who can have it.
      For supervisory purposes"                                                                                                  -- the owner
   The phone's car button has had it since Part 281; here it is a screen of the portal (the tab `fleet`, the same tick): two dates (yesterday to today unless chosen), the cars
   with what each did in them, and the drivers' reports (kilometres, fuel, car wash, faults), a row opening its photos. The page works out nothing: it draws what the server
   answered. Choosing a part asks nothing again, except the two that have their own answer (the faults not repaired, the fuel cards), asked the first time they are opened.
   Server side: api/_lib/fleet-watch.js (fleetBoard, fleetPhoto) and api/_lib/fleet-records.js (the fault's status and cost, the fuel cards; handbook Part 284). (The
   phone's own screens are public/mod/fleetdriver.js.)

   THE REST OF THE OLD FLEET APP'S RECORDS (Part 284, db/RUN-ME-135): a fault is Pending, Needs garage or Resolved, with what the garage charged; each team has a fuel card
   whose left is what was set less the fuel reported since. Looking is the tick's; changing either is the admin's, and the server says who is the admin (`admin`).
   ===================================================================================== */
var FL_ = { part: 'cars', shot: 0, faults: [], card: null };
var FL_PARTS_ = [['cars', 'Magari / Cars'], ['km', 'Kilomita / Kilometres'], ['fuel', 'Mafuta / Fuel'], ['wash', 'Kuosha gari / Car wash'], ['fault', 'Hitilafu / Faults'],
  ['open', 'Hazijarekebishwa / Not repaired'], ['cards', 'Kadi za mafuta / Fuel cards']];
var FL_ASK_ = { open: 'fleetFaultsOpen', cards: 'fleetCards' };      // the parts with their own answer
var FL_KINDS_ = { morning: 'Asubuhi / Morning', evening: 'Jioni / Evening', fuel: 'Mafuta / Fuel', wash: 'Kuosha gari / Car wash', fault: 'Hitilafu / Fault' };
var FL_STATUS_ = { pending: 'Inasubiri / Pending', garage: 'Inahitaji gereji / Needs garage', fixed: 'Imerekebishwa / Resolved' };   // the server's FAULT_STATUS (a test holds them equal)

function flPills_(){
  return '<div style="margin:10px 0">' + FL_PARTS_.map(function(p){
    return '<button class="btn sm' + (FL_.part === p[0] ? '' : ' ghost') + '" type="button" onclick="return flPart_(\'' + p[0] + '\')" style="margin:0 6px 6px 0">' + p[1] + '</button>';
  }).join('') + '</div>';
}
function flDates_(d){
  return bar('<span class="mut" style="font-size:12px">Kuanzia / From</span><input type="date" id="flFrom" data-arg="from" value="' + esc(d.from || '') + '">'
    + '<span class="mut" style="font-size:12px">Hadi / To</span><input type="date" id="flTo" data-arg="to" value="' + esc(d.to || '') + '">');
}
/** Litres as they were typed (the money format would round a half litre away). */
function flLitres_(v){ return (Math.round((Number(v) || 0) * 100) / 100).toLocaleString('en-US'); }
function flTick_(v){ return v == null ? '' : (v ? '\u2713' : '\u2717'); }

/** The figures and notes above every part. */
function flHead_(d){
  var t = d.totals || {};
  var head = flDates_(d)
    + (d.swapped ? '<div class="note">Tarehe ya mwisho ilikuwa kabla ya ya kuanzia, kwa hiyo zimebadilishwa. / The end date was before the start date, so the two were swapped.</div>' : '')
    + (d.capped ? '<div class="note">Dirisha limepunguzwa hadi siku ' + d.days + ' kabla ya tarehe ya mwisho. / The window was cut to the ' + d.days + ' days before the end date.</div>' : '')
    + (d.note ? '<div class="note bad">\u26A0 ' + esc(d.note) + '</div>' : '');
  if (d.noTeam) return head + '<div class="note bad">\u26A0 Msimbo wako hauna timu, kwa hiyo hakuna cha kuonyesha. / Your code holds no teams, so there is nothing to show.</div>';
  if (d.ready === false) return head;
  return head + '<div class="kpis">'
    + kpi('Magari / Cars', money(t.cars || 0), t.noDriver ? money(t.noDriver) + ' bila dereva / without a driver' : 'yaliyo na dereva / with a driver: ' + money(t.cars || 0), t.noDriver ? 'warnc' : '')
    + kpi('Ripoti / Reports', money(t.reports || 0), (d.from || '') + ' \u2192 ' + (d.to || ''))
    + kpi('Mafuta / Fuel (TZS)', money(t.fuelCost || 0), flLitres_(t.litres) + ' L')
    + kpi('Kuosha gari / Car wash (TZS)', money(t.washCost || 0), money(t.washes || 0) + ' mara / times')
    + kpi('Hitilafu / Faults', money(t.faults || 0), d.repairs && t.faults ? 'kati ya hizo / of these: ' + money(t.open || 0) + ' hazijarekebishwa / not repaired'
        + (t.repairCost ? ' \u00B7 gereji / garage TZS ' + money(t.repairCost) : '') : '', t.faults ? 'warnc' : '')
    + '</div>' + flPills_() + flPartNote_(d);
}

/** What the part chosen has to say for itself: its own answer on the way, a failure, or a file the database has not been given. */
function flPartNote_(d){
  var k = FL_.part, say = function(words){ return '<div class="note bad">\u26A0 ' + esc(words) + '</div>'; };
  if (k === 'fault') return d.repairs === false && d.repairNote ? say(d.repairNote) : '';
  if (!FL_ASK_[k]) return '';
  var a = d[k];
  if (!a) return '<div class="note">Inapakia\u2026 / Loading\u2026</div>';
  if (a.error) return say(a.error);
  return a.ready === false ? say(a.note || '') : '';
}

/** THE CARS: one row each, what it did in these days. */
function flCars_(d){
  S.rows = d.cars || [];
  S.cols = [
    col('plate', 'Gari / Plate'),
    col('team', 'Timu / Team'),
    col('zone', 'Zone'),
    // the total row has no plate: it names nobody
    { key: 'driver', label: 'Dereva / Driver', get: function(r){ return !r.plate ? '' : r.earlier ? 'Gari la awali / An earlier car' : (r.driver || 'Hakuna / None'); } },
    { key: 'odometer', label: 'Km', kind: 'money', total: false },
    { key: 'morning', label: 'Asubuhi / Morning', kind: 'num' },
    { key: 'evening', label: 'Jioni / Evening', kind: 'num' },
    { key: 'litres', label: 'Lita / Litres', kind: 'num', total: false },
    { key: 'fuelCost', label: 'Mafuta / Fuel (TZS)', kind: 'money' },
    { key: 'washCost', label: 'Kuosha / Wash (TZS)', kind: 'money' },
    { key: 'faults', label: 'Hitilafu / Faults', kind: 'num' }];
  if (d.repairs) S.cols.push({ key: 'open', label: 'Hazijarekebishwa / Not repaired', kind: 'num' }, { key: 'repairCost', label: 'Gereji / Garage (TZS)', kind: 'money' });
  S.cols.push({ key: 'last', label: 'Ripoti ya mwisho / Last report', kind: 'dt' });
  ONROW = null;
  S.foot = money((d.cars || []).length) + ' magari / cars \u00B7 Asubuhi na Jioni ni ripoti za kilomita zilizotumwa / Morning and Evening are the kilometre reports sent'
    + ' \u00B7 Km ni ya mwisho ya jioni / Km is the last evening figure';
}

/** ONE KIND OF REPORT: a row each, newest first; a tap opens its photos. */
function flReports_(d){
  var part = FL_.part;
  S.rows = (d.rows || []).filter(function(r){ return part === 'km' ? (r.kind === 'morning' || r.kind === 'evening') : r.kind === part; });
  var cols = [{ key: 'at', label: 'Wakati / When', kind: 'dt' }];
  if (part === 'km') cols.push({ key: 'kind', label: 'Aina / Entry', get: function(r){ return FL_KINDS_[r.kind] || r.kind; } });
  cols.push(col('plate', 'Gari / Plate'), col('team', 'Timu / Team'), col('zone', 'Zone'), col('driver', 'Dereva / Driver'));
  if (part === 'km') cols.push({ key: 'odometer', label: 'Km', kind: 'money', total: false },
    { key: 'oil', label: 'Mafuta ya injini / Oil', get: function(r){ return flTick_(r.oil); } },
    { key: 'water', label: 'Maji / Water', get: function(r){ return flTick_(r.water); } },
    { key: 'tyres', label: 'Matairi / Tyres', get: function(r){ return flTick_(r.tyres); } });
  if (part === 'fuel') cols.push({ key: 'litres', label: 'Lita / Litres', kind: 'num', total: false });
  if (part === 'fuel' || part === 'wash') cols.push({ key: 'cost', label: 'Gharama / Cost (TZS)', kind: 'money' });
  if (part === 'fault') cols.push({ key: 'fault', label: 'Aina ya hitilafu / Fault', get: function(r){ return r.fault || '\u2014'; } });
  cols.push(col('note', 'Maelezo / Note'));
  if (part === 'fault' && d.repairs) cols.push.apply(cols, flRepairCols_());
  S.cols = cols;
  ONROW = flReport_;
  S.foot = money(S.rows.length) + ' ripoti / reports \u00B7 gusa safu kuona picha / tap a row for the photos';
}

function flChip_(r){ return r.status === 'fixed' ? 'ok' : r.status === 'garage' ? 'bad' : 'warn'; }
function flRepairCols_(){
  return [{ key: 'status', label: 'Hali / Status', kind: 'chip', get: function(r){ return FL_STATUS_[r.status] || ''; }, chip: flChip_ },
    { key: 'repairCost', label: 'Gereji / Garage (TZS)', kind: 'money' }];
}

/** THE FAULTS NOT REPAIRED, whenever they were reported, the longest waiting first; a tap opens the fault. */
function flOpen_(d){
  S.rows = (d.open || {}).rows || [];
  S.cols = [{ key: 'days', label: 'Siku / Days', kind: 'num', total: false }, { key: 'at', label: 'Iliripotiwa / Reported', kind: 'dt' }, col('plate', 'Gari / Plate'), col('team', 'Timu / Team'),
    col('zone', 'Zone'), col('driver', 'Dereva / Driver'), { key: 'fault', label: 'Aina ya hitilafu / Fault', get: function(r){ return r.plate ? (r.fault || '\u2014') : ''; } },
    col('note', 'Maelezo / Note')].concat(flRepairCols_());
  ONROW = flReport_;
  S.foot = money(S.rows.length) + ' hitilafu za tarehe yoyote ambazo hazijarekebishwa / faults of any date not yet repaired \u00B7 siku ni tangu iliporipotiwa / days are since it was reported';
}

/** THE FUEL CARDS: a row for each team with a car or a card; a tap opens the card. */
function flCards_(d){
  S.rows = (d.cards || {}).rows || [];
  S.cols = [col('team', 'Timu / Team'), col('zone', 'Zone'), col('plates', 'Magari / Cars'),
    { key: 'number', label: 'Kadi / Card', get: function(r){ return !r.team ? '' : r.card ? (r.number || '\u2014') : 'Hakuna / None'; } },
    { key: 'balance', label: 'Salio lililowekwa / Balance set (TZS)', kind: 'money' },
    { key: 'setAt', label: 'Lini / When set', kind: 'dt' },
    { key: 'fills', label: 'Mara / Fills', kind: 'num' },
    { key: 'spent', label: 'Mafuta tangu hapo / Fuel since (TZS)', kind: 'money' },
    { key: 'left', label: 'Kilichobaki / Left (TZS)', kind: 'money' },
    col('by', 'Aliyeweka / Set by')];
  ONROW = flCard_;
  S.foot = 'Kilichobaki ni salio lililowekwa ukiondoa mafuta yaliyoripotiwa tangu hapo / Left is what was set less the fuel reported since';
}

/** The screen from what the server answered and the part chosen. Drawn again, with no new ask, when another part is tapped. */
function flDraw_(){
  var d = S.fl || {};
  HEAD = flHead_(d);
  if (d.noTeam || d.ready === false) { S.rows = []; S.cols = []; ONROW = null; S.foot = ''; return; }
  if (FL_.part === 'cars') flCars_(d);
  else if (FL_.part === 'open') flOpen_(d);
  else if (FL_.part === 'cards') flCards_(d);
  else flReports_(d);
}

/** A part's own answer, kept with this visit's board; a failure is said on the screen, and a tap on the part asks again. */
function flAsk_(k){
  var d = S.fl || {};
  return srv(FL_ASK_[k], {}).then(function(a){ d[k] = a; }, function(e){ d[k] = { error: String((e && e.message) || e), rows: [] }; });
}

VIEWS.fleet = function(){
  return srv('fleetBoard', { from: S.args.from || '', to: S.args.to || '' }).then(function(d){
    S.fl = d;
    var k = FL_.part;
    if (!FL_ASK_[k] || d.noTeam || d.ready === false) { flDraw_(); return; }
    return flAsk_(k).then(function(){ if (S.view === 'fleet' && S.fl === d) flDraw_(); });
  });
};

/** A part was tapped: the same answer, another part (or the part's own, the first time). */
function flPart_(k){
  FL_.part = FL_PARTS_.some(function(p){ return p[0] === k; }) ? k : 'cars';
  var d = S.fl || {}, part = FL_.part, ask = !!FL_ASK_[part] && !d.noTeam && d.ready !== false && (!d[part] || !!d[part].error);
  if (ask) delete d[part];
  flDraw_();
  paint(true);
  if (ask) flAsk_(part).then(function(){ if (S.view === 'fleet' && S.fl === d && FL_.part === part) { flDraw_(); paint(true); } });
  return false;
}

function flFact_(label, value){ return value === '' || value == null ? '' : '<div class="frow"><span>' + label + '</span><b>' + esc(value) + '</b></div>'; }

/** ONE FAULT OF A REPORT: what it is, and, once the database has the repair columns, its status, what the garage charged and who closed it; the admin's own way to change them. */
function flFault_(x, i, admin){
  var words = x.note || x.fault ? '<div class="note">' + esc((x.fault ? x.fault + ': ' : '') + (x.note || '')) + '</div>' : '';
  if (x.kind !== 'fault' || !x.id) return words;
  var cost = x.repairCost == null ? '' : x.repairCost;
  return words + '<div class="facts">'
    + flFact_('Hali / Status', FL_STATUS_[x.status] || '') + flFact_('Gharama ya gereji / Garage cost (TZS)', cost === '' ? '' : money(cost))
    + flFact_('Aliyefunga / Closed by', x.closedBy ? x.closedBy + (x.closedAt ? ' \u00B7 ' + eatDt_(x.closedAt) : '') : '')
    + (!admin ? '' : '<div class="fld" style="margin-top:8px"><label>Hali mpya / New status</label><select id="flSt' + i + '">'
      + Object.keys(FL_STATUS_).map(function(k){ return '<option value="' + k + '"' + (x.status === k ? ' selected' : '') + '>' + FL_STATUS_[k] + '</option>'; }).join('') + '</select></div>'
      + '<div class="fld"><label>Gharama ya gereji (TZS) / Garage cost</label><input id="flCost' + i + '" type="text" inputmode="numeric" value="' + esc(cost) + '"></div>'
      + '<button class="btn sm" type="button" id="flSave' + i + '" onclick="return flFaultSave_(' + i + ')">Hifadhi / Save</button>')
    + '</div>';
}
function flFaultSave_(i){
  var x = FL_.faults[i];
  if (!x) return false;
  var st = ($('#flSt' + i) || {}).value, cost = ($('#flCost' + i) || {}).value, b = $('#flSave' + i);
  if (b) b.disabled = true;
  srv('fleetFaultSet', { id: x.id, status: st, cost: cost, key: x.plate, what: st, team: x.team })     // key, what and team are what the audit record keeps
    .then(function(){ toast('Imehifadhiwa. / Saved.'); closeDrawer(); render({ force: true }); })
    .catch(function(e){ if (b) b.disabled = false; toast('Haikuhifadhiwa / NOT saved: ' + String((e && e.message) || e), true); });
  return false;
}

/** ONE REPORT: what was sent, and its photos, one request each, in order. */
function flReport_(r){
  var id = 'flPics' + (++FL_.shot), d = S.fl || {};
  var from = FL_.part === 'open' ? (d.open || {}) : d;       // the list the row was tapped in
  var same = (from.rows || []).filter(function(x){ return x.report === r.report; });      // a fault report: every fault of it
  FL_.faults = same;
  drawer('<h3>' + esc(r.plate) + ' \u00B7 ' + esc(FL_KINDS_[r.kind] || r.kind) + '</h3><div class="sub">' + esc(r.at ? eatDt_(r.at) + ' EAT' : '') + '</div>'
    + '<div class="facts">'
      + flFact_('Timu / Team', r.team) + flFact_('Zone', r.zone) + flFact_('Dereva / Driver', r.driver)
      + flFact_('Km', r.odometer == null ? '' : money(r.odometer))
      + flFact_('Lita / Litres', r.litres == null ? '' : flLitres_(r.litres))
      + flFact_('Gharama / Cost (TZS)', r.cost == null ? '' : money(r.cost))
      + flFact_('Mafuta ya injini / Oil', flTick_(r.oil)) + flFact_('Maji / Water', flTick_(r.water)) + flFact_('Matairi / Tyres', flTick_(r.tyres))
    + '</div>'
    + same.map(function(x, i){ return flFault_(x, i, !!from.admin); }).join('')
    + (r.photos ? '<h4 style="margin:14px 0 4px">Picha / Photos (' + r.photos + ')</h4><div id="' + id + '"><div class="sub">Inapakia picha\u2026 / Loading the photos\u2026</div></div>' : ''));
  if (r.photos) flPics_(id, r.report, r.photos, []);
}

/** ONE TEAM'S CARD: what it holds, and, for the admin, a top-up, a new balance or its number. */
function flCard_(r){
  var a = (S.fl || {}).cards || {};
  FL_.card = r;
  drawer('<h3>Kadi ya mafuta / Fuel card \u00B7 ' + esc(r.team) + '</h3><div class="sub">' + esc([r.zone, r.plates].filter(Boolean).join(' \u00B7 ')) + '</div>'
    + (r.card ? '<div class="facts">' + flFact_('Namba / Number', r.number) + flFact_('Salio lililowekwa / Balance set (TZS)', money(r.balance)) + flFact_('Lini / When set', r.setAt ? eatDt_(r.setAt) + ' EAT' : '')
        + flFact_('Aliyeweka / Set by', r.by) + flFact_('Mafuta tangu hapo / Fuel since (TZS)', money(r.spent) + ' (' + money(r.fills) + ' mara / times)')
        + flFact_('Kilichobaki / Left (TZS)', money(r.left)) + '</div>'
      : '<div class="note">Timu hii bado haina kadi iliyoandikwa. / No card is written down for this team yet.</div>')
    + (!a.admin ? '' : '<div class="facts"><div class="fld"><label>Unafanya nini / What to do</label><select id="flMode"><option value="add">Ongeza pesa / Top up</option>'
      + '<option value="set">Weka salio lililopo / Set what it holds now</option><option value="number">Badilisha namba tu / Change the number only</option></select></div>'
      + '<div class="fld"><label>Kiasi (TZS) / Amount</label><input id="flAmt" type="text" inputmode="numeric" placeholder="100000"></div>'
      + '<div class="fld"><label>Namba ya kadi / Card number</label><input id="flNo" type="text" value="' + esc(r.number || '') + '"></div>'
      + '<button class="btn" type="button" id="flCardSave" onclick="return flCardSave_()">Hifadhi / Save</button></div>'));
}
function flCardSave_(){
  var r = FL_.card;
  if (!r) return false;
  var mode = ($('#flMode') || {}).value, b = $('#flCardSave');
  if (b) b.disabled = true;
  srv('fleetCardSave', { team: r.team, mode: mode, amount: ($('#flAmt') || {}).value, number: ($('#flNo') || {}).value, what: mode })     // what and team are what the audit record keeps
    .then(function(x){ toast('Imehifadhiwa. Kilichobaki TZS ' + money(x.left) + ' / Saved. Left TZS ' + money(x.left)); closeDrawer(); render({ force: true }); })
    .catch(function(e){ if (b) b.disabled = false; toast('Haikuhifadhiwa / NOT saved: ' + String((e && e.message) || e), true); });
  return false;
}
function flImgs_(urls){
  return urls.map(function(u, i){ return '<img alt="Picha / Photo ' + (i + 1) + '" src="' + esc(u) + '" style="max-width:100%;border-radius:8px;border:1px solid var(--line);margin-bottom:8px">'; }).join('');
}
function flPics_(id, report, n, got){
  if (!document.getElementById(id) || got.length >= n) return;       // another card is open, or all are in
  srv('fleetBoardPhoto', { report: report, n: got.length + 1 }).then(function(d){
    var box = document.getElementById(id);
    if (!box) return;
    got.push(d.dataUrl);
    box.innerHTML = flImgs_(got) + (got.length < n ? '<div class="sub">Inapakia picha\u2026 / Loading the photos\u2026</div>' : '');
    flPics_(id, report, n, got);
  }).catch(function(e){
    var box = document.getElementById(id);
    if (box) box.innerHTML = flImgs_(got) + '<div class="note bad">\u26A0 ' + esc(String((e && e.message) || e)) + '</div>';
  });
}
