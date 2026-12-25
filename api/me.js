import { sql } from '../lib/db.js';
import { currentStudentId, isTeacher } from '../lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'method' });

  if (isTeacher(req)) return res.status(200).json({ role: 'teacher' });

  const id = currentStudentId(req);
  if (!id) return res.status(401).json({ error: 'unauthenticated' });

  const rows = await sql`SELECT full_name, class_name FROM students WHERE id = ${id}`;
  if (!rows[0]) return res.status(401).json({ error: 'unauthenticated' });

  return res.status(200).json({ name: rows[0].full_name, class: rows[0].class_name });
}
