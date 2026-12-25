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

function sessionParts(req) {
  const part = String(req.headers.cookie || '').split(';').map((c) => c.trim())
    .find((c) => c.startsWith(COOKIE + '='));
  if (!part) return null;
  const parts = part.slice(COOKIE.length + 1).split('.');
  return parts.length === 3 ? parts : null;
}

function sameString(a, b) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// يعيد رقم الطالبة إن كانت الجلسة صالحة، وإلا null
export function currentStudentId(req) {
  const parts = sessionParts(req);
  if (!parts) return null;
  const [id, exp, sig] = parts;
  if (!/^\d+$/.test(id) || !sameString(sig, sign(`${id}.${exp}`))) return null;
  if (Date.now() > Number(exp)) return null;
  return Number(id);
}

// حساب المعلمة: اسم المستخدم ثابت، وكلمة المرور من متغير البيئة TEACHER_PASSWORD
export const TEACHER_USERNAME = 'teacher';
const TEACHER_MAX_AGE_S = 12 * 3600;

function teacherPassword() {
  const p = process.env.TEACHER_PASSWORD;
  return p && p.length >= 8 ? p : null;
}

export function checkTeacherPassword(password) {
  const expected = teacherPassword();
  if (!expected) return false;
  // نقارن تواقيع متساوية الطول حتى لا يكشف الوقت طول كلمة المرور
  return sameString(sign(`pw.${password}`), sign(`pw.${expected}`));
}

// كلمة المرور داخلة في التوقيع: تغييرها يُنهي جلسات المعلمة القديمة
export function issueTeacherCookie(res) {
  const payload = `${TEACHER_USERNAME}.${Date.now() + TEACHER_MAX_AGE_S * 1000}`;
  const token = `${payload}.${sign(`${payload}.${teacherPassword()}`)}`;
  res.setHeader('Set-Cookie',
    `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${TEACHER_MAX_AGE_S}`);
}

export function isTeacher(req) {
  const parts = sessionParts(req);
  const pw = teacherPassword();
  if (!parts || !pw) return false;
  const [who, exp, sig] = parts;
  if (who !== TEACHER_USERNAME || !sameString(sig, sign(`${who}.${exp}.${pw}`))) return false;
  return Date.now() <= Number(exp);
}
