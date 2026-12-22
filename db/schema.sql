-- =====================================================================================
-- HOPE PMO v2 -- PostgreSQL schema (Supabase)
-- =====================================================================================
-- Design principle: your ~56 Google Sheets tabs exist because Sheets has no query
-- language -- every "view" of the data (Monday's Expected, Wednesday's Defaulters,
-- Initial vs Current) had to be its own physical tab. A real database doesn't need that:
-- one loan is one row that moves through a `stage` column instead of living in 8
-- different sheets, and one customer's weekly snapshots are rows in ONE table filtered
-- by a `snapshot_date` column instead of 24 separate day-keyed tabs. This is what
-- permanently kills the cell-limit problem -- there is no cell limit, and "load last
-- Wednesday's numbers" becomes a WHERE clause instead of picking the right tab.
--
-- Run this once against a fresh Supabase project: Supabase Dashboard -> SQL Editor ->
-- paste this whole file -> Run. It's idempotent (safe to re-run) via IF NOT EXISTS.
-- =====================================================================================

create extension if not exists "pgcrypto";   -- gen_random_uuid()

-- =====================================================================================
-- REFERENCE / CONFIG
-- =====================================================================================

create table if not exists teams (
  team text primary key,
  opm text, recovery text, gmo text, manager text, credit text, expected text, bike text,
  updated_at timestamptz not null default now()
);

create table if not exists access_codes (
  code text primary key,
  name text not null,
  role text not null,
  teams text[],              -- null/empty = ALL teams
  tabs text[],
  created_at timestamptz not null default now(),
  -- An officer's own last-known position, reported by the ordinary HOPE Calls app -- no lock
  -- app required. Same four columns, same reasoning, as devices' own last_lat/last_lng/
  -- last_loc_acc/last_loc_at (db/RUN-ME-2026-09-11b-device-location.sql); see
  -- db/RUN-ME-2026-09-20-officer-location.sql for the ALTER an already-live database runs.
  last_lat double precision,
  last_lng double precision,
  last_loc_acc integer,           -- metres, as the handset reported
  last_loc_at timestamptz,        -- when the FIX was taken, not when it was sent
  -- RUN-ME-045: ONE named approver of this code's salary-advance requests (another code), or null.
  supervisor text,
  -- "Leaders (GMOs and managers) signing in by Staff ID, their names taken from HR" -- the GM
  -- report of 15 Dec 2026, next in order. Same shape as call_users.staff_id above: plain text,
  -- no foreign key, never the one thing a leader's code is matched to sign in. A leader keeps
  -- signing in by code alone; typing their own Staff ID (HOPE Calls' own register(), or the
  -- Dashboard's "My Staff ID" card) links it here, ongoing, so the NAME shown is read fresh
  -- from staff_registry from then on. See db/RUN-ME-114-access-codes-staff-id.sql for the
  -- ALTER an already-live database runs.
  staff_id text
);

create table if not exists roles (
  role text primary key,
  tabs text[],
  -- RUN-ME-045: the role that approves this role's salary-advance requests (null = unset).
  approver_role text,
  -- RUN-ME-046: the ONE code that approves this role's requests, whatever the zone (null = none).
  approver_code text
);

create table if not exists settings (
  key text primary key,
  value text
);

-- tab is NOT the key: a tab rotates through many tips, so the row identity is its own id --
-- see db/migrations/2026-07-27-hints-many-per-tab.sql, which moved a fresh-install schema
-- (this file) off exactly the one-tip-per-tab shape that migration exists to undo.
create table if not exists hints (
  id uuid primary key default gen_random_uuid(),
  tab text,
  message text,
  sw_message text
);
create index if not exists idx_hints_tab on hints(tab);

-- =====================================================================================
-- LOAN PIPELINE -- one row per loan, moved through `stage` instead of 8 separate sheets.
-- Every column that only applied at a later stage (approved_date, disb_date, etc.) is
-- just nullable until the loan gets there -- no data is lost by consolidating.
-- =====================================================================================

-- CREATE TYPE has no IF NOT EXISTS, which silently broke this file's safe-to-re-run promise:
-- the second run died right here. Wrapping it keeps the whole file idempotent for real.
do $$ begin
  create type loan_stage as enum (
    'unassigned','assigned','unassessed','assessed',
    'pending_approval','approved','pending_disb','disbursed'
  );
exception when duplicate_object then null;
end $$;

create table if not exists loans (
  id uuid primary key default gen_random_uuid(),
  docket_no text,
  loan_id text,
  track_no text,
  full_name text not null,
  contact text,
  momo text,
  recipient_full_name text,
  recipient_momo text,
  guarantor_name text,
  guarantor_contact text,
  region text,
  branch text,
  team text references teams(team),
  zone text,
  location text,
  nearest_landmark text,
  product text,
  disbursement_type text,
  requested_amt numeric(14,2),
  team_recomm numeric(14,2),
  previous_balance numeric(14,2),
  principal_amt numeric(14,2),
  processing_fee numeric(14,2),
  interest_amt numeric(14,2),
  net_disbursed numeric(14,2),
  loan_amt numeric(14,2),
  bank_name text,
  account_no text,
  stage loan_stage not null default 'unassigned',
  disb_status text,
  disb_date date,
  approved_date date,
  approved_by text,
  disbursed_by text,
  created_by text,
  assigned_by text,
  assigned_at timestamptz,
  recommended_by text,
  recommended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_loans_stage on loans(stage);
create index if not exists idx_loans_team on loans(team);
create index if not exists idx_loans_docket on loans(docket_no);

-- =====================================================================================
-- REPAYMENT SNAPSHOTS -- replaces Expected/Expected Tomorrow/Expected Initial x7 weekdays.
-- One table, filtered by snapshot_type + snapshot_date instead of picking a tab.
-- =====================================================================================

create table if not exists repayment_snapshots (
  id uuid primary key default gen_random_uuid(),
  ref text not null,
  docket_no text,
  full_name text,
  contact text,
  guarantor_name text,
  guarantor_contact text,
  disb_date date,
  due_date date,
  first_schedule_date date,
  last_schedule_date date,
  last_trans_date date,
  due_summary text,                 -- "4/6" paid/target -- TEXT on purpose, never let this become a date
  nc integer,                       -- the sheet's own N.C column (db/RUN-ME-039a); "Count 1" on the slides is nc = 1 and still owing. NOT the first number of due_summary.
  initial_inst numeric(14,2),
  other_inst numeric(14,2),
  payment_expected numeric(14,2),
  todays_payment numeric(14,2),
  todays_status text,
  arrears numeric(14,2),
  total_amount numeric(14,2),
  balance numeric(14,2),
  branch text,
  team text references teams(team),
  zone text,
  snapshot_type text not null check (snapshot_type in ('today','tomorrow','yesterday','initial')),
  snapshot_date date not null,
  upload_batch uuid,                -- one uuid per upload; readers take the latest batch of the latest date, so a same-date re-upload supersedes instead of doubling. NULL = pre-batch legacy rows, resolved the same way.
  created_at timestamptz not null default now()
);
create index if not exists idx_repay_snap_lookup on repayment_snapshots(snapshot_type, snapshot_date, team);
create index if not exists idx_repay_snap_ref on repayment_snapshots(ref, snapshot_date);
create index if not exists idx_repay_snap_batch on repayment_snapshots(snapshot_type, snapshot_date, upload_batch);

-- =====================================================================================
-- DEFAULTER SNAPSHOTS -- replaces Defaulters/Defaulters Initial x7 weekdays x Initial/Current.
-- =====================================================================================

create table if not exists defaulter_snapshots (
  id uuid primary key default gen_random_uuid(),
  ref text not null,
  docket_no text,
  full_name text,
  contact text,
  guarantor_name text,
  guarantor_contact text,
  disb_date date,
  expire_date date,
  chronic_date date,
  due_date date,
  last_trans_date date,
  status text,                      -- Defaulter / Chronic / Expired / Partial Defaulter
  ds text,                          -- "3/6" paid/target -- TEXT, never a date (see note below)
  dc integer,
  days_elapsed integer,
  initial_inst numeric(14,2),
  other_inst numeric(14,2),
  payment_exp numeric(14,2),
  t_payment numeric(14,2),
  arrears numeric(14,2),
  balance numeric(14,2),
  branch text,
  team text references teams(team),
  zone text,
  nearest_landmark text,
  snapshot_type text not null check (snapshot_type in ('initial','current')),
  weekday text check (weekday in ('MON','TUE','WED','THU','FRI','SAT','SUN')),
  snapshot_date date not null,
  upload_batch uuid,                -- same scheme as repayment_snapshots: latest batch of the latest date wins on read
  created_at timestamptz not null default now()
);
create index if not exists idx_def_snap_lookup on defaulter_snapshots(snapshot_type, weekday, snapshot_date, team);
create index if not exists idx_def_snap_ref on defaulter_snapshots(ref, snapshot_date);
create index if not exists idx_def_snap_batch on defaulter_snapshots(snapshot_type, weekday, snapshot_date, upload_batch);
-- NOTE: the D.S "Excel turns 3/6 into a date" bug that ate several rounds of the old
-- system simply can't happen here -- `ds` is a real TEXT column with no implicit type
-- coercion. This entire bug class is structurally gone, not just guarded against.

-- =====================================================================================
-- FOLLOWUP -- current state per customer (mirrors your live "Defaulters Followup" tab)
-- plus the append-only comment history behind it.
-- =====================================================================================

create table if not exists followup_status (
  ref text primary key,
  team text references teams(team),
  full_name text,
  contact text,
  guarantor_name text,
  guarantor_contact text,
  disb_date date,
  last_trans date,
  status text,
  ds text,
  dc integer,
  days_elapsed integer,
  rejesho numeric(14,2),
  arrears numeric(14,2),
  balance numeric(14,2),      -- what is left of the loan, for the guarantor SMS button, added to a live book by db/RUN-ME-133
  fu_status text,
  promise_date date,
  promise_amt numeric(14,2),
  last_comment text,
  comment_by text,
  comment_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists followup_comments (
  id uuid primary key default gen_random_uuid(),
  ref text not null references followup_status(ref) on delete cascade,
  docket_no text,
  team text,
  full_name text,
  comment text,
  fu_status text,
  promise_date date,
  promise_amt numeric(14,2),
  new_number text,
  created_by text,
  created_at timestamptz not null default now(),
  -- The customer's docket key (the docket's digits -- api/_lib/docket.js), so a note made on one
  -- loan is on the card of the next. See db/RUN-ME-2026-10-19-docket-keys.sql for the backfill.
  docket_key text
);
create index if not exists idx_fu_comments_ref on followup_comments(ref, created_at desc);
create index if not exists idx_fu_comments_docket on followup_comments(docket_key, created_at desc);
-- The phones' number index rebuild asks for the few hundred comments carrying a replacement
-- number out of the whole history; the partial index holds only those rows. The predicate
-- matches the query's own filters exactly, which is what lets the planner use it.
create index if not exists idx_fu_comments_new_number on followup_comments(new_number)
  where new_number is not null and new_number <> '';

-- =====================================================================================
-- OPERATIONAL TABLES -- payments, complaints, restructuring, demand notices
-- =====================================================================================

create table if not exists received_payments (
  id uuid primary key default gen_random_uuid(),
  paid_at date,
  team text,
  customer_name text,
  customer_no text,
  transaction_id text,
  ref_no text,
  amount_paid numeric(14,2),
  payment_no text,
  sender_name text,
  created_at timestamptz not null default now()
);
create index if not exists idx_received_ref on received_payments(ref_no);
-- The money table is read by paid_at RANGE on every dashboard weekly strip, the Received
-- export, abnormal payments and the upload dup-check -- without this, each was a full scan.
create index if not exists idx_received_paid_at on received_payments(paid_at);

create table if not exists abnormal_payments (
  id uuid primary key default gen_random_uuid(),
  gmo text, team text, pmo text,
  contact_no text, phone_number text,
  ref_no text, ref_id text,
  customer_name text, sender_name text,
  transaction_id text,
  paid numeric(14,2),
  payment text,
  created_at timestamptz not null default now()
);

/* ILIYONASIA -- the manual, signed, attributable adjustment against one report date and
   type. A table rather than an editable cell, because an adjustment that cannot say who,
   when and why is indistinguishable from an error. See db/RUN-ME-015. */
create table if not exists pmo_adjustments (
  id uuid primary key default gen_random_uuid(),
  adj_date date not null,
  target text not null check (target in
    ('expected-initial', 'expected-current', 'defaulter-initial', 'defaulter-current')),
  team text,
  amount numeric(14,2) not null,               -- SIGNED: positive adds, negative reduces
  reason text,
  ref text,
  created_by text,
  created_at timestamptz not null default now()
);
create index if not exists idx_pmo_adj on pmo_adjustments(adj_date, target);

-- IMPREST -- request, GM decision, accountant funding, retirement. See
-- db/RUN-ME-031-imprest.sql for the full commentary; this is the same tables, kept here too so
-- a local test database built from this file alone matches what the migration creates.
create table if not exists imprest_roles (
  role                   text primary key,
  accommodation_per_day  integer not null default 0 check (accommodation_per_day >= 0),
  updated_at             timestamptz not null default now(),
  updated_by             text
);
create table if not exists imprest_requests (
  id                uuid primary key default gen_random_uuid(),
  requested_at      timestamptz not null default now(),
  staff_code        text,
  staff_name        text not null,
  staff_role        text,
  full_name         text not null,
  mobile            text,
  recipient_name    text,
  email             text,
  imprest_role      text not null,
  pay_mode          text,
  account_no        text,
  travel_date       date not null,
  destination       text,
  fare_trips        integer not null default 0 check (fare_trips >= 0),
  fare_per_trip     integer not null default 0 check (fare_per_trip >= 0),
  fare_amount       integer not null default 0,
  accom_days        integer not null default 0 check (accom_days >= 0),
  accom_rate        integer not null default 0,
  accom_amount      integer not null default 0,
  other1_desc       text,  other1_amount integer not null default 0 check (other1_amount >= 0),
  other2_desc       text,  other2_amount integer not null default 0 check (other2_amount >= 0),
  other3_desc       text,  other3_amount integer not null default 0 check (other3_amount >= 0),
  total_amount      integer not null check (total_amount >= 0),
  purpose           text not null,
  status            text not null default 'pending'
                      check (status in ('pending', 'approved', 'rejected')),
  approved_amount   integer,
  comment           text,
  decided_by        text,
  decided_at        timestamptz,
  decided_via_email boolean not null default false,
  funded_amount     integer,
  funded_by         text,
  funded_at         timestamptz,
  retired_at        timestamptz,
  retire_total      integer,
  retire_balance    integer,
  -- THE OPM STEP (db/RUN-ME-2026-11-05-imprest-opm-step.sql): a routed role's request is born 'opm'
  -- (waiting for the respective OPM) and becomes 'gm' when the OPM confirms; every other request is 'gm'.
  stage             text not null default 'gm' check (stage in ('opm', 'gm')),
  routed_via        text,
  routed_names      text,
  routed_teams      text,
  routed_note       text,
  opm_by            text,
  opm_at            timestamptz,
  opm_amount        integer check (opm_amount is null or opm_amount >= 0),
  opm_comment       text,

  updated_at        timestamptz not null default now()
);
create index if not exists imprest_requests_requested_at_idx on imprest_requests (requested_at desc);
create index if not exists imprest_requests_status_idx on imprest_requests (status) where status = 'pending';
create index if not exists imprest_requests_staff_code_idx on imprest_requests (staff_code);
create index if not exists imprest_requests_travel_date_idx on imprest_requests (travel_date);
create index if not exists imprest_requests_waiting_idx on imprest_requests (requested_at desc) where status = 'pending' and stage = 'opm';
create table if not exists imprest_retirements (
  id              uuid primary key default gen_random_uuid(),
  request_id      uuid not null unique references imprest_requests (id) on delete cascade,
  filed_at        timestamptz not null default now(),
  filed_by_code   text,
  filed_by_name   text,
  fare_actual     integer not null default 0 check (fare_actual >= 0),
  accom_actual    integer not null default 0 check (accom_actual >= 0),
  other1_actual   integer not null default 0 check (other1_actual >= 0),
  other2_actual   integer not null default 0 check (other2_actual >= 0),
  other3_actual   integer not null default 0 check (other3_actual >= 0),
  total_actual    integer not null check (total_actual >= 0),
  notes           text,
  photo_count     integer not null default 0
);
create table if not exists imprest_photos (
  id          uuid primary key default gen_random_uuid(),
  request_id  uuid not null references imprest_requests (id) on delete cascade,
  seq         integer not null check (seq between 1 and 3),
  data        text not null,
  bytes       integer not null,
  unique (request_id, seq)
);

/* RUN-ME-048 -- the Daily Checklist's entries (a leader's tick, server-stamped, and their photo).
   The tasks themselves live in settings (key DAILY_CHECKLIST), per role and weekday. */
create table if not exists checklist_entries (
  id          uuid primary key default gen_random_uuid(),
  day         date not null,
  weekday     text,
  code        text not null,
  name        text,
  role        text,
  item_id     text not null,
  activity    text,
  cutoff      text,
  ticked_at   timestamptz,
  late        boolean not null default false,
  photo       text,
  photo_bytes integer,
  photo_at    timestamptz,
  created_at  timestamptz not null default now(),
  unique (code, day, item_id)
);

create table if not exists complaints (
  id uuid primary key default gen_random_uuid(),
  ref text, team text,
  complainant text, phone text,
  category text, channel text, details text,
  status text default 'Open',
  resolution text,
  logged_by text,
  resolved_by text, resolved_at timestamptz,
  created_at timestamptz not null default now()
);

-- The calls app reads a customer's complaints on EVERY card open (an officer must see an
-- open complaint before dialling), and the portal reads them by ref too.
create index if not exists idx_complaints_ref on complaints(ref, created_at desc);

create table if not exists complaint_log (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid references complaints(id) on delete cascade,
  team text, action text, note text, status text,
  created_by text,
  created_at timestamptz not null default now()
);

create table if not exists restructures (
  id uuid primary key default gen_random_uuid(),
  ref text, team text, full_name text, contact text,
  guarantor text, guarantor_contact text,
  arrears numeric(14,2), dc integer,
  first_inst numeric(14,2), remaining numeric(14,2),
  interest_on text, interest_amt numeric(14,2), total numeric(14,2),
  installments integer, inst_amt numeric(14,2),
  start_date date,
  status text default 'Pending',
  requested_by text,
  approved_by text, approved_at timestamptz,
  reject_reason text, notes text,
  created_at timestamptz not null default now()
);

create table if not exists demand_notices (
  id uuid primary key default gen_random_uuid(),
  ref text, team text, full_name text, contact text,
  notice_date date, notice_days integer,
  paid_count integer, fine numeric(14,2),
  principal_remaining numeric(14,2), total_demand numeric(14,2),
  arrears_at_notice numeric(14,2), other_inst numeric(14,2),
  issued_by text,
  created_at timestamptz not null default now(),
  letter jsonb                      -- everything the letter was printed from (RUN-ME-040)
);

-- Payments made after a notice, recorded for good (RUN-ME-041a). received_payments is pruned
-- to two weeks, so each payment a notified customer makes from the notice date on is copied
-- here -- matched by the deck REF# or, since the book's REF NO is not the deck's, by the
-- customer's phone -- before it can vanish. One row per (notice, payment).
create table if not exists notice_payment_ledger (
  ref         text not null,
  since       date not null,                 -- the notice date
  payment_id  uuid not null,                 -- received_payments.id, which outlives that row
  paid_at     date,
  amount      numeric(14,2) not null default 0,
  matched_by  text,                          -- 'ref' or 'phone'
  recorded_at timestamptz not null default now(),
  primary key (ref, since, payment_id)
);

-- PMO deductions (RUN-ME-043): the Portfolio Monitoring form's register. One submission is one
-- case with one row per accused staff (case_id ties them); the HR columns are filled later and
-- remaining = to_pay − deducted the moment HR records the deduction.
create table if not exists pmo_deductions (
  id uuid primary key default gen_random_uuid(),
  case_id text, submitted_at timestamptz not null default now(),
  dept text, reporter text, team text, customer text, ref text, staff text,
  amount_taken numeric(14,2), received_date date, discovery_date date, decision text,
  deduction numeric(14,2), to_pay numeric(14,2),
  hr_notes text, deducted numeric(14,2), remaining numeric(14,2), hr_by text, hr_at timestamptz,
  created_by text, created_at timestamptz not null default now(),
  upload_date date, upload_batch uuid
);
create index if not exists idx_pmo_deductions_at on pmo_deductions (submitted_at desc);
create index if not exists idx_pmo_deductions_team on pmo_deductions (team, submitted_at desc);
create index if not exists idx_pmo_deductions_staff on pmo_deductions (staff);

-- Salary advance (RUN-ME-044): the STAFF_FUNDS Google Sheet moved in. staff_registry is the
-- sheet's DATABASE tab (HR's, keyed on the staff ID: initials / running number / year);
-- advance_requests is its ADVANCE REQUESTS tab, one row per request, decided by the GMO of
-- the staff's zone.
create table if not exists staff_registry (
  id text primary key, reg_date date, name text not null, phone text, phone2 text, role text,
  residence text, bank text, account text, zone text, nida text, birth_date date,
  guarantor1 text, guarantor1_phone text, guarantor2 text, guarantor2_phone text, tin text, nssf text,
  status text not null default 'Active',
  -- RUN-ME-132: whom this person drives for (a name on Teams & Staff). A driver stays a Field Officer: this mark changes no role.
  driver_of text,
  created_by text, created_at timestamptz not null default now(), updated_by text, updated_at timestamptz,
  upload_date date, upload_batch uuid
);
create index if not exists idx_staff_registry_zone on staff_registry (zone, status);
create index if not exists idx_staff_registry_name on staff_registry (name);
create table if not exists advance_requests (
  id uuid primary key default gen_random_uuid(), submitted_at timestamptz not null default now(),
  staff_id text, staff_name text not null, staff_role text, app_date date, amount numeric(14,2) not null,
  approval text not null default 'Pending', comment text, zone text, code text, account text,
  decided_by text, decided_at timestamptz,
  created_by text, created_at timestamptz not null default now(),
  upload_date date, upload_batch uuid,
  -- RUN-ME-045: the role and code that FILED the request -- what the approval desk routes on.
  req_role text, req_code text
);
create index if not exists idx_advance_requests_at on advance_requests (submitted_at desc);
create index if not exists idx_advance_requests_zone on advance_requests (zone, approval, submitted_at desc);
create index if not exists idx_advance_requests_staff on advance_requests (staff_id, submitted_at desc);
create index if not exists idx_advance_requests_req on advance_requests (req_code, approval, submitted_at desc);

-- =====================================================================================
-- HOPE CALLS -- one table for logs, no weekly archive gymnastics needed. Postgres
-- doesn't have a 10-million-cell ceiling; this can hold years of call history and
-- still answer "this week's totals" instantly off the index below.
-- =====================================================================================

create table if not exists call_users (
  user_id text primary key,
  name text,
  team text references teams(team),
  role text,
  is_leader boolean not null default false,
  leader_teams text[],
  device_id text,
  phone text unique,
  registered_at timestamptz not null default now(),
  last_sync timestamptz,
  last_ts bigint,
  -- The officer's own last-known position, sent by HOPE Calls while the app is open (api_callBeat).
  -- Same four columns, same meaning, as access_codes and devices carry; see
  -- db/RUN-ME-2026-10-17-call-locations.sql for the ALTER an already-live database runs.
  last_lat double precision,
  last_lng double precision,
  last_loc_acc integer,           -- metres, as the handset reported
  last_loc_at timestamptz,        -- when the FIX was taken, not when it was sent
  -- The staff_registry id HOPE Calls' own register() verified (phone matched, status Active)
  -- at this handset's last sign-in; null for a leader's handset. See
  -- db/RUN-ME-2026-12-12-call-users-staff-id.sql for the ALTER an already-live database runs.
  staff_id text
);

create table if not exists call_logs (
  id text primary key,             -- deterministic hash id, same scheme as before: dedup by construction, not by a lock racing a read
  user_id text references call_users(user_id),
  officer text,
  team text,
  phone text,
  direction text check (direction in ('IN','OUT')),
  call_date date not null,
  call_time time,
  duration integer default 0,
  portfolio boolean default false,
  match_type text,
  ref text,
  customer text,
  synced_at timestamptz not null default now(),
  outcome text check (outcome in ('CONNECTED','MISSED','REJECTED','BLOCKED')),
  category text check (category in ('EXPECTED','DEFAULTER'))
);
create index if not exists idx_call_logs_date_team on call_logs(call_date, team);
create index if not exists idx_call_logs_user_date on call_logs(user_id, call_date);

-- Where each customer and guarantor is: the point an officer pinned from the HOPE Calls card
-- (api_callCustPin). One row per (customer's DOCKET KEY, party), party 'C' = customer, 'G' =
-- guarantor, so the point follows the customer from one loan to the next; `ref` is the loan it
-- was last pinned under. Pinning again replaces it and keeps the old point in `hist`. See
-- db/RUN-ME-2026-10-19-docket-keys.sql for what an already-live database runs.
create table if not exists customer_locations (
  docket_key text not null,
  party text not null default 'C' check (party in ('C', 'G')),
  ref text not null,
  team text,
  full_name text,
  lat double precision not null,
  lng double precision not null,
  acc integer,                    -- metres, as the handset reported
  saved_by text,
  saved_at timestamptz not null default now(),
  -- Every point this row replaced, oldest first: [{lat, lng, acc, by, at}] -- so a fake pin cannot erase the
  -- real one. See db/RUN-ME-2026-10-18c-location-history.sql.
  hist jsonb not null default '[]'::jsonb,
  primary key (docket_key, party)
);

-- =====================================================================================
-- ANNOUNCEMENTS (image and/or text takeover)
-- =====================================================================================

create table if not exists announcement (
  id boolean primary key default true check (id),   -- singleton row pattern -- there's only ever one active announcement
  image_url text,
  text text,
  is_on boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into announcement (id) values (true) on conflict do nothing;

-- =====================================================================================
-- Row Level Security -- OFF by default here since access control currently lives in
-- your access-code layer at the API level (see api/lib/auth.ts), matching how Code.gs
-- does it today. Turn RLS on per-table once the API layer is trusted end-to-end; see
-- ARCHITECTURE.md "Auth" section for the two supported paths.
-- =====================================================================================
