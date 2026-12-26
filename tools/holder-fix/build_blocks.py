#!/usr/bin/env python3
"""A LIST OF WHO LED EACH TEAM, MONTH BY MONTH -> six blocks the owner runs to bring the leaders' history (team_holders) in line with it.
Handbook Part 328.

  "crosscheck with these right lists - so that we may update the manager and gmo monthly appearance names" ... "is best of rekodi
   automatic (since all months sales% collection% and recovery% are in the system) - since i wont have time to manual findout performer
   reports - and i think that should furtherly determine the best leaders in the annual report" -- the owner, 26 Dec 2026

WHY IT MATTERS. A finished month of the Annual report, and of Best of's month and year, belongs to whoever team_holders says held the team
on the month's LAST day (api/_lib/holders.js, holderAt: the earliest stretch that covers the day). So a wrong name there is a wrong leader
on both boards, and a right one puts them right with no other step. The history of January to October 2026 was loaded once from the
monthly workbooks (handbook Part 34), first names only, and its March sheet had the names shifted against the teams.

    python3 -I tools/holder-fix/build_blocks.py <runs.json> <a folder OUTSIDE the repository>

runs.json is a list of [role, team, name, first month, last month, hold]: one line for each run of months that one person held one team
in 2026 (tools/holder-fix/read_year_workbook.py writes it from the owner's workbook of the year by GMO). role is the Teams & Staff column (gmo or manager). name is as the owner's list writes it, upper case, '' where the list names
nobody. hold is 1 where the list's spelling is read as the same person the history already names (nothing is changed there, and the
answer says so) and 0 everywhere else. THE BLOCKS CARRY LEADERS' NAMES: they are pasted in the chat and never committed, runs.json is
never committed, and this builder refuses to write inside the repository. It holds no name itself.

THE SIX BLOCKS, each under 10,000 characters, flush-left, with its END line, each safe if a paste is cut at any statement:
  1 LIST      the list into a private table (schema hfix, which the API's roles cannot reach). It answers WHOLE only when every line
              arrived unchanged (a fingerprint of the lines).
  2 PLAN      works out what would change, into helper tables of its own. Changes nothing in the history.
  3 COUNT     read-only: the verdict, the totals, how each name will be written, then every change with its teams and months.
  4 APPLY     the only block that changes team_holders. It refuses unless the list is whole, the plan is this list's, the old record
              was loaded, and every history row the plan read still stands exactly. It copies every row it replaces first.
  5 UNDO      puts the last applied run back exactly, and refuses if the history has moved since.
  6 CLEAN-UP  drops the helper schema. The undo is not possible after it.

THE RULES (a chat that changes one changes the kept check, tools/db-checks/holder-fix.mjs, in the same commit):
  * ONLY the months 1 to LAST of YEAR are written, and only the roles the list names. Never another year, never the running month.
  * THE RUNNING MONTH (12) IS NEVER WRITTEN. It follows the access codes (handbook Parts 34 and 121). The list's lines for it are used
    as EVIDENCE of who a short name is today, and where they differ from Teams & Staff the COUNT block prints the difference.
  * A month is CHANGED only when the list and the history name different people at the month's end. Same person = every word of the
    name to write is in the history's name, or a one-word name of four letters or more is one of its words with one letter added or
    dropped (two spellings of one name). Where the history holds the same person under a shorter spelling, the month is only written
    in full (the next rule).
  * A SHORT NAME IS WRITTEN IN FULL, as Teams & Staff writes it today, only where it is proven: on the teams the list gives the name in
    the running month, exactly ONE name of the sheet fits it, and no other name of the list points at that same sheet name. A short name
    that fits more than one person of the sheet today is written in full only as far back as its months run unbroken to the running
    month; earlier months keep the list's own spelling.
  * A team-month the list does not name is touched only to write, in full, a name that is exactly one of the list's proven short names.
  * Whatever a replaced row held OUTSIDE the months that change stays as it was: the earlier years, the months that do not change, and
    the app's own open stretch from the running month on.
  * The team is written as Teams & Staff spells it (else as the app's own rows do, else as the history does, else as the list does).
    Teams are matched by their letters and digits only, as api/_lib/holders.js does (teamKey).

BUILT FOR 2026 WITH DECEMBER RUNNING. YEAR, LAST and the running month (LAST + 1) are fixed below. A list brought after the running
month has ended needs them moved on, and a running month in the next year is not built: read handbook Part 328, section 8, first.

BEFORE A BLOCK GOES TO THE OWNER: tools/paste-checks/lint.mjs and tools/paste-checks/typed-paste.mjs on every file, and
tools/db-checks/holder-fix.mjs (the engine on a scratch PostgreSQL, with made-up names).
"""
import sys, json, hashlib, os
if len(sys.argv) != 3: raise SystemExit(__doc__)
runs_path, out = sys.argv[1], sys.argv[2]
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
assert not (os.path.abspath(out) + os.sep).startswith(root + os.sep), 'the blocks carry leaders\' names: write them outside the repository'
runs = json.load(open(runs_path, encoding='utf-8'))
YEAR = 2026
LAST = 11                 # the last finished month the list is written for

def TK(x):  return "regexp_replace(upper(coalesce(%s, '')), '[^A-Z0-9]+', '', 'g')" % x
def NRM(x): return "btrim(regexp_replace(upper(translate(coalesce(%s, ''), chr(39) || chr(96), '')), '[^A-Z0-9]+', ' ', 'g'))" % x
def CLN(x): return "btrim(regexp_replace(coalesce(%s, ''), '\\s+', ' ', 'g'))" % x
def NEAR(a, b): return "(position(' ' in %(a)s) = 0 and length(%(a)s) > 3 and exists (select 1 from unnest(string_to_array(%(b)s, ' ')) w, generate_series(1, 40) i where overlay(w placing '' from i for 1) = %(a)s or overlay(%(a)s placing '' from i for 1) = w))" % {'a': a, 'b': b}
def SAME(a, b): return "(string_to_array(%s, ' ') <@ string_to_array(%s, ' ') or %s)" % (a, b, NEAR(a, b))
MONTH_END = "(make_date(%d, m, 1) + interval '1 month' - interval '1 day')::date" % YEAR
HEAD = ["set local lock_timeout = '5s';", "set local statement_timeout = '60s';", "set local jit = off;"]
NOBODY = "'^(NO |NONE$|N A$|UNASSIGNED$)'"
TABLES = ['hfix.sheet', 'hfix.december', 'hfix.names', 'hfix.months', 'hfix.goes', 'hfix.comes']

def q(s): return "'" + str(s).replace("'", "''") + "'"
for r in runs:
    for v in (r[1], r[2]):
        if "'" in v or any(ord(c) < 32 or ord(c) > 126 for c in v) or v != ' '.join(v.split()) or v != v.upper(): raise SystemExit('a name the blocks cannot carry: ' + repr(v))
    if not (1 <= r[3] <= r[4] <= 12): raise SystemExit('months out of range: ' + repr(r))

# ---------------------------------------------------------------- 1. the list
rows = sorted(runs, key=lambda r: (r[0], r[1], r[3]))
fp_src = '|'.join('~'.join([r[0], r[1], r[2], str(r[3]), str(r[4]), str(int(bool(r[5])))]) for r in rows)
FP = hashlib.md5(fp_src.encode()).hexdigest()
FP_SQL = "md5(string_agg(concat_ws('~', role, team, name, m1::text, m2::text, hold::text), '|' order by role collate \"C\", team collate \"C\", m1))"
lst = list(HEAD)
lst += ["create schema if not exists hfix;",
        "revoke all on schema hfix from anon, authenticated;",
        "drop table if exists hfix.list;",
        "create table hfix.list (role text not null, team text not null, name text not null, m1 int not null, m2 int not null, hold int not null default 0, tk text generated always as (%s) stored, xn text generated always as (%s) stored);" % (TK('team'), NRM('name'))]
lst += ["insert into hfix.list (role, team, name, m1, m2, hold) values"]
for i, r in enumerate(rows):
    lst.append("(%s,%s,%s,%d,%d,%d)%s" % (q(r[0]), q(r[1]), q(r[2]), r[3], r[4], int(bool(r[5])), ';' if i == len(rows) - 1 else ','))
lst += ["select case when count(*) = %d and %s = '%s' then 'THE LIST IS WHOLE: %d lines. Now run the PLAN block' else 'THE LIST IS NOT WHOLE: paste this block again, all of it' end as result from hfix.list;" % (len(rows), FP_SQL, FP, len(rows)),
        "-- END OF HOLDERS-LIST"]

# ---------------------------------------------------------------- 2. the plan (writes its own helper tables only; the history is not touched)
LIST_OK = "(select count(*) = %d and %s = '%s' from hfix.list)" % (len(rows), FP_SQL, FP)
SEEDED = "exists (select 1 from settings where key = 'ANNUAL_HOLDERS_LOADED' and coalesce(value, '') <> '')"
CLASH = "exists (select 1 from hfix.comes n join team_holders h on h.team = n.team and h.role = n.role and h.from_date = n.from_date where not exists (select 1 from hfix.goes o where o.team = h.team and o.role = h.role and o.from_date = h.from_date))"
TWICE = "exists (select 1 from hfix.comes group by team, role, from_date having count(*) > 1)"
pln = list(HEAD)
pln += [
 "create table if not exists hfix.state (k text primary key, v text, at timestamptz not null default now());",
 "delete from hfix.state where k = 'planned';",
 "drop table if exists %s;" % ', '.join(TABLES),
 # --- Teams and Staff today, and December of the list beside it. It is the evidence for a full name, and December is never written.
 "create table hfix.sheet as select distinct x.role, %s as tk, %s as f, %s as fn from teams t cross join lateral (values ('gmo', t.gmo), ('manager', t.manager)) x(role, v);" % (TK('t.team'), CLN('x.v'), NRM('x.v')),
 "create table hfix.december as",
 "with p as (select l.role, l.xn, s.fn, %s as fits from (select distinct role, xn from hfix.list where m2 = 12 and xn <> '') l join (select distinct role, fn from hfix.sheet where fn <> '' and fn !~ %s) s on s.role = l.role)," % (SAME('l.xn', 's.fn'), NOBODY),
 "j as (select l.role, l.tk, l.team as team_list, l.name as x, l.xn, s.f, coalesce(s.fn, '') as fn, s.tk is not null as on_sheet from hfix.list l left join hfix.sheet s on s.role = l.role and s.tk = l.tk where l.m2 = 12)",
 "select j.*, case when j.xn = '' then j.fn = '' or j.fn ~ %s else coalesce((select p.fits from p where p.role = j.role and p.xn = j.xn and p.fn = j.fn), false) end as fits, (select count(*) from p where p.role = j.role and p.xn = j.xn and p.fits) as wide from j;" % NOBODY,
 # --- the names: a list name is written as today's full name only where its December teams prove who it is; a first name that fits two people of today only as far back as it can be followed
 "create table hfix.names as",
 "with c as (select distinct role, xn, f, fn, fits, wide from hfix.december where xn <> '' and fn <> '' and fn !~ %s)," % NOBODY,
 "u as (select role, xn, count(distinct fn) filter (where fits) as n, min(f) filter (where fits) as f, min(fn) filter (where fits) as fn, max(wide) as wide from c group by role, xn),",
 "v as (select u.*, exists (select 1 from u o where o.role = u.role and o.n = 1 and o.fn = u.fn and o.xn <> u.xn) as twice from u)",
 "select l.role, l.xn, case when v.n = 1 and not v.twice then v.f end as full_name, case when v.n = 1 and not v.twice then v.fn end as fn, coalesce(v.n, -1) as n, coalesce(v.twice, false) as twice, case when v.wide > 1 then coalesce((select max(m) + 1 from generate_series(1, %d) m where not exists (select 1 from hfix.list r where r.role = l.role and r.xn = l.xn and r.m1 <= m and r.m2 > m)), 1) else 1 end as m_from from (select distinct role, xn from hfix.december where xn <> '') l left join v on v.role = l.role and v.xn = l.xn;" % LAST,
 # --- the months
 "create table hfix.months as",
 "with mm as (select m, make_date(%d, m, 1) as ms, %s as me from generate_series(1, %d) m)," % (YEAR, MONTH_END, LAST),
 "h as (select role, %s as tk, %s as name, %s as hn, from_date, to_date, source from team_holders where role in (select role from hfix.list))," % (TK('team'), CLN('name'), NRM('name')),
 "tks as (select role, tk from hfix.list union select role, tk from h),",
 "want as (select t.role, t.tk, mm.m, mm.ms, mm.me, l.name as x, l.xn, l.team as team_list, coalesce(l.hold, 0) as hold, l.tk is not null as named from tks t cross join mm left join hfix.list l on l.role = t.role and l.tk = t.tk and mm.m between l.m1 and l.m2),",
 "cur as (select w.*, hh.name as h, coalesce(hh.hn, '') as hn, hh.tk is not null as has from want w left join lateral (select h.tk, h.name, h.hn from h where h.role = w.role and h.tk = w.tk and h.from_date <= w.me and h.to_date >= w.me order by h.from_date, h.source limit 1) hh on true),",
 "al as (select role, xn, full_name, fn, m_from from hfix.names where full_name is not null),",
 "d as (select c.*, case when not c.named then b.full_name when c.xn = '' then '' else coalesce(a.full_name, c.x) end as becomes, case when not c.named then b.fn when c.xn = '' then '' else coalesce(a.fn, c.xn) end as dn from cur c left join al a on c.named and a.role = c.role and a.xn = c.xn and c.m >= a.m_from left join al b on not c.named and c.has and b.role = c.role and b.xn = c.hn and c.m >= b.m_from)",
 "select d.role, d.tk, d.m, d.ms, d.me, d.named, d.x as list_name, d.team_list, d.has, d.h as was, d.becomes, case when d.named and d.hold = 1 then 'HELD' when d.named and d.xn = '' then case when d.has and d.hn = '' then 'KEEP' else 'CHANGE' end when d.named then case when d.has and d.hn <> '' and %s then 'KEEP' when d.has and d.hn <> '' and (d.hn = d.xn or string_to_array(d.hn, ' ') <@ string_to_array(d.dn, ' ')) then 'RENAME' else 'CHANGE' end when d.becomes is not null and d.dn <> d.hn then 'RENAME' else 'KEEP' end as kind from d;" % SAME('d.dn', 'd.hn'),
 # --- the rows that go, and the rows that stand in their place
 "create table hfix.goes as select h.* from team_holders h where exists (select 1 from hfix.months c where c.kind in ('CHANGE', 'RENAME') and c.role = h.role and c.tk = %s and h.from_date <= c.me and h.to_date >= c.ms);" % TK('h.team'),
 "create table hfix.comes as",
 "with ch as (select role, tk, m, ms, me, becomes from hfix.months where kind in ('CHANGE', 'RENAME')),",
 "seg as (select 0 as k, date '0001-01-01' as s, date '%d-12-31' as e union all select m, make_date(%d, m, 1), %s from generate_series(1, %d) m union all select %d, date '%d-%02d-01', date '9999-12-31')," % (YEAR - 1, YEAR, MONTH_END, LAST, LAST + 1, YEAR, LAST + 1),
 "o as (select o.team, o.role, o.name, o.source, o.from_date as f0, o.to_date as t0, %s as tk from hfix.goes o)," % TK('o.team'),
 "kept as (select o.*, g.k, g.s, g.e from o join seg g on o.f0 <= g.e and o.t0 >= g.s where not exists (select 1 from ch where ch.role = o.role and ch.tk = o.tk and ch.m = g.k)),",
 "isl as (select kept.*, k - row_number() over (partition by team, role, f0 order by k) as grp from kept),",
 "piece as (select team, role, name, source, greatest(f0, min(s)) as from_date, least(t0, max(e)) as to_date from isl group by team, role, name, source, f0, t0, grp),",
 "r0 as (select ch.*, m - row_number() over (partition by role, tk, becomes order by m) as grp from ch),",
 "runs as (select role, tk, becomes as name, min(ms) as from_date, max(me) as to_date from r0 group by role, tk, becomes, grp),",
 "z as (select 1 as pr, x.role, %s as tk, upper(btrim(t.team)) as team from teams t cross join (select distinct role from ch) x union all select 2, role, tk, team from o where source = 'app' union all select 3, role, tk, team from o union all select 4, role, tk, team_list from hfix.months where team_list is not null)," % TK('t.team'),
 "shown as (select distinct on (role, tk) role, tk, team from z order by role, tk, pr, team)",
 "select team, role, name, from_date, to_date, source from piece union all select s.team, r.role, r.name, r.from_date, r.to_date, 'list' from runs r join shown s on s.role = r.role and s.tk = r.tk;",
 "insert into hfix.state (k, v) select 'planned', '%s' where %s and %s and not %s and not %s;" % (FP, LIST_OK, SEEDED, TWICE, CLASH),
 "select case when exists (select 1 from hfix.state where k = 'planned') then 'THE PLAN IS MADE and nothing is changed yet. Now run the COUNT block to read it' else 'NO PLAN COULD BE MADE: run the COUNT block, its first lines say why' end as result;",
 "-- END OF HOLDERS-PLAN",
]

# ---------------------------------------------------------------- 3. the count (reads only)
# The verdict and the totals come first and the long part (the changes, the teams of one change on one line) last, so a result cut short still says what matters.
MON = "to_char(make_date(%d, c.m, 1), 'MON')" % YEAR
SHOWN = "coalesce((select min(upper(btrim(t.team))) from teams t where %s = c.tk), c.team_list, c.tk)" % TK('t.team')
WAS = "case when not c.has then 'nothing on file' when coalesce(c.was, '') = '' then 'nobody' else c.was end"
cnt = list(HEAD)
cnt += [
 "select 1 as n, 'THE LIST' as what, case when %s then 'whole' else 'NOT WHOLE: run the LIST block again, then the PLAN block' end as team, null::text as months, null::text as was, null::text as becomes, null::text as note" % LIST_OK,
 "union all select 2, 'OLD HISTORY', case when %s then 'loaded' else 'NOT LOADED: open the Annual Rep tab once as the admin, then run the PLAN block again' end, null, null, null, (select count(*)::text from team_holders where role in (select role from hfix.list)) || ' rows on file for these roles'" % SEEDED,
 "union all select 3, 'NEXT', case when not exists (select 1 from hfix.state where k = 'planned') then 'NOTHING CAN BE APPLIED: the lines beside this one say why, or run the PLAN block first' when not exists (select 1 from hfix.comes) and not exists (select 1 from hfix.goes) then 'NOTHING TO CHANGE: the history already reads as the list' else 'NOTHING IS CHANGED YET. If the lines below are right, run the APPLY block' end, null, null, null, (select count(*) from hfix.goes) || ' rows of the history would be replaced by ' || (select count(*) from hfix.comes)",
 "union all select 4, 'CLASH', 'tell the chat', null, null, null, 'two rows of the history would cover the same days: nothing can be applied' where %s or %s" % (TWICE, CLASH),
 "union all select 5, 'TOTAL', upper(c.role), null, null, null, count(*) filter (where c.named) || ' team-months on the list: ' || count(*) filter (where c.named and c.kind = 'KEEP') || ' already right, ' || count(*) filter (where c.kind = 'CHANGE') || ' to change, ' || count(*) filter (where c.named and c.kind = 'RENAME') || ' the same person to write in full, ' || count(*) filter (where c.kind = 'HELD') || ' held back. Off the list: ' || count(*) filter (where not c.named and c.kind = 'RENAME') || ' more to write in full' from hfix.months c group by c.role",
 "union all select 10, 'NAME', upper(a.role), case when a.full_name is not null and a.fn <> a.xn and a.m_from > 1 then 'from ' || to_char(make_date(%d, a.m_from, 1), 'MON') end, a.xn, coalesce(a.full_name, a.xn), case when a.full_name is not null and a.fn = a.xn then 'the same on Teams and Staff' when a.full_name is not null and a.m_from > 1 then 'written in full from that month on: this first name fits more than one person on Teams and Staff today, so any earlier month stays as the list writes it' when a.full_name is not null then 'written in full: the same teams in December' when a.n < 0 then 'written as the list writes it: its December teams name nobody on Teams and Staff today' when a.n = 0 then 'written as the list writes it: Teams and Staff names somebody else on its December teams today' when a.n > 1 then 'written as the list writes it: more than one name on Teams and Staff could be this person' else 'written as the list writes it: two names of the list point at the same person' end from hfix.names a" % YEAR,
 "union all select 20, 'IN FULL', upper(c.role), null, c.was, c.becomes, count(*) || ' team-months' from hfix.months c where c.kind = 'RENAME' group by c.role, c.was, c.becomes",
 "union all select 30, 'HELD BACK', string_agg(g.team, ', ' order by g.team), g.months, g.was, g.list_name, 'not changed: the list writes the BECOMES name here and the system the WAS name, and they may be one person' from (select c.role, %s as team, string_agg(%s, ' ' order by c.m) as months, %s as was, c.list_name from hfix.months c where c.kind = 'HELD' group by c.role, c.tk, c.team_list, 4, c.list_name) g group by g.role, g.months, g.was, g.list_name" % (SHOWN, MON, WAS),
 "union all select 50, 'DECEMBER', string_agg(g.team_list, ', ' order by g.team_list), 'DEC', g.was, null, 'not written. The list says ' || g.says || '; Teams and Staff today says the WAS name. December follows Teams and Staff: change the access code or the team there if the list is right' from (select c.role, c.team_list, string_agg(distinct case when c.fn = '' then 'nobody' else c.f end, ' / ') as was, case when c.xn = '' then 'nobody' else c.x end as says from hfix.december c where c.on_sheet group by c.role, c.team_list, c.x, c.xn having not bool_or(c.fits)) g group by g.role, g.was, g.says",
 "union all select 60, 'NOT ON TEAMS AND STAFF', c.team_list, null, null, null, 'a team of the list that Teams and Staff does not have under this name' from (select distinct team_list from hfix.december where not on_sheet) c",
 "union all select 100 + min(g.m0), 'CHANGE', string_agg(g.team, ', ' order by g.team), g.months, g.was, g.becomes, count(*) || case when count(*) = 1 then ' team, ' else ' teams, ' end || upper(g.role) from (select c.role, %s as team, min(c.m) as m0, string_agg(%s, ' ' order by c.m) as months, %s as was, case when c.becomes = '' then 'nobody' else c.becomes end as becomes from hfix.months c where c.kind = 'CHANGE' group by c.role, c.tk, c.team_list, 5, 6) g group by g.role, g.months, g.was, g.becomes" % (SHOWN, MON, WAS),
 "order by 1, 6, 5, 3;",
 "-- END OF HOLDERS-COUNT",
]

# ---------------------------------------------------------------- 4. apply
STILL = "(select count(*) from hfix.goes o join team_holders h on h.team = o.team and h.role = o.role and h.from_date = o.from_date and h.name = o.name and h.to_date = o.to_date) = (select count(*) from hfix.goes)"
TOUCHING = "(select count(*) from team_holders h where exists (select 1 from hfix.months c where c.kind in ('CHANGE', 'RENAME') and c.role = h.role and c.tk = %s and h.from_date <= c.me and h.to_date >= c.ms)) = (select count(*) from hfix.goes)" % TK('h.team')
app = list(HEAD)
app += [
 "create table if not exists hfix.log (run int not null, part text not null, team text, role text, name text, from_date date, to_date date, source text, stamped_at timestamptz, at timestamptz not null default now());",
 "with st as (select %s and exists (select 1 from hfix.state where k = 'planned' and v = '%s') and %s and %s and %s and not %s and not %s and exists (select 1 from hfix.comes) as ok)," % (LIST_OK, FP, SEEDED, STILL, TOUCHING, TWICE, CLASH),
 "rn as (select coalesce(max(run), 0) + 1 as run from hfix.log),",
 "lg as (insert into hfix.log (run, part, team, role, name, from_date, to_date, source, stamped_at) select rn.run, 'old', o.team, o.role, o.name, o.from_date, o.to_date, o.source, o.stamped_at from hfix.goes o cross join rn where (select ok from st) union all select rn.run, 'new', n.team, n.role, n.name, n.from_date, n.to_date, n.source, null from hfix.comes n cross join rn where (select ok from st) returning 1),",
 "del as (delete from team_holders h using hfix.goes o where (select ok from st) and h.team = o.team and h.role = o.role and h.from_date = o.from_date and not exists (select 1 from hfix.comes n where n.team = o.team and n.role = o.role and n.from_date = o.from_date) returning 1),",
 "up as (insert into team_holders (team, role, name, from_date, to_date, source) select n.team, n.role, n.name, n.from_date, n.to_date, n.source from hfix.comes n where (select ok from st) on conflict (team, role, from_date) do update set name = excluded.name, to_date = excluded.to_date, source = excluded.source returning 1),",
 "mk as (insert into hfix.state (k, v) select 'applied', (select run::text from rn) where (select ok from st) on conflict (k) do update set v = excluded.v, at = now() returning 1),",
 "un as (delete from hfix.state where k in ('planned', 'undone') and (select ok from st) returning 1)",
 "select case when (select ok from st) then 'APPLIED' else 'NOTHING WAS CHANGED' end as result, case when (select ok from st) then (select count(*) from hfix.months where kind = 'CHANGE') || ' team-months changed and ' || (select count(*) from hfix.months where kind = 'RENAME') || ' written in full: ' || (select count(*) from del) || ' rows taken out, ' || (select count(*) from up) || ' written, a copy kept as run ' || (select run from rn) else 'the plan is missing or old, or the history moved since the PLAN block ran, or there is nothing to change: run the PLAN block and the COUNT block again and read their lines' end as note, (select count(*) from lg) as rows_copied, (select count(*) from mk) + (select count(*) from un) as marks;",
 "-- END OF HOLDERS-APPLY",
]

# ---------------------------------------------------------------- 5. undo (only if asked for)
und = list(HEAD)
und += [
 "with rn as (select max(run) as run from hfix.log),",
 "nw as (select l.* from hfix.log l, rn where l.run = rn.run and l.part = 'new'),",
 "od as (select l.* from hfix.log l, rn where l.run = rn.run and l.part = 'old'),",
 "st as (select exists (select 1 from hfix.state s, rn where s.k = 'applied' and s.v = rn.run::text) and not exists (select 1 from hfix.state where k = 'undone') and (select count(*) from nw join team_holders h on h.team = nw.team and h.role = nw.role and h.from_date = nw.from_date and h.name = nw.name and h.to_date = nw.to_date) = (select count(*) from nw) as ok),",
 "del as (delete from team_holders h using nw where (select ok from st) and h.team = nw.team and h.role = nw.role and h.from_date = nw.from_date and not exists (select 1 from od where od.team = nw.team and od.role = nw.role and od.from_date = nw.from_date) returning 1),",
 "up as (insert into team_holders (team, role, name, from_date, to_date, source, stamped_at) select od.team, od.role, od.name, od.from_date, od.to_date, od.source, coalesce(od.stamped_at, now()) from od where (select ok from st) on conflict (team, role, from_date) do update set name = excluded.name, to_date = excluded.to_date, source = excluded.source, stamped_at = excluded.stamped_at returning 1),",
 "mk as (insert into hfix.state (k, v) select 'undone', (select run::text from rn) where (select ok from st) on conflict (k) do update set v = excluded.v, at = now() returning 1)",
 "select case when (select ok from st) then 'UNDONE' else 'NOTHING WAS UNDONE' end as result, case when (select ok from st) then (select count(*) from del) || ' rows taken out and ' || (select count(*) from up) || ' put back as they were before run ' || (select run from rn) else 'there is no applied run to undo, or it was undone already, or the history has moved since it was applied: tell the chat' end as note, (select count(*) from mk) as marks;",
 "-- END OF HOLDERS-UNDO",
]

# ---------------------------------------------------------------- 6. clean-up (when everything reads right; the undo is no longer possible after it)
cln = ["drop schema if exists hfix cascade;",
       "select 'the helper tables of this fix are gone; the history keeps what was applied' as result;",
       "-- END OF HOLDERS-CLEAN-UP"]

os.makedirs(out, exist_ok=True)
for name, lines in (('1-list', lst), ('2-plan', pln), ('3-count', cnt), ('4-apply', app), ('5-undo', und), ('6-clean-up', cln)):
    text = '\n'.join(lines) + '\n'
    assert len(text) < 10000 and not any(l[:1] in (' ', '\t') for l in lines) and all(ord(c) < 127 for c in text) and lines[-1].startswith('-- END OF '), 'a block the owner cannot paste: ' + name
    open(os.path.join(out, 'holders-' + name + '.sql'), 'w', encoding='ascii').write(text)
    print('%-11s %6d characters, %3d lines, longest line %d' % (name, len(text), len(lines), max(len(l) for l in lines)))
print('fingerprint', FP, 'rows', len(rows))
