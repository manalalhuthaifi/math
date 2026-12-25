import { sql } from '../lib/db.js';
import { currentStudentId } from '../lib/auth.js';

const MAX_BODY_KEYS = 200;

// ننظّف الحالة القادمة من المتصفح ونقبل الحقول المعروفة فقط
function cleanState(input) {
  if (!input || typeof input !== 'object') return null;
  const out = { stars: {}, done: {}, seenWorld: {}, seenFinal: !!input.seenFinal, muted: !!input.muted, tries: {}, runs: {} };
  const pick = (src, fn, dst) => {
    if (!src || typeof src !== 'object') return;
    for (const [k, v] of Object.entries(src).slice(0, MAX_BODY_KEYS)) {
      if (k.length > 100) continue;
      const val = fn(v);
      if (val !== null) dst[k] = val;
    }
  };
  pick(input.stars, (v) => (Number.isInteger(v) && v >= 0 && v <= 10 ? v : null), out.stars);
  pick(input.done, (v) => (v === true ? true : null), out.done);
  pick(input.seenWorld, (v) => (v === true ? true : null), out.seenWorld);
  pick(input.runs, (v) => (Number.isInteger(v) && v > 0 && v <= 1000 ? v : null), out.runs);
  pick(input.tries, (v) => {
    const q = {};
    pick(v, (n) => (n === 1 || n === 2 || n === 3 ? n : null), q);
    return q;
  }, out.tries);
  return out;
}

export default async function handler(req, res) {
  const id = currentStudentId(req);
  if (!id) return res.status(401).json({ error: 'unauthenticated' });

  if (req.method === 'GET') {
    const rows = await sql`SELECT state FROM progress WHERE student_id = ${id}`;
    return res.status(200).json({ state: rows[0] ? rows[0].state : null });
  }

  if (req.method === 'PUT') {
    const state = cleanState((req.body || {}).state);
    if (!state) return res.status(400).json({ error: 'bad_request' });
    await sql`INSERT INTO progress (student_id, state, updated_at)
              VALUES (${id}, ${JSON.stringify(state)}::jsonb, now())
              ON CONFLICT (student_id)
              DO UPDATE SET state = EXCLUDED.state, updated_at = now()`;
    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: 'method' });
}
