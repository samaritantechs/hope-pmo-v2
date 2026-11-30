import { supabase } from './_lib/supabase.js';
import { gatedUserVia, teamAllowed, withApi } from './_lib/auth.js';
import { evidenceOf } from './_lib/link-gate.js';

// GET /api/comments?code=XXX&ref=2202981621
export default withApi(async (req, res) => {
  const { code, ref } = req.query;
  const user = await gatedUserVia(code, evidenceOf(req));      // and not through the web link, for a role picked in Settings
  if (!ref) { const e = new Error('ref is required'); e.status = 400; throw e; }

  const { data: status } = await supabase.from('followup_status').select('team').eq('ref', ref).maybeSingle();
  if (status && !teamAllowed(user, status.team)) {
    const e = new Error(`You do not have access to team ${status.team}.`); e.status = 403; throw e;
  }

  const { data, error } = await supabase.from('followup_comments').select('*').eq('ref', ref).order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return { rows: data || [] };
});
