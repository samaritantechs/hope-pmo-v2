-- RUN-ME-122: READ ONLY. Every NIDA number that stands on the cards of MORE THAN ONE staff in HR staff data.
-- Changes nothing. It prints no whole NIDA number: each is shown as its last four digits and how many digits it has,
-- with a group number so that two groups are never read as one. Handbook Part 252, ledger A119.
-- Why: from 21 Dec 2026 HR staff data does not let a NIDA number be added or edited onto a second card, and offers a merge
-- instead. What the book already holds is not touched by that rule, so this lists it, one row for each card, so that each
-- group can be settled by hand: the same person filed twice, or a wrong NIDA typed on one card.
-- A NIDA is read as the digits it holds, the way the portal reads it. A number with no digit but zeros is no number and never
-- counts, and neither does an empty one. Inactive cards are listed too: a person who left and came back is the commonest pair.
-- What to do with a group is for the owner to say, never for a script: switch one card off, or correct the NIDA on the wrong one.
-- The answer has ten columns. The first two are the same on every row: how many NIDA numbers are shared, and how many cards are in them.
begin read only;
with c as (select s.id, s.name, s.zone, s.role, s.status, s.reg_date, regexp_replace(coalesce(s.nida, ''), '[^0-9]', '', 'g') as d from public.staff_registry s),
k as (select c.*, count(*) over (partition by c.d) as holders from c where c.d ~ '[1-9]'),
dup as (select k.*, dense_rank() over (order by k.d collate "C") as grp from k where k.holders > 1),
tot as (select count(distinct dup.grp) as numbers_shared, count(*) as cards_involved from dup),
res as (select t.numbers_shared::text as numbers_shared, t.cards_involved::text as cards_involved, d.grp::text as group_no, 'ends ' || right(d.d, 4) || ', ' || length(d.d) || ' digits' as nida_masked, d.id as staff_id, d.name as name, coalesce(d.zone, '') as zone, coalesce(d.role, '') as role, coalesce(d.status, '') as status, coalesce(d.reg_date::text, '') as started, d.grp as o1, case when upper(coalesce(d.status, '')) = 'ACTIVE' then 0 else 1 end as o2 from dup d cross join tot t),
fin as (select r.numbers_shared, r.cards_involved, r.group_no, r.nida_masked, r.staff_id, r.name, r.zone, r.role, r.status, r.started, r.o1, r.o2 from res r union all select '0', '0', '-', 'NO NIDA NUMBER IS ON MORE THAN ONE CARD', '', '', '', '', '', '', 0, 0 where not exists (select 1 from dup))
select f.numbers_shared, f.cards_involved, f.group_no, f.nida_masked, f.staff_id, f.name, f.zone, f.role, f.status, f.started from fin f order by f.o1, f.o2, f.staff_id collate "C";
commit;
-- END OF RUN-ME-122
