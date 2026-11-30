/* A REQUEST'S NAME IS LOOKED UP AS AN OWN PROPERTY OF THE TABLE, NEVER AS AN INHERITED ONE
   (handbook Part 179, addendum 4; found by a second read of the circled 18 on 30 Nov 2026).

   Each of the three doors (the call app's, the portal's, HOPE Loan's) keeps its functions in a plain object and takes the name of the one to run out of the request
   body. A plain object also answers to every name Object.prototype carries: HANDLERS['constructor'] was `Object`, which called with (db, ...) returns its first argument,
   the DATABASE CLIENT, holder of the service-role key, and /api/call asks for no sign-in at all. The response was a 500 only because JSON could not serialise the client
   (its auth object is circular): a property of a library, not a rule of ours. An admin's code or a view-only code reached the same line at the portal.

   ONE definition, here: a name is text and is a key the table itself holds. Anything else is not a function of ours and is refused as unknown (a 400), without touching
   the database. The sweep in test/door-names.test.mjs runs every name Object.prototype has through all three doors with a database that throws if it is looked at.

   Cost: one string test and one hasOwnProperty on each request. No read, no wait. */
export function ownEntry(table, name) {
  if (typeof name !== 'string') return undefined;
  return Object.prototype.hasOwnProperty.call(table, name) ? table[name] : undefined;
}

/* What an "unknown name" refusal says of the name: the text itself when it is text (as it always did), else only what KIND of thing it was, because a body can carry an
   object whose own toString throws, and building the refusal from it would turn a 400 into a 500. */
export function nameText(name) {
  return typeof name === 'string' ? name : typeof name;
}
