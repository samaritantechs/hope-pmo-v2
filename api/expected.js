import { supabase, fetchAll } from './_lib/supabase.js';
import { gatedUserVia, teamAllowed, withApi } from './_lib/auth.js';
import { evidenceOf } from './_lib/link-gate.js';

// GET /api/expected?code=XXX&type=today&date=2026-07-22
//   type: 'today' | 'tomorrow' | 'yesterday' | 'initial'
export default withApi(async (req, res) => {
  const { code, type = 'today', date } = req.query;
  const user = await gatedUserVia(code, evidenceOf(req));      // and not through the web link, for a role picked in Settings

  let snapDate = date;
  if (!snapDate) {
    const { data: latest } = await supabase
      .from('repayment_snapshots')
      .select('snapshot_date')
      .eq('snapshot_type', type)
      .order('snapshot_date', { ascending: false }).limit(1).maybeSingle();
    snapDate = latest ? latest.snapshot_date : null;
  }

  const data = snapDate
    ? await fetchAll(() => supabase.from('repayment_snapshots').select('*').eq('snapshot_type', type).eq('snapshot_date', snapDate))
    : [];

  const rows = data.filter(r => teamAllowed(user, r.team));
  return { rows, count: rows.length };
});
