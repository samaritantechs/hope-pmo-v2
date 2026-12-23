/* THE WORDS A PERSON WHO IS NOT THE AUDIT MUST NEVER READ (handbook Part 177) -- one list, read by every test that looks at what staff are given.

     "Brother staff must not know of write off or kufuta deni. They just know it's extra followup of those customers. It's just the audit committee with access to the nav so as to
      supervise what's going on .. and that's why we never omit those customers from defaulters lists so that staff deal with them forever bro"   -- the owner, 30 Nov 2026

   Two lists, because two kinds of thing are read:
     STAFF_WORDS    the words of the write-off itself, wherever staff could meet them: a screen, a toast, an error, an answer's JSON (its keys and its values).
     STAFF_CHECKLIST  those and the audit's own vocabulary besides (the direct list, a confirmation, what is left out of a total): for the checklist and everything it says, where nothing
                    of the audit has any business at all. */
export const STAFF_WORDS = [
  [/write[\s_-]?off/i, 'write-off'],
  [/written[\s_-]?off/i, 'written off'],
  [/kufut/i, 'kufuta / kufutwa'],
  [/futwa/i, 'waliofutwa'],
  [/wo_amt|wo_n\b|writtenOff|WrittenOff|writeoff/, 'the left-out fields'],
];
export const STAFF_CHECKLIST = STAFF_WORDS.concat([
  [/direct[\s_-]?list|onDirectList|orodha ya moja kwa moja/i, 'the direct list'],
  [/thibitish|confirmed|confirmation|uthibitisho/i, 'a confirmation'],
  [/left out of|leftOut|imeondolewa kwenye jumla|jumla ya timu/i, 'what is left out of a total'],
  [/\baudit/i, 'the audit'],
  [/ukaguzi/i, 'ukaguzi'],
  [/\brule\b/i, 'the rule'],
]);
/* THE WORDS OF THE PHONE'S READING that the person who asks for MB must never meet (the owner, 23 Dec 2026, handbook Part 300):

     "You can't tell people kutoa ruhusa ya matumizi ya data, that's office info due they use company phones and simcards just tell them allow auto updates it's enough bro.. check everywhere
      that umezua taharuki and make things right bro"

   For the card and the module's source, the server's answers to the person and the helper's words for the Advance request screen. The accountants' and the report screens keep their own words. */
export const DATA_WORDS = [
  [/usage access|ufikiaji wa matumizi/i, 'Usage access'],
  [/data usage|data use\b|mobile data|matumizi ya data|data ya (simu|matumizi)|matumizi ya bando/i, 'data use'],
  [/instagram|telegram|facebook|tiktok/i, 'the list of apps'],
  [/biggest (data )?apps?|apps? that (used|uses)|programu (iliyotumia|zilizotumia|kubwa)|zilizotumia data/i, 'which apps used data'],
  [/apps that refuse|programu zinazokata/i, 'the refusing list'],
  [/\b(read(s|ing)?|soma|inasoma|kusoma|yaliyosomwa|zilizosomwa)\b[^.\n]{0,30}(\bapps?\b|programu)/i, 'that apps are read'],
];
/** Every forbidden word found in `text`, as [label, the text around it]. Empty when there is none. */
export function findWords(text, list = STAFF_CHECKLIST) {
  const s = String(text);
  const out = [];
  for (const [re, label] of list) {
    const m = re.exec(s);
    if (m) out.push([label, s.slice(Math.max(0, m.index - 40), m.index + String(m[0]).length + 40)]);
  }
  return out;
}
