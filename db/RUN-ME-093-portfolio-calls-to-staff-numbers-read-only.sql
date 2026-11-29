-- RUN-ME-093: WHICH PORTFOLIO CALLS WENT TO A STAFF NUMBER? READ-ONLY. 29 Nov 2026 (handbook Part 172). ONE paste, in a NEW tab. Changes nothing, takes no lock.
-- "PMO called a manager and the portifolio talktime minutes raised!" -- the owner, 29 Nov 2026.
-- WHY: Portfolio talk is the talk on calls the phone stamped PORTFOLIO when it synced: the number matched a customer's number, a guarantor's, or one recorded under
-- Ana namba nyingine, on the officer's own teams. Nothing in the app leaves a STAFF number out of that, so a call to a manager counts as portfolio talk exactly when
-- his number is on one of those lists. This lists the calls where that happened, so that you see WHICH number it was, and then decide what to do about it.
-- WHAT IT LISTS: the last 14 days (call logs are kept about two weeks). Every portfolio call whose number is ALSO a staff number: the HR registry (phone, second
-- phone), a team's leader numbers on Teams & Staff, or an officer's own handset (the number it registered with). One row for each officer, staff number and customer
-- REF the call was tied to: dials, talk seconds, days. The first two rows are the totals, so that you see how much of all portfolio talk this is.
-- WHAT IT PRINTS: the officer as the phone logged them, which list the number is on, the staff ID (or the team, or the handset's id), the staff's role and zone,
-- the customer REF. No phone number and no customer's name. At most 100 rows, the most talk first.
-- TO LOOK FURTHER: open that customer REF (Def tab, search the REF): the number it holds under Ana namba nyingine, or its guarantor's, is the staff number.
-- WHAT IT COSTS: one read of the last 14 days of call_logs (portfolio calls only) and of the staff registry. Nothing is written, nothing is locked.
with s as materialized (
select x.src, x.who, x.role, x.zone,
right(regexp_replace(case when x.d like '255%' then substr(x.d, 4) else x.d end, '^0+', ''), 9) as num
from (
select 'HR registry: phone' as src, r.id as who, coalesce(r.role, '') || case when r.status = 'Inactive' then ' (Inactive)' else '' end as role, r.zone as zone, regexp_replace(coalesce(r.phone, ''), '\D', '', 'g') as d
from public.staff_registry r
union all
select 'HR registry: second phone', r.id, coalesce(r.role, '') || case when r.status = 'Inactive' then ' (Inactive)' else '' end, r.zone, regexp_replace(coalesce(r.phone2, ''), '\D', '', 'g')
from public.staff_registry r
union all
select 'Teams & Staff: ' || e.key, t.team, '', to_jsonb(t)->>'zone', regexp_replace(coalesce(e.value, ''), '\D', '', 'g')
from public.teams t cross join lateral jsonb_each_text(to_jsonb(t)) e
where e.key ~ '_no$'
union all
select 'an officer''s own handset', u.user_id, coalesce(u.role, ''), u.team, regexp_replace(coalesce(u.phone, ''), '\D', '', 'g')
from public.call_users u
) x
),
c as materialized (
select l.officer, l.ref, l.phone, coalesce(l.duration, 0) as secs, l.call_date
from public.call_logs l
where l.portfolio and l.call_date >= current_date - 13
),
h as (
select c.officer, s.src, s.who, s.role, s.zone, c.ref, c.secs, c.call_date
from c join s on s.num = c.phone and length(s.num) >= 7
)
select r.what, r.officer, r.staff, r.role, r.zone_or_team, r.ref, r.dials, r.talk_seconds, r.days, r.first_day, r.last_day
from (
select 0 as k, 0::bigint as sort_secs, 'ALL PORTFOLIO CALLS, last 14 days' as what, '' as officer, '' as staff, '' as role, '' as zone_or_team, '' as ref,
count(*)::text as dials, coalesce(sum(secs), 0)::text as talk_seconds, count(distinct call_date)::text as days, coalesce(min(call_date)::text, '') as first_day, coalesce(max(call_date)::text, '') as last_day
from c
union all
select 1, 0, 'OF THEM, TO A STAFF NUMBER (any list below, each call once)', '', '', '', '', '',
count(*)::text, coalesce(sum(secs), 0)::text, count(distinct call_date)::text, coalesce(min(call_date)::text, ''), coalesce(max(call_date)::text, '')
from c
where exists (select 1 from s where s.num = c.phone and length(s.num) >= 7)
union all
(select 2, sum(h.secs), h.src, h.officer, h.who, coalesce(h.role, ''), coalesce(h.zone, ''), coalesce(h.ref, ''),
count(*)::text, sum(h.secs)::text, count(distinct h.call_date)::text, min(h.call_date)::text, max(h.call_date)::text
from h
group by h.src, h.officer, h.who, h.role, h.zone, h.ref
order by sum(h.secs) desc, h.src, h.officer, h.who, h.ref
limit 100)
) r
order by r.k, r.sort_secs desc, r.what, r.officer, r.staff, r.ref;
-- END OF RUN-ME-093
