/* THE TWO TEAM-DAY TOTALS FUNCTIONS, AS POSTGRES WILL ANSWER THEM.
 *
 * db/migrations/2026-08-05-snapshot-totals.sql adds two SQL functions that add the snapshots up
 * inside the database instead of sending 161,000 rows to the web server to be added up there.
 * This is that SQL transcribed, clause for clause, so the whole system can be exercised against
 * a database that HAS the migration as well as one that has not.
 *
 * IT IS DELIBERATELY WRITTEN OUT IN FULL rather than calling foldExpected / foldDefaulter from
 * api/_lib/snapshot-totals.js. Those are the fallback -- the very thing this is compared
 * against. A comparison where both sides call the same function proves nothing at all.
 * test/snapshot-totals.test.mjs runs every screen against both and asserts that every figure
 * matches, and that is only worth having because these are two separate pieces of arithmetic.
 *
 * Use it:   fakeDb(tables, { rpc: SNAPSHOT_TOTALS_RPC })
 * Leave it out and the fake behaves like a database where the migration has not been run yet --
 * which is what every deployment looks like between a deploy and somebody opening the SQL
 * editor, and is therefore a state the system has to keep working in.
 */

const inRange = (d, from, to) => d != null && String(d) >= String(from) && String(d) <= String(to);
const matches = (v, want) => want == null || String(v) === String(want);
const n0 = v => (v == null ? 0 : Number(v) || 0);

/* Postgres GROUP BY puts every NULL into one group and never confuses it with a value, so the
   marker for "no value" has to be something no team name or date can contain. */
const NULMARK = String.fromCharCode(0);
const SEPMARK = String.fromCharCode(1);
const gk = parts => parts.map(p => (p == null ? NULMARK : String(p))).join(SEPMARK);

/* recovery_standing(p_from, p_to, p_teams, p_lookback) -- db/RUN-ME-032 v8, clause for clause.
   Both sides are now the SAME rule, applied twice: the single latest whole-company deck of
   that type on or before the date asked for, batch-resolved per (team, weekday) on it, one row
   per customer -- no lookback, on either side. p_lookback is accepted (existing callers still
   pass it) but no longer used; kept only so the signature does not have to change again. */
function recoveryStandingMirror_(store, a = {}) {
  const src = store.defaulter_snapshots ? store.defaulter_snapshots.rows : [];
  const teams = a.p_teams ? a.p_teams.map(String) : null;
  const dk = v => String(v == null ? '' : v).slice(0, 10);
  const rank = r => String(r.created_at || '') + ' ' + String(r.upload_batch || '');   // batchRank
  const wd = r => String(r.weekday == null ? '' : r.weekday);
  const bt = r => (r.upload_batch == null ? null : r.upload_batch);
  const inScope = r => !teams || teams.includes(String(r.team));
  // The single latest date the WHOLE COMPANY holds a deck of `type` on or before `notAfter`.
  const latestDate = (type, notAfter) => {
    let best = '';
    for (const r of src) {
      if (r.snapshot_type !== type) continue;
      const d = dk(r.snapshot_date);
      if (d > notAfter) continue;
      if (d > best) best = d;
    }
    return best || null;
  };
  // A deck DATE, read once: the winning upload per team-and-weekday on it (newest created_at,
  // then batch id), then one row per customer (newest) -- identical rule for initial and
  // current alike, the same as ini_cust/cur_cust in the SQL.
  const deckCache = new Map();                              // type|date -> Map ref -> row
  const readDeck = (type, date) => {
    const ck = type + '|' + date;
    if (deckCache.has(ck)) return deckCache.get(ck);
    const wins = new Map();
    for (const r of src) {
      if (r.snapshot_type !== type || dk(r.snapshot_date) !== date || !inScope(r)) continue;
      const k = String(r.team) + '|' + wd(r);
      const e = wins.get(k);
      if (!e || rank(r) > e.rank) wins.set(k, { rank: rank(r), batch: bt(r) });
    }
    const m = new Map();                                    // ref -> row
    for (const r of src) {
      if (r.snapshot_type !== type || dk(r.snapshot_date) !== date || !inScope(r)) continue;
      const e = wins.get(String(r.team) + '|' + wd(r));
      if (!e || bt(r) !== e.batch) continue;
      const ref = String(r.ref);
      const c = m.get(ref);
      if (!c || String(r.created_at || '') > c.created) m.set(ref, { created: String(r.created_at || ''), team: r.team, ref, arrears: n0(r.arrears) });
    }
    deckCache.set(ck, m);
    return m;
  };
  const periods = [];
  const seenP = new Set();
  for (let i = 0; i < (a.p_from || []).length; i++) {
    const f = dk(a.p_from[i]), t = dk((a.p_to || [])[i]);
    if (!f || !t || seenP.has(f + '|' + t)) continue;
    seenP.add(f + '|' + t); periods.push({ from: f, to: t });
  }
  periods.sort((x, y) => (x.from + x.to).localeCompare(y.from + y.to));
  const out = [];
  for (const { from, to } of periods) {
    const iniDate = latestDate('initial', from);
    const curDate = latestDate('current', to);
    if (!iniDate || !curDate) continue;                     // not measured
    const ini = readDeck('initial', iniDate);
    const cur = readDeck('current', curDate);
    // per team: what the initial deck's customers owed, less what the team owes now
    const byTeam = new Map();
    const cell = t => byTeam.get(String(t)) || byTeam.set(String(t), { team: t, initial: 0, current: 0, ic: 0, cc: 0, cleared: 0 }).get(String(t));
    for (const [ref, i] of ini) {
      const e = cell(i.team);
      e.initial += i.arrears; e.ic++;
      if (!cur.has(ref)) e.cleared++;
    }
    for (const c of cur.values()) {
      const e = byTeam.get(String(c.team));
      if (!e) continue;                                     // no initial deck for the period: not measured
      e.current += c.arrears; e.cc++;
    }
    for (const e of [...byTeam.values()].sort((x, y) => String(x.team).localeCompare(String(y.team)))) {
      out.push({ from_date: from, as_of: to, team: e.team, initial: e.initial, current: e.current, recovered: e.initial - e.current,
        initial_customers: e.ic, current_customers: e.cc, cleared: e.cleared,
        initial_dates: iniDate, current_deck: curDate });
    }
  }
  return out;
}

export const SNAPSHOT_TOTALS_RPC = {
  recovery_standing: recoveryStandingMirror_,
  /** expected_snapshot_totals(p_from, p_to, p_type, p_teams) */
  expected_snapshot_totals(store, a = {}) {
    const src = store.repayment_snapshots ? store.repayment_snapshots.rows : [];
    const teams = a.p_teams || null;
    const out = new Map();
    for (const s of src) {
      if (!inRange(s.snapshot_date, a.p_from, a.p_to)) continue;
      if (!matches(s.snapshot_type, a.p_type)) continue;
      if (teams && !teams.map(String).includes(String(s.team))) continue;

      const e = n0(s.payment_expected);
      const arr = n0(s.arrears);
      const st = String(s.todays_status == null ? '' : s.todays_status).trim().toUpperCase();
      /* The CASE in the migration: PAID / OVERPAID counts the expected amount only and never
         the overpayment; UNDERPAID is expected minus arrears clamped into [0, expected];
         anything else collected nothing. */
      const col = (st === 'PAID' || st === 'OVERPAID') ? e
        : st === 'UNDERPAID' ? Math.min(Math.max(e - arr, 0), e)
        : 0;

      const k = gk([s.snapshot_date, s.snapshot_type, s.team, s.upload_batch]);
      let g = out.get(k);
      if (!g) {
        g = {
          snapshot_date: s.snapshot_date == null ? null : s.snapshot_date,
          snapshot_type: s.snapshot_type == null ? null : s.snapshot_type,
          team: s.team == null ? null : s.team,
          upload_batch: s.upload_batch == null ? null : s.upload_batch,
          created_at: null,
          customers: 0, expected_amt: 0, collected_amt: 0, uncollected_amt: 0, paid_n: 0, over_n: 0,
          nc1_owing_n: null,
        };
        out.set(k, g);
      }
      g.customers += 1;
      g.expected_amt += e;
      g.collected_amt += col;
      // greatest(e - col, 0): clamped per customer BEFORE it is summed, which is what makes the
      // total incapable of going negative however the day went.
      g.uncollected_amt += Math.max(e - col, 0);
      if (st === 'PAID') g.paid_n += 1;
      if (st === 'OVERPAID') g.over_n += 1;
      // case when bool_or(c.nc is not null) then count(*) filter (where c.nc = 1 and c.st in
      // ('UNDERPAID', 'UNPAID')) else null end -- db/RUN-ME-039a, clause for clause.
      if (s.nc != null) {
        g.nc1_owing_n = (g.nc1_owing_n || 0) + ((Number(s.nc) === 1 && (st === 'UNDERPAID' || st === 'UNPAID')) ? 1 : 0);
      }
      // max(created_at) -- what the batch rule compares to decide which upload won.
      if (String(s.created_at || '') > String(g.created_at || '')) {
        g.created_at = s.created_at == null ? null : s.created_at;
      }
    }
    return [...out.values()];
  },

  /** defaulter_snapshot_totals(p_from, p_to, p_type, p_teams, p_weekday) */
  defaulter_snapshot_totals(store, a = {}) {
    const src = store.defaulter_snapshots ? store.defaulter_snapshots.rows : [];
    const teams = a.p_teams || null;
    const out = new Map();
    for (const s of src) {
      if (!inRange(s.snapshot_date, a.p_from, a.p_to)) continue;
      if (!matches(s.snapshot_type, a.p_type)) continue;
      if (!matches(s.weekday, a.p_weekday)) continue;
      if (teams && !teams.map(String).includes(String(s.team))) continue;

      const k = gk([s.snapshot_date, s.snapshot_type, s.weekday, s.team, s.upload_batch]);
      let g = out.get(k);
      if (!g) {
        g = {
          snapshot_date: s.snapshot_date == null ? null : s.snapshot_date,
          snapshot_type: s.snapshot_type == null ? null : s.snapshot_type,
          weekday: s.weekday == null ? null : s.weekday,
          team: s.team == null ? null : s.team,
          upload_batch: s.upload_batch == null ? null : s.upload_batch,
          created_at: null, customers: 0, arrears_amt: 0,
        };
        out.set(k, g);
      }
      g.customers += 1;
      g.arrears_amt += n0(s.arrears);
      if (String(s.created_at || '') > String(g.created_at || '')) {
        g.created_at = s.created_at == null ? null : s.created_at;
      }
    }
    return [...out.values()];
  },
};

/* =====================================================================================
   THE TWO AGGREGATES FROM db/migrations/2026-08-10-upload-status.sql, as Postgres answers
   them -- transcribed for the same reason as the pair above, so both worlds can be exercised.

   These replaced four unbounded whole-table reads on the UPLOAD PAGE: every expected row,
   every defaulter row, every payment and every call ever recorded, to answer a question about
   one day. Every figure they return is a count or a maximum, and neither moves a customer row.
   ===================================================================================== */
const day10 = v => (v == null ? null : String(v).slice(0, 10));
// The fake's store wraps every table as { rows: [...] }, exactly as fake-db.mjs builds it.
const tbl = t => (t && t.rows) ? t.rows : [];

export const UPLOAD_STATUS_RPC = {
  upload_status_summary(store, args) {
    const day = day10(args && (args.p_day || args.day));
    const out = [];
    const group = (rows, source, keyOf, wdOf, dateOf) => {
      const all = {};
      for (const r of rows || []) {
        const k = keyOf(r) + '\u0000' + (wdOf ? wdOf(r) : '');
        const d = day10(dateOf(r));
        if (!all[k]) all[k] = { latest: null, total: 0, batches: {} };
        const b = all[k];
        b.total++;
        if (d && (!b.latest || d > b.latest)) b.latest = d;
        if (d === day) {
          const bt = r.upload_batch || 'legacy';
          b.batches[bt] = (b.batches[bt] || 0) + 1;
        }
      }
      for (const [k, b] of Object.entries(all)) {
        const [kind, wd] = k.split('\u0000');
        const counts = Object.values(b.batches);
        out.push({ source, kind, weekday: wd, latest: b.latest, total: b.total,
          today: counts.length ? Math.max(...counts) : 0, uploads: counts.length });
      }
    };
    group(tbl(store.repayment_snapshots), 'expected', r => r.snapshot_type || '', null, r => r.snapshot_date);
    group(tbl(store.defaulter_snapshots), 'defaulters', r => r.snapshot_type || '', r => r.weekday || '', r => r.snapshot_date);
    const plain = (rows, source, dateOf) => {
      let latest = null, total = 0, today = 0;
      for (const r of rows || []) {
        total++;
        const d = day10(dateOf(r));
        if (d && (!latest || d > latest)) latest = d;
        if (d === day) today++;
      }
      out.push({ source, kind: '', weekday: '', latest, total, today, uploads: 0 });
    };
    plain(tbl(store.received_payments), 'received', r => r.paid_at);
    plain(tbl(store.call_logs), 'calls', r => r.call_date);
    return out;
  },
  call_counts_by_user(store) {
    const by = {};
    for (const r of tbl(store.call_logs)) {
      if (r.user_id == null) continue;
      by[String(r.user_id)] = (by[String(r.user_id)] || 0) + 1;
    }
    return Object.entries(by).map(([user_id, calls]) => ({ user_id, calls }));
  },
};

/** call_report_rollup(p_from, p_to, p_teams) -- the Call Reports counting, transcribed from
    db/RUN-ME-042-call-counting-rule.sql clause for clause (which replaced RUN-ME-014's body
    under the same signature). 'g' rows are per (day, officer, category, outcome, portfolio)
    DIAL counts with talk time; 'd' rows are per (day, officer, team, category) DISTINCT
    NUMBERS rung, their talk time, and the distinct numbers that connected at least once --
    the call counting rule; 'u' rows are each officer's distinct portfolio customers over the
    window. The category and outcome rules are the same ones categoryOf/outcomeOf apply in
    call-core.js. Deliberately NOT written by calling callRollupRows: this is the SQL's
    transcription, and the agreement test exists to hold the two to the same rows. */
const KU = v => String(v == null ? '' : v).trim().toUpperCase();
/* call_min_secs() -- db/RUN-ME-088: the cell of the setting "Minimum seconds to count a call" as the DATABASE reads it: digits only,
   nothing readable is 5, never above two thousand million. Transcribed from the SQL, not imported from call-core.js, so that the
   agreement tests hold the two readings to each other (on a real PostgreSQL: tools/db-checks/reached-rule.mjs). */
export const callMinSecsSql = store => {
  const row = tbl(store.settings).find(r => r.key === 'CALL_MIN_SECS');
  const digits = String(row && row.value != null ? row.value : '').replace(/[^0-9]/g, '');
  if (digits === '') return 5;
  const n = Number(digits);
  return n > 2000000000 ? 2000000000 : n;
};
/* The report's rollup under one of its two bodies. `min` null = as db/RUN-ME-042 left it (every dial that was not missed is CONNECTED,
   a number row carries no mark); a number = as db/RUN-ME-088 replaced it in place (a dial is CONNECTED only when it lasted longer
   than `min`, otherwise NO ANSWER; every number row says 'MIN:<min>'). */
function callReportRollup_(store, a, min, same) {
    const from = day10(a.p_from), to = day10(a.p_to);
    const teams = a.p_teams || null;
    const want = teams ? teams.map(KU) : null;
    const inScope = r => {
      const d = day10(r.call_date);
      if (!d || d < from || d > to) return false;
      return !want || want.includes(KU(r.team));
    };
    const g = new Map(), d = new Map(), u = new Map();
    for (const r of tbl(store.call_logs)) {
      if (!inScope(r)) continue;
      const pf = !!r.portfolio;
      const cat = !pf ? 'OTHER' : (['EXPECTED', 'DEFAULTER'].includes(KU(r.category)) ? KU(r.category) : 'UNCATEGORIZED');
      const day = day10(r.call_date), dur = Number(r.duration) || 0;
      const out = ['MISSED', 'REJECTED', 'BLOCKED'].includes(KU(r.outcome)) ? KU(r.outcome)
        : (min == null || dur > min) ? 'CONNECTED' : 'NO ANSWER';
      const own = r.user_id == null ? null : String(r.user_id);
      const uid = own != null && same && Object.prototype.hasOwnProperty.call(same, own) ? String(same[own]) : own;   // coalesce(p_same ->> user_id, user_id)
      const team = r.team == null ? null : String(r.team);
      const phone = r.phone == null ? '' : String(r.phone);           // coalesce(phone, '')
      const k = [day, uid, team, cat, out, pf].join('|');
      let row = g.get(k);
      if (!row) g.set(k, row = { kind: 'g', day, user_id: uid, team, category: cat, outcome: out, portfolio: pf, calls: 0, dur: 0, uniq: null });
      row.calls += 1; row.dur += dur;
      const dk = [day, uid, team, cat, pf].join('|');
      let dd = d.get(dk);
      if (!dd) d.set(dk, dd = { day, uid, team, cat, pf, dur: 0, nums: new Set(), reached: new Set() });
      dd.dur += dur; dd.nums.add(phone);
      if (out === 'CONNECTED') dd.reached.add(phone);
      if (pf) {
        let set = u.get(uid);
        if (!set) u.set(uid, set = new Set());
        set.add(String((r.ref != null && String(r.ref) !== '') ? r.ref : phone));
      }
    }
    return [...g.values()]
      .concat([...d.values()].map(x => ({ kind: 'd', day: x.day, user_id: x.uid, team: x.team, category: x.cat, outcome: min == null ? null : 'MIN:' + min,
        portfolio: x.pf, calls: x.nums.size, dur: x.dur, uniq: x.reached.size })))
      .concat([...u.entries()].map(([uid, set]) =>
        ({ kind: 'u', day: null, user_id: uid, team: null, category: null, outcome: null, portfolio: null, calls: 0, dur: 0, uniq: set.size })));
}
/** The database with db/RUN-ME-088 run: the function reads the setting's cell itself. */
export const CALL_REPORT_RPC = {
  call_report_rollup(store, a = {}) { return callReportRollup_(store, a, callMinSecsSql(store)); },
};
/** ... and with db/RUN-ME-140 run too: call_report_rollup_people, which counts the sign-ins of one person (p_same) as one. Held to the SQL on a real PostgreSQL by
    tools/db-checks/two-phones-one-count.mjs. */
export const CALL_REPORT_SAME_RPC = {
  ...CALL_REPORT_RPC,
  call_report_rollup_people(store, a = {}) { return callReportRollup_(store, a, callMinSecsSql(store), a.p_same || null); },
};
/** The database as it stood before db/RUN-ME-088 (RUN-ME-042's body): the state in which Reached must NOT be shown. */
export const CALL_REPORT_OLD_RPC = {
  call_report_rollup(store, a = {}) { return callReportRollup_(store, a, null); },
};

/** storage_usage_by_date() -- the Settings tab's counting function, transcribed from
    db/RUN-ME-012-postgres-ww4.sql DOSE 11: one grouped count per source per day, for all
    eleven sources. Without it the app HEAD-counts each table (a number, no rows) -- it never
    again downloads a table to measure it, so both worlds must stay cheap and agree on totals. */
export const STORAGE_USAGE_RPC = {
  storage_usage_by_date(store) {
    const src = [
      ['expected', 'repayment_snapshots', 'snapshot_date'],
      ['defaulters', 'defaulter_snapshots', 'snapshot_date'],
      ['received', 'received_payments', 'paid_at'],
      ['abnormal', 'abnormal_payments', 'created_at'],
      ['calls', 'call_logs', 'call_date'],
      ['loans', 'loans', 'upload_date'],
      ['comments', 'followup_comments', 'created_at'],
      ['complaints', 'complaints', 'created_at'],
      ['restructures', 'restructures', 'created_at'],
      ['demand_notices', 'demand_notices', 'created_at'],
      ['followup', 'followup_status', 'updated_at'],
    ];
    const out = [];
    for (const [source, table, col] of src) {
      const n = new Map();
      for (const r of tbl(store[table])) {
        const d = day10(r[col]);
        n.set(d, (n.get(d) || 0) + 1);
      }
      for (const [day, count] of n.entries()) out.push({ source, day, n: count });
    }
    return out;
  },
};

/** loan_stage_counts(p_teams) -- the pipeline funnel's eight integers in one journey.
    Transcribed from db/migrations/2026-08-11-loan-stage-counts.sql, clause for clause, so the
    system can be exercised against a database that HAS the migration and one that has not. */
export const LOAN_STAGE_RPC = {
  loan_stage_counts(store, a = {}) {
    const rows = store.loans ? store.loans.rows : [];
    const teams = a.p_teams || null;
    const up = v => String(v == null ? '' : v).trim().toUpperCase();
    const want = teams ? teams.map(up) : null;
    const n = new Map();
    for (const r of rows) {
      if (want && !want.includes(up(r.team))) continue;
      const k = String(r.stage == null ? '' : r.stage);
      n.set(k, (n.get(k) || 0) + 1);
    }
    return [...n.entries()].map(([stage, count]) => ({ stage, n: count }));
  },
};

/* db/RUN-ME-047-loan-totals-by-team.sql, transcribed: one row per team with the count and the
   TOTAL LOAN (P+I) of every sale at the stages handed in, team-scoped upper-cased and trimmed. */
export const LOAN_TOTALS_RPC = {
  loan_totals_by_team(store, a = {}) {
    const rows = store.loans ? store.loans.rows : [];
    const up = v => String(v == null ? '' : v).trim().toUpperCase();
    const want = a.p_teams ? a.p_teams.map(up) : null;
    const stages = a.p_stages ? a.p_stages.map(String) : null;
    const by = new Map();
    for (const r of rows) {
      if (stages && !stages.includes(String(r.stage == null ? '' : r.stage))) continue;
      if (want && !want.includes(up(r.team))) continue;
      const k = r.team == null ? null : r.team;
      let g = by.get(k);
      if (!g) { g = { team: k, loans: 0, loan_amt: 0, first_day: null }; by.set(k, g); }
      g.loans++; g.loan_amt += Number(r.loan_amt) || 0;
      const d = r.disb_date || r.approved_date;
      if (d && (!g.first_day || String(d) < g.first_day)) g.first_day = String(d).slice(0, 10);
    }
    return [...by.values()];
  },
};

/* db/RUN-ME-017-expected-phone-window.sql, transcribed. One row per DISTINCT customer on any
   today/tomorrow expected sheet dated on or after p_from -- the two-week window the phone
   index reads as ONE trip instead of fourteen days of raw sheet pages. */
export const EXPECTED_PHONE_WINDOW_RPC = {
  expected_phone_window(store, a = {}) {
    const from = day10(a.p_from);
    const seen = new Set(); const out = [];
    for (const r of tbl(store.repayment_snapshots)) {
      if (!['today', 'tomorrow'].includes(String(r.snapshot_type || ''))) continue;
      const d = day10(r.snapshot_date);
      if (!d || (from && d < from)) continue;
      const key = [r.ref, r.full_name, r.contact, r.guarantor_name, r.guarantor_contact, r.team]
        .map(v => String(v == null ? '' : v)).join('|');
      if (seen.has(key)) continue; seen.add(key);
      out.push({ ref: r.ref == null ? null : r.ref, full_name: r.full_name == null ? null : r.full_name,
        contact: r.contact == null ? null : r.contact,
        guarantor_name: r.guarantor_name == null ? null : r.guarantor_name,
        guarantor_contact: r.guarantor_contact == null ? null : r.guarantor_contact,
        team: r.team == null ? null : r.team });
    }
    return out;
  },
};

/* db/RUN-ME-049a-annual-table-and-sales-function.sql's loan_month_totals_by_team, transcribed: one row per
   team per month of approval between p_from and p_to, with the count, the first-time count
   (track number 1), the principal (the loan amount where principal is blank) and the TOTAL LOAN
   (P+I, or principal + interest where the loan amount is blank), at the stages handed in,
   team-scoped upper-cased and trimmed. The Annual tab's year of sales in one call. */
export const LOAN_MONTH_RPC = {
  loan_month_totals_by_team(store, a = {}) {
    const rows = store.loans ? store.loans.rows : [];
    const up = v => String(v == null ? '' : v).trim().toUpperCase();
    const want = a.p_teams ? a.p_teams.map(up) : null;
    const stages = a.p_stages ? a.p_stages.map(String) : null;
    const by = new Map();
    for (const r of rows) {
      const d = r.approved_date ? String(r.approved_date).slice(0, 10) : null;
      if (!d || d < String(a.p_from) || d > String(a.p_to)) continue;
      if (stages && !stages.includes(String(r.stage == null ? '' : r.stage))) continue;
      if (want && !want.includes(up(r.team))) continue;
      const ym = d.slice(0, 7), k = String(r.team) + '|' + ym;
      let g = by.get(k);
      if (!g) { g = { team: r.team == null ? null : r.team, ym, loans: 0, trk1: 0, principal: 0, loan_amt: 0 }; by.set(k, g); }
      g.loans++;
      if (/^0*1(\.0+)?$/.test(String(r.track_no == null ? '' : r.track_no).trim())) g.trk1++;
      g.principal += Number(r.principal_amt != null ? r.principal_amt : (r.loan_amt != null ? r.loan_amt : 0)) || 0;
      g.loan_amt += Number(r.loan_amt != null ? r.loan_amt : (Number(r.principal_amt || 0) + Number(r.interest_amt || 0))) || 0;
    }
    return [...by.values()];
  },
};

/* defaulter_ghost_rows(p_teams, p_known_refs) -- db/RUN-ME-055, clause for clause: per team,
   every distinct ref's own latest 'current' row, minus whatever is already in p_known_refs.
   There is no JS-side fallback to compare this against (unlike the totals functions above) --
   a database without RUN-ME-055 shows no ghost rows at all, which is the behaviour
   fakeDb(tables) with no rpc option already gives for free. Use it:
   fakeDb(tables, { rpc: DEFAULTER_GHOST_ROWS_RPC }). */
export const DEFAULTER_GHOST_ROWS_RPC = {
  defaulter_ghost_rows: (store, a) => {
    const teams = a.p_teams || [];
    const known = new Set((a.p_known_refs || []).map(r => String(r).trim().toUpperCase()));
    const rows = (store.defaulter_snapshots && store.defaulter_snapshots.rows) || [];
    const out = [];
    for (const team of teams) {
      const latest = new Map();
      for (const r of rows) {
        if (String(r.team) !== team || r.snapshot_type !== 'current') continue;
        if (known.has(String(r.ref).trim().toUpperCase())) continue;
        const key = String(r.snapshot_date || '') + '|' + String(r.created_at || '');
        const cur = latest.get(r.ref);
        if (!cur || key > cur.key) latest.set(r.ref, { key, row: r });
      }
      // Projected to exactly the real function's RETURNS TABLE columns (db/RUN-ME-055), not
      // the whole fixture row -- found on review, before this shipped: spreading the whole row
      // let a field the real function does not return (balance, before it was added to the
      // column list) leak through from the fixture into a test, silently hiding a real bug
      // that production would not have. Keep this list in step with the SQL file's own.
      for (const { row } of latest.values()) out.push({
        ref: row.ref, full_name: row.full_name, contact: row.contact,
        guarantor_name: row.guarantor_name, guarantor_contact: row.guarantor_contact,
        team: row.team, arrears: row.arrears, balance: row.balance, status: row.status,
        ds: row.ds, dc: row.dc, days_elapsed: row.days_elapsed, disb_date: row.disb_date,
        chronic_date: row.chronic_date, expire_date: row.expire_date,
        other_inst: row.other_inst, snapshot_date: row.snapshot_date,
      });
    }
    return out;
  },
};

/* expdf_team_day_recovery_totals(p_dates, p_weekdays, p_teams) -- db/RUN-ME-058, clause for
   clause: the dashboard's team-wide "Expected Defaulters recovery" cards, EACH DAY'S OWN LIST.
   Of a day's own INITIAL deck (the winning upload per team on that exact date and weekday),
   the customers whose cycle day it is -- Day 1 the weekday of the disbursement date, Day 2
   three days later, Monday 1 to Sunday 7, the formula buildRows_ and expectedDefaulters share.
   The date is read off the same day's current row where that row carries one (as buildRows_
   reads it), else off the initial row. The current deck is looked up for those customers and
   never iterated on its own: one not found there reads as fully recovered (current 0); one
   the initial deck never named is not counted, whatever its status says. Recovered is a SUM OF
   PER-CUSTOMER CLAMPED DIFFERENCES. A customer with no disbursement date on either row is
   counted ONCE in the dates asked for, on the latest that carried them undated, and not at
   all if the same customer was counted on a real cycle day among those dates (the Exp.Def
   week's own rule).

   A DAY COUNTS WHEN THE COMPANY HOLDS A CURRENT DECK FOR IT -- asked of the whole book, never
   of the teams the caller may see (recovery_standing's own "not narrowed by team"). The
   current file is the whole book, so a team missing from one that exists has cleared ("a team
   missing from it owes nothing on it, full stop") for the admin and for that team's own
   viewer alike; db/RUN-ME-057 asked the caller's teams, and the two read one team two ways. A
   date with no current deck at all answers nothing -- no current file yet is not "everyone
   cleared". A team with an initial deck on a measured day and nobody on cycle answers a row
   of zeros, never no row. A row that names no team is filed under the team ''.

   tools/db-checks/expdf-cycle-recovery-parity.mjs reads random decks through this and through
   the real function on a PostgreSQL and fails on the first difference: keep the two in step,
   and break one to see that check fail before trusting a change to either. */
export const EXPDF_RECOVERY_RPC = {
  expdf_team_day_recovery_totals(store, a = {}) {
    const src = (store.defaulter_snapshots && store.defaulter_snapshots.rows) || [];
    const teams = a.p_teams ? a.p_teams.map(String) : null;
    const dk = v => String(v == null ? '' : v).slice(0, 10);
    const rank = r => String(r.created_at || '') + ' ' + String(r.upload_batch || '');
    // `s.team = any(p_teams)`: a row that names no team is in nobody's named scope.
    const inScope = r => !teams || (r.team != null && teams.includes(String(r.team)));
    // coalesce(s.team, ''): a row that names no team is filed under the team ''.
    const tk = r => (r.team == null ? '' : String(r.team));
    // extract(isodow from date): Monday 1 .. Sunday 7; 0 for no date at all.
    const isodow = v => {
      const t = Date.parse(dk(v) + 'T00:00:00Z');
      if (!dk(v) || !Number.isFinite(t)) return 0;
      const d = new Date(t).getUTCDay();
      return d === 0 ? 7 : d;
    };
    // One winning row per ref, for this EXACT (date, weekday, type): the latest upload per
    // team on it (newest created_at, then batch id) -- the same idiom recoveryStandingMirror_
    // uses, with the date given directly rather than resolved as "the latest on or before".
    const readDeck = (type, date, weekday) => {
      const wins = new Map();                                // team -> winning batch
      for (const r of src) {
        if (r.snapshot_type !== type || dk(r.snapshot_date) !== date || String(r.weekday) !== weekday || !inScope(r)) continue;
        const k = tk(r);
        const e = wins.get(k);
        if (!e || rank(r) > e.rank) wins.set(k, { rank: rank(r), batch: (r.upload_batch == null ? null : r.upload_batch) });
      }
      const m = new Map();                                    // ref -> row
      for (const r of src) {
        if (r.snapshot_type !== type || dk(r.snapshot_date) !== date || String(r.weekday) !== weekday || !inScope(r)) continue;
        const e = wins.get(tk(r));
        if (!e || (r.upload_batch == null ? null : r.upload_batch) !== e.batch) continue;
        const ref = String(r.ref);
        const c = m.get(ref);
        if (!c || String(r.created_at || '') > c.created) m.set(ref, { created: String(r.created_at || ''), team: tk(r), ref,
          arrears: n0(r.arrears), disb_date: r.disb_date == null || r.disb_date === '' ? null : r.disb_date });
      }
      return m;
    };
    const pairs = [];
    const seen = new Set();
    for (let i = 0; i < (a.p_dates || []).length; i++) {
      const d = dk(a.p_dates[i]), wd = String((a.p_weekdays || [])[i] || '').toUpperCase();
      if (!d || !wd || seen.has(d + '|' + wd)) continue;
      seen.add(d + '|' + wd); pairs.push({ d, wd });
    }
    // j / k: every customer of every measured day's initial deck, with what the current deck
    // says of them and whether the day is one of their two.
    const all = [];
    for (const { d, wd } of pairs) {
      // `filed`: the COMPANY holds a current deck for this day -- any team's, any upload of it,
      // whoever is asking. No current file at all says nothing about anybody.
      if (!src.some(r => r.snapshot_type === 'current' && dk(r.snapshot_date) === d && String(r.weekday) === wd)) continue;
      const ini = readDeck('initial', d, wd);
      const cur = readDeck('current', d, wd);
      const dow = isodow(d);
      for (const i of ini.values()) {
        const c = cur.get(i.ref);
        const d1 = isodow(c && c.disb_date != null ? c.disb_date : i.disb_date);
        const onDay = d1 !== 0 && (d1 === dow || ((d1 - 1 + 3) % 7) + 1 === dow);
        all.push({ date: d, team: i.team, ref: i.ref, ini: i.arrears, cur: c ? c.arrears : 0, d1, onDay });
      }
    }
    // und: per customer, across the dates asked for.
    const everOnDay = new Set(), lastUndated = new Map();
    for (const r of all) {
      if (r.onDay) everOnDay.add(r.ref);
      if (r.d1 === 0 && (!lastUndated.has(r.ref) || r.date > lastUndated.get(r.ref))) lastUndated.set(r.ref, r.date);
    }
    // The grouped answer: every team-day with an initial deck on a measured day, zeros when nobody is kept.
    const byKey = new Map();
    for (const r of all) {
      const k = r.date + '|' + r.team;
      const e = byKey.get(k) || byKey.set(k, { snapshot_date: r.date, team: r.team, initial: 0, current: 0, recovered: 0, customers: 0, undated: 0 }).get(k);
      const keep = r.onDay || (r.d1 === 0 && !everOnDay.has(r.ref) && r.date === lastUndated.get(r.ref));
      if (!keep) continue;
      e.initial += r.ini; e.current += r.cur;
      e.recovered += Math.max(0, r.ini - r.cur);              // per-customer clamp, THEN summed
      e.customers += 1;
      if (!r.onDay) e.undated += 1;
    }
    return [...byKey.values()].sort((x, y) => x.snapshot_date.localeCompare(y.snapshot_date) || String(x.team).localeCompare(String(y.team)));
  },
};

/* called_phones_today(p_day, p_min) -- db/RUN-ME-077, clause for clause: the DISTINCT numbers, as
   stored, of the day's calls longer than p_min, as ONE value ({ phones: [...] }) so that
   PostgREST's row cap and paging never apply to it. Written out here rather than calling
   anything from api/_lib/call-core.js (that is the fallback this is compared against), and held
   to the real function on a PostgreSQL by tools/db-checks/called-phones.mjs.
   Use it:  fakeDb(tables, { rpc: CALLED_PHONES_RPC })  -- leave it out and the fake is a database
   where RUN-ME-077 has not been run, the state calledTodaySet must keep working in. */
export const CALLED_PHONES_RPC = {
  called_phones_today: (store, a = {}) => {
    const rows = store.call_logs ? store.call_logs.rows : [];
    const day = String(a.p_day == null ? '' : a.p_day).slice(0, 10);
    const seen = new Set();
    for (const r of rows) {
      if (String(r.call_date == null ? '' : r.call_date).slice(0, 10) !== day) continue;          // call_date = p_day
      if (r.duration == null || !(Number(r.duration) > Number(a.p_min))) continue;                // duration > p_min (null is never greater)
      if (r.phone == null || r.phone === '') continue;                                             // phone is not null and phone <> ''
      seen.add(String(r.phone));                                                                   // distinct
    }
    return { phones: [...seen].sort() };
  },
};

/* call_board_rollup(p_from, p_to, p_day, p_teams) -- db/RUN-ME-078: the call boards' figures per officer NAME for a window (`w`) and for a
   day (`t`) as ONE value, so PostgREST's row cap and paging never apply to it. The database does here what boardRowsFromLogs
   (api/_lib/call-core.js) does, held equal to it on a real PostgreSQL by tools/db-checks/call-board-rollup.mjs, so this stand-in calls
   it: what it adds is the DATABASE'S side of the bargain -- the team list is matched exactly (the .in() the board always sent), the
   rows come in id order, and the eight columns the board's query selects are the only ones that exist (no category).
   Use it:  fakeDb(tables, { rpc: CALL_BOARD_RPC })  -- leave it out and the fake is a database where RUN-ME-078 has not been run, the
   state the boards must keep working in. */
const callBoardRows_ = (store, a) => {
  const teams = Array.isArray(a.p_teams) ? a.p_teams : null;
  return (store.call_logs ? store.call_logs.rows : [])
    .filter(r => teams == null || teams.includes(r.team))
    .slice().sort((x, y) => (String(x.id) < String(y.id) ? -1 : String(x.id) > String(y.id) ? 1 : 0))
    .map(r => ({ officer: r.officer, team: r.team, duration: r.duration, portfolio: r.portfolio, ref: r.ref, phone: r.phone, outcome: r.outcome, call_date: r.call_date }));
};
/* The two portfolio figures db/RUN-ME-092 (29 Nov 2026, handbook Part 172) added to every officer's row: pfCalls (the portfolio numbers spoken
   to, once a day each) and pfDials (every dial to a portfolio number). The database as RUN-ME-078 and RUN-ME-088 left it does not make
   them, so those two stand-ins take them off the production rows (boardRowsFromLogs adds them), and only the stand-in of the function as it
   stands now carries them and says `pf: true`. */
const withoutPf_ = rows => rows.map(({ pfCalls, pfDials, ...r }) => r);

/* officers_reach_today(p_day, p_min) -- db/RUN-ME-103 (handbook Part 216): the yardstick an officer's stars are measured against.

     "Wastani wa simu za maafisa performance should be against reached 5sec+ average of available ones of all portifolio not 300."
                                                                                                      -- the owner, 13 Dec 2026

   The SQL written a second time, clause for clause, so that the tests read what the database would answer:
     the day's PORTFOLIO call rows of handsets that are not a leader's (is_leader is not true) and not a lost phone's (the role is not the mark),
     grouped by handset; for each handset the DISTINCT numbers with a dial that was not missed, rejected or blocked and lasted LONGER than p_min
     (a number once a day, whichever list or team it was filed under: the count an officer's own handset makes of its own day at start-up); the
     answer is how many handsets there are (each rang at least one portfolio number) and their reach added up.
   tools/db-checks/officers-reach.mjs holds the real function equal to this AND to the production count (the start-up's own
   callPortfolioFigures(callRollupRows(...)) over the four columns it reads) on random books.

   Use it:  fakeDb(tables, { rpc: OFFICERS_REACH_RPC })  -- leave it out and the fake is a database where RUN-ME-103 has not been run. */
export const OFFICERS_REACH_RPC = {
  officers_reach_today: (store, a = {}) => {
    const logs = store.call_logs ? store.call_logs.rows : [];
    const users = new Map((store.call_users ? store.call_users.rows : []).map(u => [String(u.user_id), u]));
    const day = String(a.p_day == null ? '' : a.p_day).slice(0, 10);
    const min = Number(a.p_min);
    const per = new Map();                                                                            // group by c.user_id -> the Set of numbers reached
    for (const r of logs) {
      if (String(r.call_date == null ? '' : r.call_date).slice(0, 10) !== day) continue;              // c.call_date = p_day
      if (r.portfolio !== true) continue;                                                             // and c.portfolio
      const u = r.user_id == null ? null : users.get(String(r.user_id));
      if (!u) continue;                                                                               // join call_users u on u.user_id = c.user_id
      if (u.is_leader === true) continue;                                                             // u.is_leader is not true
      if (String(u.role == null ? '' : u.role).replace(/^ +| +$/g, '').toUpperCase() === 'SIMU IMEPOTEA') continue;   // upper(btrim(coalesce(u.role, ''))) <> the mark
      let g = per.get(String(r.user_id));
      if (!g) per.set(String(r.user_id), g = new Set());                                              // a handset that rang the portfolio is an officer of the day, reached or not
      const out = r.outcome == null ? '' : String(r.outcome);
      // count(distinct coalesce(c.phone, '')) filter (where the call was a conversation): a number once a day for the officer, whichever list or team it was filed under
      if (out !== 'MISSED' && out !== 'REJECTED' && out !== 'BLOCKED' && (r.duration == null ? 0 : Number(r.duration)) > min) g.add(r.phone == null ? '' : String(r.phone));
    }
    let reached = 0; for (const g of per.values()) reached += g.size;
    return { v: 1, officers: per.size, reached };
  },
};

/* Since db/RUN-ME-088 (23 Nov 2026) the function reads the setting "Minimum seconds to count a call" itself (call_min_secs), a number is
   reached only when one of its calls lasted longer, and the value says which minimum it counted by: { w, t, min }. Since db/RUN-ME-092
   (29 Nov 2026) it also makes the two portfolio figures and says so: { w, t, min, pf: true }. THIS is the function as it stands now. */
export const CALL_BOARD_RPC = {
  call_board_rollup: async (store, a = {}) => {
    const { boardRowsFromLogs } = await import('../api/_lib/call-core.js');
    const rows = callBoardRows_(store, a), min = callMinSecsSql(store);
    return { w: boardRowsFromLogs(rows, a.p_from, a.p_to, min), t: boardRowsFromLogs(rows, a.p_day, a.p_day, min), min, pf: true };
  },
};
/* The database as RUN-ME-088 left it, before RUN-ME-092: Reached is counted by the setting's minimum and the value carries `min`, but the rows
   have no pfCalls or pfDials and the value does not say `pf` -- the state in which the HOPE Calls slide must NOT show Calls and Dials. */
export const CALL_BOARD_088_RPC = {
  call_board_rollup: async (store, a = {}) => {
    const { boardRowsFromLogs } = await import('../api/_lib/call-core.js');
    const rows = callBoardRows_(store, a), min = callMinSecsSql(store);
    return { w: withoutPf_(boardRowsFromLogs(rows, a.p_from, a.p_to, min)), t: withoutPf_(boardRowsFromLogs(rows, a.p_day, a.p_day, min)), min };
  },
};
/* The database as it stood before db/RUN-ME-088 (RUN-ME-078's body): every dial that was not missed has reached its number (the rule
   with no minimum at all: a length is never below minus infinity) and the value carries no `min` -- the state in which the boards
   must NOT show Reached. It makes no portfolio figures either. */
export const CALL_BOARD_OLD_RPC = {
  call_board_rollup: async (store, a = {}) => {
    const { boardRowsFromLogs } = await import('../api/_lib/call-core.js');
    const rows = callBoardRows_(store, a);
    return { w: withoutPf_(boardRowsFromLogs(rows, a.p_from, a.p_to, -Infinity)), t: withoutPf_(boardRowsFromLogs(rows, a.p_day, a.p_day, -Infinity)) };
  },
};

/* db/RUN-ME-089's READ: legal_phone_week(p_from, p_to, p_teams) -- recovery by phone for the lawyers (handbook Part 139).
   What the database STAMPS (who was spoken to from a legal phone, their D.C that morning, what they recovered that day) is held to a
   model on a real PostgreSQL by tools/db-checks/legal-phone.mjs, not mirrored here. This stands in for what the READ answers, exactly:
   ONE value (never a row set, so no 1,000-row cap), the stamped rows of the range and of the teams asked for (exact team spellings,
   as `= any (p_teams)` matches) in order of day, customer and phone, when each day of the range was stamped, and the first day
   that holds a row at all. A test puts the rows a stamp would have written into the store's `legal_phone_recovery`. */
export const LEGAL_PHONE_RPC = {
  legal_phone_week: (store, a = {}) => {
    const all = ((store.legal_phone_recovery || {}).rows || []);
    const inRange = d => String(d) >= String(a.p_from) && String(d) <= String(a.p_to);
    const cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
    const rows = all.filter(r => inRange(r.day) && (a.p_teams == null || a.p_teams.includes(r.team)))
      .map(r => ({ ...r })).sort((x, y) => cmp(String(x.day), String(y.day)) || cmp(String(x.ref), String(y.ref)) || cmp(String(x.user_id), String(y.user_id)));
    const days = ((store.legal_phone_days || {}).rows || []).filter(d => inRange(d.day))
      .map(d => ({ day: d.day, at: d.stamped_at })).sort((x, y) => cmp(String(x.day), String(y.day)));
    return { v: 1, tick: { stamped: [] }, first: all.length ? all.map(r => String(r.day)).sort()[0] : null, days, rows };
  },
};

/* db/RUN-ME-098's READ: legal_phone_week_by_caller(p_from, p_to, p_names) -- a legal officer's OWN calls (handbook Part 195). For the names given: the
   stamped rows (any team) of every customer-day on which one of them spoke to the customer, with EVERY caller's row of that customer-day, in order of
   day, customer and phone, each carrying `first_notice`, the first day a demand notice was served for the customer (null when none); and, as the sibling,
   the days stamped and the first day the table holds. A name is matched as the SQL matches it: blanks at its ends and letter case aside. tools/db-checks/
   legal-phone-by-caller.mjs holds the file to this on a real PostgreSQL (150 random questions), so what the unit tests read here is what the file answers.
   Use it WITH the sibling:  fakeDb(tables, { rpc: { ...LEGAL_PHONE_RPC, ...LEGAL_PHONE_OWN_RPC } })  -- leave it out and the fake is a database where RUN-ME-098
   has not been run, the state a lawyer's screens must keep working in (they fall back to the teams' reading, and say so). */
export const LEGAL_PHONE_OWN_RPC = {
  legal_phone_week_by_caller: (store, a = {}) => {
    const all = ((store.legal_phone_recovery || {}).rows || []);
    const K = v => String(v == null ? '' : v).replace(/^ +| +$/g, '').toUpperCase();
    const want = new Set((a.p_names || []).filter(n => K(n) !== '').map(K));
    const inRange = d => String(d) >= String(a.p_from) && String(d) <= String(a.p_to);
    const cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
    const mine = new Set(all.filter(r => inRange(r.day) && want.has(K(r.officer))).map(r => String(r.day) + '|' + r.ref));
    const first = new Map();
    for (const n of ((store.demand_notices || {}).rows || [])) {
      const k = K(n.ref), d = n.notice_date == null ? null : String(n.notice_date).slice(0, 10);
      if (d && (!first.has(k) || d < first.get(k))) first.set(k, d);
    }
    const rows = all.filter(r => inRange(r.day) && mine.has(String(r.day) + '|' + r.ref))
      .map(r => ({ ...r, first_notice: first.has(K(r.ref)) ? first.get(K(r.ref)) : null }))
      .sort((x, y) => cmp(String(x.day), String(y.day)) || cmp(String(x.ref), String(y.ref)) || cmp(String(x.user_id), String(y.user_id)));
    const days = ((store.legal_phone_days || {}).rows || []).filter(d => inRange(d.day))
      .map(d => ({ day: d.day, at: d.stamped_at })).sort((x, y) => cmp(String(x.day), String(y.day)));
    return { v: 1, tick: { stamped: [] }, first: all.length ? all.map(r => String(r.day)).sort()[0] : null, days, rows };
  },
};

/* writeoff_cells(p_from, p_to) -- db/RUN-ME-095: what the CONFIRMED write-off customers owe on each day's current deck, per team, and how many
   they are. The rule is test/writeoff-model.mjs, which the kept PostgreSQL check (tools/db-checks/writeoff-cells.mjs) holds equal to the SQL on random
   books; this stands it in for the function so that the dashboard, the weekly report and the phone's strip can be run against a database that HAS the
   file as well as one that has not (fakeDb(tables) with no rpc option answers "could not find the function", which is a book without RUN-ME-095). */
import { writeoffCellsModel, writeoffLatestModel } from './writeoff-model.mjs';
export const WRITEOFF_CELLS_RPC = {
  writeoff_cells: (store, a) => {
    const confirmed = new Set((((store.writeoff_cases || {}).rows) || []).filter(c => c.confirmed_at).map(c => c.ref));
    const rows = ((store.defaulter_snapshots || {}).rows) || [];
    return { v: 2, cases: confirmed.size, latest: writeoffLatestModel(rows, confirmed, String(a.p_to).slice(0, 10)), cells: writeoffCellsModel(rows, confirmed, String(a.p_from).slice(0, 10), String(a.p_to).slice(0, 10)) };
  },
};

/* extra_followup_refs(p_cutoff) -- db/RUN-ME-096: the REFs of every customer in Extra followup (on the newest current deck with a chronic date older than the line the app hands in, or with a
   checklist) as ONE value {day, cutoff, refs, cases}. The rule is the model tools/db-checks/extra-followup-refs.mjs holds the real function to on a real PostgreSQL, so this stand-in calls it:
   what it adds is only the fake database's side of the bargain. Use it:  fakeDb(tables, { rpc: EXTRA_FOLLOWUP_RPC })  -- leave it out and the fake is a database where RUN-ME-096 has not been run,
   the state every list must keep working in. */
import { extraFollowupModel } from './extra-followup-model.mjs';
export const EXTRA_FOLLOWUP_RPC = {
  extra_followup_refs: (store, a = {}) => extraFollowupModel({
    deck: store.defaulter_snapshots ? store.defaulter_snapshots.rows : [],
    cases: store.writeoff_cases ? store.writeoff_cases.rows : null,
    cutoff: a.p_cutoff == null ? null : String(a.p_cutoff).slice(0, 10),
  }),
};
