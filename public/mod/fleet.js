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
   with what each did in them, and the drivers' reports (kilometres, fuel, car wash, faults), a row opening its photos. The page works out nothing: it draws what fleetBoard
   answered, and choosing a part asks the server nothing again. Server side: api/_lib/fleet-watch.js (fleetBoard, fleetPhoto). (The phone's own screens are
   public/mod/fleetdriver.js.)
   ===================================================================================== */
var FL_ = { part: 'cars', shot: 0 };
var FL_PARTS_ = [['cars', 'Magari / Cars'], ['km', 'Kilomita / Kilometres'], ['fuel', 'Mafuta / Fuel'], ['wash', 'Kuosha gari / Car wash'], ['fault', 'Hitilafu / Faults']];
var FL_KINDS_ = { morning: 'Asubuhi / Morning', evening: 'Jioni / Evening', fuel: 'Mafuta / Fuel', wash: 'Kuosha gari / Car wash', fault: 'Hitilafu / Fault' };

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
    + kpi('Hitilafu / Faults', money(t.faults || 0), '', t.faults ? 'warnc' : '')
    + '</div>' + flPills_();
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
    { key: 'faults', label: 'Hitilafu / Faults', kind: 'num' },
    { key: 'last', label: 'Ripoti ya mwisho / Last report', kind: 'dt' }];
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
  S.cols = cols;
  ONROW = flReport_;
  S.foot = money(S.rows.length) + ' ripoti / reports \u00B7 gusa safu kuona picha / tap a row for the photos';
}

/** The screen from what fleetBoard answered and the part chosen. Drawn again, with no new ask, when another part is tapped. */
function flDraw_(){
  var d = S.fl || {};
  HEAD = flHead_(d);
  if (d.noTeam || d.ready === false) { S.rows = []; S.cols = []; ONROW = null; S.foot = ''; return; }
  if (FL_.part === 'cars') flCars_(d); else flReports_(d);
}

VIEWS.fleet = function(){
  return srv('fleetBoard', { from: S.args.from || '', to: S.args.to || '' }).then(function(d){
    S.fl = d;
    flDraw_();
  });
};

/** A part was tapped: the same answer, another part. */
function flPart_(k){
  FL_.part = FL_PARTS_.some(function(p){ return p[0] === k; }) ? k : 'cars';
  flDraw_();
  paint(true);
  return false;
}

/** ONE REPORT: what was sent, and its photos, one request each, in order. */
function flReport_(r){
  var id = 'flPics' + (++FL_.shot);
  var fact = function(label, value){ return value === '' || value == null ? '' : '<div class="frow"><span>' + label + '</span><b>' + esc(value) + '</b></div>'; };
  var same = ((S.fl || {}).rows || []).filter(function(x){ return x.report === r.report; });      // a fault report: every fault of it
  drawer('<h3>' + esc(r.plate) + ' \u00B7 ' + esc(FL_KINDS_[r.kind] || r.kind) + '</h3><div class="sub">' + esc(r.at ? eatDt_(r.at) + ' EAT' : '') + '</div>'
    + '<div class="facts">'
      + fact('Timu / Team', r.team) + fact('Zone', r.zone) + fact('Dereva / Driver', r.driver)
      + fact('Km', r.odometer == null ? '' : money(r.odometer))
      + fact('Lita / Litres', r.litres == null ? '' : flLitres_(r.litres))
      + fact('Gharama / Cost (TZS)', r.cost == null ? '' : money(r.cost))
      + fact('Mafuta ya injini / Oil', flTick_(r.oil)) + fact('Maji / Water', flTick_(r.water)) + fact('Matairi / Tyres', flTick_(r.tyres))
    + '</div>'
    + same.map(function(x){ return x.note || x.fault ? '<div class="note">' + esc((x.fault ? x.fault + ': ' : '') + (x.note || '')) + '</div>' : ''; }).join('')
    + (r.photos ? '<h4 style="margin:14px 0 4px">Picha / Photos (' + r.photos + ')</h4><div id="' + id + '"><div class="sub">Inapakia picha\u2026 / Loading the photos\u2026</div></div>' : ''));
  if (r.photos) flPics_(id, r.report, r.photos, []);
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
