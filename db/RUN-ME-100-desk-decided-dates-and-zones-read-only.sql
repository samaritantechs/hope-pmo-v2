-- =====================================================================================
-- RUN-ME-100: TWO COUNTS FOR THE OWNER'S OPEN QUESTIONS ON THE CLAUDIAN-PMO DESKS -- READ-ONLY.
-- Changes nothing. Pasted in a NEW tab of the SQL editor. Prints counts, words and dates only.
--
-- "Always Use sql for anything you can't directly reach" -- the owner, 2 Dec 2026
-- (docs/HANDOFF.md Part 205, addendum 2: the desk questions Q2 and Q4)
--
-- Q4  APPROVED OR DISAPPROVED WITH NO DECIDED DATE. The desks read the date of a decision from
--     decided_at. A request decided before the desks kept that date has none. Each line says how
--     many there are, out of how many were decided, and the first and last East Africa day of the
--     rows with no date.
-- Q2  ZONES AS TYPED. A desk reader holds the zones it is given, and a zone typed another way
--     falls outside them. Each zone is printed between brackets (a space at either end shows), with
--     its count, and with the key the desks compare by: upper case, the ends trimmed.
-- =====================================================================================

begin read only;

select 'Q4 no decided date' as part, 'advance' as desk, v.approval as value,
count(a.id) filter (where a.decided_at is null) as n,
'of ' || count(a.id) || ' in all; filed ' ||
coalesce(to_char((min(a.submitted_at) filter (where a.decided_at is null)) at time zone 'Africa/Dar_es_Salaam', 'YYYY-MM-DD'), '-') || ' to ' ||
coalesce(to_char((max(a.submitted_at) filter (where a.decided_at is null)) at time zone 'Africa/Dar_es_Salaam', 'YYYY-MM-DD'), '-') as note
from (values ('Approved'), ('Disapproved')) as v(approval)
left join advance_requests a on a.approval = v.approval
group by v.approval
union all
select 'Q4 no decided date', 'leave', v.approval,
count(a.id) filter (where a.decided_at is null),
'of ' || count(a.id) || ' in all; filed ' ||
coalesce(to_char((min(a.submitted_at) filter (where a.decided_at is null)) at time zone 'Africa/Dar_es_Salaam', 'YYYY-MM-DD'), '-') || ' to ' ||
coalesce(to_char((max(a.submitted_at) filter (where a.decided_at is null)) at time zone 'Africa/Dar_es_Salaam', 'YYYY-MM-DD'), '-')
from (values ('Approved'), ('Disapproved')) as v(approval)
left join leave_requests a on a.approval = v.approval
group by v.approval
union all
select 'Q2 zone as typed', 'registry', '[' || coalesce(zone, '') || ']', count(*), 'key ' || upper(trim(coalesce(zone, '')))
from staff_registry
group by zone
union all
select 'Q2 zone as typed', 'advance', '[' || coalesce(zone, '') || ']', count(*), 'key ' || upper(trim(coalesce(zone, '')))
from advance_requests
group by zone
union all
select 'Q2 zone as typed', 'leave', '[' || coalesce(zone, '') || ']', count(*), 'key ' || upper(trim(coalesce(zone, '')))
from leave_requests
group by zone
order by 1, 2, 3;

commit;

-- END OF RUN-ME-100 (nothing was changed: the whole text ran inside a read only transaction)
