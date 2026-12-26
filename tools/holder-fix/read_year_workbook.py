#!/usr/bin/env python3
"""THE OWNER'S WORKBOOK OF THE YEAR BY LEADER -> runs.json, the list tools/holder-fix/build_blocks.py takes. Handbook Part 328.

  "crosscheck with these right lists - so that we may update the manager and gmo monthly appearance names" -- the owner, 26 Dec 2026

    python3 -I tools/holder-fix/read_year_workbook.py <workbook.xlsx> <runs.json> [<readings.json>] [--role gmo]
    (all three files OUTSIDE the repository: they carry leaders' names)

THE LAYOUT IT READS is the one of the GMOs' workbook of 26 Dec 2026, and no other: a sheet for each month, named by the month (JAN, FEB,
... JULY ... DEC: the first three letters decide), and in columns D to H of each sheet a block for each leader: THE LEADER'S NAME on a
row of its own with the leader's figures, then a row for each team the leader held that month, then an empty row. Rows that are not a
leader or a team are passed over: the company's title lines, a heading row (its second cell is a word and not a figure), a GRAND TOTAL
row, and a block with no team under it (a sheet's own title). A block headed NO GMO, NONE or UNASSIGNED names nobody for its teams.
A workbook laid out otherwise (the managers' workbook of the same day is: a table for each month with a row for each team and no
leader's name anywhere) is not read by this file: write its reader beside this one and give build_blocks.py the same runs.json.

WHAT IT WRITES: a list of [role, team, name, first month, last month, hold], one line for each run of months in which one name led one
team, the team and the name in capitals with single blanks, as build_blocks.py asks. A team the workbook writes in small and in
capital letters is one team. A team that a sheet names twice in one month stops the reader: it does not choose.

readings.json (optional) says how two spellings are read:
    {"same": [["NAME AS WRITTEN", "NAME TO USE", first month, last month], ...],
     "hold": [["NAME AS WRITTEN", first month, last month], ...]}
  same: in those months the first name is the second name's person and is written as the second name (a surname the list wrote once
        for somebody it calls by a first name everywhere else);
  hold: in those months the name is read as the person the SYSTEM already names there under another spelling: the blocks then change
        nothing in those team-months and their answer says so (hold = 1 in runs.json).
A reading that fits no cell of the workbook stops the reader: a reading written for another list is never passed over in silence.

WHAT IT CANNOT KNOW, and says: a leader's row is told from a team's row by its PLACE alone (the first row after an empty one). Were an
empty row missing between two blocks, the second leader's name would be read as a team of the first. So the reader counts the leader
rows that are not in bold letters and the blocks that hold a team row in bold, by sheet and by the leader's place down the sheet (the
first leader is 1): look at each in the workbook. (The workbook of 26 Dec has no leader row out of bold and ten blocks with a team in
bold: all ten are teams.) And the COUNT block of
build_blocks.py lists, under NOT ON TEAMS AND STAFF, every team of the list's last month that the system does not have: a name read
as a team shows there before anything is changed.

IT HOLDS NO NAME and prints none, only counts. It refuses to read or write inside the repository. Needs openpyxl.
A workbook the owner sends is untrusted data: keep it in a folder of its own, away from any script, and run this with -I as above.
"""
import sys, json, os
argv, role = sys.argv[1:], 'gmo'
if '--role' in argv:
    i = argv.index('--role')
    if i + 1 >= len(argv): raise SystemExit(__doc__)
    role = argv[i + 1]; del argv[i:i + 2]
if len(argv) not in (2, 3) or role not in ('gmo', 'manager') or any(a.startswith('--') for a in argv): raise SystemExit(__doc__)
book, out = argv[0], argv[1]
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
for p in argv:
    assert not (os.path.abspath(p) + os.sep).startswith(root + os.sep), 'the workbook, the list and the readings carry leaders\' names: keep them outside the repository'
readings = json.load(open(argv[2], encoding='utf-8')) if len(argv) == 3 else {}
assert isinstance(readings, dict) and not set(readings) - {'same', 'hold'}, 'readings.json holds "same" and "hold" and nothing else'
import openpyxl

MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
NOBODY = ('NO GMO', 'NO MANAGER', 'NONE', 'UNASSIGNED', 'N/A')
def clean(v): return ' '.join(str(v).upper().split())

wb = openpyxl.load_workbook(book, data_only=True)
sheets = {}
for ws in wb.worksheets:
    key = clean(ws.title)[:3]
    if key in MONTHS:
        assert key not in sheets, 'two sheets for one month: ' + key
        sheets[key] = ws
missing = [m for m in MONTHS if m not in sheets]
assert not missing, 'no sheet for: ' + ', '.join(missing)

at, plain_leader, bold_team = {}, [], []                  # at: (team, month) -> the name as the workbook writes it
for m, key in enumerate(MONTHS, 1):
    cur, blocks = None, []
    for row in sheets[key].iter_rows(min_col=4, max_col=8):
        v = row[0].value
        v = v.strip() if isinstance(v, str) else v
        if v in (None, ''): cur = None; continue
        up = clean(v)
        if 'HOPE MICROCREDIT' in up or 'MONITORING' in up: continue
        if isinstance(row[1].value, str): cur = None; continue          # a heading row: a word where a figure stands
        if up.startswith('GRAND TOTAL'): cur = None; continue
        bold = bool(row[0].font and row[0].font.b)
        if cur is None: cur = {'name': up, 'teams': [], 'bold': bold, 'bold_teams': 0}; blocks.append(cur)
        else: cur['teams'].append(up); cur['bold_teams'] += int(bold)
    for n, b in enumerate([b for b in blocks if b['teams']], 1):       # a block with no team under it is a title, and names nobody
        if not b['bold']: plain_leader.append('%s %d' % (key, n))
        if b['bold_teams']: bold_team.append('%s %d' % (key, n))
        for team in b['teams']:
            assert (team, m) not in at, 'a team named twice in one month: %s, month %d' % (team, m)
            at[(team, m)] = '' if b['name'] in NOBODY else b['name']
assert at, 'no leader and no team was found: this is not the layout this file reads'

used, held = set(), set()
for i, r in enumerate(readings.get('same', [])):
    a, b, m1, m2 = clean(r[0]), clean(r[1]), int(r[2]), int(r[3])
    for (team, m), name in list(at.items()):
        if name == a and m1 <= m <= m2: at[(team, m)] = b; used.add(('same', i))
for i, r in enumerate(readings.get('hold', [])):
    a, m1, m2 = clean(r[0]), int(r[1]), int(r[2])
    for (team, m), name in at.items():
        if name == a and m1 <= m <= m2: held.add((team, m)); used.add(('hold', i))
unused = ['%s %d' % (k, i + 1) for k in ('same', 'hold') for i in range(len(readings.get(k, []))) if (k, i) not in used]
assert not unused, 'a reading that fits no cell of this workbook: ' + ', '.join(unused)

runs = []
for team in sorted(set(t for t, _ in at)):
    run = None
    for m in range(1, 13):
        if (team, m) not in at: continue                  # a month the workbook does not name the team in: the run ends by the test below
        name, hold = at[(team, m)], int((team, m) in held)
        if run and run[2] == name and run[5] == hold and run[4] == m - 1: run[4] = m
        else: run = [role, team, name, m, m, hold]; runs.append(run)

os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
json.dump(runs, open(out, 'w', encoding='utf-8'))
count = lambda rows: sum(r[4] - r[3] + 1 for r in rows)
print('%d runs, %d team-months, %d teams, %d names, %d team-months with nobody, %d held' % (
    len(runs), count(runs), len(set(r[1] for r in runs)), len(set(r[2] for r in runs if r[2])), count([r for r in runs if not r[2]]), count([r for r in runs if r[5]])))
print('teams by month: ' + ' '.join('%s %d' % (MONTHS[m - 1], sum(1 for (t, mm) in at if mm == m)) for m in range(1, 13)))
print('leader rows not in bold: %d%s' % (len(plain_leader), ' (sheet and leader: ' + ', '.join(plain_leader) + ')' if plain_leader else ''))
print('blocks with a team row in bold: %d%s' % (len(bold_team), ' (sheet and leader: ' + ', '.join(bold_team) + ')' if bold_team else ''))
