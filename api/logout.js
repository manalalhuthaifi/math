import { clearSessionCookie } from '../lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  clearSessionCookie(res);
  return res.status(200).json({ ok: true });
}
