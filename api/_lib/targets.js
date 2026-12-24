/* THE SALES TARGET BUILT IN, for when Settings holds none -- one set of numbers, read by every screen.

     "sales target is 25m a week per team - daily 5m"                        -- the owner, 24 December 2026

   A week is five working days (the Dashboard divides the week by five for a day) and a month is four weeks (the month report, the annual
   deck, the phone's month strip and HOPE Calls' own strip). A figure typed in Settings always wins: SALES_TARGET_WEEKLY (else the older
   SALES_TARGET) for the portal, SALES_TARGET_MONTHLY for HOPE Calls' strip. The Settings card shows the same two as its starting values
   (public/mod/admin.js), held equal to these by test/sales-target.test.mjs. Until 24 December the built-in week was 100,000,000. */
export const SALES_TARGET_DAILY = 5000000;
export const SALES_TARGET_WEEKLY_DEFAULT = SALES_TARGET_DAILY * 5;
export const SALES_TARGET_MONTHLY_DEFAULT = SALES_TARGET_WEEKLY_DEFAULT * 4;
