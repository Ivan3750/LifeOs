import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { dbSettings } from './db';

export const COOKIE = 'lifeos_session';
const MAX_AGE = 30 * 24 * 3600;

/** local: no database, data stays on the device. server: database and password. setup: half configured, refuse to run. */
export function appMode(): 'local' | 'server' | 'setup' {
  if (!dbSettings()) return 'local';
  return process.env.APP_PASSWORD ? 'server' : 'setup';
}

// Changing APP_PASSWORD or SESSION_SECRET signs every device out.
const key = () => crypto.createHash('sha256').update('lifeos:' + (process.env.SESSION_SECRET || '') + ':' + (process.env.APP_PASSWORD || '')).digest();
const mac = (exp: number) => crypto.createHmac('sha256', key()).update(String(exp)).digest('base64url');

export function newSession(now = Date.now()) {
  const exp = now + MAX_AGE * 1000;
  return `${exp}.${mac(exp)}`;
}

export function verifySession(token?: string) {
  if (!token || !process.env.APP_PASSWORD) return false;
  const [e, m] = token.split('.');
  const exp = Number(e);
  if (!exp || exp < Date.now() || !m) return false;
  const a = Buffer.from(m), b = Buffer.from(mac(exp));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function checkPassword(p: string) {
  if (!process.env.APP_PASSWORD) return false;
  const h = (s: string) => crypto.createHash('sha256').update(s).digest();
  return crypto.timingSafeEqual(h(p), h(process.env.APP_PASSWORD));
}

export const isAuthed = async () => verifySession((await cookies()).get(COOKIE)?.value);

export const cookieOptions = (req: Request, maxAge = MAX_AGE) => {
  const proto = req.headers.get('x-forwarded-proto')?.split(',')[0].trim() || new URL(req.url).protocol.replace(':', '');
  return { httpOnly: true, sameSite: 'strict' as const, secure: proto === 'https', path: '/', maxAge };
};

/** Rejects cross-site writes: the Origin of a browser request must be this host. */
export function sameOrigin(req: Request) {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try { return new URL(origin).host === (req.headers.get('x-forwarded-host') || req.headers.get('host')); } catch { return false; }
}
