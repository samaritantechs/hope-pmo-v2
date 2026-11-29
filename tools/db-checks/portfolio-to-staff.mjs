/* WHICH PORTFOLIO CALLS WENT TO A STAFF NUMBER -- db/RUN-ME-093, read-only, run for real on a PostgreSQL (handbook Part 172).

     "PMO called a manager and the portifolio talktime minutes raised!" -- the owner, 29 Nov 2026

   Portfolio talk is the talk on calls the phone stamped portfolio when it synced (a customer's number, a guarantor's or one recorded under "Ana namba nyingine"):
   nothing in the app leaves a staff number out. This file is the owner's way to SEE which staff number a portfolio call went to; it changes nothing. It is not
   believed on a reading: it is held to a model written in JavaScript from the production phone normaliser (`pnorm`, call-core.js), a different road from the SQL's.

   THE BOOK IS THE REAL ONE: the whole of db/schema.sql in a scratch database, with the teams table's phone columns (db/migrations/2026-08-09-team-contacts.sql). It passes only when:
     1. THE ANSWER. On a book of staff numbers written every way (a leading zero, +255, 255, spaces, dashes, a second phone, a number too short to be one, none), team leader
        numbers, officers' own handsets, an Inactive staff, one number held by two staff, and portfolio calls to them, to strangers, outside the 14 days and not portfolio:
        the totals row and the staff-number row (each call once, however many lists hold the number) and every row of the list equal the model, no row printed that the model
        does not hold, the most talk first, no phone number and no customer's name anywhere in what it prints.
     2. THE LIMIT. 130 customers' calls to one staff number come back as the 100 with the most talk.
     3. THE FILE AS A FILE. One statement, read-only (it runs inside a transaction that is rolled back and nothing changed, and as a role that can only read), under 10,000
        characters, flush-left, plain text, with its END line; it still runs on a book where the teams table has none of the phone columns.
     4. EVERY ONE of a list of deliberate breaks of the file makes a check fail (an SQL error alone does not count as caught).

       PGHOST=/var/run/postgresql PGUSER=postgres node tools/db-checks/portfolio-to-staff.mjs

   It makes, uses and drops its own scratch database. NEVER point it at the live book. Exit code 0 = the file did what it says, and failed when broken. */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://test.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-key';
const { pnorm } = await import('../../api/_lib/call-core.js');
const FILE = fs.readFileSync(ROOT + '/db/RUN-ME-093-portfolio-calls-to-staff-numbers-read-only.sql', 'utf8');
const DB = 'hope_staffcalls';
const admin = process.env.PGDATABASE || 'postgres';
const env = process.env;
const psqlTo = (sql, db) => execFileSync('psql', ['-X', '-q', '-At', '-F', '\t', '-v', 'ON_ERROR_STOP=1', '-d', db, '-f', '-'], { input: sql, env, encoding: 'utf8', maxBuffer: 1 << 29, stdio: ['pipe', 'pipe', 'pipe'] });
const q = s => s === null || s === undefined ? 'null' : "'" + String(s).replace(/'/g, "''") + "'";
const errLine = e => String(e.stderr || e.message).split('\n').find(l => /ERROR/.test(l)) || String(e.stderr || e.message).split('\n')[0];
const TODAY = psqlTo('select current_date::text', admin).trim();
const day = n => { const x = new Date(TODAY + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() - n); return x.toISOString().slice(0, 10); };

/* ---- the book ---- */
const STAFF = [   // id, phone, phone2, role, zone, status
  ['HR-1', '0712 345 001', null, 'Manager - T1', 'DAR', 'Active'],
  ['HR-2', '+255 712-345-002', '0712345003', 'GMO', 'DAR', 'Active'],
  ['HR-3', '255712345004', null, 'Field Officer - T2', 'MWANZA', 'Inactive'],
  ['HR-4', '12345', null, 'Field Officer - T3', 'MARA', 'Active'],                // too short to be a phone number: never a match
  ['HR-5', null, '', null, null, 'Active'],                                         // no number at all
  ['HR-6', '0712345001', null, 'Legal', 'DAR', 'Active'],                           // the SAME number as HR-1, written another way
  ['HR-7', '+255 2123456', null, 'Credit', 'DAR', 'Active'],                        // a seven-digit number (a landline) with the country code: the 255 only comes off by being taken off
  ['HR-8', '02123456', null, 'Credit', 'DAR', 'Active'],                            // the same seven digits with a leading zero: the zero only comes off by being taken off
];
const TEAMS = [['T1', 'DAR', { manager_no: '0788 111 001', gmo_no: '+255788111002' }], ['T2', 'MWANZA', { bike_no: '0788111003' }], ['T3', null, {}]];
const HANDSETS = [['U1', 'OFFICER', 'T1', '0699 000 001'], ['U2', 'OFFICER', 'T2', null]];
const CALLS = [   // officer, number as stored (the last nine digits, as the sync stores it), seconds, portfolio, ref, days ago
  ['PMO A', '712345001', 30, true, 'R10', 1], ['PMO A', '712345001', 20, true, 'R10', 1], ['PMO A', '712345001', 15, true, 'R10', 0], ['PMO A', '712345001', 5, true, 'R11', 0],
  ['PMO A', '712345001', 600, false, 'R10', 0],                                      // not portfolio: not listed
  ['PMO A', '712345001', 99, true, 'R10', 20],                                       // outside the 14 days: not listed
  ['PMO B', '712345002', 40, true, null, 2], ['PMO B', '712345003', 10, true, null, 3], ['PMO B', '712345004', 60, true, 'R20', 4],
  ['PMO B', '788111001', 7, true, 'R21', 5], ['PMO B', '788111002', 8, true, 'R21', 5],
  ['PMO C', '788111003', 9, true, 'R30', 6], ['PMO C', '699000001', 11, true, 'R31', 7],
  ['PMO C', '700000009', 100, true, 'R32', 8],                                       // nobody's number
  ['PMO C', '12345', 50, true, 'R33', 9],                                            // the short number HR-4 holds: too short to match
  ['PMO C', '700000008', null, true, 'R34', 9],                                      // no duration
  ['PMO F', '712345002', 12, true, null, 2],                                         // a second officer to the same staff number and the same (no) customer: two rows, never one
  ['PMO E', '2123456', 25, true, 'R40', 2],                                          // the seven digits HR-7 and HR-8 hold, as the sync stores them (pnorm)
];
const book = (calls, handsets = HANDSETS, teams = TEAMS, staff = STAFF) => `truncate call_logs, call_users, teams, staff_registry cascade;
${staff.length ? 'insert into staff_registry (id, name, phone, phone2, role, zone, status) values\n' + staff.map(s => `(${q(s[0])}, 'NAME ' || ${q(s[0])}, ${q(s[1])}, ${q(s[2])}, ${q(s[3])}, ${q(s[4])}, ${q(s[5])})`).join(',\n') + ';' : ''}
${teams.length ? 'insert into teams (team, zone) values ' + teams.map(t => `(${q(t[0])}, ${q(t[1])})`).join(', ') + ';\n' + teams.map(t => Object.entries(t[2]).map(([k, v]) => `update teams set ${k} = ${q(v)} where team = ${q(t[0])};`).join('\n')).join('\n') : ''}
${handsets.length ? 'insert into call_users (user_id, name, team, role, phone) values ' + handsets.map(u => `(${q(u[0])}, 'HANDSET ' || ${q(u[0])}, ${q(u[2])}, ${q(u[1])}, ${q(u[3])})`).join(', ') + ';' : ''}
${calls.length ? 'insert into call_logs (id, officer, team, phone, direction, call_date, duration, portfolio, ref) values\n' + calls.map((c, i) => `(${q('C' + String(i).padStart(4, '0'))}, ${q(c[0])}, 'T1', ${q(c[1])}, 'OUT', ${q(day(c[5]))}, ${c[2] == null ? 'null' : c[2]}, ${c[3]}, ${q(c[4])})`).join(',\n') + ';' : ''}
`;

/* ---- the model: the same list, from the production phone normaliser ---- */
const model = (calls, handsets = HANDSETS, teams = TEAMS, staff = STAFF) => {
  const entries = [];
  for (const s of staff) {
    const role = (s[3] == null ? '' : s[3]) + (s[5] === 'Inactive' ? ' (Inactive)' : '');
    entries.push({ src: 'HR registry: phone', who: s[0], role, zone: s[4], raw: s[1] }, { src: 'HR registry: second phone', who: s[0], role, zone: s[4], raw: s[2] });
  }
  for (const t of teams) for (const k of ['opm_no', 'recovery_no', 'gmo_no', 'manager_no', 'credit_no', 'expected_no', 'bike_no', 'legal_no', 'collection_no']) entries.push({ src: 'Teams & Staff: ' + k, who: t[0], role: '', zone: t[1], raw: t[2][k] == null ? null : t[2][k] });
  for (const u of handsets) entries.push({ src: 'an officer\'s own handset', who: u[0], role: u[1] || '', zone: u[2], raw: u[3] });
  const staffNums = entries.map(e => ({ ...e, num: pnorm(e.raw) })).filter(e => e.num.length >= 7);
  const cs = calls.map(c => ({ officer: c[0], phone: c[1], secs: c[2] == null ? 0 : c[2], pf: c[3], ref: c[4], date: day(c[5]), ago: c[5] })).filter(c => c.pf && c.ago <= 13);
  const stat = list => ({ n: list.length, secs: list.reduce((a, c) => a + c.secs, 0), days: new Set(list.map(c => c.date)), first: list.map(c => c.date).sort()[0] || '', last: list.map(c => c.date).sort().slice(-1)[0] || '' });
  const row = (what, a) => [what, '', '', '', '', '', String(a.n), String(a.secs), String(a.days.size), a.first, a.last];
  const top = row('ALL PORTFOLIO CALLS, last 14 days', stat(cs));
  const toStaff = row('OF THEM, TO A STAFF NUMBER (any list below, each call once)', stat(cs.filter(c => staffNums.some(e => e.num === c.phone))));
  const groups = new Map();
  for (const c of cs) for (const e of staffNums) if (e.num === c.phone) {
    const k = JSON.stringify([e.src, c.officer, e.who, e.role, e.zone, c.ref]);
    if (!groups.has(k)) groups.set(k, { src: e.src, officer: c.officer, who: e.who, role: e.role, zone: e.zone, ref: c.ref, list: [] });
    groups.get(k).list.push(c);
  }
  const rows = [...groups.values()].map(g => { const a = stat(g.list); return { secs: a.secs, cells: [g.src, g.officer, g.who, g.role || '', g.zone || '', g.ref || '', String(a.n), String(a.secs), String(a.days.size), a.first, a.last] }; })
    .sort((x, y) => y.secs - x.secs || JSON.stringify(x.cells).localeCompare(JSON.stringify(y.cells))).slice(0, 100);
  return { top, toStaff, rows };
};
const output = (sql = FILE, db = DB) => psqlTo(sql, db).trim().split('\n').filter(l => l !== '').map(l => l.split('\t'));
const norm = rows => rows.map(r => JSON.stringify(r)).sort().join('\n');

/* ---- 1. the answer ---- */
const answer = (fails, file = FILE) => {
  const note = m => { if (fails.length < 14) fails.push(m); };
  try { psqlTo(book(CALLS), DB); } catch (e) { note('the book would not load: ' + errLine(e)); return; }
  let out; try { out = output(file); } catch (e) { note('the file raised an error: ' + errLine(e)); return; }
  const m = model(CALLS);
  if (JSON.stringify(out[0]) !== JSON.stringify(m.top)) note('the totals row differs: ' + JSON.stringify(out[0]) + ' against ' + JSON.stringify(m.top));
  if (JSON.stringify(out[1]) !== JSON.stringify(m.toStaff)) note('the staff-number row differs: ' + JSON.stringify(out[1]) + ' against ' + JSON.stringify(m.toStaff));
  const list = out.slice(2);
  if (norm(list) !== norm(m.rows.map(r => r.cells))) {
    const A = new Set(list.map(r => JSON.stringify(r))), B = new Set(m.rows.map(r => JSON.stringify(r.cells)));
    note('the list differs from the model (' + list.length + ' rows against ' + m.rows.length + '; only in the file: ' + ([...A].find(x => !B.has(x)) || 'none') + '; only in the model: ' + ([...B].find(x => !A.has(x)) || 'none') + ')');
  }
  const secs = list.map(r => Number(r[7]));
  if (!secs.every((v, i) => !i || secs[i - 1] >= v)) note('the list is not the most talk first: ' + secs.join(','));
  if (out.some(r => r.length !== 11)) note('a row is not eleven columns: ' + JSON.stringify(out.find(r => r.length !== 11)));
  // privacy: no phone number and no customer's name anywhere in what it prints (a phone number in the book is nine digits of 7xx...)
  if (out.some(r => r.some(c => /\d{7,}/.test(c)))) note('a row carries a run of seven digits or more: a phone number? ' + JSON.stringify(out.find(r => r.some(c => /\d{7,}/.test(c)))));
  if (out.some(r => r.some(c => /NAME |HANDSET /.test(c)))) note('a row carries a staff name');
};

/* ---- 2. the limit ---- */
const limit = (fails, file = FILE) => {
  const note = m => { if (fails.length < 14) fails.push(m); };
  const calls = Array.from({ length: 130 }, (_, i) => ['PMO D', '712345001', 1001 + i, true, 'X' + String(i).padStart(3, '0'), i % 10]);
  try { psqlTo(book(calls, [], [], STAFF.slice(0, 1)), DB); } catch (e) { note('the 130-customer book would not load: ' + errLine(e)); return; }
  let out; try { out = output(file); } catch (e) { note('the file raised an error on the 130-customer book: ' + errLine(e)); return; }
  const list = out.slice(2);
  if (list.length !== 100) note('130 customers came back as ' + list.length + ' rows, not the 100 with the most talk');
  else if (!(Math.min(...list.map(r => Number(r[7]))) === 1031 && Math.max(...list.map(r => Number(r[7]))) === 1130)) note('the 100 rows are not the 100 with the most talk: ' + Math.min(...list.map(r => Number(r[7]))) + ' to ' + Math.max(...list.map(r => Number(r[7]))));
  if (out[1] && out[1][6] !== '130') note('the staff-number row counts ' + (out[1] || [])[6] + ' calls, not all 130 (the limit is on the list, not on the totals)');
};

/* ---- 3. the file as a file ---- */
const asFile = fails => {
  const note = m => { if (fails.length < 14) fails.push(m); };
  if (!(FILE.length < 10000)) note('the file is ' + FILE.length + ' characters: over what one paste is trusted with');
  if (FILE.split('\n').some(l => /^\s/.test(l))) note('a line of the file starts with a blank');
  if (/[^\x09\x0A\x20-\x7E]/.test(FILE)) note('the file holds a character that is not plain text');
  if (!/^-- END OF RUN-ME-093$/.test(FILE.split('\n').filter(Boolean).pop())) note('the file does not end with its END line');
  // read-only: run it as a role that can only read, inside a transaction that is rolled back, and see nothing changed
  try {
    psqlTo(book(CALLS), DB);
    const before = psqlTo("select (select count(*) from call_logs) || '/' || (select count(*) from staff_registry) || '/' || (select count(*) from teams) || '/' || (select count(*) from call_users)", DB).trim();
    psqlTo("do $$ begin if not exists (select 1 from pg_roles where rolname = 'ro_check') then create role ro_check; end if; end $$; grant select on all tables in schema public to ro_check; grant usage on schema public to ro_check;", DB);
    const out = psqlTo('set role ro_check;\n' + FILE, DB).trim().split('\n');
    if (out.length < 3) note('as a role that can only read, the file printed ' + out.length + ' rows');
    const after = psqlTo("select (select count(*) from call_logs) || '/' || (select count(*) from staff_registry) || '/' || (select count(*) from teams) || '/' || (select count(*) from call_users)", DB).trim();
    if (before !== after) note('the book changed: ' + before + ' -> ' + after);
  } catch (e) { note('as a read-only role the file failed: ' + errLine(e)); }
  if (/\b(insert|update|delete|truncate|alter|drop|create|grant|revoke)\b/i.test(FILE.split('\n').filter(l => !/^--/.test(l)).join('\n'))) note('the file holds a word that writes');
  // a book whose teams table has none of the phone columns (the migration never run): the list simply has no team numbers
  try {
    psqlTo('alter table teams drop column if exists opm_no, drop column if exists recovery_no, drop column if exists gmo_no, drop column if exists manager_no, drop column if exists credit_no, drop column if exists expected_no, drop column if exists bike_no, drop column if exists legal_no, drop column if exists collection_no, drop column if exists zone;', DB);
    psqlTo("truncate call_logs, call_users, teams, staff_registry cascade; insert into teams (team) values ('T1'); insert into staff_registry (id, name, phone, role, status) values ('HR-1', 'N', '0712345001', 'Manager', 'Active'); insert into call_logs (id, officer, team, phone, direction, call_date, duration, portfolio, ref) values ('C1', 'PMO A', 'T1', '712345001', 'OUT', current_date, 12, true, 'R1');", DB);
    const out = output();
    if (!(out.length === 3 && out[2][0] === 'HR registry: phone' && out[2][2] === 'HR-1')) note('on a book without the teams\' phone columns the list is not just the registry\'s hit: ' + JSON.stringify(out));
    psqlTo(fs.readFileSync(ROOT + '/db/migrations/2026-08-09-team-contacts.sql', 'utf8'), DB);
  } catch (e) { note('on a book without the teams\' phone columns the file failed: ' + errLine(e)); }
};

/* ---- 4. deliberate breaks ---- */
const once = (text, from, to) => { const n = text.split(from).length - 1; if (n !== 1) return null; return text.replace(from, () => to); };
const BREAKS = [
  ['the window is 28 days, not 14', 'l.call_date >= current_date - 13', 'l.call_date >= current_date - 27'],
  ['the window is 7 days', 'l.call_date >= current_date - 13', 'l.call_date >= current_date - 6'],
  ['calls that were not portfolio are listed', 'where l.portfolio and l.call_date', 'where l.call_date'],
  ['a +255 number is not stripped of its country code (a short number only matches by it)', "case when x.d like '255%' then substr(x.d, 4) else x.d end", 'x.d'],
  ['a leading zero is not stripped (a short number only matches by it)', "regexp_replace(case when x.d like '255%' then substr(x.d, 4) else x.d end, '^0+', '')", "case when x.d like '255%' then substr(x.d, 4) else x.d end"],
  ['a number too short to be one is matched', 'on s.num = c.phone and length(s.num) >= 7', 'on s.num = c.phone'],
  ['the registry\'s second phone is left out', "union all\nselect 'HR registry: second phone', r.id, coalesce(r.role, '') || case when r.status = 'Inactive' then ' (Inactive)' else '' end, r.zone, regexp_replace(coalesce(r.phone2, ''), '\\D', '', 'g')\nfrom public.staff_registry r\n", ''],
  ['the teams\' leader numbers are left out', "union all\nselect 'Teams & Staff: ' || e.key, t.team, '', to_jsonb(t)->>'zone', regexp_replace(coalesce(e.value, ''), '\\D', '', 'g')\nfrom public.teams t cross join lateral jsonb_each_text(to_jsonb(t)) e\nwhere e.key ~ '_no$'\n", ''],
  ['an officer\'s own handset is left out', "union all\nselect 'an officer''s own handset', u.user_id, coalesce(u.role, ''), u.team, regexp_replace(coalesce(u.phone, ''), '\\D', '', 'g')\nfrom public.call_users u\n", ''],
  ['an Inactive staff is not marked', "case when r.status = 'Inactive' then ' (Inactive)' else '' end as role", "'' as role"],
  ['customers are not told apart (no REF in the group)', s => {
    const t = once(s, "coalesce(h.ref, ''),\ncount(*)::text", "coalesce(min(h.ref), ''),\ncount(*)::text"); if (t === null) return null;
    return once(t, 'group by h.src, h.officer, h.who, h.role, h.zone, h.ref\norder by sum(h.secs) desc, h.src, h.officer, h.who, h.ref\nlimit 100', 'group by h.src, h.officer, h.who, h.role, h.zone\norder by sum(h.secs) desc, h.src, h.officer, h.who\nlimit 100');
  }],
  ['officers are not told apart', s => {
    const t = once(s, "h.src, h.officer, h.who, coalesce(h.role, ''), ", "h.src, min(h.officer), h.who, coalesce(h.role, ''), "); if (t === null) return null;
    return once(t, 'group by h.src, h.officer, h.who, h.role, h.zone, h.ref\norder by sum(h.secs) desc, h.src, h.officer, h.who, h.ref\nlimit 100', 'group by h.src, h.who, h.role, h.zone, h.ref\norder by sum(h.secs) desc, h.src, h.who, h.ref\nlimit 100');
  }],
  ['a call to a number two staff hold is counted twice in the staff-number row', "from c\nwhere exists (select 1 from s where s.num = c.phone and length(s.num) >= 7)", "from h c"],
  ['the list is the least talk first', 'order by sum(h.secs) desc, h.src, h.officer, h.who, h.ref\nlimit 100', 'order by sum(h.secs) asc, h.src, h.officer, h.who, h.ref\nlimit 100'],
  ['no limit on the list', 'order by sum(h.secs) desc, h.src, h.officer, h.who, h.ref\nlimit 100', 'order by sum(h.secs) desc, h.src, h.officer, h.who, h.ref'],
  ['the limit is 99', 'order by sum(h.secs) desc, h.src, h.officer, h.who, h.ref\nlimit 100', 'order by sum(h.secs) desc, h.src, h.officer, h.who, h.ref\nlimit 99'],
  ['the totals row counts only the calls to staff', "from c\nunion all\nselect 1,", "from c where exists (select 1 from s where s.num = c.phone and length(s.num) >= 7)\nunion all\nselect 1,"],
  ['no duration is read as 1', "coalesce(l.duration, 0) as secs", "coalesce(l.duration, 1) as secs"],
  ['a phone number is printed in place of the staff ID', "select c.officer, s.src, s.who, s.role, s.zone, c.ref, c.secs, c.call_date\nfrom c join s", "select c.officer, s.src, s.num as who, s.role, s.zone, c.ref, c.secs, c.call_date\nfrom c join s"],
];
const mutate = (name, a, b) => { try { return typeof a === 'function' ? a(FILE) : once(FILE, a, b); } catch { return null; } };

const t0 = Date.now(); const fails = [];
try { psqlTo('drop database if exists ' + DB, admin); } catch {}
psqlTo('create database ' + DB + " template template0 encoding 'UTF8'", admin);
psqlTo(fs.readFileSync(ROOT + '/db/schema.sql', 'utf8'), DB);
psqlTo(fs.readFileSync(ROOT + '/db/migrations/2026-08-09-team-contacts.sql', 'utf8'), DB);
answer(fails); limit(fails); asFile(fails);
console.log(fails.length ? 'FAIL on the file as it is:\n  ' + fails.join('\n  ') : 'the file does what it says: the answer, the limit, the file as a file.');
let bad = fails.length ? 1 : 0;

if (!process.env.NOBREAKS && !fails.length) {
  const broken = [];
  for (const [name, a, b] of BREAKS) {
    const mutated = mutate(name, a, b);
    if (mutated === null || mutated === FILE) { broken.push([name, 'BAD BREAK: its text is not in the file exactly once']); bad = 1; continue; }
    const f = [];
    // a break that does not even run is no break: an SQL error is not "caught"
    try { psqlTo(book(CALLS), DB); output(mutated); } catch (e) { broken.push([name, 'NOT A BREAK: it does not run (' + errLine(e) + ')']); bad = 1; continue; }
    answer(f, mutated); limit(f, mutated);
    broken.push([name, f.length ? 'caught' : 'NOT CAUGHT']); if (!f.length) bad = 1;
  }
  for (const [name, res] of broken) console.log('  break: ' + name.padEnd(80) + ' ' + res);
  console.log(`${broken.filter(b => b[1] === 'caught').length} of ${broken.length} deliberate breaks caught`);
}
try { psqlTo('drop database if exists ' + DB, admin); } catch {}
console.log('took ' + Math.round((Date.now() - t0) / 1000) + ' s');
process.exit(bad);
