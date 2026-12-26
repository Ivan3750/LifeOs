import { cookies } from 'next/headers';
import { appMode, checkPassword, cookieOptions, COOKIE, isAuthed, newSession, sameOrigin } from '@/lib/server/auth';
import { encryptionOn } from '@/lib/server/crypto';
import { db } from '@/lib/server/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const mode = appMode();
  const authed = mode === 'server' && (await isAuthed());
  return Response.json({ mode, authed, encrypted: authed ? encryptionOn() : undefined });
}

export async function POST(req: Request) {
  if (appMode() !== 'server' || !sameOrigin(req)) return Response.json({ error: 'forbidden' }, { status: 403 });
  const { password } = (await req.json().catch(() => ({}))) as { password?: unknown };
  const ip = (req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown').slice(0, 64);
  try {
    const pool = await db();
    // counted in the database, so the limit also holds on serverless hosting
    await pool.query(`DELETE FROM life_login_attempts WHERE at < now() - interval '10 minutes'`);
    const { rows } = await pool.query<{ mine: string; all: string }>('SELECT count(*) FILTER (WHERE ip = $1) AS mine, count(*) AS all FROM life_login_attempts', [ip]);
    if (+rows[0].mine >= 5 || +rows[0].all >= 30) return Response.json({ error: 'too-many' }, { status: 429 });
    if (!checkPassword(String(password ?? ''))) {
      await pool.query('INSERT INTO life_login_attempts (ip) VALUES ($1)', [ip]);
      return Response.json({ error: 'wrong-password' }, { status: 401 });
    }
    await pool.query(`INSERT INTO life_audit (action) VALUES ('login')`);
  } catch {
    return Response.json({ error: 'db' }, { status: 502 });
  }
  (await cookies()).set(COOKIE, newSession(), cookieOptions(req));
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return Response.json({ error: 'forbidden' }, { status: 403 });
  (await cookies()).set(COOKIE, '', cookieOptions(req, 0));
  return Response.json({ ok: true });
}
