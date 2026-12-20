-- RUN-ME-117: the pictures of a follow-up imprest. It changes no other row and no figure anywhere.
-- The owner, 19 Dec 2026: photos capturing in customer cards should not be there unless the card has been opened from or during imprest filling.
-- A picture of a customer or of their guarantor is now taken only on a customer card opened from the customer list of a follow-up imprest, by the person whose imprest it is, while the trip is open.
-- This file gives the pictures table one more column, imprest_id, so that every picture says which imprest it was taken under.
-- It also makes the pictures table itself where db/RUN-ME-106 was never run, so this ONE file is enough either way: RUN-ME-106 need not be run.
-- It needs db/RUN-ME-107 for the customer list of a follow-up imprest: without that list there is no card to open and nothing here is used.
-- UNTIL THIS FILE IS RUN the picture box on that card says that pictures are not switched on and names this file. Nothing else changes.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW tab of the SQL editor, and press Run. It prints one row.
create table if not exists public.followup_photos (id uuid primary key default gen_random_uuid(), ref text not null, docket_key text, team text, party text not null default 'C' check (party in ('C','G')), photo text not null, photo_bytes int, camera_label text, taken_by text, taken_at timestamptz not null default now(), created_at timestamptz not null default now());
alter table public.followup_photos add column if not exists imprest_id uuid;
create index if not exists idx_fu_photos_ref on public.followup_photos(ref, taken_at desc);
create index if not exists idx_fu_photos_docket on public.followup_photos(docket_key, taken_at desc);
create index if not exists idx_fu_photos_imprest on public.followup_photos(imprest_id, ref);
alter table public.followup_photos enable row level security;
grant select, insert, update, delete on table public.followup_photos to service_role;
select exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'followup_photos') as pictures_table_exists, exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'followup_photos' and column_name = 'imprest_id') as imprest_id_column_exists, exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'imprest_followup_refs') as followup_list_table_exists, (select count(*) from public.followup_photos) as pictures_so_far;
-- UNDO, alone, in a new tab: alter table public.followup_photos drop column if exists imprest_id;
-- END OF RUN-ME-117
