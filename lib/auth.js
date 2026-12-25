// تشفير كلمات المرور (scrypt من Node، بلا مكتبات إضافية) وجلسات موقّعة بـ HMAC.
import { createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb);
const COOKIE = 'mj_session';
const MAX_AGE_S = 30 * 24 * 3600;

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password, stored) {
  const [alg, s, k] = String(stored).split('$');
  if (alg !== 'scrypt' || !s || !k) return false;
  const salt = Buffer.from(s, 'base64');
  const expected = Buffer.from(k, 'base64');
  const key = await scrypt(password, salt, expected.length);
  return timingSafeEqual(key, expected);
}

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET غير مضبوط أو أقصر من 32 حرفًا');
  return s;
}

function sign(payload) {
  return createHmac('sha256', secret()).update(payload).digest('base64url');
}

export function issueSessionCookie(res, studentId) {
  const exp = Date.now() + MAX_AGE_S * 1000;
  const payload = `${studentId}.${exp}`;
  const token = `${payload}.${sign(payload)}`;
  res.setHeader('Set-Cookie',
    `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${MAX_AGE_S}`);
}

export function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`);
}

// يعيد رقم الطالبة إن كانت الجلسة صالحة، وإلا null
export function currentStudentId(req) {
  const part = String(req.headers.cookie || '').split(';').map((c) => c.trim())
    .find((c) => c.startsWith(COOKIE + '='));
  if (!part) return null;
  const parts = part.slice(COOKIE.length + 1).split('.');
  if (parts.length !== 3) return null;
  const [id, exp, sig] = parts;
  const expected = sign(`${id}.${exp}`);
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  if (Date.now() > Number(exp)) return null;
  return Number(id);
}
