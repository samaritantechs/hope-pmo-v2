import { supabase } from './_lib/supabase.js';
import { withApi } from './_lib/auth.js';
import { dataUse } from './_lib/data-use.js';

// POST /api/data-use   { dev, reading? }
// HOPE Calls sends the phone's mobile data figures here once a day (handbook Part 316). A door of its own on purpose: nothing is added to
// /api/call or /api/upload. The registered device id is the credential, the same one every call of the app rests on. All logic is in _lib/data-use.js.
export default withApi(async (req, res) => {
  if (req.method !== 'POST') { const e = new Error('Method not allowed'); e.status = 405; throw e; }
  return dataUse(supabase, req.body || {});
});
