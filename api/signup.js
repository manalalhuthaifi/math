import { sql } from '../lib/db.js';
import { hashPassword, issueSessionCookie, TEACHER_USERNAME } from '../lib/auth.js';

const USERNAME_RE = /^[a-z0-9._-]{3,40}$/;
const CLASSES = ['أولى ثاني', 'أولى ثالث'];

// تسجيل حساب جديد تملؤه الطالبة بنفسها، ثم تُسجَّل دخولها مباشرة
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });

  const body = req.body || {};
  const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const cls = typeof body.class === 'string' ? body.class.trim() : '';

  if (!USERNAME_RE.test(username)) return res.status(400).json({ error: 'username' });
  if (password.length < 6 || password.length > 200) return res.status(400).json({ error: 'password' });
  if (name.length < 2 || name.length > 80) return res.status(400).json({ error: 'name' });
  if (!CLASSES.includes(cls)) return res.status(400).json({ error: 'class' });

  if (username === TEACHER_USERNAME) return res.status(409).json({ error: 'taken' });

  const hash = await hashPassword(password);
  try {
    const rows = await sql`INSERT INTO students (username, password_hash, full_name, class_name)
                           VALUES (${username}, ${hash}, ${name}, ${cls})
                           RETURNING id`;
    issueSessionCookie(res, rows[0].id);
    return res.status(201).json({ name, class: cls });
  } catch (err) {
    if (err && (err.code === '23505' || String(err.message).includes('duplicate'))) {
      return res.status(409).json({ error: 'taken' });
    }
    throw err;
  }
}
