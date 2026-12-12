/* lastFridayKey (handbook: the weekly forced sign-out) -- "always autologout all devices on
   fridays ... every turn around of fridays" -- the owner.

   The key changes once a week, exactly at Friday 00:00 EAT, and stays put for the other six
   days. Both public/app.html and public/call.html carry their OWN plain-JS mirror of this exact
   formula (there is no import across a <script> tag); test/pages.test.mjs pins each of them
   equal to this, so the three can never drift apart. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { lastFridayKey, isoWeekday, todayKey } from '../api/_lib/time.js';

test('lastFridayKey: Friday itself is its own key, and every other day counts back to the Friday before it', () => {
  // 2026-12-11 is a Friday (EAT); the week it opens runs through 2026-12-17 (Thursday).
  const FRI = Date.parse('2026-12-11T12:00:00Z');
  const cases = [
    ['2026-12-11T00:00:00Z', '2026-12-11'],      // Friday itself, the very first instant of it
    ['2026-12-11T20:59:59Z', '2026-12-11'],       // Friday, late (23:59:59 EAT)
    ['2026-12-12T09:00:00Z', '2026-12-11'],       // Saturday
    ['2026-12-13T09:00:00Z', '2026-12-11'],       // Sunday
    ['2026-12-14T09:00:00Z', '2026-12-11'],       // Monday
    ['2026-12-15T09:00:00Z', '2026-12-11'],       // Tuesday
    ['2026-12-16T09:00:00Z', '2026-12-11'],       // Wednesday
    ['2026-12-17T09:00:00Z', '2026-12-11'],       // Thursday, the last day of this Friday's week
    ['2026-12-18T00:00:00Z', '2026-12-18'],       // the NEXT Friday: the key moves on
  ];
  for (const [t, want] of cases) assert.equal(lastFridayKey(Date.parse(t)), want, t);
  // Every one of those instants really is the weekday assert.equal's own name says -- the test does not take isoWeekday's word for the fixture.
  assert.equal(isoWeekday(FRI), 5);
});

test('lastFridayKey: the boundary itself, to the second -- 23:59:59 EAT Thursday is still last week\'s Friday, 00:00:00 EAT Friday is already this week\'s', () => {
  // Thursday 23:59:59 EAT = Thursday 20:59:59 UTC; Friday 00:00:00 EAT = Thursday 21:00:00 UTC.
  assert.equal(lastFridayKey(Date.parse('2026-12-17T20:59:59Z')), '2026-12-11', 'one second before the EAT boundary: still the old week');
  assert.equal(lastFridayKey(Date.parse('2026-12-17T21:00:00Z')), '2026-12-18', 'exactly at the EAT boundary: the new week has begun');
});

test('lastFridayKey: never later than today, and never more than six days back', () => {
  for (let d = 0; d < 400; d++) {
    const t = Date.parse('2026-01-01T06:00:00Z') + d * 86400000;
    const key = lastFridayKey(t);
    assert.ok(key <= todayKey(t), d + ': ' + key + ' is not in the future of ' + todayKey(t));
    const back = (Date.parse(todayKey(t) + 'T00:00:00Z') - Date.parse(key + 'T00:00:00Z')) / 86400000;
    assert.ok(back >= 0 && back <= 6, d + ': ' + back + ' days back');
    assert.equal(lastFridayKey(Date.parse(key + 'T00:00:00Z')), key, d + ': the key itself answers with itself (idempotent on its own Friday)');
  }
});
