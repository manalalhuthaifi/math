import { sql } from '../lib/db.js';
import { isTeacher } from '../lib/auth.js';

// قائمة الطالبات مع تقدمهن، للمعلمة فقط
export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'method' });
  if (!isTeacher(req)) return res.status(401).json({ error: 'unauthenticated' });

  const rows = await sql`SELECT s.username, s.full_name, s.class_name, p.state, p.updated_at
                         FROM students s LEFT JOIN progress p ON p.student_id = s.id
                         ORDER BY s.class_name, s.full_name`;

  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({
    students: rows.map((r) => ({
      username: r.username,
      name: r.full_name,
      class: r.class_name,
      stars: (r.state && r.state.stars) || {},
      done: (r.state && r.state.done) || {},
      tries: (r.state && r.state.tries) || {},
      runs: (r.state && r.state.runs) || {},
      updatedAt: r.updated_at,
    })),
  });
}
