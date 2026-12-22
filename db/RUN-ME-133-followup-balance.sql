-- RUN-ME-133: the loan balance beside the arrears in the follow-up register.
-- The owner, 22 Dec 2026: a second SMS button on the customer card, for the guarantor, that says the arrears and what is left of the loan.
-- The defaulters files carry both. The register kept the arrears only, so this adds the balance.
-- It then fills it for the customers on the list now, from the newest Current defaulters file of the last seven days. Every Current upload writes it after that.
-- It changes no other column and no figure anywhere. Safe to run again.
-- HOW TO RUN: paste ALL of it, down to the END line, in a NEW tab of the SQL editor, and press Run. It prints one row of two numbers.
-- If it says lock timeout, nothing was changed: run it again a minute later.
set local lock_timeout = '3s';
alter table public.followup_status add column if not exists balance numeric(14,2);
update public.followup_status f set balance = s.balance from (select distinct on (ref) ref, balance from public.defaulter_snapshots where snapshot_type = 'current' and snapshot_date >= current_date - 7 order by ref, snapshot_date desc, created_at desc) s where s.ref = f.ref and s.balance is not null and f.balance is distinct from s.balance and (f.status is not null or f.arrears is not null);
notify pgrst, 'reload schema';
select count(*) as customers_on_the_list, count(balance) as with_a_balance from public.followup_status where status is not null or arrears is not null;
-- UNDO, alone, in a new tab: alter table public.followup_status drop column if exists balance;
-- END OF RUN-ME-133
