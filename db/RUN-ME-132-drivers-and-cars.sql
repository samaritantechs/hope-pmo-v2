-- RUN-ME-132: drivers and their cars. One new column on the staff register, two small tables and a private place for the photos.
-- The owner, 12 Dec 2026, the tasking, item 9: a GMO assigns a driver for each team, and a driver gets a car switch that opens the fleet reports.
-- driver_of is the team a person drives for, on their own staff card. One team has one driver: choosing a new one takes the mark off the old one.
-- fleet_vehicles holds the car of each team by its plate number. fleet_logs holds the reports a driver sends: mileage, fuel, car wash and faults.
-- The photos of those reports are kept in a private storage bucket called fleet-photos, not in a table.
-- It changes no other row and no figure anywhere. Until it is run no driver can be chosen and nothing else changes.
-- Safe to run again: nothing is changed twice.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW tab of the SQL editor, and press Run. It prints one row reading 1, 2, 1.
alter table public.staff_registry add column if not exists driver_of text;
create unique index if not exists staff_registry_one_driver_per_team on public.staff_registry (driver_of) where driver_of is not null;
create table if not exists public.fleet_vehicles (plate text primary key, team text, active boolean not null default true, odometer integer, updated_by text, updated_at timestamptz not null default now());
create index if not exists fleet_vehicles_by_team on public.fleet_vehicles (team);
create table if not exists public.fleet_logs (id uuid primary key, report uuid not null, kind text not null check (kind in ('morning', 'evening', 'fuel', 'wash', 'fault')), day date not null, at timestamptz not null default now(), staff_id text not null, driver text, plate text not null, team text, odometer integer, litres numeric, cost numeric, oil_ok boolean, water_ok boolean, tyres_ok boolean, note text, photos integer not null default 0);
create unique index if not exists fleet_logs_once_a_day on public.fleet_logs (plate, day, kind) where kind in ('morning', 'evening', 'wash');
create index if not exists fleet_logs_by_day on public.fleet_logs (day);
create index if not exists fleet_logs_by_report on public.fleet_logs (report);
alter table public.fleet_vehicles enable row level security;
alter table public.fleet_logs enable row level security;
grant select, insert, update, delete on table public.fleet_vehicles, public.fleet_logs to service_role;
insert into storage.buckets (id, name, public) values ('fleet-photos', 'fleet-photos', false) on conflict (id) do nothing;
select (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'staff_registry' and column_name = 'driver_of') as driver_column, (select count(*) from information_schema.tables where table_schema = 'public' and table_name in ('fleet_vehicles', 'fleet_logs')) as fleet_tables, (select count(*) from storage.buckets where id = 'fleet-photos') as photo_bucket;
-- UNDO, alone, in a new tab: drop table if exists public.fleet_logs, public.fleet_vehicles;
-- END OF RUN-ME-132
