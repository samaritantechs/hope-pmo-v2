/* THE MADE-UP BOOK THE PERFORMANCE WATCH IS HELD AGAINST (handbook Part 266): read by test/watch.test.mjs (the rules and the door) and test/watch-page.test.mjs (the page, run against the
   door's real answers). Every name is made up. NOW is the Monday 21 Dec 2026; the four finished weeks are the Mondays 23 Nov, 30 Nov, 7 Dec and 14 Dec. The hand arithmetic is in the comment
   under the helpers. A copy of the book is made for each call (book()), so a test that writes to it spoils nobody else's. */
import { fakeDb } from './fake-db.mjs';

export const NOW = Date.parse('2026-12-21T09:00:00Z');      // Monday: the last FULL week is 14-20 Dec, and the four weeks looked at begin 23 Nov, 30 Nov, 7 Dec and 14 Dec
export const W1 = '2026-11-23', W2 = '2026-11-30', W3 = '2026-12-07', W4 = '2026-12-14';
export const T = (team, o = {}) => ({ team, zone: 'DAR EAST', team_code: team.slice(0, 3) + ' 1', gmo: null, manager: null, opm: null, recovery: null, credit: null, expected: null, bike: null, ...o });
/** Every metric of a team in a week at the same percentage of target (value/basis out of 100). */
export const PERF = (team, week, pct) => ['sales', 'collection', 'recovery'].map(metric => ({ period: 'week', period_start: week, metric, scope: 'team', name: team, value: pct, basis: 100, pct: null }));
export const KW = (week, name, calls) => ({ week_start: week, name, team: 'KONGOWE', pf_calls: calls, pf_dials: calls + 2, talk_secs: calls * 60 });
export const BR = (name, team, o = {}) => ({ name, team, dials: 10, calls: 5, duration: 600, otherDuration: 0, portfolio: 8, nonPortfolio: 2, connected: 5, customers: 5, pfDials: 9, pfCalls: 5, ...o });
export const CU = (name, o = {}) => ({ user_id: 'U-' + name, name, team: 'KONGOWE', role: 'FIELD OFFICER', is_leader: false, active: true, registered_at: '2026-10-01T06:00:00.000Z', ...o });

/* THE FOUR WEEKS, BY HAND (default weights: a call 1, a percentage point of target 1 up to 150):
     KONGOWE   [50, 60, 40, 70]%   MBEZI [100, 90, 20, 30]%   TEGETA [100, missing, 100, 100]%   (the same % for sales, collection and recovery)
     MUSA MANAGER   KONGOWE alone                      150 180 120 210                      MANAGER bar 250: under in all four            -> under, average 165
     MARY MANAGER   MBEZI alone, took the role 7 Dec    -   -   60  90                      under in both weeks that are hers             -> under, average 75
     GRACE GMO      KONGOWE + MBEZI (the ratio of sums) 225 225  90 150 (+ 12 calls in W4)   GMO bar 200: under in two of four            -> some, average 175.5
     PETRO MANAGER / WANDA GMO   TEGETA alone           300  -  300 300                      well over their bars                          -> ok
     OLGA OPM       TEGETA                              300  -  300 300                      no OPM bar typed                              -> nobar
     ASHA OFFICER     calls   -  150 120 130 (W1: the calls are gone)    FIELD OFFICER bar 100: never under             -> ok, average 133.3
     BAKARI OFFICER   calls   -   20  10   0 (W4: on the register, nothing on the live board: a measured zero)          -> under
     FARAJA OFFICER   never rang: 0 in the three weeks the book holds                                                    -> under, average 0
     CHARLES OFFICER  registered 10 Dec: W2 and W3 are before him; W4 0                                                  -> few
     DINA OFFICER     switched off: calls in W2 and W3 in the book, and nowhere on the list
     HAMISI MANAGER   signs in to HOPE Calls as a leader and holds no team of the three: on the register of the call app and NOT an officer, so nowhere on the list
     MUSA MANAGER     holds a second team from 14 Dec as well: the role has been his since 5 Jan 2025, so the four weeks all stay his */
export const SETTINGS = (o = {}) => [{ key: 'WATCH_BARS', value: 'GMO=200; MANAGER=250; FIELD OFFICER=100' }, ...Object.entries(o).map(([key, value]) => ({ key, value }))];
export const book = (o = {}) => ({
  settings: SETTINGS(), points_payouts: [], access_codes: [], staff_registry: [], audit_log: [], checklist_entries: [], followup_photos: [],
  teams: [
    T('KONGOWE', { gmo: 'GRACE GMO', manager: 'MUSA MANAGER' }),
    T('MBEZI', { gmo: 'GRACE GMO', manager: 'MARY MANAGER' }),
    T('TEGETA', { gmo: 'WANDA GMO', manager: 'PETRO MANAGER', opm: 'OLGA OPM' }),
  ],
  performance_records: [
    ...[W1, W2, W3, W4].flatMap((w, i) => [...PERF('KONGOWE', w, [50, 60, 40, 70][i]), ...PERF('MBEZI', w, [100, 90, 20, 30][i])]),
    ...[W1, W3, W4].flatMap(w => PERF('TEGETA', w, 100)),
  ],
  points_call_weeks: [KW(W2, 'ASHA OFFICER', 150), KW(W2, 'BAKARI OFFICER', 20), KW(W2, 'DINA OFFICER', 10), KW(W3, 'ASHA OFFICER', 120), KW(W3, 'BAKARI OFFICER', 10), KW(W3, 'DINA OFFICER', 10)],
  call_users: [CU('ASHA OFFICER'), CU('BAKARI OFFICER'), CU('FARAJA OFFICER', { team: 'MBEZI' }), CU('CHARLES OFFICER', { registered_at: '2026-12-10T06:00:00.000Z' }),
    CU('DINA OFFICER', { active: false }), CU('GRACE GMO', { is_leader: true, role: 'GMO' }), CU('HAMISI MANAGER', { is_leader: true, role: 'MANAGER' })],
  team_holders: [{ role: 'manager', name: 'MARY MANAGER', from_date: '2026-12-07' }, { role: 'manager', name: 'MUSA MANAGER', from_date: '2025-01-05' }, { role: 'manager', name: 'MUSA MANAGER', from_date: '2026-12-14' }, { role: 'gmo', name: 'GRACE GMO', from_date: '2025-01-05' }],
  ...o,
});
export const BOARD = [BR('ASHA OFFICER', 'KONGOWE', { pfCalls: 130 }), BR('GRACE GMO', 'KONGOWE', { pfCalls: 12 })];
export const mk = (o = {}, opts = {}) => fakeDb(book(o), { rpc: { call_board_rollup: () => ({ w: BOARD, t: [], min: 5, pf: true }) }, ...opts });

export const ADMIN = { code: 'ADM', name: 'THE ADMIN', role: 'ADMIN', teams: null, tabs: ['settings', 'hopeadmin'], allTabs: true };
export const HOLDER = { code: 'HOL', name: 'THE HOLDER', role: 'MANAGEMENT', teams: null, tabs: ['hopeadmin'] };
export const VIEW = { code: 'VW', name: 'THE VIEWER', role: 'MANAGEMENT', teams: null, tabs: ['hopeadmin'], readOnly: true };
export const BYSTANDER = { code: 'BY', name: 'A BYSTANDER', role: 'MANAGER', teams: ['KONGOWE'], tabs: [] };
