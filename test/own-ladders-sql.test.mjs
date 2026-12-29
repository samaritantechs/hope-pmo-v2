/* db/RUN-ME-139-own-ladders.sql -- five roles, five points ladders of their own (docs/HANDOFF.md Part 352, addendum 3).

     "all these should be their own ladder and not saying - half" -- the owner, 29 Dec 2026

   The file is pasted into the owner's SQL editor on the live book, so this test holds what must stay true of it. What it does there is checked by
   tools/db-checks/own-ladders.mjs, run by hand on a PostgreSQL made from db/schema.sql. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { typedPasteProblems } from '../tools/paste-checks/lint.mjs';

const FILE = readFileSync(new URL('../db/RUN-ME-139-own-ladders.sql', import.meta.url), 'utf8');
const CODE = FILE.split('\n').filter(l => !l.startsWith('--')).join('\n');

test('the file is safe to paste: brackets and quotes close on their own line, no dollar quoting, plain, under 10,000 characters, with its END line', () => {
  assert.deepEqual(typedPasteProblems(FILE), []);
  assert.match(FILE.trimEnd().split('\n').pop(), /^-- END OF RUN-ME-139$/);
});

test('it writes one setting and nothing else: the ladders, only once last week is locked, after keeping a copy', () => {
  assert.equal((CODE.match(/\bupdate public\./g) || []).length, 1);
  assert.match(CODE, /update public\.settings s set value = .* where s\.key = 'POINTS_LADDERS' and exists \(select 1 from public\.bonus_weeks b where b\.kind = 'points' and b\.week_start = date_trunc\('week', now\(\) at time zone 'Africa\/Nairobi'\)::date - 7\);/);
  assert.doesNotMatch(CODE, /\b(insert into public|delete from public|drop table|truncate|grant|revoke)\b/i);
  assert.match(CODE, /create table if not exists public\.settings_before_139 as select key, value from public\.settings where key = 'POINTS_LADDERS';\nalter table public\.settings_before_139 enable row level security;/);
  assert.match(FILE, /^-- UNDO, alone, in a new tab: update public\.settings s set value = b\.value from public\.settings_before_139 b where s\.key = b\.key;$/m);
});

test('the five ladders are the figures the owner pasted', () => {
  const got = {};
  for (const m of CODE.matchAll(/\('([A-Z ]+)', (\d), '([A-Z]+)', (\d+), (\d+|null)\)/g)) (got[m[1]] = got[m[1]] || []).push([m[3], Number(m[4]), m[5] === 'null' ? null : Number(m[5])]);
  const ladder = (mins, money) => ['BRONZE', 'SILVER', 'GOLD', 'TITANIUM', 'PREMIUM'].map((n, i) => [n, mins[i], i < 4 ? money[i] : null]);
  const full = [12500, 25000, 37500, 50000];
  assert.deepEqual(got, {
    'CREDIT ANALYST': ladder([325, 400, 500, 600, 700], full),
    'RECOVERY OFFICER': ladder([325, 400, 500, 600, 700], [6250, 12500, 18750, 25000]),
    'EXPECTED OFFICER': ladder([300, 400, 450, 500, 550], full),
    'BIKE OFFICER': ladder([325, 400, 500, 600, 700], full),
    'PMO COLLECTION': ladder([280, 330, 380, 420, 500], full),
  });
});
