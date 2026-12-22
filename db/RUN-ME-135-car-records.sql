-- RUN-ME-135: the rest of the car records. A status and the garage cost on each fault, a fuel card for each team, and room for tyre, accident, equipment and licence reports.
-- The owner, 12 Dec 2026, the tasking, item 9: the old fleet app is rebuilt in this system. These are the records it kept that were not yet built.
-- It adds five columns to fleet_logs, one small table of fuel cards, one function that adds up what each card has spent since its balance was set, and two tips on the Magari screen.
-- It changes no figure anywhere. Until it is run the cars show as they do now, and the new fault, fuel card and licence screens say this file is waiting.
-- It needs RUN-ME-132 first. Safe to run again: nothing is changed twice.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW tab of the SQL editor, and press Run. It prints one row reading 5, true, true.
alter table public.fleet_logs add column if not exists details jsonb;
alter table public.fleet_logs add column if not exists status text default 'pending';
alter table public.fleet_logs add column if not exists repair_cost numeric;
alter table public.fleet_logs add column if not exists closed_by text;
alter table public.fleet_logs add column if not exists closed_at timestamptz;
alter table public.fleet_logs drop constraint if exists fleet_logs_kind_check;
alter table public.fleet_logs add constraint fleet_logs_kind_check check (kind in ('morning', 'evening', 'fuel', 'wash', 'fault', 'tyre', 'accident', 'equipment', 'licence'));
create unique index if not exists fleet_logs_equipment_once on public.fleet_logs (plate, day) where kind = 'equipment';
create index if not exists fleet_logs_open_faults on public.fleet_logs (day) where kind = 'fault' and status in ('pending', 'garage');
create index if not exists fleet_logs_fuel_by_team on public.fleet_logs (team, at) where kind = 'fuel';
create index if not exists fleet_logs_licences on public.fleet_logs (plate, at) where kind = 'licence';
create table if not exists public.fleet_fuel_cards (team text primary key, card_number text, balance numeric not null default 0, balance_at timestamptz not null default now(), updated_by text, updated_at timestamptz not null default now());
alter table public.fleet_fuel_cards enable row level security;
grant select, insert, update, delete on table public.fleet_fuel_cards to service_role;
create or replace function public.fleet_card_spend(p_teams text[]) returns table (team text, fills bigint, spent numeric) language sql stable set statement_timeout = '3s' begin atomic select c.team, count(l.id), coalesce(sum(l.cost), 0) from public.fleet_fuel_cards c left join public.fleet_logs l on l.team = c.team and l.kind = 'fuel' and l.at > c.balance_at where p_teams is null or c.team = any (p_teams) group by c.team; end;
revoke execute on function public.fleet_card_spend(text[]) from public, anon, authenticated;
grant execute on function public.fleet_card_spend(text[]) to service_role;
insert into public.hints (tab, message, sw_message) select 'fleet', 'Magari / Cars: Not repaired lists every fault still open, of any date, and Fuel cards shows what is left on each team card. The admin changes them.', 'Magari: Hazijarekebishwa inaonyesha kila hitilafu isiyorekebishwa ya tarehe yoyote, na Kadi za mafuta inaonyesha kilichobaki kwa kila timu. Admin pekee anabadilisha.' where not exists (select 1 from public.hints where tab = 'fleet' and message like 'Magari / Cars: Not repaired%');
insert into public.hints (tab, message, sw_message) select 'fleet', 'Magari / Cars: Licences shows each car and when its licence ends, those ending within 30 days first. Tap an accident to read it with its photos.', 'Magari: Leseni inaonyesha kila gari na lini leseni inaisha, zinazoisha ndani ya siku 30 kwanza. Gusa ajali kuisoma na picha zake.' where not exists (select 1 from public.hints where tab = 'fleet' and message like 'Magari / Cars: Licences%');
select (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'fleet_logs' and column_name in ('details', 'status', 'repair_cost', 'closed_by', 'closed_at')) as new_columns,
to_regclass('public.fleet_fuel_cards') is not null as fuel_card_table,
to_regprocedure('public.fleet_card_spend(text[])') is not null as fuel_card_sum;
-- UNDO, alone, in a new tab: drop function if exists public.fleet_card_spend; drop table if exists public.fleet_fuel_cards; The new columns can stay.
-- END OF RUN-ME-135
