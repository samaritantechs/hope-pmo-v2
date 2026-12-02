/* A LEGAL OFFICER'S OWN CALLS -- db/RUN-ME-098-legal-phone-by-caller.sql, run for real on a PostgreSQL.

     "THREE / 95,000 / 25,000 / Sounds the thing" -- the owner, 2 Dec 2026 (handbook Part 195; docs/LEDGER.md A066)

   The book is the real one (the whole of db/schema.sql in a scratch database, then RUN-ME-089 for the table and the clock this
   function reads); the people are made up. It passes only when:
     1. THE FILE REFUSES, in plain words, on a book where RUN-ME-089 has not been run, and runs whole as ONE text (as the SQL editor
        sends it), twice, on one where it has; its three answer lines say what the book holds.
     2. THE ANSWER EQUALS A MODEL written again in JavaScript, on a book of random stamped rows (several phones to a customer-day,
        phones of one name written with other letters and blanks, customers on every team and on none, notices written with other
        letters and blanks than the stamped ref) and 150 random questions (a range, up to three names, some that nobody has): the rows
        of every customer-day in the range on which one of the names spoke to the customer, EVERY caller's row of those customer-days,
        in order of day, customer and phone, each with the day a notice was first served for the customer (null when none: the
        portal judges "noticed" by it); `first` and `days` are the sibling function's; the shape is one value (no row cap).
     3. THE EDGES: no name, an empty name, a name nobody has, a null list, a range with no row: an empty list, never every row.
     4. THE CLOCK: the read stamps as the sibling's read does, no more often, and still answers when a stamp fails.
     5. PRIVACY: the API's roles cannot call it; the service role can.
     6. THE COST on about 280,000 stamped rows, a day's rows scattered over the whole table (the worst layout: the live table is
        written day by day): a week read touches pages for the week's rows, not for the table.
     7. EVERY ONE of a list of deliberate breaks of the file makes a check fail.

       PGHOST=/var/run/postgresql PGUSER=postgres node tools/db-checks/legal-phone-by-caller.mjs        (NOBIG=1 skips the big book, NOBREAKS=1)

   It makes, uses and drops its own scratch database. NEVER point it at the live book. Exit code 0 = it did what it says, and failed when broken. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = fs.readFileSync(ROOT + '/db/RUN-ME-098-legal-phone-by-caller.sql', 'utf8');
const F089 = fs.readFileSync(ROOT + '/db/RUN-ME-089-legal-recovery-by-phone.sql', 'utf8');
const DB = 'hope_legal_by_caller';
const admin = process.env.PGDATABASE || 'postgres';
const run_ = (args, sql) => execFileSync('psql', ['-X', '-q', '-At', '-F', '\t', '-v', 'ON_ERROR_STOP=1', ...args], { input: sql, env: process.env, encoding: 'utf8', maxBuffer: 1 << 29, stdio: ['pipe', 'pipe', 'pipe'] });
const psqlTo = (sql, db = DB) => run_(['-d', db, '-f', '-'], sql);
const asOne = (text, db = DB) => execFileSync('psql', ['-X', '-q', '-At', '-F', '\t', '-v', 'ON_ERROR_STOP=1', '-d', db, '-c', text], { env: process.env, encoding: 'utf8', maxBuffer: 1 << 29, stdio: ['pipe', 'pipe', 'pipe'] });
const errLine = e => String(e.stderr || e.message).split('\n').find(l => /ERROR/.test(l)) || String(e.stderr || e.message).split('\n')[0];
const q = s => (s === null || s === undefined ? 'null' : "'" + String(s).replace(/'/g, "''") + "'");
const one = (sql, db = DB) => psqlTo(sql, db).trim();
const TODAY = one("select (now() at time zone 'Africa/Dar_es_Salaam')::date", admin);
const dayMemo = new Map();
const day = n => { if (!dayMemo.has(n)) dayMemo.set(n, one(`select (date '${TODAY}' - ${n})::date`, admin)); return dayMemo.get(n); };
const D = Array.from({ length: 12 }, (_, i) => day(i));                       // D[0] today ... D[11]
const J = x => JSON.stringify(x);
const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
const K = s => String(s == null ? '' : s).replace(/^ +| +$/g, '').toUpperCase();     // SQL's upper(btrim(x)): blanks only, the names here are plain ASCII

/* ---- a small deterministic random book --------------------------------------------------------------------------------------- */
let seedN = Number(process.env.SEED || 20261202);
const rnd = () => { seedN = (seedN + 0x6D2B79F5) | 0; let t = Math.imul(seedN ^ (seedN >>> 15), 1 | seedN); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = a => a[Math.floor(rnd() * a.length)];
const PHONES = [   // user_id, officer as stamped (the name written as the phone registered it)
  ['U1', 'WAKILI ONE'], ['U2', ' wakili two '], ['U3', 'Wakili Three'], ['U4', 'WAKILI ONE '], ['U5', 'MWINGINE WAKILI'], ['U6', 'ADV ONE'],
];
const TEAMS = ['TEAM ONE', 'TEAM TWO', 'TEAM THREE', ''];
const REFS = Array.from({ length: 48 }, (_, i) => (i % 6 === 5 ? 'R00000' + String(100 + i) + 'x' : '90000' + String(10000 + i)));   // some with a letter, to be written otherwise on a notice
const rows = [];
{
  const seen = new Set();
  for (let i = 0; i < 520; i++) {
    const d = D[Math.floor(rnd() * 10)], ref = pick(REFS), [uid, officer] = pick(PHONES), key = d + ref + uid;
    if (seen.has(key)) continue; seen.add(key);
    const ini = 20000 + Math.floor(rnd() * 90) * 1000, paired = rnd() > 0.12, rec = paired ? Math.floor(rnd() * ini / 1000) * 1000 : 0;
    rows.push({ day: d, ref, team: REFS.indexOf(ref) % 7 === 6 ? '' : TEAMS[REFS.indexOf(ref) % 3], full_name: 'CUSTOMER ' + ref.slice(-3), dc: 1 + Math.floor(rnd() * 5), ds: '5-12', user_id: uid, officer,
      role: 'LEGAL', phone: '07120' + ref.slice(-5), match_type: pick(['CUSTOMER', 'GUARANTOR', 'OTHER']), calls: 1 + Math.floor(rnd() * 4), secs: 6 + Math.floor(rnd() * 300),
      initial_arrears: ini, current_arrears: paired ? ini - rec : null, recovered: rec, paired });
  }
}
// phones whose registered name is empty, each alone on its customer-day: a blank name asked for must never find them (the portal calls such a line "(unknown)")
for (const [i, officer] of [[0, null], [1, ''], [2, '   '], [3, null]]) {
  rows.push({ day: D[2 + i], ref: 'B000000' + (10 + i), team: 'TEAM ONE', full_name: 'BLANK ' + i, dc: 3, ds: '5-12', user_id: 'U' + (7 + i), officer, role: 'LEGAL', phone: '07130000' + i,
    match_type: 'CUSTOMER', calls: 1, secs: 30, initial_arrears: 40000, current_arrears: 10000, recovered: 30000, paired: true });
}
const NOTICES = [];
for (const ref of REFS) {
  if (rnd() > 0.45) continue;
  const n = 1 + (rnd() > 0.7 ? 1 : 0);
  for (let i = 0; i < n; i++) NOTICES.push({ ref: pick([ref, ' ' + ref, ref.toLowerCase(), ref + ' ']), date: day(1 + Math.floor(rnd() * 25)) });
}
const seed = () => {
  psqlTo(`truncate legal_phone_recovery, legal_phone_days, demand_notices;
insert into legal_phone_recovery (day, ref, team, full_name, contact, guarantor_contact, dc, ds, user_id, officer, role, phone, match_type, calls, secs, initial_arrears, current_arrears, recovered, paired, stamped_at) values
${rows.map(r => `(${q(r.day)}, ${q(r.ref)}, ${q(r.team)}, ${q(r.full_name)}, '0700000000', '0711111111', ${r.dc}, ${q(r.ds)}, ${q(r.user_id)}, ${q(r.officer)}, ${q(r.role)}, ${q(r.phone)}, ${q(r.match_type)}, ${r.calls}, ${r.secs}, ${r.initial_arrears}, ${r.current_arrears === null ? 'null' : r.current_arrears}, ${r.recovered}, ${r.paired}, '${r.day}T12:00:00Z')`).join(',\n')};
${NOTICES.length ? `insert into demand_notices (ref, team, full_name, notice_date) values ${NOTICES.map(n => `(${q(n.ref)}, 'TEAM ONE', 'X', ${q(n.date)})`).join(', ')};` : ''}`);
};
/* ---- the model, written again: what the function must answer ------------------------------------------------------------------ */
const stored = () => JSON.parse('[' + psqlTo("select coalesce(string_agg(to_jsonb(r)::text, ',' order by r.day, r.ref, r.user_id), '') from public.legal_phone_recovery r").trim() + ']');
function model(all, from, to, names) {
  const want = new Set((names || []).filter(n => K(n) !== '').map(K));
  const inRange = r => r.day >= from && r.day <= to;
  const mine = new Set(all.filter(r => inRange(r) && want.has(K(r.officer))).map(r => r.day + '|' + r.ref));
  const first = new Map();
  for (const n of NOTICES) { const k = K(n.ref); if (!first.has(k) || n.date < first.get(k)) first.set(k, n.date); }
  return all.filter(r => mine.has(r.day + '|' + r.ref) && inRange(r))
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0) || (a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : 0) || (a.user_id < b.user_id ? -1 : a.user_id > b.user_id ? 1 : 0))
    .map(r => ({ ...r, first_notice: first.has(K(r.ref)) ? first.get(K(r.ref)) : null }));
}
const callIt = (from, to, namesSql) => JSON.parse(one(`select public.legal_phone_week_by_caller('${from}', '${to}', ${namesSql})`));
const arr = names => names === null ? 'null' : names.length ? 'array[' + names.map(q).join(', ') + ']::text[]' : 'array[]::text[]';
const NAMEPOOL = ['WAKILI ONE', 'wakili one', ' Wakili Two ', 'WAKILI TWO', 'WAKILI THREE', 'MWINGINE WAKILI', 'ADV ONE', 'NOBODY', 'WAKILI', '', '   '];

function run(fails, { text = FILE, label = '' } = {}) {
  const note = m => { if (fails.length < 25) fails.push(label + m); };
  psqlTo('drop function if exists public.legal_phone_week_by_caller(date, date, text[]), public.legal_phone_week(date, date, text[]), public.legal_phone_tick(interval, integer), public.legal_phone_stamp(date), public.legal_phone_sig(date), public.legal_phones(), public.call_min_secs() cascade; drop table if exists public.legal_phone_recovery, public.legal_phone_days cascade;');
  // 1a. on a book where RUN-ME-089 has not been run the file refuses, in words, and creates nothing
  try { asOne(text); note('on a book without RUN-ME-089 the file ran: it must say to run RUN-ME-089 first'); }
  catch (e) { if (!/RUN-ME-089/.test(String(e.stderr || ''))) note('on a book without RUN-ME-089 the file failed, but not in words that name RUN-ME-089: ' + errLine(e)); }
  if (one("select to_regprocedure('public.legal_phone_week_by_caller(date, date, text[])')::text") !== '') note('the refused file left the function behind');
  // 1b. RUN-ME-089 (as the live book has it), then the file, as one text, twice
  let ans;
  try { asOne(F089); seed(); asOne(text); ans = asOne(text).trim().split('\n').map(l => l.split('\t')); } catch (e) { note('the file does not run: ' + errLine(e)); return; }
  const all = stored();
  const cds = new Set(all.map(r => r.day + '|' + r.ref)).size, offs = new Set(all.map(r => K(r.officer))).size;
  if (ans.length !== 3 || !/^legal_phone_week_by_caller\(/.test(ans[0][1]) || ans[1][1] !== String(cds) || ans[2][1] !== String(offs))
    note('the file does not answer its three lines (the function; ' + cds + ' customer-days; ' + offs + ' legal officers): ' + J(ans));
  if (!all.length || cds === all.length || offs < 4) note('the fixture is not what it says (rows ' + all.length + ', customer-days ' + cds + ', officers ' + offs + ')');
  // 2. 150 random questions against the model; and the sibling's `first` and `days`
  try {
    let withRows = 0, withNotice = 0, multi = 0, asked = 0;
    for (let i = 0; i < 150; i++) {
      const a = Math.floor(rnd() * 10), b = Math.floor(rnd() * 10), from = D[Math.max(a, b)], to = D[Math.min(a, b)];
      const k = Math.floor(rnd() * 4), names = k === 0 ? [pick(NAMEPOOL)] : Array.from({ length: k }, () => pick(NAMEPOOL));
      const got = callIt(from, to, arr(names)), want = model(all, from, to, names);
      asked++; if (want.length) withRows++; if (want.some(r => r.first_notice)) withNotice++; if (want.some(r => want.filter(x => x.day === r.day && x.ref === r.ref).length > 1)) multi++;
      if (got.v !== 1 || !Array.isArray(got.rows)) { note('the answer is not one value {v: 1, rows}: ' + J(got).slice(0, 120)); return; }
      if (J(canon(got.rows)) !== J(canon(want))) {
        const gi = got.rows.findIndex((r, j) => J(canon(r)) !== J(canon(want[j])));
        note('for ' + J(names) + ' from ' + from + ' to ' + to + ' the rows are not the model\'s (' + got.rows.length + ' against ' + want.length + '): ' + (gi < 0 ? 'the first rows agree' : J(canon(got.rows[gi])).slice(0, 220) + ' against ' + J(canon(want[gi] || null)).slice(0, 220)));
        return;
      }
    }
    if (withRows < 60 || withNotice < 20 || multi < 20) note('the questions did not reach the hard cases (with rows ' + withRows + ', with a notice ' + withNotice + ', with two callers on one customer-day ' + multi + ' of ' + asked + ')');
    const a = callIt(D[5], D[0], arr(['WAKILI ONE'])), s = JSON.parse(one(`select public.legal_phone_week('${D[5]}', '${D[0]}', null)`));
    if (a.first !== s.first || J(a.days) !== J(s.days) || a.first !== all.map(r => r.day).sort()[0]) note('`first` and `days` are not the sibling function\'s: ' + J([a.first, a.days]).slice(0, 160) + ' against ' + J([s.first, s.days]).slice(0, 160));
  } catch (e) { note('the read failed: ' + errLine(e)); return; }
  // 3. the edges: nobody, a blank, a name nobody has, a null list, a range with no row -- never every row
  try {
    for (const [what, namesSql, from, to] of [['no name', arr([]), D[9], D[0]], ['a null list', arr(null), D[9], D[0]], ['a blank name', arr(['', '   ']), D[9], D[0]], ['a name nobody has', arr(['NOBODY']), D[9], D[0]],
      ['a range with no row', arr(['WAKILI ONE']), day(40), day(30)], ['a range the wrong way round', arr(['WAKILI ONE']), D[0], D[9]]]) {
      const got = callIt(from, to, namesSql);
      if (!Array.isArray(got.rows) || got.rows.length) note(what + ' answered ' + (got.rows || []).length + ' rows: it must answer none');
    }
    const both = callIt(D[9], D[0], arr(['WAKILI ONE', 'wakili two'])).rows.length, one1 = callIt(D[9], D[0], arr(['WAKILI ONE'])).rows.length, two = callIt(D[9], D[0], arr(['WAKILI TWO'])).rows.length;
    if (!(both >= Math.max(one1, two) && both <= one1 + two && one1 > 0 && two > 0)) note('two names do not read as the two readings together: ' + [both, one1, two]);
    if (callIt(D[9], D[0], arr(['wakili one'])).rows.length !== one1 || callIt(D[9], D[0], arr([' WAKILI ONE  '])).rows.length !== one1) note('the name is not read without regard to letters and blanks');
  } catch (e) { note('the edges failed: ' + errLine(e)); return; }
  // 4. the clock: it asks the sibling's tick (25 minutes, one more day), and a stamp that fails does not fail the read
  try {
    psqlTo('truncate legal_phone_days');
    const w = callIt(D[9], D[0], arr(['WAKILI ONE']));
    if (!w.tick || J(w.tick.stamped) !== J([D[0], D[1]])) note('the read did not stamp today and ONE more day (the sibling\'s own allowance): ' + J(w.tick));
    const w2 = callIt(D[9], D[0], arr(['WAKILI ONE']));
    if (!w2.tick || J(w2.tick.stamped) !== J([D[2]])) note('a second read within a minute stamped today again, or did not take the next older day alone: ' + J(w2.tick));
    psqlTo(`update legal_phone_days set stamped_at = now() - interval '2 hours' where day = '${D[0]}'; alter function public.call_min_secs() rename to call_min_secs_gone;`);
    let w3; try { w3 = callIt(D[9], D[0], arr(['WAKILI ONE'])); } catch (e) { note('the read failed because the stamp failed: ' + errLine(e)); }
    if (w3 && (!w3.tick || !w3.tick.error || w3.rows.length !== model(all, D[9], D[0], ['WAKILI ONE']).length)) note('with a failing stamp the read does not say so, or lost its rows: ' + J(w3.tick));
    psqlTo('alter function public.call_min_secs_gone() rename to call_min_secs;');
  } catch (e) { note('the clock check failed: ' + errLine(e)); try { psqlTo('alter function public.call_min_secs_gone() rename to call_min_secs;'); } catch {} return; }
  // 4b. THE AGE COMES FIRST: today, fifteen minutes old and CHANGED (a legal officer has spoken to one more customer), is left alone by the reader's tick (25 minutes);
  //     the clock's own (10) would take it. This is the last thing to be done to the rows: a stamp of a day with calls rewrites that day.
  try {
    psqlTo('truncate legal_phone_days'); one("select public.legal_phone_tick(interval '10 minutes', 4)");
    psqlTo(`insert into call_users (user_id, name, role, is_leader, phone) values ('UX', 'WAKILI ONE', 'LEGAL', true, '0700') on conflict do nothing;
insert into call_logs (id, user_id, officer, team, phone, direction, call_date, call_time, duration, portfolio, match_type, ref, customer, outcome)
values ('CX1', 'UX', 'WAKILI ONE', 'TEAM ONE', '700000001', 'OUT', '${D[0]}', '10:00', 30, true, 'CUSTOMER', '9000000001', 'X', 'CONNECTED');
update legal_phone_days set stamped_at = now() - interval '15 minutes' where day = '${D[0]}';`);
    const r = callIt(D[9], D[0], arr(['WAKILI ONE']));
    if (!r.tick || !Array.isArray(r.tick.stamped) || r.tick.stamped.includes(D[0])) note('the read stamped a today that is fifteen minutes old (its tick is twenty-five): ' + J(r.tick));
    psqlTo(`delete from call_logs where id = 'CX1'; delete from call_users where user_id = 'UX';`);
    seed();
  } catch (e) { note('the clock check (4b) failed: ' + errLine(e)); return; }
  // 5. privacy
  try {
    const p = one("select (select count(*) from (values ('anon'), ('authenticated'), ('public')) r(n) where has_function_privilege(r.n, 'public.legal_phone_week_by_caller(date, date, text[])', 'execute')), has_function_privilege('service_role', 'public.legal_phone_week_by_caller(date, date, text[])', 'execute')::int");
    if (p !== '0\t1') note('privacy (API roles that may call it, the service role may): ' + p + ', not 0 and 1');
    const asService = one(`set role service_role; select jsonb_array_length(public.legal_phone_week_by_caller('${D[9]}', '${D[0]}', array['WAKILI ONE']) -> 'rows');`);
    if (asService !== String(model(all, D[9], D[0], ['WAKILI ONE']).length)) note('the service role does not get the rows: ' + asService);
  } catch (e) { note('the privacy check failed: ' + errLine(e)); }
}

/* ---- 6. the cost, on 400,000 stamped rows -------------------------------------------------------------------------------------- */
function big(fails, report) {
  const note = m => { if (fails.length < 25) fails.push(m); };
  psqlTo(`truncate legal_phone_recovery, legal_phone_days, demand_notices;
insert into legal_phone_recovery (day, ref, team, full_name, dc, ds, user_id, officer, role, phone, match_type, calls, secs, initial_arrears, current_arrears, recovered, paired, stamped_at)
select (date '${TODAY}' - (i % 540))::date, (5000000000 + (i::bigint * 7919) % 10400)::text, 'TEAM ' || (i % 84), 'C ' || i, 2 + i % 4, '5-12', 'U' || (1 + i % 12), 'OFFICER ' || (1 + i % 12), 'LEGAL', '07' || i, 'CUSTOMER',
  1 + i % 3, 6 + i % 200, 50000, 20000, 30000, true, now()
from generate_series(1, 400000) i on conflict do nothing;
insert into demand_notices (ref, team, full_name, notice_date) select (5000000000 + i)::text, 'TEAM ' || (i % 84), 'X', date '${TODAY}' - (i % 200) from generate_series(0, 1500) i;
vacuum analyze legal_phone_recovery; vacuum analyze demand_notices;`);
  const kept = +one('select count(*) from legal_phone_recovery');
  const pages = +one("select pg_relation_size('public.legal_phone_recovery') / 8192");
  const wk = +one(`select count(*) from legal_phone_recovery where day between '${D[6]}' and '${D[0]}'`);
  psqlTo('truncate legal_phone_days'); one("select public.legal_phone_tick(interval '0 minutes', 20)");      // the stamp clock has its pages to read once; this is the read's own cost
  const rel = "(select coalesce(sum(pg_stat_get_xact_blocks_fetched(c.oid)), 0) from pg_class c where c.oid = 'public.legal_phone_recovery'::regclass or c.oid in (select indexrelid from pg_index where indrelid = 'public.legal_phone_recovery'::regclass))";
  const nt = "(select coalesce(sum(pg_stat_get_xact_blocks_fetched(c.oid)), 0) from pg_class c where c.oid = 'public.demand_notices'::regclass or c.oid in (select indexrelid from pg_index where indrelid = 'public.demand_notices'::regclass))";
  const t0 = Date.now();
  const out = psqlTo(`begin; select 'N', jsonb_array_length(public.legal_phone_week_by_caller('${D[6]}', '${D[0]}', array['OFFICER 3']) -> 'rows'); select 'PAGES', ${rel}; select 'NOTICES', ${nt}; commit;`).split('\n');
  const secs = (Date.now() - t0) / 1000, n = +out.find(l => l.startsWith('N\t')).split('\t')[1], heap = +out.find(l => l.startsWith('PAGES')).split('\t')[1], nots = +out.find(l => l.startsWith('NOTICES')).split('\t')[1];
  report.push(`${kept} stamped rows (${pages} pages), ${wk} of them in the week, one officer's own calls: ${n} rows, ${heap} pages of the table and its indexes, ${nots} pages of the notices, ${secs.toFixed(2)} s`);
  if (!(kept > 250000)) note('the big book holds ' + kept + ' rows: the fixture is not what it says');
  if (!(n > 20)) note('the big book gave one officer ' + n + ' rows: the fixture is not what it says');
  if (!(heap < 1.5 * wk + 800)) note('a week of one officer\'s calls asked for ' + heap + ' pages of a table of ' + pages + ' (' + wk + ' rows in the week): it reads more than the week');
  if (!(nots < 60)) note('the notices read asked for ' + nots + ' pages for ' + n + ' rows');
  if (!(secs < 4)) note('the read took ' + secs.toFixed(1) + ' s on the big book');
}

const once = (text, from, to) => { const n = text.split(from).length - 1; if (n !== 1) return null; return text.replace(from, () => to); };
// A break: [what would be wrong, the file's own words, what they are changed to]
const BREAKS = [
  ['the guard for RUN-ME-089 is gone', "if to_regclass('public.legal_phone_recovery') is null or to_regprocedure('public.legal_phone_tick(interval, integer)') is null then", "if false then"],
  ['every officer\'s rows come, not the one asked for', " and upper(btrim(coalesce(m.officer, ''))) in (select k from who)),", "),"],
  ['the name is matched with its letters and blanks exactly', "upper(btrim(coalesce(m.officer, ''))) in (select k from who)", "coalesce(m.officer, '') in (select k from who)"],
  ['the name asked for is not read without regard to letters', "select distinct upper(btrim(n)) as k from unnest", "select distinct btrim(n) as k from unnest"],
  ['only the caller\'s own row of the customer-day comes (the other callers are left out)', "join mine x on x.day = r.day and x.ref = r.ref)", "join mine x on x.day = r.day and x.ref = r.ref where upper(btrim(coalesce(r.officer, ''))) in (select k from who))"],
  ['the customer-day is matched by day only', "join mine x on x.day = r.day and x.ref = r.ref)", "join mine x on x.day = r.day)"],
  ['the customer-day is matched by customer only', "join mine x on x.day = r.day and x.ref = r.ref)", "join mine x on x.ref = r.ref)"],
  ['the range does not limit the days a caller spoke on', "where m.day between p_from and p_to and upper(", "where upper("],
  ['the days after the range come too', "where m.day between p_from and p_to and upper(", "where m.day >= p_from and upper("],
  ['the first notice is the last notice', "min(n.notice_date)", "max(n.notice_date)"],
  ['a notice is found only by the ref written exactly as stamped', "left join first_n f on f.k = upper(btrim(p.ref))", "left join first_n f on f.k = p.ref"],
  ['a customer with no notice reads one', "jsonb_build_object('first_notice', f.d)", "jsonb_build_object('first_notice', coalesce(f.d, p.day))"],
  ['the answer does not carry the first notice', " || jsonb_build_object('first_notice', f.d)", ""],
  ['the rows come in no order', "order by p.day, p.ref, p.user_id), '[]'::jsonb)\nfrom picked", "order by p.recovered desc, p.officer), '[]'::jsonb)\nfrom picked"],
  ['no name means every officer', "coalesce(p_names, array[]::text[])", "coalesce(p_names, (select array_agg(officer) from public.legal_phone_recovery))"],
  ['a blank name matches the officers with none', " n where btrim(n) <> ''),", " n),"],
  ['the answer is not version 1', "jsonb_build_object('v', 1,", "jsonb_build_object('v', 2,"],
  ['the first day is the last', "'first', (select min(day) from public.legal_phone_recovery)", "'first', (select max(day) from public.legal_phone_recovery)"],
  ['the days are every day', " from public.legal_phone_days y where y.day between p_from and p_to),", " from public.legal_phone_days y),"],
  ['a failing stamp fails the read', "begin t := public.legal_phone_tick(interval '25 minutes', 1); exception when others then t := jsonb_build_object('error', sqlerrm); end;", "t := public.legal_phone_tick(interval '25 minutes', 1);"],
  ['the read never stamps', "begin t := public.legal_phone_tick(interval '25 minutes', 1);", "begin t := jsonb_build_object('stamped', '[]'::jsonb);"],
  ['the reader stamps as often as the clock', "begin t := public.legal_phone_tick(interval '25 minutes', 1);", "begin t := public.legal_phone_tick(interval '10 minutes', 1);"],
  ['the reader takes every day that waits', "begin t := public.legal_phone_tick(interval '25 minutes', 1);", "begin t := public.legal_phone_tick(interval '25 minutes', 4);"],
  ['anybody can call it', "execute 'revoke execute on function public.legal_phone_week_by_caller(date, date, text[]) from public, anon, authenticated';", "execute 'select 1';"],
  ['the service role cannot call it', "execute 'grant execute on function public.legal_phone_week_by_caller(date, date, text[]) to service_role';", "execute 'select 1';"],
  ['the answer counts rows where it says customer-days', "(select count(*)::text from (select distinct day, ref from public.legal_phone_recovery) d)", "(select count(*)::text from public.legal_phone_recovery)"],
  ['the answer counts names as typed', "count(distinct upper(btrim(officer)))", "count(distinct officer)"],
];

const t0 = Date.now(); const report = [], fails = [];
try { psqlTo('drop database if exists ' + DB, admin); } catch {}
psqlTo('create database ' + DB + " template template0 encoding 'UTF8'", admin);
// As the live book: a new TABLE is the API's unless it is taken back, and so is a new FUNCTION for the two roles a browser can hold.
// The service role is given nothing here, so that the file's own grant to it is what lets it call (stricter than the live book, on purpose).
psqlTo('alter default privileges in schema public grant all on tables to anon, authenticated, service_role; alter default privileges in schema public grant execute on functions to anon, authenticated;');
const HAD_BYPASS = one("select rolbypassrls::int from pg_roles where rolname = 'service_role'", admin);
psqlTo('alter role service_role bypassrls', admin);
psqlTo(fs.readFileSync(ROOT + '/db/schema.sql', 'utf8'));
run(fails);
if (!process.env.NOBIG && !fails.length) big(fails, report);
console.log(report.join('\n'));
console.log(fails.length ? 'FAIL on the file as it is:\n  ' + fails.join('\n  ') : 'the file does what it says: the guard, the answer equal to the model, the edges, the clock, privacy, the cost.');
let bad = fails.length ? 1 : 0;
if (!process.env.NOBREAKS && !fails.length) {
  const res = []; const only = process.env.ONLY || '';
  for (const [name, a, b] of BREAKS) {
    if (only && !name.includes(only)) continue;
    const text = once(FILE, a, b);
    if (text === null) { res.push([name, 'BAD BREAK: its text is not in the file exactly once']); bad = 1; continue; }
    const f = [];
    try { run(f, { text }); }
    catch (e) { f.push(e && typeof e.stderr === 'string' && /ERROR/.test(e.stderr) ? 'a statement failed: ' + errLine(e) : 'the broken copy could not be run: ' + String(e.message).slice(0, 80)); }
    const own = f.length && /could not be run/.test(f[0]);
    res.push([name, own ? 'BAD BREAK: the check could not run it (' + f[0].slice(0, 70) + ')' : f.length ? 'caught: ' + f[0].slice(0, 110) : 'NOT CAUGHT']);
    if (!f.length || own) bad = 1;
  }
  for (const [name, r] of res) console.log('  break: ' + name.padEnd(80) + ' ' + r);
  console.log(`${res.filter(r => /^caught/.test(r[1])).length} of ${res.length} deliberate breaks caught`);
}
try { psqlTo('drop database if exists ' + DB, admin); if (HAD_BYPASS === '0') psqlTo('alter role service_role nobypassrls', admin); } catch {}
console.log('took ' + Math.round((Date.now() - t0) / 1000) + ' s');
process.exit(bad);
