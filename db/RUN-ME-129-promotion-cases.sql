-- RUN-ME-129: two small tables, promotion_cases and promotion_ratings, for the promotion recommendations card of the Hope Admin tab. It changes no other row and no figure anywhere.
-- The owner, 12 Dec 2026, the tasking, item 21: an admin promotion-recommendation workflow that notifies chosen roles, takes their comments and shows an average of their ratings on a scale.
-- A case is one person put forward: who, the roles asked, the scale it is rated on, the note of the admin, and later how it was closed. A rating is one asked person with a number and a comment on one case.
-- It is what people said, not a decision. A case promotes nobody and changes no role, pay or points: a role is changed on the access code in Settings, as before.
-- A closed case stays here with its outcome. The screens never delete a row.
-- The same press of Save twice is one case: the page sends one number for each opening of its form, and the id of the case is made from it.
-- A person has at most one open case at a time: the database holds that, whoever presses, and the screen says so.
-- UNTIL THIS FILE IS RUN the card on Hope Admin says so and names this file, and nobody is asked for a rating. Nothing else changes.
-- Safe to run again: nothing is changed twice.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW tab of the SQL editor, and press Run. It prints one row saying both tables exist.
create table if not exists public.promotion_cases (id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), staff_id text, staff_name text not null, staff_role text, zone text, proposed_role text, roles text[] not null, scale_max int not null default 5, note text, opened_by text not null, opened_role text, status text not null default 'open', outcome text, outcome_note text, closed_by text, closed_at timestamptz);
create table if not exists public.promotion_ratings (case_id uuid not null references public.promotion_cases(id) on delete cascade, rater_key text not null, rater_name text not null, rater_role text not null, rating int not null, comment text, rated_at timestamptz not null default now(), primary key (case_id, rater_key));
create index if not exists promotion_cases_by_day on public.promotion_cases (created_at desc);
create unique index if not exists promotion_cases_one_open on public.promotion_cases (staff_id) where status = 'open';
alter table public.promotion_cases enable row level security;
alter table public.promotion_ratings enable row level security;
grant select, insert, update on table public.promotion_cases to service_role;
grant select, insert, update on table public.promotion_ratings to service_role;
select (select count(*) from information_schema.tables where table_schema = 'public' and table_name in ('promotion_cases', 'promotion_ratings')) = 2 as promotion_tables_exist;
-- UNDO, alone, in a new tab: drop table if exists public.promotion_ratings; drop table if exists public.promotion_cases;
-- END OF RUN-ME-129
