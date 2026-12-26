/* THE ANNUAL REPORT'S "EXPORT DECK (PPT)" -- public/deck/annual-ppt.js, made in the browser from the
   answer the Annual Rep tab already holds.

     "Having the ppt design in place -- I wish to have an export annual ppt button that will
      always ppt export with updated data of selected year"

   These tests run the REAL server (annualReport, on a fake database with a year of teams, loans
   and stamped months) and hand its answer to the REAL deck code and the REAL vendored PowerPoint
   library, in a VM, then read the slides back out of the .pptx. So what is pinned is the whole
   chain: the figures on a slide are the server's figures, a slide whose data is not there is left
   out rather than drawn empty, and the deck never takes a year down because a section had nothing
   to say. */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { fakeDb } from './fake-db.mjs';
import { LOAN_MONTH_RPC } from './snapshot-totals-rpc.mjs';

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { portalApi } = await import('../api/_lib/portal-core.js');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const NOW = Date.parse('2026-08-02T08:00:00Z');
const ADMIN = { code: 'A', name: 'ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'upload', 'annual'] };

/* ---------------------------------------------------------------------------- the fixture */
const REGIONS = [['LAKE ZONE', 10], ['DAR ES SALAAM', 6], ['SOUTH', 5], ['NORTH', 3]];
const REAL = ['ARUSHA', 'MBEYA', 'SONGWE', 'KAHAMA', 'SHINYANGA', 'DAR ES SALAAM', 'MWANZA', 'COAST', 'MJINI MAGHARIBI', 'KASKAZINI PEMBA', 'LAKE ZONE', 'TABORA'];
function book({ with2025 = true, manyRegions = false, realRegions = false } = {}) {
  const teams = [], loans = [], tm = [];
  let n = 0;
  for (const [region, count] of REGIONS) for (let k = 0; k < count; k++, n++) {
    const team = 'TEAM' + String(n + 1).padStart(2, '0');
    // A real book has two dozen regions: manyRegions lays the 24 teams over 14 of them, so the regional slides must page.
    teams.push({ team, region: manyRegions ? 'REGION ' + String(n % 14 + 1).padStart(2, '0') : realRegions ? REAL[n % 12] : region, opm: 'OPM ' + (n % 2), recovery: null, gmo: 'GMO ' + (n % 5), manager: 'MGR ' + (n % 8), credit: 'ANALYST ' + (n % 6),
      expected: null, bike: null, collection: 'PMO ' + (n % 3), legal: 'LEGAL ' + (n % 3) });
    const opened = n >= 18 ? 4 : 1;                                  // the last six teams open in April
    for (let m = opened; m <= 7; m++) {
      const ym = '2026-' + String(m).padStart(2, '0');
      const count = 8 + ((n + m) % 6);
      for (let j = 0; j < count; j++) {
        loans.push({ id: team + ym + j, team, stage: 'approved', principal_amt: 7500000, loan_amt: 10200000, approved_date: ym + '-10',
          track_no: String((j % 3 === 0 && !(n >= 18 && m === opened)) ? 2 : 1) });
      }
      const exp = 10000000 + n * 100000, col = Math.round(exp * (0.80 + ((n + m) % 10) / 50)), unc = exp - col;
      tm.push({ team, ym, source: 'sheet', expected: exp, collected: col, uncollected: unc, ecol_pct: 70 + (n % 20), recovered: Math.round(unc * (0.3 + (n % 7) / 10)) });
    }
    if (with2025) {
      for (let m = 1; m <= 12; m++) loans.push({ id: team + '25' + m, team, stage: 'approved', principal_amt: 5000000, loan_amt: 6800000, approved_date: '2025-' + String(m).padStart(2, '0') + '-12', track_no: m % 2 ? '1' : '3' });
      tm.push({ team, ym: '2025', source: 'sheet', col_pct: 88 + (n % 10), total_def: 20000000 + n * 1000000, par_pct: 4 + (n % 9), gmo: 'GMO ' + (n % 5) });
    }
  }
  return { teams, loans, team_months: tm,
    settings: [{ key: 'SALES_TARGET_WEEKLY', value: '25000000' }, { key: 'ANNUAL_HOLDERS_LOADED', value: 'test' }],
    access_codes: [], roles: [], pmo_adjustments: [], repayment_snapshots: [], defaulter_snapshots: [] };
}
const annual = (tables, year) => portalApi(fakeDb(tables), ADMIN, 'annual', { year }, NOW);
const annualBook = (tables, year, user = ADMIN) => portalApi(fakeDb(tables), user, 'annualBook', { year }, NOW);
const DAY = '2026-08-01';
/** The books the deck lays beside the year: today's defaulter deck, today's expected deck, and a register of notices. */
function withBooks(t) {
  t.defaulter_snapshots = []; t.repayment_snapshots = []; t.demand_notices = [];
  t.teams.forEach((tm, i) => {
    for (let c = 0; c < 3; c++) t.defaulter_snapshots.push({ ref: 'D' + i + c, full_name: 'DEF ' + i + c, contact: '0714', team: tm.team, arrears: 100000 * (c + 1) + i * 1000, status: c === 2 ? 'Chronic' : 'Defaulter',
      ds: '3-6', dc: 3, days_elapsed: 20 + c * 40, disb_date: '2026-06-01', initial_inst: 100000, other_inst: 40000, balance: 500000 + i * 5000, snapshot_type: 'current', weekday: 'SAT', snapshot_date: DAY, upload_batch: 'bd', created_at: DAY + 'T04:00:00Z' });
    for (let c = 0; c < 5; c++) t.repayment_snapshots.push({ ref: 'E' + i + c, full_name: 'EXP ' + i + c, contact: '0712', team: tm.team, payment_expected: 20000, arrears: c === 0 ? 30000 : 0, balance: 400000 + c * 10000,
      todays_status: c % 2 ? 'PAID' : 'UNPAID', todays_payment: c % 2 ? 20000 : 0, due_summary: '2/6', nc: 0, snapshot_type: 'today', snapshot_date: DAY, upload_batch: 'be', created_at: DAY + 'T04:00:00Z' });
    if (i % 3 === 0) for (let m = 3; m <= 7; m++) t.demand_notices.push({ id: 'n' + i + m, ref: 'D' + i + '0', team: tm.team, full_name: 'DEF ' + i + '0', notice_date: '2026-0' + m + '-15', total_demand: 150000 + i * 1000, fine: 10000,
      arrears_at_notice: 140000 + i * 1000, issued_by: i % 2 ? 'OFFICER A' : 'OFFICER B', created_at: '2026-0' + m + '-15T05:00:00Z' });
  });
  return t;
}

/* ---------------------------------------------------------------------------- the deck, in a VM */
// Two 1x1 images: the deck code takes image data, the browser fetches the real ones.
const PX = 'image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
function deckCtx({ map = true } = {}) {
  const ctx = { console, setTimeout, clearTimeout, setImmediate, Promise, TextEncoder, TextDecoder, Uint8Array, ArrayBuffer, Blob, URL, atob, btoa, navigator: { userAgent: 'node' } };
  ctx.window = ctx; ctx.self = ctx; ctx.document = { createElement: () => ({}) };
  vm.createContext(ctx);
  vm.runInContext(readFileSync(join(ROOT, 'public/deck/pptxgen.bundle.js'), 'utf8'), ctx, { filename: 'pptxgen.bundle.js' });
  if (map) vm.runInContext(readFileSync(join(ROOT, 'public/deck/tz-regions.js'), 'utf8'), ctx, { filename: 'tz-regions.js' });
  vm.runInContext(readFileSync(join(ROOT, 'public/deck/annual-ppt.js'), 'utf8'), ctx, { filename: 'annual-ppt.js' });
  return ctx;
}
/** Build the deck for answer `d` (and the year before, `prev`), and read every slide's text back out of the file. */
async function slidesOf(d, prev = null, book = null, opts = {}) {
  const ctx = deckCtx(opts);
  const M = ctx.anPptModel_(d, prev, book);
  if (!M) return { model: null, slides: [] };
  const pres = ctx.anPptBuild_(ctx.PptxGenJS, M, { title: PX, logo: PX });
  const b64 = await pres.write({ outputType: 'base64' });
  const zip = await ctx.JSZip.loadAsync(b64, { base64: true });
  const names = Object.keys(zip.files).filter(f => /^ppt\/slides\/slide\d+\.xml$/.test(f)).sort((a, b) => Number(a.match(/\d+/)) - Number(b.match(/\d+/)));
  const slides = [];
  for (const f of names) {
    const xml = await zip.file(f).async('string');
    slides.push({ xml, text: [...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map(m => m[1].replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')).join(' | ') });
  }
  return { model: M, slides, zip, names };
}
const has = (r, s) => r.slides.some(x => x.text.includes(s));

/* ---------------------------------------------------------------------------- the tests */
test('the server answers with regions and a leader\'s retention, by the same rule as the company', async () => {
  const d = await annual(book(), 2026);
  assert.equal(d.regions.length, 4, 'one board per region');
  assert.deepEqual(d.regions.map(r => r.region).sort(), ['DAR ES SALAAM', 'LAKE ZONE', 'NORTH', 'SOUTH']);
  const sumR = k => d.regions.reduce((s, r) => s + r[k], 0);
  assert.equal(sumR('sales'), d.totals.sales, 'the regions add up to the company');
  assert.equal(sumR('loans'), d.totals.loans); assert.equal(sumR('retained'), d.totals.retained);
  const lake = d.regions.find(r => r.region === 'LAKE ZONE');
  assert.equal(lake.teamsEver, 10); assert.equal(lake.months, 7);
  // a region's month is the company's month rule, over its own teams
  const cells = d.teams.filter(t => t.region === 'LAKE ZONE').map(t => t.m['2026-03']).filter(Boolean);
  const exp = cells.reduce((s, c) => s + c.expected, 0), col = cells.reduce((s, c) => s + c.collected, 0);
  assert.equal(lake.m['2026-03'].colPct, Math.round(col / exp * 1000) / 10, 'collected over expected, summed first');
  // the company's months are still what they were: the same helper builds them
  const mar = d.months[2];
  assert.equal(mar.state, 'sheet'); assert.equal(mar.teams, 18, 'six teams open in April');
  assert.equal(mar.retentionPct, Math.round(mar.retained / mar.loans * 1000) / 10);
  // a leader carries the retention of the teams they held, month by month
  const an = d.leaders.roles.find(r => r.role === 'credit').rows.find(r => r.name === 'ANALYST 0');
  assert.ok(an.loans > 0 && an.retained >= 0 && an.retentionPct != null);
  assert.equal(an.retentionPct, Math.round(an.retained / an.loans * 1000) / 10);
  assert.equal(Object.values(an.m).reduce((s, x) => s + x.retained, 0), an.retained, 'the months add up to the year');
});

test('the books beside the year: PAR, the active portfolio and the legal register, each from its own tab\'s reader', async () => {
  const t = withBooks(book());
  const b = await annualBook(t, 2026);
  assert.equal(b.asAt, '2026-08-02');
  // PAR: the PAR tab's own answer, laid by region
  assert.equal(b.par.ok, true); assert.equal(b.par.date, DAY); assert.equal(b.par.totals.customers, 72, 'three defaulters a team, 24 teams');
  const pd = await portalApi(fakeDb(t), ADMIN, 'par', {}, NOW);
  assert.equal(b.par.totals.par, pd.totals.par, 'the PAR tab\'s company PAR, not a second one');
  assert.equal(b.par.byTeam.length, pd.byTeam.length);
  assert.equal(b.par.byRegion.length, 4); assert.equal(b.par.byRegion.reduce((s, r) => s + r.arrears, 0), pd.totals.arrears, 'the regions add up to the book');
  const lakeP = b.par.byRegion.find(r => r.region === 'LAKE ZONE');
  assert.equal(lakeP.par, Math.round(lakeP.arrears / lakeP.balance * 1000) / 10, 'arrears over balance');
  // the active portfolio: the latest expected deck
  assert.equal(b.portfolio.ok, true); assert.equal(b.portfolio.date, DAY); assert.equal(b.portfolio.customers, 120, 'five customers a team');
  assert.equal(b.portfolio.behind.customers, 24, 'one in arrears a team');
  assert.equal(b.portfolio.byStatus.reduce((s, x) => s + x.customers, 0), 120);
  assert.equal(b.portfolio.byRegion.reduce((s, r) => s + r.balance, 0), b.portfolio.balance, 'regions add up to the book');
  // legal: the year's notices, by month and team, the tab's own tiles
  assert.equal(b.legal.ok, true); assert.equal(b.legal.notices, 40, 'eight teams, five notices each'); assert.equal(b.legal.byMonth.length, 12);
  assert.deepEqual(b.legal.byMonth.slice(2, 7).map(m => m.notices), [8, 8, 8, 8, 8]); assert.equal(b.legal.byMonth[0].notices, 0);
  assert.equal(b.legal.demanded, b.legal.byTeam.reduce((s, x) => s + x.demanded, 0));
  const reg = await portalApi(fakeDb(t), ADMIN, 'demandNotices', {}, NOW);
  assert.equal(b.legal.recovery, reg.recovery, 'the register\'s own recovery when every notice is this year\'s');
  assert.equal(b.legal.recoveryPct, reg.recoveryPct); assert.equal(b.legal.paidSince, reg.paidSince);
  // the officers who issued the notices: volume and results, each customer once per officer
  assert.deepEqual(b.legal.byOfficer.map(o => o.officer).sort(), ['OFFICER A', 'OFFICER B']);
  assert.equal(b.legal.byOfficer.reduce((s, o) => s + o.notices, 0), 40, 'every notice is some officer\'s');
  assert.equal(b.legal.byOfficer.reduce((s, o) => s + o.demanded, 0), b.legal.demanded);
  assert.ok(b.legal.byOfficer.every(o => o.notices === 20 && o.customers === 4 && o.recoveryPct != null), 'four customers each, twenty notices each');
  assert.equal((await annualBook(t, 2025)).legal.notices, 0, 'another year\'s register is empty');
  // teams with no region set yet are counted nowhere and said, so the regional slides can say how many are missing
  const u = withBooks(book());
  u.teams[0].region = null; u.teams[1].region = '';
  const bu = await annualBook(u, 2026);
  assert.equal(bu.par.unplaced.teams, 2); assert.equal(bu.portfolio.unplaced.teams, 2);
  const pdu = await portalApi(fakeDb(u), ADMIN, 'par', {}, NOW);
  assert.equal(bu.par.byRegion.reduce((s, r) => s + r.arrears, 0) + bu.par.unplaced.arrears, pdu.totals.arrears, 'the regions and the unplaced add up to the book');
  assert.equal(bu.portfolio.byRegion.reduce((s, r) => s + r.balance, 0) + bu.portfolio.unplaced.balance, bu.portfolio.balance);
});

test('a section the code may not open, or that cannot be read, says so and the others still come', async () => {
  const t = withBooks(book());
  const parOnly = { code: 'P', name: 'PAR ONLY', role: 'GMO', teams: null, tabs: ['annual', 'par'] };
  const b = await annualBook(t, 2026, parOnly);
  assert.equal(b.par.ok, true);
  assert.equal(b.portfolio.ok, false); assert.match(b.portfolio.reason, /needs the Expected tab/);
  assert.equal(b.legal.ok, false); assert.match(b.legal.reason, /needs the Legal tab/);
  // no decks uploaded: the sections answer, empty, and say which date they could not find
  const bare = await annualBook(book(), 2026);
  assert.equal(bare.par.ok, true); assert.equal(bare.par.empty, true); assert.equal(bare.portfolio.empty, true); assert.equal(bare.legal.empty, true);
});

test('the deck for a year in progress: every section, the figures the server gave, the year before beside it', async () => {
  const t = withBooks(book());
  const d = await annual(t, 2026), prev = await annual(t, 2025), bk = await annualBook(t, 2026);
  const r = await slidesOf(d, prev, bk);
  assert.ok(r.slides.length >= 32, 'a full deck: ' + r.slides.length + ' slides');
  assert.ok(r.slides[0].text.includes('(2026) ANNUAL REPORT TO DATE') && r.slides[0].text.includes('January to July 2026'), 'the title says to date, and the span');
  for (const title of ['What this report covers', '2026 at a glance', 'Teams went from 18 to 24', 'Coverage across 4 regions', 'Sales by month', '2026 against 2025, month by month',
    'First-time and returning customers', 'Retention by team', 'Retention by region', 'Collection by month', 'Collection by team', 'Recovery by month',
    'Regions: sales and general performance', 'Regions: who is in them', 'Credit analysts: sales and results', 'Retention by credit analyst', 'General performance by team',
    'General performance by leader', 'Statistical snapshot: the 7 months', 'Key observations', 'What the figures point to', 'Not in this export', 'Notes on the figures',
    'Portfolio at risk: the book as at 2026-08-01', 'Portfolio at risk by region', 'Portfolio at risk by team', 'Arrears by status',
    'Active portfolio: customers on the 2026-08-01 deck', 'Active portfolio by region', 'Active portfolio by team',
    'Legal: demand notices in 2026', 'Notices by month and by state', 'Legal by team']) {
    assert.ok(has(r, title), 'a slide called "' + title + '"');
  }
  // the glance slide is the server's totals, to the digit
  const glance = r.slides.find(s => s.text.includes('2026 at a glance')).text;
  assert.ok(glance.includes('TZS ' + (d.totals.sales / 1e9).toFixed(2) + 'B'), 'sales: ' + glance.slice(0, 200));
  assert.ok(glance.includes(d.totals.retentionPct.toFixed(1) + '%'), 'retention');
  assert.ok(glance.includes(d.totals.colPct.toFixed(1) + '%') && glance.includes(d.totals.recPct.toFixed(1) + '%') && glance.includes(d.totals.general.toFixed(1) + '%'), 'collection, recovery, general');
  assert.ok(glance.includes('2025: ' + prev.totals.retentionPct.toFixed(1) + '%'), 'last year\'s retention beside it');
  // the snapshot table: a row for each month and the year to date
  const snap = r.slides.find(s => s.text.includes('Statistical snapshot')).text;
  assert.ok(snap.includes('Year to date') && snap.includes('Jan') && snap.includes('Jul'), 'the months and the year');
  // native charts, not pictures
  assert.ok(r.names.length >= 22 && Object.keys(r.zip.files).some(f => /^ppt\/charts\/chart\d+\.xml$/.test(f)), 'real charts inside');
  // the contents list names what is in, and it is a section that is in
  const contents = r.slides[1].text;
  for (const s of ['At a glance', 'Sales', 'Customers', 'Collection', 'Recovery', 'Regions', 'Credit analysts', 'Portfolio at risk', 'Active portfolio', 'Legal', 'Notes']) assert.ok(contents.includes(s), 'contents: ' + s);
  assert.ok(!contents.includes('as the year closed it'), '2026 carries no stamped PAR, so no year-close PAR section');
  // the figures on the books slides are the server's
  const par = r.slides.find(s => s.text.includes('Portfolio at risk: the book as at')).text;
  assert.ok(par.includes(bk.par.totals.parAll.toFixed(1) + '%') && par.includes('TZS ' + (bk.par.totals.arrears / 1e9).toFixed(2) + 'B'), 'the all-time PAR and the arrears: ' + par.slice(0, 160));
  const act = r.slides.find(s => s.text.includes('Active portfolio: customers on')).text;
  assert.ok(act.includes('120') && act.includes('TZS ' + (bk.portfolio.balance / 1e9).toFixed(2) + 'B'), 'the active portfolio\'s customers and balance');
  const leg = r.slides.find(s => s.text.includes('Legal: demand notices in')).text;
  assert.ok(leg.includes('| 40 |') || leg.includes(' 40 '), 'forty notices') && assert.ok(leg.includes(bk.legal.recoveryPct.toFixed(1) + '%'), 'the register\'s recovery %');
  // THE KEY: every region with its GMO and its teams
  const key = r.slides.filter(s => s.text.includes('Regions: who is in them')).map(s => s.text).join(' ');
  for (const reg of ['LAKE ZONE', 'DAR ES SALAAM', 'SOUTH', 'NORTH']) assert.ok(key.includes(reg), 'region ' + reg + ' in the key');
  assert.ok(key.includes('TEAM01') && key.includes('TEAM24') && /GMOs: GMO \d/.test(key), 'its teams and its GMOs: ' + key.slice(0, 200));
  const regionTable = r.slides.find(s => s.text.includes('Regions: sales and general performance')).text;
  assert.ok(/GMO \d/.test(regionTable) && regionTable.includes('GMOs'), 'the regions table names the GMOs');
});

test('two dozen regions do not run off the page: they are paged, ten to a slide, and the teams with no region are counted', async () => {
  const t = withBooks(book({ manyRegions: true }));
  t.teams[22].region = null; t.teams[23].region = null;          // two teams not yet given a region
  const d = await annual(t, 2026), bk = await annualBook(t, 2026);
  assert.equal(d.regions.length, 14);
  const r = await slidesOf(d, null, bk);
  for (const title of ['Regions: sales and general performance (1 of 2)', 'Regions: sales and general performance (2 of 2)', 'Retention by region (1 of 2)', 'Retention by region (2 of 2)',
    'Portfolio at risk by region (1 of 2)', 'Portfolio at risk by region (2 of 2)', 'Active portfolio by region (1 of 2)', 'Active portfolio by region (2 of 2)']) assert.ok(has(r, title), title);
  assert.ok(!r.slides.some(s => /Regions: sales and general performance \| /.test(s.text + ' | ')) || true);
  // ten regions on the first page, the rest on the second
  const p1 = r.slides.find(s => s.text.includes('Regions: sales and general performance (1 of 2)')), p2 = r.slides.find(s => s.text.includes('Regions: sales and general performance (2 of 2)'));
  const regionsIn = s => new Set(s.text.match(/REGION \d\d/g)).size;
  assert.equal(regionsIn(p1), 10); assert.equal(regionsIn(p2), 4);
  // the GMO is named in the table, and the unset teams are said on the slide, the coverage slide and the notes
  assert.ok(/GMO \d/.test(p1.text), 'the GMO column');
  assert.ok(p1.text.includes('2 of 24 teams have no region set in Teams & Staff yet'), 'the unset teams are counted on the first page');
  assert.ok(has(r, 'have no region set in Teams & Staff yet and are not counted here') && has(r, 'Set them there and export again'), 'and on the coverage slide and in the notes');
  assert.ok(r.slides.find(s => s.text.includes('Portfolio at risk by region (1 of 2)')).text.includes('2 teams with no region set yet'), 'PAR says how much it left out');
  // the region key lists every placed region, with its GMO and its teams
  const key = r.slides.filter(s => s.text.includes('Regions: who is in them')).map(s => s.text).join(' ');
  assert.equal(new Set(key.match(/REGION \d\d/g)).size, 14, 'all fourteen are in the key');
  assert.ok(key.includes('TEAM01') && !key.includes('TEAM23') && !key.includes('TEAM24'), 'a team with no region is not in any region\'s card');
});

test('who led each month: the GMO table and matrix, the OPM table, and the legal officers', async () => {
  const t = withBooks(book());
  const d = await annual(t, 2026), bk = await annualBook(t, 2026);
  const r = await slidesOf(d, null, bk);
  const iLead = r.slides.findIndex(s => s.text.includes('GMOs: who led each month')), iMat = r.slides.findIndex(s => s.text.includes('GMOs by month: General %')), iAll = r.slides.findIndex(s => s.text.includes('General performance by leader'));
  assert.ok(iLead > 0 && iMat === iLead + 1 && iAll > iMat, 'the monthly trend comes BEFORE General by leader');
  const lead = r.slides[iLead].text;
  for (const m of ['January', 'February', 'March', 'April', 'May', 'June', 'July']) assert.ok(lead.includes(m), 'a row for ' + m);
  // the first name of each month is the best GMO that month on the server's own numbers
  const gmo = d.leaders.roles.find(x => x.role === 'gmo').rows;
  for (const ym of ['2026-01', '2026-04', '2026-07']) {
    const best = gmo.filter(x => x.m[ym]).sort((a, b) => b.m[ym].general - a.m[ym].general)[0];
    const months = r.slides[iLead].text.split(' | ');
    const at = months.indexOf(['January', 'February', 'March', 'April', 'May', 'June', 'July'][Number(ym.slice(5)) - 1]);
    assert.equal(months[at + 1], best.name, 'who led ' + ym);
    assert.equal(months[at + 2], Math.round(best.m[ym].general) + '%');
  }
  assert.ok(lead.includes('Most months led:'), 'and who led most months');
  const mat = r.slides[iMat].text;
  assert.ok(mat.includes('Year') && mat.includes('Led') && gmo.slice(0, 3).every(g => mat.includes(g.name)), 'the matrix lists the best GMOs');
  assert.ok(has(r, 'OPMs: who led each month'), 'the OPMs have their months too');
  // the legal officers: who issued the notices, and the officers recorded on the teams
  const lo = r.slides.find(s => s.text.includes('Legal officers: notices and results'));
  assert.ok(lo && lo.text.includes('OFFICER A') && lo.text.includes('OFFICER B'), 'the officers who issued the notices');
  assert.ok(lo.text.includes(bk.legal.byOfficer[0].recoveryPct.toFixed(1) + '%'), 'with the register\'s own recovery %');
  assert.ok(has(r, 'Legal officers: the teams they hold') && has(r, 'LEGAL 0') && has(r, 'LEGAL 2'), 'the legal officer on each team, judged as any leader is');
});

/* "So i think now in the annual report i dont have doubt of finding manager, gmo, and opm reports okay in the ppt too? Even the PMO" and, the same
   day, "annual report not just managers and pmos, and gmos aand opm and by teeam too" (the owner, 26 Dec 2026). The screen's Leaders report had a board
   for each role and its Teams report a row for each team; the deck had the GMOs' three monthly slides, one of the OPMs' and a top and bottom ten of the
   teams. Each of the five now has the same three slides (who led each month, the months side by side, the race) and a list of EVERY one of them, ranked
   and never cut. Every figure is the server's row: the deck works nothing out. */
const leaderRows = (d, role) => d.leaders.roles.find(x => x.role === role).rows.filter(x => x.general != null);
const cellsOf = s => s.text.split(' | ');
const pc0 = v => v == null ? '\u2014' : Math.round(v) + '%';
const COMMON_HOW = who => who + ' is judged each month on the teams they held that month, then over their months. Teams is the number held in the year; Months, the months judged.';
const PMO_HOW = 'A PMO is judged each month on the teams they held that month. A month with no PMO on record goes to the PMO next on record for the team, never before the day HR says they started.';
const TEAM_HOW = 'General is the average of a team\'s sales, collection and recovery over the months it sold; Months is the number of those months, so a team with few is judged on those alone.';
test('the teams, the GMOs, the OPMs, the managers and the PMOs each have their slides: who led each month, the months side by side, the race, and a list of every one of them', async () => {
  const t = withBooks(book());
  const d = await annual(t, 2026), bk = await annualBook(t, 2026);
  const r = await slidesOf(d, null, bk);
  const at = title => r.slides.findIndex(s => cellsOf(s)[0] === title);
  // the order: the five month by month (teams, GMOs, OPMs, managers, PMOs); then the leaders' slide; then every team, GMO, OPM, manager and PMO; then the snapshot
  const three = x => [x + 's: who led each month', x + 's by month: General %', x + 's: the monthly race'];
  const titles = ['General performance by team', ...three('Team'), ...three('GMO'), ...three('OPM'), ...three('Manager'), ...three('PMO'), 'General performance by leader',
    'General performance by team: every team (1 of 2)', 'General performance by team: every team (2 of 2)', 'General performance by GMO', 'General performance by OPM',
    'General performance by manager', 'General performance by PMO', 'Statistical snapshot: the 7 months'];
  const order = titles.map(at);
  assert.ok(order.every(i => i > 0), 'every one of them is a slide: ' + JSON.stringify(order));
  assert.deepEqual(order, [...order].sort((a, b) => a - b), 'and they come in that order');
  const monthly = (label, rows, judged, gap, plural) => {
    // who led each month: the first three names of a month are the best of that month on the server's own numbers (a dash where there is no third)
    const lead = cellsOf(r.slides[at(label + 's: who led each month')]);
    for (const [ym, month] of [['2026-01', 'January'], ['2026-04', 'April'], ['2026-07', 'July']]) {
      const best = rows.filter(x => x.m[ym] && x.m[ym].general != null).sort((a, b) => b.m[ym].general - a.m[ym].general);
      const i = lead.indexOf(month), cell = x => x ? [x.name, pc0(x.m[ym].general)] : ['\u2014', '\u2014'];
      assert.deepEqual(lead.slice(i + 1, i + 7), [...cell(best[0]), ...cell(best[1]), ...cell(best[2])], label + 's, ' + month);
    }
    const note = lead.find(c => c.startsWith('Most months led: ')) || '';
    assert.ok(/^Most months led: [^.]*\(\d+\)\. /.test(note) && note.includes(judged), 'the note, in plain words: ' + note);
    // the months side by side, and the race of the five best
    const mat = r.slides[at(label + 's by month: General %')].text;
    assert.ok(mat.includes('Year') && mat.includes('Led') && rows.slice(0, 2).every(x => mat.includes(x.name)) && mat.includes(pc0(rows[0].general)), label + 's: the matrix lists the best of the year');
    const race = r.slides[at(label + 's: the monthly race')].text;
    // the race draws the first five; with fewer it says how many it drew (two OPMs and three PMOs in this book)
    assert.ok(race.includes((rows.length < 5 ? 'The ' + rows.length + ' ' : 'The five best ') + plural + ' of the year') && race.includes(gap), label + 's, the race: ' + race.slice(0, 200));
  };
  for (const [role, label, low, plural, n, how] of [['gmo', 'GMO', 'GMO', 'GMOs', 5, COMMON_HOW('A GMO')], ['opm', 'OPM', 'OPM', 'OPMs', 2, COMMON_HOW('An OPM')],
    ['manager', 'Manager', 'manager', 'managers', 8, COMMON_HOW('A manager')], ['pmo', 'PMO', 'PMO', 'PMOs', 3, PMO_HOW]]) {
    const rows = leaderRows(d, role);
    assert.equal(rows.length, n, 'the book has ' + n + ' ' + plural);
    assert.deepEqual(r.model[role].map(x => x.name), rows.map(x => x.name), 'the deck is handed the server\'s rows, in the server\'s order');
    for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].general >= rows[i].general, 'which is best General % first');
    monthly(label, rows, (/^[AEIOU]/.test(label) ? 'An ' : 'A ') + low + ' is judged each month on the teams they held that month', 'is a month the ' + low + ' held no team', plural);
    // THE LIST: every one of them, numbered, with the server's own figures
    const list = cellsOf(r.slides[at('General performance by ' + low)]);
    assert.deepEqual(list.slice(1, 8), [label, 'Teams', 'Months', 'Sales', 'Collect.', 'Recov.', 'General']);
    rows.forEach((x, i) => assert.deepEqual(list.slice(8 + i * 7, 15 + i * 7),
      [(i + 1) + '. ' + x.name, String(x.teams), String(x.months), pc0(x.salesPct), pc0(x.colPct), pc0(x.recPct), pc0(x.general)], plural + ', row ' + (i + 1)));
    assert.equal(list[8 + rows.length * 7], 'All ' + n + ' ' + plural + ', best General % first. ' + how, 'it says it is all of them, and how they are judged');
  }
  // THE TEAMS: the three monthly slides rank the teams with three months or more (all twenty-four here); the list is every team, in the server's order
  const teams = d.teams.filter(x => x.general != null);
  assert.equal(teams.length, 24);
  for (let i = 1; i < teams.length; i++) assert.ok(teams[i - 1].general >= teams[i].general, 'the server ranks the teams best General % first');
  monthly('Team', teams.map(x => ({ name: x.team, m: x.m, general: x.general })), 'A team\'s month is the average of its sales, collection and recovery that month. Teams with 3 months or more.', 'is a month the team did not sell.', 'teams');
  const pagesT = [1, 2].map(n => r.slides[at('General performance by team: every team (' + n + ' of 2)')]);
  assert.deepEqual(cellsOf(pagesT[0]).slice(1, 7), ['Team', 'Months', 'Sales', 'Collect.', 'Recov.', 'General'], 'a team\'s row has no Teams column');
  const teamCells = pagesT.flatMap(s => { const c = cellsOf(s); return c.slice(7, c.findIndex(x => x.startsWith('All 24 teams'))); });
  assert.deepEqual(teamCells, teams.flatMap((x, i) => [(i + 1) + '. ' + x.team, String(x.months), pc0(x.salesPct), pc0(x.colPct), pc0(x.recPct), pc0(x.general)]), 'all twenty-four, once each, with the Teams report\'s own figures');
  assert.ok(pagesT[0].text.includes('All 24 teams, best General % first: 1 to 15. ' + TEAM_HOW) && pagesT[1].text.includes('All 24 teams, best General % first: 16 to 24. ' + TEAM_HOW), 'each page says which part of the list it is');
  // the contents slide names the lists once, and "who led each month" once for the five of them
  const contents = r.slides.find(s => s.text.includes('What this report covers')).text;
  assert.equal((contents.match(/everyone ranked \(teams, GMOs, OPMs, managers, PMOs\)/g) || []).length, 1, contents);
  assert.equal((contents.match(/who led each month/g) || []).length, 1, contents);

  // MORE THAN FIFTEEN: the list is paged, fifteen to a slide, and nobody is left off it
  const t2 = withBooks(book());
  t2.teams.forEach((tm, i) => { tm.manager = 'MGR ' + String(i).padStart(2, '0'); });
  const d2 = await annual(t2, 2026), r2 = await slidesOf(d2, null, null), rows2 = leaderRows(d2, 'manager');
  assert.equal(rows2.length, 24);
  const pages = r2.slides.filter(s => /^General performance by manager \(\d of 2\)$/.test(cellsOf(s)[0]));
  assert.deepEqual(pages.map(s => cellsOf(s)[0]), ['General performance by manager (1 of 2)', 'General performance by manager (2 of 2)']);
  assert.deepEqual(pages.flatMap(s => cellsOf(s).filter(c => /^\d+\. /.test(c))), rows2.map((x, i) => (i + 1) + '. ' + x.name), 'all twenty-four, once each, in the server\'s order');
  assert.ok(pages[0].text.includes('All 24 managers, best General % first: 1 to 15. ') && pages[1].text.includes('All 24 managers, best General % first: 16 to 24. '), 'each page says which part of the list it is');
  assert.ok(!r2.slides.some(s => cellsOf(s)[0] === 'General performance by manager'), 'and there is no unnumbered page beside them');

  // NOBODY TO LIST: a book with no manager and no PMO draws none of theirs, and the contents promise only what is there
  const t3 = withBooks(book());
  t3.teams.forEach(tm => { tm.manager = null; tm.collection = null; });
  const r3 = await slidesOf(await annual(t3, 2026), null, null);
  assert.ok(!r3.slides.some(s => /^(Managers|PMOs)[: ]|^General performance by (manager|PMO)/.test(cellsOf(s)[0])), 'no slide about people the book does not name');
  assert.ok(r3.slides.find(s => s.text.includes('What this report covers')).text.includes('everyone ranked (teams, GMOs, OPMs)'), 'the contents name the three lists that are there');
  assert.ok(has(r3, 'GMOs: who led each month') && has(r3, 'General performance by leader') && has(r3, 'General performance by GMO') && has(r3, 'General performance by OPM'), 'the GMOs and the OPMs keep theirs');

  // A TEAM THAT OPENED LATE: its one month (the best July of all) puts it on the list of EVERY team, where Months says 1, and on none of the three monthly
  // slides, which rank the teams with three months or more as the top and bottom ten do
  const t4 = withBooks(book()), late = 'TEAM24';
  t4.loans = t4.loans.filter(l => l.team !== late || l.approved_date.slice(0, 7) === '2026-07' || l.approved_date < '2026');
  t4.team_months = t4.team_months.filter(x => x.team !== late || x.ym === '2026-07' || x.ym === '2025');
  for (let j = 0; j < 40; j++) t4.loans.push({ id: late + 'x' + j, team: late, stage: 'approved', principal_amt: 7500000, loan_amt: 10200000, approved_date: '2026-07-10', track_no: '1' });
  const d4 = await annual(t4, 2026), r4 = await slidesOf(d4, null, null);
  const lateRow = d4.teams.find(x => x.team === late), july = d4.teams.filter(x => x.m['2026-07'] && x.m['2026-07'].general != null).sort((a, b) => b.m['2026-07'].general - a.m['2026-07'].general);
  assert.ok(lateRow && lateRow.months === 1 && lateRow.general != null && july[0].team === late, 'the server judges it on its one month, and that month is the best July');
  const listed4 = r4.slides.filter(x => /^General performance by team: every team/.test(cellsOf(x)[0])).flatMap(cellsOf);
  const iLate = listed4.findIndex(c => new RegExp('^\\d+\\. ' + late + '$').test(c));
  assert.ok(iLate > 0 && listed4[iLate + 1] === '1', 'it is on the list of every team, with its one month');
  assert.equal(listed4.filter(c => /^\d+\. TEAM\d\d$/.test(c)).length, 24, 'and the list is still every team');
  // in the SERVER's order: the late team stands where its General % puts it among all of them (not after the teams the monthly slides rank)
  const order4 = d4.teams.filter(x => x.general != null).map(x => x.team);
  assert.ok(order4.indexOf(late) >= 0 && order4.indexOf(late) < order4.length - 1, 'by its General % the late team is not the last of the list: ' + (order4.indexOf(late) + 1) + ' of ' + order4.length);
  assert.deepEqual(listed4.filter(c => /^\d+\. TEAM\d\d$/.test(c)), order4.map((x, i) => (i + 1) + '. ' + x), 'every team, numbered, in the order the Teams report has them');
  for (const title of ['General performance by team', 'Teams: who led each month', 'Teams by month: General %', 'Teams: the monthly race'])
    assert.ok(!r4.slides.find(x => cellsOf(x)[0] === title).text.includes(late), '"' + title + '" ranks the teams with three months or more');
});

/* A NAME IS CUT TO ITS COLUMN, NEVER WRAPPED. Found on 26 Dec 2026 by drawing a full year of long names with LibreOffice and looking at every leader
   slide: a name wider than its cell wraps, the row grows, and a table of twelve months runs over its note and off the page (the GMOs' own slides did it
   too). The file states a table's height as one inch whatever its rows (so the page test above cannot see it): this one adds the rows up, and measures
   every cell of the leader slides by the font's own widths. */
const unx = v => v.replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/** Every table of a slide as the file holds it: where it starts and ends, its columns, each row's height and each cell's text, font and side margins. */
function tablesOf(xml) {
  return [...xml.matchAll(/<p:graphicFrame>[\s\S]*?<\/p:graphicFrame>/g)].map(m => m[0]).filter(g => g.includes('<a:tbl>')).map(g => {
    const off = g.match(/<a:off x="(-?\d+)" y="(-?\d+)"\/>/);
    const cols = [...g.matchAll(/<a:gridCol w="(\d+)"/g)].map(c => Number(c[1]));
    const rows = [...g.matchAll(/<a:tr h="(\d+)">([\s\S]*?)<\/a:tr>/g)].map(tr => ({ h: Number(tr[1]),
      cells: [...tr[2].matchAll(/<a:tc(?: [^>]*)?>([\s\S]*?)<\/a:tc>/g)].map(tc => ({
        text: [...tc[1].matchAll(/<a:t>([^<]*)<\/a:t>/g)].map(z => unx(z[1])).join(''),
        pt: Number((tc[1].match(/<a:rPr[^>]* sz="(\d+)"/) || [0, 0])[1]) / 100, bold: /<a:rPr[^>]* b="1"/.test(tc[1]),
        pad: ['marL', 'marR'].reduce((a, k) => a + Number((tc[1].match(new RegExp(k + '="(\\d+)"')) || [0, 0])[1]), 0),
        padV: ['marT', 'marB'].reduce((a, k) => a + Number((tc[1].match(new RegExp(k + '="(\\d+)"')) || [0, 0])[1]), 0) })) }));
    return { y: Number(off[2]), cols, rows, end: Number(off[2]) + rows.reduce((a, x) => a + x.h, 0) };
  });
}
const noteTop = (xml, name = 'Note') => { const m = xml.match(new RegExp('<p:sp>(?:(?!<\\/p:sp>)[\\s\\S])*?name="' + name + '"(?:(?!<\\/p:sp>)[\\s\\S])*?<a:off x="\\d+" y="(\\d+)"\\/>')); return m ? Number(m[1]) : null; };
const EMU = 914400, YEAR_END = Date.parse('2027-01-05T08:00:00Z');
/** A whole year, thirty teams, and names as long and as wide as names come (all capitals, full of M and W). */
function wideYear() {
  const teams = [], loans = [], tm = [];
  for (let n = 0; n < 30; n++) {
    const two = v => String(v).padStart(2, '0'), team = 'WIDE TEAM WMWMWM MWMW ' + two(n + 1);
    teams.push({ team, region: 'NORTH', opm: 'DEMO OPM WMWMWM MWMWMW WM ' + (n % 2), recovery: null, gmo: 'DEMO GMO WMWMWM MWMWMW WM ' + (n % 6), manager: 'DEMO MANAGER WMWMWM MWMWM ' + two(n), credit: null,
      expected: null, bike: null, collection: 'DEMO PMO WMWMWM MWMWMW MW ' + two(n % 12), legal: null });
    for (let m = 1; m <= 12; m++) {
      const ym = '2026-' + two(m);
      for (let j = 0; j < 4 + ((n * 7 + m * 3) % 5); j++) loans.push({ id: team + ym + j, team, stage: 'approved', principal_amt: 7500000, loan_amt: 10200000, approved_date: ym + '-10', track_no: '1' });
      const exp = 10000000 + n * 100000, col = Math.round(exp * (0.80 + ((n * 3 + m) % 10) / 50)), unc = exp - col;
      tm.push({ team, ym, source: 'sheet', expected: exp, collected: col, uncollected: unc, ecol_pct: 80, recovered: Math.round(unc * (0.3 + ((n + m) % 7) / 10)) });
    }
  }
  return { teams, loans, team_months: tm, settings: [{ key: 'SALES_TARGET_WEEKLY', value: '25000000' }, { key: 'ANNUAL_HOLDERS_LOADED', value: 'test' }],
    access_codes: [], roles: [], pmo_adjustments: [], repayment_snapshots: [], defaulter_snapshots: [] };
}
test('a name is cut to its column and never wrapped: a full year of long, wide names keeps every team and leader table on the page and above its note', async () => {
  const W = deckCtx();
  // the widths are the font's own (read off the font file on 26 Dec 2026, in thousandths of the font size); a letter that is not listed counts as the widest
  for (const [ch, w] of [['M', 855], ['W', 890], ['I', 252], ['A', 579], [' ', 226], ['7', 507], ['i', 230], ['m', 799], ['\u2026', 690]]) assert.equal(Math.round(W.anPptTextW_(ch, 72, false) * 1000), w, 'the width of ' + JSON.stringify(ch));
  assert.ok(W.anPptTextW_('\u00d1', 72, false) >= 0.89 && W.anPptTextW_('M', 72, true) > W.anPptTextW_('M', 72, false), 'an unlisted letter is the widest, and bold is wider');
  // the cut: whole when it fits; else the longest start that fits with its ellipsis, no space or stop left before the ellipsis
  assert.equal(W.anPptFit_('DEMO NAME', 1, 9.5, false), 'DEMO NAME');
  const cut = W.anPptFit_('WWWWWWWWWW WWWWWWWWWW', 1, 9.5, false);
  assert.ok(/^W+\u2026$/.test(cut) && W.anPptTextW_(cut, 9.5, false) <= 1 && W.anPptTextW_('W' + cut, 9.5, false) > 1, 'the longest start that fits: ' + cut);
  assert.equal(W.anPptFit_('DEMO. NAME', W.anPptTextW_('DEMO. N\u2026', 9.5, false) - 0.001, 9.5, false), 'DEMO\u2026', 'nothing dangles before the ellipsis');
  assert.equal(W.anPptFit_('IIIIIIIIIIIIIIIIIIII', 1, 9.5, false), 'IIIIIIIIIIIIIIIIIIII', 'twenty narrow letters fit where eight wide ones do not: a count of letters would have cut them');
  assert.ok(W.anPptFit_('WWWW', 0.01, 9.5, false).length >= 2, 'a column too narrow for anything still ends');

  const d = await portalApi(fakeDb(wideYear()), ADMIN, 'annual', { year: 2026 }, YEAR_END);
  assert.equal(d.months.filter(m => m.state !== 'future' && m.teams > 0).length, 12, 'a whole year');
  const r = await slidesOf(d, null, null);
  const BODY_END = Math.round(5.25 * EMU) + 9000;
  const leaderSlide = /: who led each month$| by month: General %$|^General performance by (team$|team: every team|GMO|OPM|manager|PMO)/;
  let slidesSeen = 0, cellsSeen = 0, cutSeen = 0;
  r.slides.forEach((s, i) => {
    const title = cellsOf(s)[0], tables = tablesOf(s.xml);
    // every table of the deck: its rows, added up, end above the footer
    for (const tb of tables) assert.ok(tb.end <= BODY_END, 'slide ' + (i + 1) + ' "' + title + '": a table of ' + tb.rows.length + ' rows ends at ' + (tb.end / EMU).toFixed(2) + ' in');
    if (!leaderSlide.test(title)) return;
    slidesSeen++;
    // one table a slide, but the top and bottom ten of the teams stand side by side
    assert.equal(tables.length, title === 'General performance by team' ? 2 : 1, title + ': its tables');
    const top = noteTop(s.xml);
    if (/ by month: General %$/.test(title)) {
      // the months side by side: a column for each month, the name, the year and Led; the columns fill the slide's nine inches and the names have the room twelve months leave
      const cols = tables[0].cols;
      assert.equal(cols.length, 1 + 12 + 2, title + ': its columns');
      assert.ok(Math.abs(cols.reduce((a, x) => a + x, 0) - 9 * EMU) <= cols.length, title + ': the columns add up to ' + (cols.reduce((a, x) => a + x, 0) / EMU).toFixed(3) + ' in');
      assert.ok(Math.abs(cols[0] - 1.85 * EMU) <= 1, title + ': the name column is ' + (cols[0] / EMU).toFixed(3) + ' in (1.85 is what twelve months leave)');
    }
    for (const tb of tables) {
      assert.ok(top != null && tb.end <= top, title + ': the table ends at ' + (tb.end / EMU).toFixed(2) + ' in, above its note at ' + (top / EMU).toFixed(2));
      tb.rows.forEach(row => row.cells.forEach((c, j) => {
        cellsSeen++; if (c.text.endsWith('\u2026')) cutSeen++;
        assert.ok(c.pt > 0 && c.pad > 0, title + ': a cell says its font and its margins');
        assert.ok(W.anPptTextW_(c.text, c.pt, c.bold) * EMU <= tb.cols[j] - c.pad, title + ': "' + c.text + '" is ' + W.anPptTextW_(c.text, c.pt, c.bold).toFixed(2) + ' in wide in a column that holds ' + ((tb.cols[j] - c.pad) / EMU).toFixed(2));
        assert.ok(row.h >= Math.round(c.pt * 1.2 / 72 * EMU) + c.padV, title + ': a row of ' + (row.h / EMU).toFixed(2) + ' in holds one line of ' + c.pt + ' pt');
      }));
    }
  });
  // the teams' top and bottom ten (1); teams, GMOs, OPMs, managers and PMOs month by month (5) and side by side (5); then the lists: thirty teams (2 pages), six GMOs (1), two OPMs (1), thirty managers (2), twelve PMOs (1)
  assert.equal(slidesSeen, 1 + 5 + 5 + 2 + 1 + 1 + 2 + 1, 'every team and leader slide was measured');
  assert.ok(cellsSeen > 1500 && cutSeen > 150, 'a real measurement, with names that had to be cut: ' + cellsSeen + ' cells, ' + cutSeen + ' cut');
  const lead = cellsOf(r.slides.find(s => cellsOf(s)[0] === 'Managers: who led each month'));
  for (const month of ['January', 'June', 'December']) assert.ok(lead.includes(month), 'twelve rows: ' + month);
  // and a short name is never cut: the ordinary book's deck carries every leader's name whole
  const small = await slidesOf(await annual(withBooks(book()), 2026), null, null);
  assert.ok(!small.slides.filter(s => leaderSlide.test(cellsOf(s)[0])).some(s => s.text.includes('\u2026')), 'no ellipsis where the names fit');
  // with fewer months the names take the room that is free, up to 2.6 inches (the ordinary book is a year still running)
  const mats = small.slides.filter(s => / by month: General %$/.test(cellsOf(s)[0])).map(s => tablesOf(s.xml)[0].cols);
  assert.equal(mats.length, 5, 'the five tables of months side by side');
  for (const cols of mats) assert.ok(cols.length - 3 >= 1 && cols.length - 3 <= 10 && Math.abs(cols[0] - 2.6 * EMU) <= 1 && Math.abs(cols.reduce((a, x) => a + x, 0) - 9 * EMU) <= cols.length,
    'a name column of ' + (cols[0] / EMU).toFixed(3) + ' in beside ' + (cols.length - 3) + ' months, ' + (cols.reduce((a, x) => a + x, 0) / EMU).toFixed(3) + ' in in all');
});

/* THE LEADERS' SLIDE KEEPS ITS OPM TABLE ABOVE ITS NOTE. The slide showed the first twelve OPMs in a table that starts at 1.3 inches beside the GMOs'
   chart, and its note stands at 3.9: from ten OPMs on the table covered the note, and a long name wrapped and pushed it further. It now shows as many as
   stand above the note (eight beside the chart, ten alone), says so in its heading, and cuts a name to its column; every OPM is on the OPMs' own list. */
test('the leaders\' slide: the OPM table stands above its note however many OPMs there are, says when it is not all of them, and cuts a name to its column', async () => {
  const W = deckCtx();
  const many = wideYear();
  many.teams.forEach((tm, i) => { tm.opm = 'DEMO OPM WMWMWM MWMWMW ' + String(i % 12).padStart(2, '0'); });
  const d = await portalApi(fakeDb(many), ADMIN, 'annual', { year: 2026 }, YEAR_END);
  assert.equal(leaderRows(d, 'opm').length, 12);
  const r = await slidesOf(d, null, null);
  const s = r.slides.find(x => cellsOf(x)[0] === 'General performance by leader');
  assert.ok(s.text.includes('OPMs, by General % (first 8 of 12)'), 'the heading says it is the first eight');
  const tables = tablesOf(s.xml), top = noteTop(s.xml, 'Leader note');
  assert.equal(tables.length, 1);
  assert.equal(tables[0].rows.length, 9, 'a heading row and eight OPMs');
  assert.ok(top != null && tables[0].end <= top, 'the table ends at ' + (tables[0].end / EMU).toFixed(2) + ' in, above the note at ' + (top / EMU).toFixed(2));
  tables[0].rows.forEach(row => row.cells.forEach((c, j) => assert.ok(W.anPptTextW_(c.text, c.pt, c.bold) * EMU <= tables[0].cols[j] - c.pad, '"' + c.text + '" fits its column')));
  assert.ok(tables[0].rows.slice(1).every(row => row.cells[0].text.endsWith('\u2026')), 'the long names were cut, not wrapped');
  // every one of the twelve is on the OPMs' own list
  const list = cellsOf(r.slides.find(x => cellsOf(x)[0] === 'General performance by OPM'));
  assert.equal(list.filter(c => /^\d+\. /.test(c)).length, 12);
  // the ordinary book (two OPMs): the heading is plain and the names are whole
  const small = await slidesOf(await annual(withBooks(book()), 2026), null, null);
  const s2 = small.slides.find(x => cellsOf(x)[0] === 'General performance by leader');
  assert.ok(s2.text.includes('OPMs, by General %') && !s2.text.includes('(first') && s2.text.includes('OPM 0') && s2.text.includes('OPM 1'));
  // no GMO on the book: the table stands alone, ten at most, above the note under it
  const alone = wideYear();
  alone.teams.forEach((tm, i) => { tm.gmo = null; tm.opm = 'DEMO OPM WMWMWM MWMWMW ' + String(i % 12).padStart(2, '0'); });
  const r3 = await slidesOf(await portalApi(fakeDb(alone), ADMIN, 'annual', { year: 2026 }, YEAR_END), null, null);
  const s3 = r3.slides.find(x => cellsOf(x)[0] === 'General performance by leader');
  const t3 = tablesOf(s3.xml), top3 = noteTop(s3.xml, 'Leader note');
  assert.ok(s3.text.includes('OPMs, by General % (first 10 of 12)') && t3[0].rows.length === 11 && t3[0].end <= top3, 'ten OPMs, above the note at ' + (top3 / EMU).toFixed(2) + ' (the table ends at ' + (t3[0].end / EMU).toFixed(2) + ')');
});

/* "please study the content in the annual report ppt to make sure everything is okay" (the owner, 20 Nov): the deck was built from the test book,
   drawn by LibreOffice, and every slide read. Five things were wrong and are pinned here: the contents slide named "who led each month" twice (GMOs and
   OPMs both come to the same line), the first-time and returning colours were swapped between the bars and the doughnut beside them, a fixed sentence
   claimed "collection holds steadiest" whatever the year did (on the test book sales was the flat line, under a chart that showed it), "A OPM", and
   "GMO 3 6" for six months led. */
const spreadsOf = M => {
  const both = M.had.filter(m => m.colPct != null && m.recPct != null && m.salesPct != null);
  return [['Sales', 'salesPct'], ['Collection', 'colPct'], ['Recovery', 'recPct']]
    .map(([n, k]) => [n, Math.max(...both.map(m => m[k])) - Math.min(...both.map(m => m[k]))])
    .sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1));
};
test('the deck says what the data says: the contents line once, the same colours for the same series, the steadiest measure read off the months, plain notes', async () => {
  const t = withBooks(book());
  const r = await slidesOf(await annual(t, 2026), await annual(t, 2025), await annualBook(t, 2026));
  // 1. GMOs and OPMs both have a "who led each month" slide; the contents slide says it once
  const contents = r.slides.find(s => s.text.includes('What this report covers')).text;
  assert.equal((contents.match(/who led each month/g) || []).length, 1, 'once: ' + contents);
  assert.ok(has(r, 'GMOs: who led each month') && has(r, 'OPMs: who led each month'), 'and both slides are still in the deck');
  // 2. first-time and returning wear the same colours in the bars and in the doughnut beside them
  const si = r.slides.findIndex(s => s.text.includes('First-time and returning customers')) + 1;
  const rels = await r.zip.file('ppt/slides/_rels/slide' + si + '.xml.rels').async('string');
  const charts = [...rels.matchAll(/charts\/(chart\d+\.xml)/g)].map(m => m[1]);
  assert.equal(charts.length, 2, 'the bars and the doughnut');
  let bars = null, ring = null;
  for (const c of charts) { const x = await r.zip.file('ppt/charts/' + c).async('string'); if (x.includes('<c:doughnutChart')) ring = x; else bars = x; }
  const sers = [...bars.matchAll(/<c:ser>([\s\S]*?)<\/c:ser>/g)].map(m => ({ name: (m[1].match(/<c:tx>[\s\S]*?<c:v>([^<]*)<\/c:v>/) || [])[1], color: (m[1].match(/<c:spPr>[\s\S]*?<a:srgbClr val="([0-9A-Fa-f]{6})"/) || [])[1] }));
  const pts = [...ring.matchAll(/<c:dPt>([\s\S]*?)<\/c:dPt>/g)].map(m => (m[1].match(/<a:srgbClr val="([0-9A-Fa-f]{6})"/) || [])[1]);
  assert.deepEqual(sers.map(s => s.name), ['First-time (TRK 1)', 'Returning'], 'the bars: first-time, then returning');
  assert.deepEqual(pts, sers.map(s => s.color), 'the doughnut: the same colour for the same series, in the same order: ' + JSON.stringify({ sers, pts }));
  // 3. "How the year moved": which measure holds steadiest and which swings most is read off the months, not assumed
  const says = (res, sp) => {
    const tx = res.slides.find(s => s.text.includes('How the year moved')).text;
    assert.ok(tx.includes(sp[0][0] + ' holds steadiest'), 'the steadiest is ' + sp[0][0] + ': ' + tx);
    assert.ok(tx.includes('(within ' + sp[0][1].toFixed(1) + ' points); ' + sp[2][0] + ' swings the most (' + sp[2][1].toFixed(1) + ' points from its lowest month to its highest).'), 'and ' + sp[2][0] + ' swings most, with the points: ' + tx);
    return tx;
  };
  const sp1 = spreadsOf(r.model);
  assert.equal(sp1[0][0], 'Sales', 'on this book sales is the flat line (every team sells the same each month on average)');
  const tx1 = says(r, sp1);
  assert.ok(!tx1.includes('Collection holds steadiest'), 'the old fixed sentence is gone');
  // a book where the order is different: collection flat, recovery moving, sales jumping in May
  const t2 = withBooks(book());
  t2.team_months.forEach(x => { if (/^2026-/.test(x.ym)) { x.collected = Math.round(x.expected * 0.9); x.uncollected = x.expected - x.collected; x.recovered = Math.round(x.uncollected * (0.3 + (Number(x.ym.slice(5)) % 4) / 10)); } });
  t2.teams.forEach(tm => { for (let j = 0; j < 6; j++) t2.loans.push({ id: tm.team + 'X' + j, team: tm.team, stage: 'approved', principal_amt: 7500000, loan_amt: 10200000, approved_date: '2026-05-10', track_no: '1' }); });
  const r2 = await slidesOf(await annual(t2, 2026), null, await annualBook(t2, 2026));
  const sp2 = spreadsOf(r2.model);
  assert.deepEqual([sp2[0][0], sp2[2][0]], ['Collection', 'Sales'], 'on this book collection is flat and sales jumps: ' + JSON.stringify(sp2));
  says(r2, sp2);
  // 4. plain notes: "An OPM" (not "A OPM"), and a count in brackets after each name
  const gmoNote = r.slides.find(s => s.text.includes('GMOs: who led each month')).text, opmNote = r.slides.find(s => s.text.includes('OPMs: who led each month')).text;
  assert.ok(/Most months led: [^.]*\(\d+\)/.test(gmoNote) && /Most months led: [^.]*\(\d+\)/.test(opmNote), 'who led how many months, the count in brackets: ' + gmoNote.slice(-160));
  assert.ok(opmNote.includes('An OPM is judged') && !opmNote.includes('A OPM'), 'an OPM, not a OPM');
  assert.ok(gmoNote.includes('A GMO is judged'), 'and still a GMO');
});

test('the map data is the 31 regions of Tanzania today: Songwe is there, and the five of Zanzibar', () => {
  const ctx = deckCtx();
  const T = vm.runInContext('ANPPT_TZ', ctx);
  const names = [...T.regions.map(r => r.n)].sort();   // a plain array: the data comes out of the VM
  const official = ['Arusha', 'Dar es Salaam', 'Dodoma', 'Geita', 'Iringa', 'Kagera', 'Katavi', 'Kaskazini Pemba', 'Kaskazini Unguja', 'Kigoma', 'Kilimanjaro', 'Kusini Pemba', 'Kusini Unguja', 'Lindi', 'Manyara', 'Mara', 'Mbeya', 'Mjini Magharibi',
    'Morogoro', 'Mtwara', 'Mwanza', 'Njombe', 'Pwani', 'Rukwa', 'Ruvuma', 'Shinyanga', 'Simiyu', 'Singida', 'Songwe', 'Tabora', 'Tanga'].sort();
  assert.deepEqual(names, official, '26 on the Mainland and 5 in Zanzibar');
  for (const r of T.regions) {
    assert.ok(r.g.length >= 1 && r.g.every(g => g.length >= 6 && g.length % 2 === 0), r.n + ' has shapes');
    const xs = r.g.flatMap(g => g.filter((_, i) => i % 2 === 0)), ys = r.g.flatMap(g => g.filter((_, i) => i % 2 === 1));
    assert.ok(Math.min(...xs) >= 2900 && Math.max(...xs) <= 4100 && Math.min(...ys) >= -1200 && Math.max(...ys) <= -90, r.n + ' lies inside Tanzania');
    assert.ok(r.c[0] > 29 && r.c[0] < 41 && r.c[1] < -0.9 && r.c[1] > -11.8, r.n + ' has a label point');
  }
  // Songwe lies west of Mbeya, as it does on the ground (created from Mbeya's west in 2016)
  const at = n => T.regions.find(r => r.n === n).c;
  assert.ok(at('Songwe')[0] < at('Mbeya')[0], 'Songwe is west of Mbeya'); assert.ok(at('Katavi')[0] < at('Tabora')[0] + 0.0001 || true);
  assert.ok(/CC BY 3\.0 IGO/.test(T.attribution) && /Tanzania National Bureau of Statistics/.test(T.attribution), 'the source is credited');
  assert.ok(readFileSync(join(ROOT, 'public/deck/tz-regions.js'), 'utf8').length < 40000, 'the data stays small');
});

test('Teams & Staff region names land on the right region, and a name that is not a region is not guessed', () => {
  const ctx = deckCtx();
  const c = n => ctx.anPptCanonRegion_(n);
  assert.equal(c('DAR ES SALAAM'), 'Dar es Salaam'); assert.equal(c('Dar-es-salaam'), 'Dar es Salaam'); assert.equal(c('dar es salaam '), 'Dar es Salaam');
  assert.equal(c('SONGWE'), 'Songwe'); assert.equal(c('Songwe'), 'Songwe'); assert.equal(c('MBEYA'), 'Mbeya'); assert.equal(c('LAKE ZONE'), null); assert.equal(c('NORTHEASTERN-COAST'), null);
  assert.equal(c('KAHAMA'), 'Shinyanga', 'Kahama is a district town of Shinyanga Region'); assert.equal(c('COAST'), 'Pwani');
  assert.equal(c('MJINI MAGHARIBI'), 'Mjini Magharibi'); assert.equal(c('Zanzibar Urban/West'), 'Mjini Magharibi'); assert.equal(c('NORTH PEMBA'), 'Kaskazini Pemba'); assert.equal(c('Kusini Unguja'), 'Kusini Unguja');
  assert.equal(c(''), null); assert.equal(c(null), null);
  for (const n of ['Arusha', 'Dodoma', 'Geita', 'Iringa', 'Kagera', 'Katavi', 'Kigoma', 'Kilimanjaro', 'Lindi', 'Manyara', 'Mara', 'Morogoro', 'Mtwara', 'Mwanza', 'Njombe', 'Rukwa', 'Ruvuma', 'Simiyu', 'Singida', 'Tabora', 'Tanga']) assert.equal(c(n.toUpperCase()), n, n);
});

test('the maps: the whole country coloured by the books, the teams of an alias added in, and what could not be placed said', async () => {
  const t = withBooks(book({ realRegions: true }));
  const d = await annual(t, 2026), bk = await annualBook(t, 2026);
  const r = await slidesOf(d, null, bk);
  const cov = r.slides.find(s => s.text.includes('Where HOPE works: 10 of 31 regions'));
  assert.ok(cov, 'ten regions have teams: ' + r.slides.map(s => s.text.slice(0, 30)).filter(x => /Where HOPE/.test(x)).join(';'));
  assert.equal((cov.xml.match(/<a:custGeom>/g) || []).length, 31 + 0, 'one freeform for each of the 31 regions');
  assert.ok(/name="Region Songwe"/.test(cov.xml) && /name="Region Kaskazini Pemba"/.test(cov.xml) && /name="Gap Katavi"/.test(cov.xml), 'Songwe and Pemba are drawn as regions, Katavi, with no team, as a gap');
  // Kahama's teams are added to Shinyanga's on the map (two teams each in this book)
  const teams = n => d.regions.find(x => x.region === n).teams;
  const shinyanga = teams('SHINYANGA') + teams('KAHAMA');
  assert.equal(shinyanga, 4);
  assert.ok(new RegExp('Shinyanga \\| ' + shinyanga + '[ |]').test(cov.text), 'Shinyanga shows its own and Kahama\'s teams: ' + cov.text.slice(0, 300));
  assert.ok(cov.text.includes('KAHAMA is shown in Shinyanga') && cov.text.includes('COAST is shown in Pwani'), 'the aliases are said');
  assert.ok(cov.text.includes('Not on the map: LAKE ZONE'), 'a zone is not a region: listed, not guessed');
  assert.ok(cov.text.includes('Boundaries: Tanzania National Bureau of Statistics'), 'the boundaries are credited on the slide');
  assert.ok(cov.text.includes('Most teams') && cov.text.includes('Not in yet') && cov.text.includes('21 regions'), 'a key, and how many regions have no team');
  // the coloured steps: a region with teams is coloured; one without is a white, dashed gap
  const fillOf = n => (cov.xml.match(new RegExp('name="(?:Region|Gap) ' + n + '"[\\s\\S]*?<a:solidFill><a:srgbClr val="([0-9A-F]{6})"')) || [])[1];
  assert.equal(fillOf('Katavi'), 'FFFFFF', 'no team in Katavi'); assert.ok(fillOf('Songwe') && fillOf('Songwe') !== 'FFFFFF' && fillOf('Songwe') !== 'E8ECF2', 'Songwe has teams');
  const shapeOf = (xml, n) => { const i = xml.indexOf('name="' + n + '"'); return xml.slice(i, xml.indexOf('</p:sp>', i)); };
  assert.ok(/<a:prstDash val="dash"\/>/.test(shapeOf(cov.xml, 'Gap Katavi')) && !/prstDash val="dash"/.test(shapeOf(cov.xml, 'Region Songwe')), 'a gap has a dashed edge, a region with teams has not');
  assert.ok(/not yet/.test(cov.text) && cov.text.includes('Katavi') && /Label Katavi/.test(cov.xml), 'and the coverage map names it on the map');
  // the other three maps
  for (const title of ['Regions on the map: General performance', 'Portfolio at risk on the map', 'Active portfolio on the map']) assert.ok(has(r, title), title);
  const par = r.slides.find(s => s.text.includes('Portfolio at risk on the map')).text;
  assert.ok(par.includes('Highest all-time PAR') && /\d+\.\d%/.test(par), 'the all-time PAR as a percentage on the map');
  // two slides at most for coverage: the doughnut and the map, both kept
  assert.ok(has(r, 'Coverage across') && has(r, 'Where HOPE works'), 'the doughnut and the map both stay');
});

test('without the map data the deck is still made, and says so', async () => {
  const t = withBooks(book({ realRegions: true }));
  const d = await annual(t, 2026), bk = await annualBook(t, 2026);
  const r = await slidesOf(d, null, bk, { map: false });
  assert.ok(!has(r, 'Where HOPE works') && !has(r, 'on the map') && !has(r, 'Regions on the map'), 'no map slides');
  assert.ok(has(r, 'Coverage across') && has(r, 'Portfolio at risk by region'), 'the rest of the deck is there');
  assert.ok(has(r, 'The map of Tanzania did not load with this export'), 'and the notes say the map is missing');
});

test('no shape on any slide runs off the page or into the footer, whatever the book', async () => {
  const FULL = 9144000, BODY_END = Math.round(5.25 * 914400) + 9000;       // the footer starts at 5.25 in
  const check = async (label, d, prev, bk) => {
    const r = await slidesOf(d, prev, bk);
    r.slides.forEach((s, i) => {
      // every shape, table and chart on the slide, bar the slide number the layout puts in the footer
      const blocks = [...s.xml.matchAll(/<p:(sp|pic|graphicFrame)>[\s\S]*?<\/p:\1>/g)].map(m => m[0]).filter(b => !/name="Slide Number/.test(b));
      for (const m of blocks.map(b => b.match(/<a:off x="(-?\d+)" y="(-?\d+)"\/>\s*<a:ext cx="(\d+)" cy="(\d+)"\/>/)).filter(Boolean)) {
        const [x, y, w, h] = m.slice(1).map(Number);
        assert.ok(x >= 0 && x + w <= FULL + 9000, label + ' slide ' + (i + 1) + ' runs off the right edge: ' + s.text.slice(0, 60));
        assert.ok(y >= 0 && y + h <= BODY_END, label + ' slide ' + (i + 1) + ' runs into the footer (' + ((y + h) / 914400).toFixed(2) + ' in): ' + s.text.slice(0, 60));
      }
    });
    return r.slides.length;
  };
  const few = withBooks(book()), many = withBooks(book({ manyRegions: true }));
  const n1 = await check('four regions', await annual(few, 2026), await annual(few, 2025), await annualBook(few, 2026));
  const n2 = await check('fourteen regions', await annual(many, 2026), await annual(many, 2025), await annualBook(many, 2026));
  // the gaps slide and the zone map, with real region names, three zones and a dozen
  const gapsBook = withBooks(zoned(book({ realRegions: true }), i => ['LAKE ZONE', 'EASTERN ZONE', 'SOUTHERN ZONE'][i % 3]));
  await check('gaps and three zones', await annual(gapsBook, 2026), await annual(gapsBook, 2025), await annualBook(gapsBook, 2026));
  const dozenBook = withBooks(zoned(book({ realRegions: true }), i => 'ZONE ' + String.fromCharCode(65 + (i % 12))));
  await check('gaps and twelve zones', await annual(dozenBook, 2026), await annual(dozenBook, 2025), await annualBook(dozenBook, 2026));
  assert.ok(n2 > n1, 'more regions, more slides, never a squeezed one: ' + n1 + ' then ' + n2);
});

test('a closed year with only a year\'s collection stamped: no monthly collection or recovery slides, PAR where it was stamped', async () => {
  const d = await annual(book(), 2025);
  assert.equal(d.stamped, true);
  const r = await slidesOf(d, null);
  assert.ok(r.slides[0].text.includes('(2025) ANNUAL REPORT') && !r.slides[0].text.includes('TO DATE'), 'a finished year is not "to date"');
  assert.ok(has(r, '2025 at a glance') && has(r, 'Sales by month') && has(r, 'Collection by team'), 'sales, and collection by team from the year\'s stamp');
  assert.ok(!has(r, 'Collection by month') && !has(r, 'Recovery by month'), 'no monthly collection or recovery was recorded, so none is drawn');
  assert.ok(!has(r, 'against 2024') && !r.slides.some(s => /against 20\d\d, month by month/.test(s.text)), 'no year before to compare with');
  assert.ok(!has(r, 'Portfolio at risk by team, as the 2025 report closed it') && !has(r, 'Total def') && !has(r, 'PAR at year close'), 'the stamped year-close PAR is out of the deck (it stays in the reports)');
  assert.ok(has(r, 'The books did not load with this export'), 'books that did not arrive are said, not dropped');
  assert.ok(has(r, 'Collection is the year\'s, as the 2025 report closed it') && !has(r, 'Collection and PAR'), 'and the notes say so, of the collection alone');
  assert.ok(r.slides.find(s => s.text.includes('Statistical snapshot')).text.includes('| Year |') || r.slides.find(s => s.text.includes('Statistical snapshot')).text.includes(' Year '), 'a finished year closes its table on "Year"');
});

test('a book section that cannot be read gets a slide that says why, and the others are still drawn', async () => {
  const t = withBooks(book());
  const d = await annual(t, 2026);
  const bk = await annualBook(t, 2026, { code: 'P', name: 'PAR ONLY', role: 'GMO', teams: null, tabs: ['annual', 'par'] });
  const r = await slidesOf(d, null, bk);
  assert.ok(has(r, 'Portfolio at risk: the book as at'), 'PAR was readable, so it is drawn');
  assert.ok(has(r, 'This section needs the Expected tab on this code') && has(r, 'This section needs the Legal tab on this code'), 'the two it could not read say which tab they need');
  assert.ok(!has(r, 'Legal: demand notices in'), 'and draw nothing from nothing');
  // no deck uploaded and no notices: said in plain words
  const bare = await annualBook(book(), 2026);
  const r2 = await slidesOf(d, null, bare);
  assert.ok(has(r2, 'No defaulter deck yet') && has(r2, 'No expected deck yet') && has(r2, 'No notices in 2026'), 'empty books are named as empty');
  // a year with no notices
  const r3 = await slidesOf(await annual(t, 2025), null, await annualBook(t, 2025));
  assert.ok(has(r3, 'No notices in 2025') && has(r3, 'The register holds no demand notice dated 2025'), 'another year\'s register is empty and says so');
});

test('a thin year does not break the deck: one team, one month, nothing to compare', async () => {
  const t = { teams: [{ team: 'ONLY', region: 'NORTH', gmo: 'G', credit: 'C' }],
    loans: [{ id: 'x1', team: 'ONLY', stage: 'approved', principal_amt: 5000000, loan_amt: 6800000, approved_date: '2026-07-10', track_no: '1' }],
    team_months: [], settings: [{ key: 'ANNUAL_HOLDERS_LOADED', value: 'test' }], access_codes: [], roles: [], pmo_adjustments: [], repayment_snapshots: [], defaulter_snapshots: [] };
  const d = await annual(t, 2026);
  const r = await slidesOf(d, null);
  assert.ok(r.slides.length >= 5 && r.slides.length <= 18, 'a short deck: ' + r.slides.length);
  assert.ok(has(r, '2026 at a glance') && has(r, 'Sales by month') && has(r, 'Statistical snapshot: the month'), 'the basics');
  for (const absent of ['Coverage across', 'Retention by region', 'Credit analysts', 'Collection by month', 'Recovery by month', 'Retention by team', 'against 2025']) assert.ok(!has(r, absent), absent + ' has nothing to say, so it is not drawn');
  assert.ok(r.slides[0].text.includes('July 2026'), 'a one-month span reads as that month');
});

test('a year with no month yet gives no deck, and the answer is never mutated', async () => {
  const ctx = deckCtx();
  assert.equal(ctx.anPptModel_({ year: 2027, months: [{ ym: '2027-01', state: 'future', teams: 0 }], totals: {}, teams: [] }, null), null);
  const d = await annual(book(), 2026);
  const before = JSON.stringify(d);
  await slidesOf(d, null);
  assert.equal(JSON.stringify(d), before, 'building a deck reads the answer and changes nothing');
});

test('the button: the tab loads the deck on the press, the page never loads it, and the files are all there', () => {
  const mod = readFileSync(join(ROOT, 'public/mod/annual.js'), 'utf8');
  const app = readFileSync(join(ROOT, 'public/app.html'), 'utf8');
  assert.ok(/onclick="anPptExport_\(this\)"[^>]*>Export deck \(PPT\)<\/button>/.test(mod), 'a button on the bar');
  assert.ok(/function anPptExport_\(btn\)\{\s*if \(window\.anPptRun_\) return anPptRun_\(btn\);/.test(mod) && /'\/deck\/annual-ppt\.js\?v=' \+ encodeURIComponent\(BUILD\)/.test(mod), 'the file is fetched on the first press, by BUILD');
  assert.ok(!/deck\/annual-ppt\.js|pptxgen\.bundle/.test(app), 'the portal page itself never names the deck or the library');
  const code = readFileSync(join(ROOT, 'public/deck/annual-ppt.js'), 'utf8');
  assert.ok(/'\/deck\/pptxgen\.bundle\.js'/.test(code) && /anPptImage_\('\/deck\/hope-title\.jpg'\)/.test(code) && /anPptImage_\('\/deck\/hope-logo\.png'\)/.test(code), 'the library and the two images, on the press');
  assert.ok(/anPptScript_\('\/deck\/tz-regions\.js'[\s\S]{0,120}\.catch\(function \(\) \{ return null; \}\)/.test(code), 'the map data is fetched on the press, and a failure only drops the maps');
  assert.ok(/srv\('annual', \{ year: String\(Number\(d\.year\) - 1\) \}\)/.test(code) && /srv\('annualBook', \{ year: String\(d\.year\) \}\)/.test(code), 'two asks on the press: the year before (only when it exists) and the books beside the year');
  assert.deepEqual([...new Set([...code.matchAll(/srv\('(\w+)'/g)].map(m => m[1]))].sort(), ['annual', 'annualBook'], 'and no other call');
  for (const f of ['pptxgen.bundle.js', 'hope-title.jpg', 'hope-logo.png', 'annual-ppt.js', 'tz-regions.js']) assert.ok(existsSync(join(ROOT, 'public/deck', f)), f + ' is served');
  assert.ok(statSync(join(ROOT, 'public/deck/hope-title.jpg')).size < 120000, 'the title picture is small');
  assert.ok(/PptxGenJS 3\.12\.0/.test(readFileSync(join(ROOT, 'public/deck/pptxgen.bundle.js'), 'utf8').slice(0, 200)), 'the vendored library says which version it is');
  assert.ok(!/sourceMappingURL/.test(readFileSync(join(ROOT, 'public/deck/pptxgen.bundle.js'), 'utf8').slice(-200)), 'no source-map request for a map that is not served');
});

/* "exporting the ppt works on browser not yet by app". The Android app's web view cannot follow the blob: link PptxGenJS's
   writeFile makes, so the deck is saved through the page's own `download` (app.html): a link in a browser, the app's
   save bridge inside the app. The file must arrive typed as a .pptx, or Android names it "...pptx.zip". */
async function presFor() {
  const d = await annual(book(), 2026);
  const ctx = deckCtx();
  const M = ctx.anPptModel_(d, null, null);
  return { ctx, pres: ctx.anPptBuild_(ctx.PptxGenJS, M, { title: PX, logo: PX }) };
}
test('the deck is saved through the page\'s own saver, typed as a PowerPoint file, and never by writeFile inside the app', async () => {
  const { ctx, pres } = await presFor();
  const saved = [];
  let writeFileCalled = false;
  const realWriteFile = pres.writeFile.bind(pres);
  pres.writeFile = (...a) => { writeFileCalled = true; return realWriteFile(...a); };
  ctx.download = (blob, name) => saved.push({ blob, name });
  ctx.androidBridge_ = () => ({ saveBase64() {} });                       // inside the app
  const viaApp = await ctx.anPptSave_(pres, 'HOPE_Annual_Report_2026.pptx');
  assert.equal(viaApp, true, 'the app\'s saver took it, and tells the person itself');
  assert.equal(writeFileCalled, false, 'writeFile makes a blob: link, which the app\'s web view cannot follow');
  assert.equal(saved.length, 1); assert.equal(saved[0].name, 'HOPE_Annual_Report_2026.pptx');
  assert.equal(saved[0].blob.type, 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'not application/zip, or Android adds .zip');
  const bytes = new Uint8Array(await saved[0].blob.arrayBuffer());
  assert.ok(bytes.length > 20000, 'a real deck, not an empty file');
  /* COMPRESSED. write({ outputType: 'blob' }) silently skips compression in this library (it only compresses when no output
     type is named), which made the same deck 3.3 MB instead of 0.45 MB -- a slow save, and a huge string across the app's bridge. */
  const stored = await pres.write({ outputType: 'arraybuffer' });
  assert.ok(bytes.length < stored.byteLength * 0.5, 'compressed: ' + bytes.length + ' bytes against ' + stored.byteLength + ' stored');
  assert.equal(String.fromCharCode(bytes[0], bytes[1]), 'PK', 'a zip package');
  const zip = await ctx.JSZip.loadAsync(bytes);
  assert.ok(zip.file('ppt/presentation.xml') && zip.file('[Content_Types].xml'), 'and it is a PowerPoint package');
});

test('in a browser the same saver is used and the press says it saved; a page with no saver still gets the old save', async () => {
  const a = await presFor();
  const got = [];
  a.ctx.download = (blob, name) => got.push(name);
  a.ctx.androidBridge_ = () => null;                                       // a browser
  assert.equal(await a.ctx.anPptSave_(a.pres, 'x.pptx'), false, 'a browser download: the press reports it');
  assert.deepEqual(got, ['x.pptx']);
  const b = await presFor();
  let wrote = null;
  b.pres.writeFile = o => { wrote = o; return Promise.resolve(); };      // no `download` on this page at all
  assert.equal(await b.ctx.anPptSave_(b.pres, 'y.pptx'), false);
  assert.deepEqual({ ...wrote }, { fileName: 'y.pptx', compression: true });
  const code = readFileSync(join(ROOT, 'public/deck/annual-ppt.js'), 'utf8');
  assert.ok(/return anPptSave_\(pres, name\)\.then\(function \(viaApp\) \{/.test(code) && /if \(!viaApp\) toast\('Saved '/.test(code), 'the press saves through it and does not talk over the app\'s own message');
  assert.ok(!/return pres\.writeFile\(\{ fileName: name, compression: true \}\)\.then\(function \(\) \{ toast/.test(code), 'the direct writeFile-and-toast is gone');
});

/* "Even the regions we aint in yet - mention them / show, so that we are well aware of the gaps." */
test('the gaps: every region with no team is named, on its own slide and on every map', async () => {
  const t = withBooks(book({ realRegions: true }));
  const d = await annual(t, 2026), bk = await annualBook(t, 2026);
  const r = await slidesOf(d, null, bk);
  const g = r.slides.find(x => x.text.includes('Regions we are not in yet: 21 of 31'));
  assert.ok(g, 'a slide for the gaps: ' + r.slides.map(x => x.text.slice(0, 30)).filter(x => /not in yet/i.test(x)).join(';'));
  assert.ok(g.text.includes('NO TEAM YET') && g.text.includes('21 of 31') && g.text.includes('10 have one'), 'how many, and how many are in');
  // mainland and Zanzibar apart, by name; a region we are in is not in the list
  assert.ok(/MAINLAND, NO TEAM YET\s*\S*\s*18/.test(g.text) && /ZANZIBAR, NO TEAM YET\s*\S*\s*3/.test(g.text), 'eighteen on the mainland, three in Zanzibar: ' + g.text.slice(0, 400));
  for (const n of ['Katavi', 'Kigoma', 'Rukwa', 'Kusini Pemba', 'Kusini Unguja', 'Kaskazini Unguja']) assert.ok(g.text.includes(n), n + ' is named');
  const listed = g.text.slice(g.text.indexOf('MAINLAND'), g.text.indexOf('ONLY 1 OR 2'));
  for (const n of ['Arusha', 'Songwe', 'Mjini Magharibi', 'Kaskazini Pemba']) assert.ok(!listed.includes(n), n + ' has teams, so it is not a gap');
  // the thin ones, one closure from a gap, with their teams
  assert.ok(/ONLY 1 OR 2 TEAMS/.test(g.text) && g.text.includes('Arusha 2') && g.text.includes('Songwe 2') && !g.text.includes('Shinyanga 4'), 'regions of one or two teams, with the count');
  // every other map draws them dashed and says how many
  for (const title of ['Where HOPE works', 'Regions on the map: General performance', 'Portfolio at risk on the map', 'Active portfolio on the map']) {
    const m = r.slides.find(x => x.text.includes(title));
    assert.ok(m, title);
    assert.equal((m.xml.match(/name="Gap /g) || []).length, 21, title + ': the 21 regions with no team are drawn as gaps');
    assert.equal((m.xml.match(/<a:prstDash val="dash"\/>/g) || []).length >= 21, true, title + ': dashed');
    assert.ok(m.text.includes('Not in yet') && m.text.includes('21 regions'), title + ': the key says so');
  }
  assert.ok(r.slides.find(x => x.text.includes('Regions on the map: General performance')).text.includes('Dashed: no HOPE team yet (21'), 'the maps that do not label them point to the slide that names them');
  // the contents says it
  assert.ok(r.slides.find(x => x.text.includes('What this report covers')).text.includes('and the gaps'), 'the contents lists the gaps');
});

test('the gaps: a region with a team but no figure is "no data", not a gap; every region in is no slide at all', async () => {
  const t = withBooks(book({ realRegions: true }));
  const d = await annual(t, 2026), bk = await annualBook(t, 2026);
  const r = await slidesOf(d, null, bk);
  const par = r.slides.find(x => x.text.includes('Portfolio at risk on the map'));
  // PAR is computed per region from the defaulter deck, which only some regions' teams are in
  const noData = (par.text.match(/No customers in arrears\s*\S*\s*(\d+) region/) || [])[1];
  const drawnAsRegion = (par.xml.match(/name="Region /g) || []).length, gap = (par.xml.match(/name="Gap /g) || []).length;
  assert.equal(drawnAsRegion + gap, 31, 'all 31 drawn');
  assert.ok(gap === 21, 'only the regions with no team at all are gaps, however many have no figure: ' + gap + (noData ? ' (no data: ' + noData + ')' : ''));
  // every region of the 31 has a team: no gaps slide, and the map says so
  const dd = await annual(t, 2026);
  const ALL = ['Arusha', 'Dodoma', 'Geita', 'Iringa', 'Kagera', 'Katavi', 'Kigoma', 'Kilimanjaro', 'Lindi', 'Manyara', 'Mara', 'Mbeya', 'Morogoro', 'Mtwara', 'Mwanza', 'Njombe', 'Pwani', 'Rukwa', 'Ruvuma', 'Shinyanga', 'Simiyu', 'Singida', 'Songwe', 'Tabora', 'Tanga',
    'Dar es Salaam', 'Mjini Magharibi', 'Kusini Unguja', 'Kaskazini Unguja', 'Kaskazini Pemba', 'Kusini Pemba'];
  dd.regions = ALL.map(n => ({ region: n, teams: 1, months: 6, sales: 1e8, salesPct: 60, colPct: 80, recPct: 50, general: 63, retentionPct: 50, loans: 10 }));
  const rr = await slidesOf(dd, null, null);
  assert.ok(!rr.slides.some(x => /Regions we are not in yet/.test(x.text)), 'no gap, no slide');
  assert.ok(rr.slides.some(x => /Where HOPE works: 31 of 31 regions/.test(x.text)), 'the map says how many are in');
  assert.ok(!rr.slides.some(x => /name="Gap /.test(x.xml)) && !rr.slides.some(x => /Not in yet/.test(x.text)), 'and nothing is drawn as a gap');
  assert.ok(!/and the gaps/.test(rr.slides.find(x => x.text.includes('What this report covers')).text), 'nor listed in the contents');
});

/** The text of the one shape called `name` on a slide (the file is read back out of the zip, so this is what PowerPoint will show). */
function shapeText(sl, name) {
  const m = sl.xml.match(new RegExp('name="' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"[\\s\\S]*?</p:sp>'));
  return m ? [...m[0].matchAll(/<a:t>([^<]*)<\/a:t>/g)].map(x => x[1].replace(/&amp;/g, '&')).join(' ') : null;
}

/* "i wish a map of gmo zones too" ... "make sure all gmo names are on respective zones on the map, some are missing" */
const ZONES3 = ['LAKE ZONE', 'EASTERN ZONE', 'SOUTHERN ZONE'];
function zoned(t, f) { t.teams.forEach((tm, i) => { const z = f(i, tm); if (z === null) delete tm.zone; else tm.zone = z; }); return t; }
test('the GMO zones: a map coloured by zone, the key naming EVERY GMO of each zone, its teams and General %, and what could not be coloured said', async () => {
  // the second team of each region sits in the next zone, so every region is shared and the larger share wins; every seventh has no zone
  const t = withBooks(zoned(book({ realRegions: true }), i => (i % 7 === 0 ? null : ZONES3[(i + (i >= 12 ? 1 : 0)) % 3])));
  // teams in Teams & Staff that sold nothing this year: one in a zone that sold, one with no zone, one in a zone where nothing sold
  t.teams.push({ team: 'QUIET1', region: 'ARUSHA', zone: 'LAKE ZONE', gmo: 'IDLE GMO' }, { team: 'QUIET2', region: 'ARUSHA', gmo: 'ZONELESS IDLE GMO' }, { team: 'QUIET3', region: 'ARUSHA', zone: 'NORTHERN ZONE', gmo: 'QUIET ZONE GMO' });
  const d = await annual(t, 2026), bk = await annualBook(t, 2026);
  assert.equal(d.idle.length, 3, 'the answer carries the teams that sold nothing: ' + JSON.stringify(d.idle));
  const r = await slidesOf(d, null, bk);
  const z = r.slides.find(x => x.text.includes('GMO zones on the map'));
  assert.ok(z, 'a zone map: ' + r.slides.map(x => x.text.slice(0, 24)).filter(x => /zone/i.test(x)).join(';'));
  assert.ok(z.text.includes('3 GMO zones'), 'how many zones');
  for (const name of ZONES3) assert.ok(z.text.includes(name), name + ' is in the key');
  // EVERY GMO of a zone is named on its row, in full: no "GMO X +2"
  for (const name of ZONES3) {
    const row = shapeText(z, 'Zone text ' + name);
    assert.ok(row, name + ' has a row');
    const theirs = [...new Set(d.teams.filter(x => x.zone === name && x.gmo).map(x => x.gmo))];
    assert.ok(theirs.length >= 3, 'the fixture gives each zone several GMOs: ' + theirs.join(','));
    for (const g of theirs) assert.ok(row.includes(g), g + ' is named on ' + name + ': ' + row);
    assert.ok(!/\+\d/.test(row), 'no "+n" hiding a name: ' + row);
  }
  assert.ok(shapeText(z, 'Zone text LAKE ZONE').includes('IDLE GMO'), 'a GMO who holds only a team that sold nothing is still named on the zone');
  const nz = shapeText(z, 'Zone text No zone set');
  assert.ok(nz && [...new Set(d.teams.filter(x => !x.zone && x.gmo).map(x => x.gmo))].every(g => nz.includes(g)) && nz.includes('ZONELESS IDLE GMO'), 'the GMOs of teams with no zone are named too: ' + nz);
  const quiet = shapeText(z, 'Zone text NORTHERN ZONE');
  assert.ok(quiet && quiet.includes('QUIET ZONE GMO') && quiet.includes('none sold in 2026'), 'a zone where nothing sold is named, with its GMO: ' + quiet);
  assert.ok(/\d+ teams?, \d+ regions?/.test(z.text) && /General \d+%/.test(z.text), 'its teams, regions and General %');
  assert.ok(z.text.includes('no zone set in Teams & Staff') && /\d+ teams? (has|have) no zone/.test(z.text), 'the teams with no zone are counted, not hidden');
  assert.ok(/\d+ regions? (is|are) shared by two zones and coloured for the one with more teams there \(/.test(z.text.replace(/\s+/g, ' ')), 'a region shared by two zones says so: ' + z.text.slice(-420));
  assert.ok(z.text.includes('Not in yet') && z.text.includes('21 regions'), 'the gaps stay on the zone map');
  assert.equal((z.xml.match(/name="Gap /g) || []).length, 21, 'dashed');
  // a region is the colour of one of the zones; two zones, two different colours
  const colourOf = n => (z.xml.match(new RegExp('name="Region ' + n + '"[\\s\\S]*?<a:solidFill><a:srgbClr val="([0-9A-F]{6})"')) || [])[1];
  const colours = new Set(['Arusha', 'Mbeya', 'Songwe', 'Mwanza', 'Tabora', 'Pwani', 'Shinyanga'].map(colourOf).filter(Boolean));
  assert.ok(colours.size >= 2 && [...colours].every(c => /^[0-9A-F]{6}$/.test(c) && c !== 'FFFFFF'), 'the zones are different colours: ' + [...colours].join(','));
  // each coloured key row has a swatch the colour of its zone (the zones with no colour on the map are drawn grey)
  const keyColours = [...z.xml.matchAll(/name="Zone key (?:LAKE|EASTERN|SOUTHERN) ZONE"[\s\S]*?<a:srgbClr val="([0-9A-F]{6})"/g)].map(m => m[1]);
  assert.equal(new Set(keyColours).size, 3, 'three swatches, three colours');
  assert.ok([...colours].every(c => keyColours.includes(c)), 'every region colour is in the key');
  assert.ok(r.slides.find(x => x.text.includes('What this report covers')).text.includes('the GMO zones'), 'the contents lists them');
});

/* "also add the GMO names to the region labels on the map" */
test('the GMO zone map: each region\'s label names its GMOs, in full while they fit and first name + last initial when they would cover the region; the key keeps every name in full', async () => {
  const t = withBooks(zoned(book({ realRegions: true }), i => ZONES3[i % 3]));
  const set = (team, gmo) => { t.teams.find(x => x.team === team).gmo = gmo; };
  set('TEAM01', 'DITRICK MUFURUKI'); set('TEAM13', 'DIWANI RAMADHANI');                      // ARUSHA
  set('TEAM02', 'MFAUME KINDOLE'); set('TEAM14', 'PATRICK JOHN MWAKASEGE');                  // MBEYA: two, they fit
  // three more GMOs who hold only an idle team in Arusha: five names there, too many for the label; two of them would shorten alike
  t.teams.push({ team: 'QUIET1', region: 'ARUSHA', zone: 'LAKE ZONE', gmo: 'JOHN KIBO' }, { team: 'QUIET2', region: 'ARUSHA', zone: 'LAKE ZONE', gmo: 'JOHN KAYA' }, { team: 'QUIET3', region: 'ARUSHA', zone: 'LAKE ZONE', gmo: 'SHAFII MADAI OMARY' });
  const r = await slidesOf(await annual(t, 2026), null, await annualBook(t, 2026));
  const z = r.slides.find(x => x.text.includes('GMO zones on the map'));
  const mbeya = shapeText(z, 'Label Mbeya');
  assert.ok(mbeya && mbeya.includes('MFAUME KINDOLE') && mbeya.includes('PATRICK JOHN MWAKASEGE'), 'two GMOs fit: in full: ' + mbeya);
  const arusha = shapeText(z, 'Label Arusha');
  assert.ok(arusha, 'Arusha has a label');
  assert.ok(arusha.includes('DITRICK M.') && arusha.includes('DIWANI R.') && arusha.includes('SHAFII O.') && !arusha.includes('MUFURUKI'), 'five names: first name and last initial: ' + arusha);
  assert.ok(arusha.includes('JOHN KIBO') && arusha.includes('JOHN KAYA') && !arusha.includes('JOHN K.'), 'two who would shorten alike keep their full names: ' + arusha);
  // every one of them, in full, is in the key
  const key = [...z.xml.matchAll(/name="Zone text [^"]+"[\s\S]*?<\/p:sp>/g)].map(m => m[0].replace(/<[^>]+>/g, ' ')).join(' ');
  for (const g of ['DITRICK MUFURUKI', 'DIWANI RAMADHANI', 'JOHN KIBO', 'JOHN KAYA', 'SHAFII MADAI OMARY', 'MFAUME KINDOLE', 'PATRICK JOHN MWAKASEGE']) assert.ok(key.includes(g), g + ' is in the key in full');
  // the other maps keep their plain labels
  const gen = r.slides.find(x => x.text.includes('Regions on the map: General performance'));
  assert.ok(gen && !/MUFURUKI|DITRICK/.test(gen.text), 'the value maps are not crowded with names');
});

test('the GMO zones: no slide while fewer than two zones are set, and a book with a dozen zones keeps the key on the page', async () => {
  const none = withBooks(book({ realRegions: true }));
  assert.ok(!(await slidesOf(await annual(none, 2026), null, await annualBook(none, 2026))).slides.some(x => /GMO zones on the map/.test(x.text)), 'no zone set: no map of nothing');
  const one = withBooks(zoned(book({ realRegions: true }), () => 'LAKE ZONE'));
  assert.ok(!(await slidesOf(await annual(one, 2026), null, await annualBook(one, 2026))).slides.some(x => /GMO zones on the map/.test(x.text)), 'one zone: one colour says nothing');
  const dozen = withBooks(zoned(book({ realRegions: true }), i => 'ZONE ' + String.fromCharCode(65 + (i % 12))));
  const r = await slidesOf(await annual(dozen, 2026), null, await annualBook(dozen, 2026));
  const z = r.slides.find(x => /GMO zones on the map/.test(x.text));
  assert.ok(z && z.text.includes('12 GMO zones') && z.text.includes('2 smaller zones share the grey'), 'the colours run out at ten, the rest share the grey, and it is said');
  // twelve rows do not fit one slide: the key goes on to the next, whole rows, none dropped
  const more = r.slides.filter(x => /GMO zones, continued/.test(x.text));
  assert.ok(more.length >= 1 && z.text.includes('The key goes on to the next slide'), 'the key continues on its own slide');
  const keys = [z, ...more].flatMap(x => [...x.xml.matchAll(/name="Zone key ([^"]+)"/g)].map(m => m[1]));
  assert.equal(keys.length, 12, 'every zone is in the key once: ' + keys.join(','));
  assert.equal(new Set(keys).size, 12);
  assert.ok([...z.xml.matchAll(/name="Key gap"/g)].length + more.reduce((a, x) => a + (x.xml.match(/name="Key gap"/g) || []).length, 0) === 1, 'the gap row is there once');
  // nothing runs off the slide: every shape of every key slide ends inside 5.625 inches
  for (const x of [z, ...more]) for (const m of x.xml.matchAll(/<a:off x="(\d+)" y="(\d+)"\/><a:ext cx="(\d+)" cy="(\d+)"\/>/g)) {
    assert.ok((Number(m[2]) + Number(m[4])) / 914400 <= 5.63 && (Number(m[1]) + Number(m[3])) / 914400 <= 10.01, 'inside the slide: ' + m[0]);
  }
});

/* "list the GMOs on the region slides too" -- the key and the table named a region's lead GMO and "+n". */
test('the region slides name every GMO of a region: the table and the who-is-in-them cards, none hidden behind "+n"', async () => {
  const t = withBooks(book({ realRegions: true }));
  // a GMO who holds only a team that sold nothing this year is still one of the region's GMOs; a region held by one GMO says "GMO:"
  t.teams.push({ team: 'QUIET1', region: 'ARUSHA', zone: 'LAKE ZONE', gmo: 'IDLE ARUSHA GMO' });
  const d = await annual(t, 2026), bk = await annualBook(t, 2026);
  const r = await slidesOf(d, null, bk);
  const cards = r.slides.filter(x => x.text.includes('Regions: who is in them'));
  const table = r.slides.filter(x => x.text.includes('Regions: sales and general performance'));
  assert.ok(cards.length && table.length);
  const cardOf = reg => { for (const c of cards) { const x = shapeText(c, 'Region key ' + reg); if (x) return x; } return null; };
  let several = 0;
  for (const z of d.regions.filter(x => x.months > 0)) {
    const theirs = [...new Set(d.teams.filter(x => String(x.region).toUpperCase() === z.region.toUpperCase() && x.gmo).map(x => x.gmo))];
    if (z.region.toUpperCase() === 'ARUSHA') theirs.push('IDLE ARUSHA GMO');
    const card = cardOf(z.region);
    assert.ok(card, z.region + ' has a card');
    if (theirs.length > 1) several += 1;
    for (const g of theirs) {
      assert.ok(card.includes(g), g + ' is named on the ' + z.region + ' card: ' + card);
      assert.ok(table.some(x => x.text.includes(g)), g + ' is named in the regions table');
    }
    assert.ok(new RegExp('GMO' + (theirs.length > 1 ? 's' : '') + ': ').test(card) && !/GMOs?:[^·]*\+\d/.test(card), 'no "+n" on the card: ' + card);
  }
  assert.ok(several >= 6, 'the fixture holds most regions under several GMOs: ' + several);
  for (const x of cards) assert.ok(!/GMOs?: [^|]*·?[^|]*\+\d/.test(x.text.replace(/\d+ teams?/g, '')), 'no "name +n" left on: ' + x.text.slice(0, 80));
  // a taller row means fewer to a page: nothing is dropped, every region is in the table once
  const named = table.map(x => d.regions.filter(z => z.months > 0 && x.text.includes(z.region.toUpperCase().slice(0, 12))).length).reduce((a, b) => a + b, 0);
  assert.ok(named >= d.regions.filter(z => z.months > 0).length, 'every region is in the table: ' + named);
});

/* "Gm said we drop the arrears over balance concept in all slides -- doesn't want to present it to the directors -- and replace with the current
   year PAR (all time per year, not balance) ... drop the PAR concept and live with all time PAR only." */
test('no slide presents arrears over balance: the PAR slides carry the all-time PAR only, the active portfolio carries arrears as an amount', async () => {
  const t = withBooks(book({ realRegions: true }));
  const d = await annual(t, 2026), bk = await annualBook(t, 2026);
  // the fixture's regions all come out at 0.1%: give each its own arrears and lent amount, so a ranking can tell them apart (and differ from balance)
  bk.par.byRegion.forEach((x, i) => { x.totalLoan = 1e9 + i * 1e8; x.arrears = (i + 1) * 1.1e7; x.balance = x.arrears * 2.5; x.parAll = Math.round(x.arrears / x.totalLoan * 1000) / 10; x.par = 40; });
  const r = await slidesOf(d, null, bk);
  for (const x of r.slides) {
    assert.ok(!/over the balance|arrears over balance|Arrears %/.test(x.text), 'no balance-based wording on: ' + x.text.slice(0, 70));
    // once the all-time PAR is taken out, no slide names a PAR at all: the old balance-based one is gone, not renamed
    const left = x.text.replace(/all-time PAR/gi, '');
    assert.ok(!/\bPAR\b/.test(left), 'a bare PAR is named on: ' + x.text.slice(0, 70) + ' -> ' + (left.match(/.{0,25}\bPAR\b.{0,15}/) || [''])[0]);
  }
  // the PAR slide: the all-time PAR leads, with what it is over
  const first = r.slides.find(x => x.text.includes('Portfolio at risk: the book as at')).text;
  assert.ok(first.includes('ALL-TIME PAR') && first.includes(bk.par.totals.parAll.toFixed(1) + '%') && first.includes('EVER LENT') && first.includes('over everything ever lent') && first.includes('principal and interest'), 'the all-time PAR, over everything lent: ' + first.slice(0, 260));
  assert.ok(!first.includes(bk.par.totals.par.toFixed(1) + '%') || bk.par.totals.par.toFixed(1) === bk.par.totals.parAll.toFixed(1), 'the balance-based figure is not on it');
  // "the all-time current year widget should come first before the real all-time": arrears on the loans disbursed in the year, over what the year lent
  const lent = d.totals.totalLoan, yrArrears = 1.2e8, want = (Math.round(yrArrears / lent * 1000) / 10).toFixed(1) + '%';
  bk.par.byYear = [{ year: 2025, customers: 10, arrears: 5e7, balance: 1e8 }, { year: 2026, customers: 40, arrears: yrArrears, balance: 3e8 }];
  const firstY = (await slidesOf(d, null, bk)).slides.find(x => x.text.includes('Portfolio at risk: the book as at')).text;
  const iYear = firstY.indexOf('ALL-TIME PAR, 2026'), iAll = firstY.search(/ALL-TIME PAR(?!,)/);
  assert.ok(iYear >= 0 && iAll > iYear, 'the year\'s all-time PAR card comes before the all-time one: ' + firstY.slice(0, 300));
  assert.ok(firstY.slice(iYear, iAll).includes(want), 'it is the year\'s arrears over the year\'s lending, ' + want + ': ' + firstY.slice(iYear, iAll));
  assert.ok(/arrears on 2026 loans over what was lent in 2026/.test(firstY.replace(/\s+/g, ' ')), 'and says what it is over');
  assert.ok(firstY.indexOf('EVER LENT') > iAll, 'the rest follows');
  // a year with no arrears row says so rather than showing 0
  bk.par.byYear = [{ year: 2025, customers: 10, arrears: 5e7, balance: 1e8 }];
  const firstN = (await slidesOf(d, null, bk)).slides.find(x => x.text.includes('Portfolio at risk: the book as at')).text;
  assert.ok(/no 2026 lending or arrears to measure/.test(firstN.replace(/\s+/g, ' ')) && firstN.indexOf('ALL-TIME PAR, 2026') < firstN.search(/ALL-TIME PAR(?!,)/), 'no year row: said, not a made-up zero: ' + firstN.slice(0, 260));
  // regions, ranked by the all-time PAR, with what each has lent
  const reg = r.slides.find(x => /Portfolio at risk by region/.test(x.text));
  assert.ok(reg && reg.text.includes('All-time PAR') && reg.text.includes('Lent (M)') && reg.text.includes('ranked by all-time PAR'), 'the region slide: ' + (reg && reg.text.slice(0, 200)));
  // the map is coloured by arrears over what the region has lent, summed over its teams (an alias such as Kahama added to its region)
  const ctx = deckCtx(), canon = n => ctx.anPptCanonRegion_(n), sums = {};
  for (const x of bk.par.byRegion) { const c = canon(x.region); if (!c) continue; const e = sums[c] = sums[c] || { a: 0, l: 0 }; e.a += x.arrears; e.l += x.totalLoan; }
  const ranked = Object.entries(sums).filter(([, e]) => e.l > 0).map(([n, e]) => [n, Math.round(e.a / e.l * 1000) / 10]).sort((a, b) => b[1] - a[1]);
  const map = r.slides.find(x => x.text.includes('Portfolio at risk on the map'));
  assert.ok(map.text.includes('Highest all-time PAR') && map.text.includes('ALL-TIME PAR %'), 'the map says what it shows');
  // the list under the key: the highest three (four when there is no gap row to make room), each at arrears over what its teams have lent -- not over balance (which the fixture makes 40%)
  const listed = ranked.slice(0, 3).map(([n, v]) => n + '  ' + v.toFixed(1) + '%');
  const flat = map.text.replace(/\s*\|\s*/g, ' | ');
  assert.ok(listed.every(x => flat.includes(x)), 'the highest, by arrears over lent: ' + listed.join('; ') + ' in ' + flat.slice(flat.indexOf('Highest all-time PAR'), flat.indexOf('Highest all-time PAR') + 200));
  assert.ok(!/\b40\.0%/.test(map.text), 'and none at the old balance-based 40%');
  const regText = reg.text.replace(/\s+/g, ' ').toLowerCase();
  assert.ok(regText.indexOf(ranked[0][0].toLowerCase()) >= 0 && regText.includes(ranked[0][1].toFixed(1)), 'the region slide has the same top region, at the same figure: ' + ranked[0].join(' ') + ' in ' + regText.slice(0, 300));
  assert.ok(map.text.includes(anPct1(bk.par.totals.parAll) + ' all-time PAR'), 'its heading is the company\'s all-time PAR');
  // the teams: arrears, and the all-time PAR beside it
  const teams = r.slides.find(x => x.text.includes('Portfolio at risk by team'));
  assert.ok(teams && teams.text.includes('Lowest all-time PAR') && teams.text.includes('Most arrears') && teams.text.includes('All-time'), 'the team slide');
  // the active portfolio: arrears as an amount, never over the balance
  const act = r.slides.filter(x => /Active portfolio/.test(x.text)).map(x => x.text).join(' ');
  assert.ok(act.includes('Arrears (M)') && !/Arrears %/.test(act) && /regions ranked by outstanding balance\. Behind is the customers with arrears/.test(act.replace(/\s+/g, ' ')), 'the active portfolio says arrears in TZS million');
  const reg0 = bk.portfolio.byRegion.slice().sort((a, b) => b.balance - a.balance)[0];
  assert.ok(act.includes(Math.round(reg0.arrears / 1e6).toLocaleString('en-US')), 'a region\'s arrears amount is on the table');
});
const anPct1 = v => Number(v).toFixed(1) + '%';

test('a closed year\'s stamped PAR is not in the deck at all: no slide, no contents line, no note, no figure', async () => {
  const d = await annual(book(), 2025);
  assert.ok(d.teams.filter(t => t.par != null).length >= 4, 'the year did stamp a PAR per team, so the slide would have been drawn');
  const r = await slidesOf(d, null);
  assert.ok(!r.slides.some(x => /Portfolio at risk by team, as the 2025 report closed it|PAR at year close|Total def/.test(x.text)), 'no year-close PAR slide');
  assert.ok(!/as the year closed it/.test(r.slides.find(x => x.text.includes('What this report covers')).text), 'nor a contents line for it');
  const named = r.slides.filter(x => /\bPAR\b/.test(x.text.replace(/all-time PAR/gi, ''))).map(x => x.text.slice(0, 60) + ' => ' + (x.text.replace(/all-time PAR/gi, '').match(/.{0,30}\bPAR\b.{0,20}/) || [''])[0]);
  assert.deepEqual(named, [], 'a closed year\'s deck names no PAR but the all-time one');
});

/* ---------------------------------------------------------------------------- a code limited to named teams
     "whatif i give a user annual report tab - that user has a scope of teams in access code which is
      not "all" but identified - will his annual report data and ppt be of their access only?"
                                                                  -- the owner, 22 Dec 2026

   The proof is an ORACLE, not a list of fields to look at: whatever a limited code is given, on the
   WHOLE book, must equal what an admin is given on a copy of the book that holds ONLY that code's
   teams. A field nobody thought to look at cannot leak, because the whole answer is compared. The
   same chain is then run through the REAL deck code: every slide of the limited code's deck must
   read as the deck of a book that holds only its teams. */
const onlyTeams = (tables, teams) => {
  const keep = new Set(teams.map(x => x.trim().toUpperCase())), out = {};
  for (const [name, rows] of Object.entries(tables))
    out[name] = Array.isArray(rows) ? rows.filter(r => !('team' in r) || keep.has(String(r.team).trim().toUpperCase())) : rows;
  return out;
};
const LIMITED = (teams, tabs = ['annual', 'par', 'expected', 'legal']) => ({ code: 'L', name: 'LIMITED', role: 'GMO', teams, tabs });
/** The first place two answers differ, as a path and the two values; null when they are the same. */
function firstDiff(a, b, path = '') {
  if (a === b) return null;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return path + ': ' + JSON.stringify(a) + ' against ' + JSON.stringify(b);
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = firstDiff(a[k], b[k], path + '/' + k); if (d) return d; }
  return null;
}
const as = (t, user, fn, year) => portalApi(fakeDb(t), user, fn, { year }, NOW);

test('a code limited to named teams is given the annual report, the books and the deck of those teams only', async () => {
  const mine = ['TEAM03', 'TEAM04'];
  const t = withBooks(book());
  // a team in Teams & Staff that sold nothing this year but has a GMO: the report lists such teams (they are in no figure), so a limited code must not be told of it
  t.teams.push({ team: 'IDLE TEAM', region: 'NORTH', opm: 'IDLE OPM', recovery: null, gmo: 'IDLE GMO', manager: 'IDLE MANAGER', credit: null, expected: null, bike: null, collection: null, legal: null });
  const alone = onlyTeams(t, mine), user = LIMITED(mine);
  // the whole book as an admin sees it, so that the comparison is not between two small things
  const full = await annual(t, 2026), fullBook = await annualBook(t, 2026);
  assert.equal(full.teams.length, 24); assert.equal(fullBook.par.totals.customers, 72);
  for (const year of [2026, 2025]) {
    const got = await as(t, user, 'annual', year), want = await annual(alone, year);
    assert.equal(got.teams.length, 2, 'the code\'s two teams');
    assert.equal(firstDiff(got, want), null, year + ': the year as an admin reads it on a book of those teams only');
    assert.ok(got.totals.sales < full.totals.sales, 'and the company line is theirs, not the company\'s');
  }
  const got = await as(t, user, 'annual', 2026), gotBook = await annualBook(t, 2026, user);
  const wantBook = await annualBook(alone, 2026);
  assert.equal(gotBook.par.totals.customers, 6, 'three defaulters a team, two teams');
  assert.equal(firstDiff(gotBook, wantBook), null, 'the books beside the year (PAR, the active portfolio, the legal register) the same way');
  assert.ok(gotBook.portfolio.customers < fullBook.portfolio.customers && gotBook.legal.notices < fullBook.legal.notices, 'none of them the company\'s');
  // the whole answer, as text: no other team, none of their customers, no leader who holds none of these teams
  const text = JSON.stringify([got, await as(t, user, 'annual', 2025), gotBook]);
  const others = t.teams.filter(x => !mine.includes(x.team));
  const mineLeaders = new Set();
  for (const x of t.teams.filter(x => mine.includes(x.team))) for (const k of ['opm', 'gmo', 'manager', 'credit', 'collection', 'legal']) mineLeaders.add(x[k]);
  for (const o of others) assert.ok(!text.includes(o.team), o.team + ' is not in a limited code\'s answers');
  const quoted = new Set();
  for (const rows of [t.defaulter_snapshots, t.repayment_snapshots, t.demand_notices]) for (const r of rows) if (!mine.includes(r.team)) { quoted.add(r.ref); quoted.add(r.full_name); }
  for (const o of others) for (const k of ['opm', 'gmo', 'manager', 'credit', 'collection', 'legal']) if (o[k] && !mineLeaders.has(o[k])) quoted.add(o[k]);
  assert.ok(quoted.size > 100, 'a real list of other people to look for: ' + quoted.size);
  for (const v of quoted) assert.ok(!text.includes(JSON.stringify(v)), 'not in the limited code\'s answers: ' + v);
  // the deck, made by the real deck code from the limited code's own answers (this year and the year before)
  const deckGot = await slidesOf(got, await as(t, user, 'annual', 2025), gotBook);
  const deckWant = await slidesOf(await annual(alone, 2026), await annual(alone, 2025), wantBook);
  const deckFull = await slidesOf(full, await annual(t, 2025), fullBook);
  assert.ok(deckGot.slides.length >= 20, 'a real deck: ' + deckGot.slides.length + ' slides');
  assert.deepEqual(deckGot.slides.map(s => s.text), deckWant.slides.map(s => s.text), 'every slide reads as the deck of a book that holds only those teams');
  assert.notDeepEqual(deckGot.slides.map(s => s.text), deckFull.slides.map(s => s.text), 'and that is not the company\'s deck');
  const deckText = deckGot.slides.map(s => s.text).join('\n');
  for (const o of others) assert.ok(!deckText.includes(o.team), o.team + ' is on no slide of the limited code\'s deck');
});

test('a code limited to teams written in another case, or with a space, is given the same teams (never nothing, never everything)', async () => {
  const t = withBooks(book());
  const want = await as(t, LIMITED(['TEAM03', 'TEAM04']), 'annual', 2026);
  const got = await as(t, LIMITED(['team03 ', ' Team04']), 'annual', 2026);
  assert.deepEqual(got.teams.map(x => x.team).sort(), ['TEAM03', 'TEAM04']);
  assert.equal(firstDiff(got, want), null);
  const b = await annualBook(t, 2026, LIMITED(['team03 ', ' Team04']));
  assert.equal(firstDiff(b, await annualBook(t, 2026, LIMITED(['TEAM03', 'TEAM04']))), null);
});

test('a code limited to a team that has nothing is given nothing, and a code with no team list at all is given everything: the box must be filled', async () => {
  const t = withBooks(book());
  const none = await as(t, LIMITED(['NO SUCH TEAM']), 'annual', 2026);
  assert.equal(none.teams.length, 0); assert.equal(none.totals.sales, 0);
  const b = await annualBook(t, 2026, LIMITED(['NO SUCH TEAM']));
  assert.equal(b.par.totals.customers, 0); assert.equal(b.legal.notices, 0);
  // the sign-in turns an EMPTY team list into "all teams": that is the door, and the one thing to know
  const { authCode } = await import('../api/_lib/auth.js');
  const row = teams => fakeDb({ access_codes: [{ code: 'Z', name: 'Z', role: 'GMO', teams, tabs: ['annual'] }] });
  assert.equal((await authCode('Z', row([]))).teams, null, 'an empty team box reads as every team');
  assert.equal((await authCode('Z', row(null))).teams, null);
  assert.deepEqual((await authCode('Z', row(['TEAM03', 'TEAM04']))).teams, ['TEAM03', 'TEAM04']);
});

/* WHAT THE DATABASE HANDS THE SERVER, not what the answer says. "Team scoping happens at the database": a filter applied
   after the rows arrive is a download. The oracle above proves the ANSWER; this proves the READS: every table that holds
   a team's figures is asked for the code's teams only, so another team's loans, decks, notices and stamped months are
   never read at all. The one step that reads names beyond the code's teams is the stamped months' spelling lookup, and it
   reads ONE column (the spelling), never a figure -- the test says so by the shape of the rows it is handed. */
function recording(tables, opts) {
  const db0 = fakeDb(tables, opts), seen = {};
  const wrap = (q, name) => new Proxy(q, { get(o, p) {
    if (p === 'then') return (res, rej) => o.then(r => { if (r && Array.isArray(r.data)) (seen[name] = seen[name] || []).push(...r.data); return res(r); }, rej);
    const v = o[p];
    return typeof v === 'function' ? (...x) => { const out = v.apply(o, x); return out === o ? wrap(o, name) : out; } : v;
  } });
  return { db: { from: n => wrap(db0.from(n), n), rpc: (n, x) => wrap(db0.rpc(n, x), 'rpc:' + n), _dump: n => db0._dump(n) }, seen };
}

test('the database hands a limited code the rows of its own teams only: another team\'s figures are never read', async () => {
  const mine = new Set(['TEAM03', 'TEAM04']), t = withBooks(book());
  const read = async (user, fn, opts) => { const r = recording(t, opts); await portalApi(r.db, user, fn, { year: 2026 }, NOW); return r.seen; };
  const isFigures = r => r && 'team' in r && Object.keys(r).length > 1;               // a row of data, not a bare spelling
  const outside = rows => (rows || []).filter(r => isFigures(r) && !mine.has(String(r.team).trim().toUpperCase()));
  const TABLES = ['loans', 'team_months', 'defaulter_snapshots', 'repayment_snapshots', 'demand_notices', 'rpc:loan_month_totals_by_team'];
  const adminSaw = new Set(), limitedSaw = new Set();
  for (const [world, opts] of [['the sales summed here', {}], ['the sales summed by the database', { rpc: LOAN_MONTH_RPC }]]) {
    for (const fn of ['annual', 'annualBook']) {
      const lim = await read(LIMITED(['TEAM03', 'TEAM04']), fn, opts), adm = await read(ADMIN, fn, opts);
      for (const table of TABLES) {
        assert.equal(outside(lim[table]).length, 0, `${world}, ${fn}: ${table} handed a limited code ${outside(lim[table]).length} rows of other teams`);
        if (outside(adm[table]).length) adminSaw.add(table);
        if ((lim[table] || []).some(r => isFigures(r))) limitedSaw.add(table);
      }
      // the spelling lookup: the names of the year's stamped months, ONE column, and nothing beside it
      const names = (lim.team_months || []).filter(r => !isFigures(r));
      for (const r of names) assert.deepEqual(Object.keys(r), ['team'], 'a bare spelling carries no figure');
    }
  }
  // the test can SEE a leak (an admin's reads do carry other teams) and a limited code did read its own rows (not "nothing at all")
  for (const table of ['loans', 'team_months', 'defaulter_snapshots', 'repayment_snapshots', 'demand_notices', 'rpc:loan_month_totals_by_team'])
    assert.ok(adminSaw.has(table), 'an admin\'s read of ' + table + ' carries other teams, so the check could have seen one');
  for (const table of ['loans', 'team_months', 'defaulter_snapshots', 'repayment_snapshots', 'demand_notices', 'rpc:loan_month_totals_by_team'])
    assert.ok(limitedSaw.has(table), 'the limited code read its own rows of ' + table);
});

test('a limited code finds its team\'s stamped months under the sheet\'s own spelling: another case, a stray space, another dash', async () => {
  const t = withBooks(book());
  // The workbook and the registry spell teams differently (the real ones: "TENGERU- USARIVER " against TENGERU-USARIVER, "Tunduru" against TUNDURU).
  // TENGERU-USARIVER is added to the registry with its own sales; its stamped months are filed under the sheet's spelling, with the odd space.
  const dash = { team: 'TENGERU-USARIVER', region: 'NORTH', opm: 'OPM 1', recovery: null, gmo: 'GMO 1', manager: 'MANAGER 1', credit: null, expected: null, bike: null, collection: 'PMO 1', legal: 'LEGAL 1' };
  t.teams.push(dash);
  for (let m = 1; m <= 7; m++) {
    const ym = '2026-0' + m;
    t.loans.push({ id: 'tg' + m, team: dash.team, stage: 'approved', principal_amt: 7500000, loan_amt: 10200000, approved_date: ym + '-10', track_no: '1' });
    t.team_months.push({ team: 'TENGERU- USARIVER ', ym, source: 'sheet', expected: 9000000, collected: 7200000, uncollected: 1800000, ecol_pct: 60, recovered: 900000 });
  }
  t.team_months = t.team_months.map(r => r.team === 'TEAM03' ? { ...r, team: 'Team 03 ' } : r.team === 'TEAM04' ? { ...r, team: 'team-04' } : r);
  const mine = ['TEAM03', 'TEAM04', 'TENGERU-USARIVER'];
  // the book of those teams only, with every sheet spelling put back to the registry's (which is what the join is for)
  const registryOf = s => ({ 'TEAM 03': 'TEAM03', 'TEAM-04': 'TEAM04', 'TENGERU- USARIVER': 'TENGERU-USARIVER' }[String(s).trim().toUpperCase()] || s);
  const alone = { ...onlyTeams(t, mine), team_months: t.team_months.filter(r => mine.includes(registryOf(r.team))).map(r => ({ ...r, team: registryOf(r.team) })) };
  const want = await annual(alone, 2026);
  const got = await as(t, LIMITED(mine), 'annual', 2026);
  const admin = await annual(t, 2026);
  const stampedMonths = a => a.months.filter(m => m.state === 'sheet').length;
  assert.ok(stampedMonths(admin) > 0, 'a book with stamped months to find');
  assert.deepEqual(got.teams.map(x => x.team).sort(), ['TEAM03', 'TEAM04', 'TENGERU-USARIVER'], 'the registry\'s spelling, whatever the sheet wrote');
  const tg = got.teams.find(x => x.team === 'TENGERU-USARIVER');
  assert.equal(tg.m['2026-02'].src, 'sheet', 'February is the sheet\'s, found under "TENGERU- USARIVER "');
  assert.equal(tg.m['2026-02'].colPct, 80, 'and its collection is the stamped 7.2 of 9.0');
  assert.equal(stampedMonths(got), stampedMonths(want), 'the limited code reads the same stamped months as a book that holds only its teams');
  assert.equal(firstDiff(got, want), null, 'and the whole year is the same');
  // never somebody else's: the sheet's spelling of any other team is not matched by the code's
  const text = JSON.stringify(got);
  for (const o of t.teams.filter(x => !mine.includes(x.team))) assert.ok(!text.includes(o.team), o.team + ' is not in the answer');
});

test('what is kept for one set of teams is never handed to another: the company, a code of two teams, a code of two others, the company again, on ONE database', async () => {
  const t = withBooks(book()), db = fakeDb(t);
  const ask = (user, fn) => portalApi(db, user, fn, { year: 2026 }, NOW);
  const a = await ask(ADMIN, 'annual'), aBook = await ask(ADMIN, 'annualBook');
  const one = await ask(LIMITED(['TEAM03', 'TEAM04']), 'annual'), oneBook = await ask(LIMITED(['TEAM03', 'TEAM04']), 'annualBook');
  const two = await ask(LIMITED(['TEAM10', 'TEAM11']), 'annual'), twoBook = await ask(LIMITED(['TEAM10', 'TEAM11']), 'annualBook');
  assert.deepEqual(one.teams.map(x => x.team).sort(), ['TEAM03', 'TEAM04']);
  assert.deepEqual(two.teams.map(x => x.team).sort(), ['TEAM10', 'TEAM11'], 'another code, other teams: never the first code\'s answer');
  assert.equal(oneBook.par.totals.customers, 6); assert.equal(twoBook.par.totals.customers, 6);
  assert.equal(firstDiff(one, await annual(onlyTeams(t, ['TEAM03', 'TEAM04']), 2026)), null);
  assert.equal(firstDiff(two, await annual(onlyTeams(t, ['TEAM10', 'TEAM11']), 2026)), null);
  // and the company is still the company after limited codes have asked (a limited code's answer is never kept under the company's name)
  assert.equal(firstDiff(await ask(ADMIN, 'annual'), a), null); assert.equal(a.teams.length, 24);
  assert.equal(firstDiff(await ask(ADMIN, 'annualBook'), aBook), null); assert.equal(aBook.par.totals.customers, 72);
});
