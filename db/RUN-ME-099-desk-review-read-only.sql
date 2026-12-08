-- =====================================================================================
-- RUN-ME-099: FOUR CHECKS FOR THE CLAUDIAN-PMO DESKS (advance and leave approval) -- READ-ONLY.
-- Changes nothing. Pasted in a NEW tab of the SQL editor. Prints counts and words only, except
-- part d, which prints the name a few access codes share, so that the owner can see them.
--
-- "Always Use sql for anything you can't directly reach" -- the owner, 2 Dec 2026
-- (docs/HANDOFF.md Part 205: the review of the desks after #890)
--
-- a  THE APPROVAL WORDS IN THE BOOK. The desks read Pending, Approved, Disapproved and Expired. The
--    importer writes Pending for any word it does not know, so a word printed here that is not one
--    of those four (or a spelling of one, such as "approved " with a space) is a request the desk
--    does not show as it should. Say which words you see.
-- c  OLD PENDING AND EXPIRED REQUESTS, before this East Africa month. The desk's older read scans
--    every one of these (no zone, no paging): the count is how much that read must carry.
-- d  ACCESS CODES THAT SHARE A NAME (case and spaces at the ends aside). The desks tell one
--    person's decisions from another's by the name typed at the decision: two codes with one name
--    in one zone cannot be told apart. Say if a name is listed, and whether its codes are one person.
-- e  THE TIME ZONE OF THIS DATABASE. The desks read the East Africa day by its own clock, so this
--    is information only (the fix does not depend on it).
-- =====================================================================================

begin read only;

select 'a  approval words' as part, 'advance' as desk, approval as value, count(*) as n
from advance_requests group by approval
union all
select 'a  approval words', 'leave', approval, count(*)
from leave_requests group by approval
union all
select 'c  old pending or expired, before this East Africa month', 'advance', approval, count(*)
from advance_requests
where approval in ('Pending', 'Expired')
and submitted_at < (date_trunc('month', now() at time zone 'Africa/Dar_es_Salaam') at time zone 'Africa/Dar_es_Salaam')
group by approval
union all
select 'c  old pending or expired, before this East Africa month', 'leave', approval, count(*)
from leave_requests
where approval in ('Pending', 'Expired')
and submitted_at < (date_trunc('month', now() at time zone 'Africa/Dar_es_Salaam') at time zone 'Africa/Dar_es_Salaam')
group by approval
union all
select 'd  access codes that share a name', 'access_codes', upper(trim(name)), count(*)
from access_codes
group by upper(trim(name))
having count(*) > 1
union all
select 'e  time zone of this database', 'session', current_setting('TIMEZONE'), 0
order by 1, 2, 3;

commit;

-- END OF RUN-ME-099 (nothing was changed: the whole text ran inside a read only transaction)
