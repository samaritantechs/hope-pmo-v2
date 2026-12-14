-- RUN-ME-106: one small table, followup_photos. It changes no other row and no figure anywhere.
-- The owner, 12 Dec 2026, the tasking, item 6: "followup photo capture (customer + guarantor, reusing HOPE Loan's own camera code) plus comments."
-- One row for every photo an officer takes of a customer or their guarantor during a follow-up visit, never overwritten and never deleted by the app:
-- the follow-up log (followup_comments) is already append-only, one row a visit, and this is the photo evidence of the same visits, kept the same way.
-- party is 'C' for the customer or 'G' for the guarantor. docket_key is filled only where the docket migration (RUN-ME-041a and on) is already in place,
-- so a photo taken against one loan of a customer is found against every loan of theirs, the same rule followup_comments and customer_locations already use.
-- UNTIL THIS FILE IS RUN the call app's camera button says so and names this file; nothing else on the phone changes.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW tab of the SQL editor, and press Run. It prints one row saying the table exists.
create table if not exists public.followup_photos (id uuid primary key default gen_random_uuid(), ref text not null, docket_key text, team text, party text not null default 'C' check (party in ('C','G')), photo text not null, photo_bytes int, camera_label text, taken_by text, taken_at timestamptz not null default now(), created_at timestamptz not null default now());
create index if not exists idx_fu_photos_ref on public.followup_photos(ref, taken_at desc);
create index if not exists idx_fu_photos_docket on public.followup_photos(docket_key, taken_at desc);
alter table public.followup_photos enable row level security;
grant select, insert, update, delete on table public.followup_photos to service_role;
select exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'followup_photos') as followup_photos_table_exists;
-- UNDO, alone, in a new tab: drop table if exists public.followup_photos;
-- END OF RUN-ME-106
