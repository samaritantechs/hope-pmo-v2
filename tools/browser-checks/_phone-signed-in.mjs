/* AN OFFICER WHO IS SIGNED IN AND WHOSE HR RECORD IS WHOLE, for the kept checks of the phone page (public/call.html).

   Two things the page does at open are the page working, and not what these checks are about:

   1. THE WEEKLY SIGN-OUT (handbook Part 211, 12 Dec 2026): the page signs a handset out when the week it stored at its last sign-in is not the
      current one, and a fresh browser has stored none. `signedInThisWeek(ctx)` stores the very key the page computes (lastFridayKey_: the date of
      the last Friday in East Africa time) before the page's own scripts run.
   2. THE HR DETAILS DIALOG (handbook Part 225, 14 Dec 2026): an officer whose record in HR's registry lacks a detail is asked for it at open, in a
      sheet that covers the screen. `WHOLE_STAFF` is every one of those details, made up, to spread into the check's staff_registry row.

   And since Part 210 (12 Dec 2026) an officer registers with the staff ID HR's registry holds, so each check's book has a staff_registry row and
   registers with its ID. One definition of the two helpers, imported by the checks that open the phone page; a check that is ABOUT the weekly
   sign-out or the HR dialog does not use the matching one. Every value below is made up. */
const stampThisWeek = name => ctx => ctx.addInitScript(key => {
  var d = new Date(Date.now() + 3 * 3600 * 1000), iso = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() - (iso >= 5 ? iso - 5 : iso + 2));
  try { localStorage.setItem(key, d.toISOString().slice(0, 10)); } catch (e) { /* no storage: the page will say so itself */ }
}, name);
export const signedInThisWeek = stampThisWeek('hcWeek');
/* THE PHONE OPENS IN ENGLISH and EN / SW gives Swahili (handbook Part 345). A check written against the Swahili words, and not about the language itself, reads the phone in
   Swahili: what each language shows is held by call-one-language.mjs. */
export const speaksSwahili = ctx => ctx.addInitScript(() => { try { localStorage.setItem('hopeLang2', 'sw'); } catch (e) { /* no storage: the page opens in English */ } });
/* THE PORTAL'S TWIN (public/app.html keeps the same key under `hopeCodeWeek`, stamped by start()): for a check that hands the portal a KEPT code (localStorage hopeCode)
   and is not about the weekly sign-out. A check that types the code, or calls start() itself, needs neither. */
export const portalSignedInThisWeek = stampThisWeek('hopeCodeWeek');
export const WHOLE_STAFF = Object.freeze({
  phone2: '0713000002', residence: 'MTAA WA MFANO', bank: 'BENKI YA MFANO', account: 'AKAUNTI-MFANO-1', nida: '19900101-00000-00001-01', birth_date: '1990-01-01',
  guarantor1: 'MDHAMINI WA KWANZA', guarantor1_phone: '0714000003', guarantor2: 'MDHAMINI WA PILI', guarantor2_phone: '0715000004', tin: 'TIN-MFANO-1', nssf: 'NSSF-MFANO-1',
});
