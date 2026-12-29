/* COMMENTS ARE ADDED TO, NEVER TAKEN AWAY.

   The owner, 29 Dec 2026: "Don't allow removing comment bro! Someone can add content not deleting".

   One rule for every box a person types a comment into and saves over: what is stored stays, and new words go after it. The follow-up
   comment log needs none of this (every comment there is its own row). Pure, no imports. */

/** What is stored after a save. `before` is what is stored now; a page sends `add` (only the new words) or, if it was opened before this rule,
    the whole box as `sent`; `stamp` (who and when) goes in front of words added after earlier ones, and in front of any sent as `add`; `sep` goes between (a box kept on one line passes its own). */
export function addOnly(before, { add, sent } = {}, stamp = '', sep = '\n') {
  const old = String(before == null ? '' : before);
  if (add !== undefined) return add ? (old ? old + sep : '') + stamp + add : old;
  const all = String(sent == null ? '' : sent);
  if (!all || old.includes(all)) return old;   // nothing new: words taken out of the box stay stored
  if (all.startsWith(old)) return all;         // typed after what was there, or the very first words
  return old + sep + stamp + all;              // changed in the middle: the old stays and this goes after it
}
