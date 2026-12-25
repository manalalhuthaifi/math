import { sql } from '../lib/db.js';
import {
  hashPassword, verifyPassword, issueSessionCookie,
  TEACHER_USERNAME, checkTeacherPassword, issueTeacherCookie,
} from '../lib/auth.js';

// نُحضّر تجزئة وهمية مرة واحدة، حتى لا يكشف الوقت هل اسم المستخدم موجود أم لا
const dummyHashPromise = hashPassword('not-a-real-password');

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });

  const body = req.body || {};
  const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!username || username.length > 40 || !password || password.length > 200) {
    return res.status(400).json({ error: 'bad_request' });
  }

  if (username === TEACHER_USERNAME) {
    if (!checkTeacherPassword(password)) {
      await new Promise((r) => setTimeout(r, 1000)); // نبطئ تخمين كلمة المرور
      return res.status(401).json({ error: 'invalid' });
    }
    issueTeacherCookie(res);
    return res.status(200).json({ role: 'teacher' });
  }

  const rows = await sql`SELECT id, full_name, class_name, password_hash
                         FROM students WHERE username = ${username}`;
  const student = rows[0];
  const ok = await verifyPassword(password, student ? student.password_hash : await dummyHashPromise);
  if (!student || !ok) return res.status(401).json({ error: 'invalid' });

  issueSessionCookie(res, student.id);
  return res.status(200).json({ name: student.full_name, class: student.class_name });
}
