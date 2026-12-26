import { appMode, isAuthed, sameOrigin } from '@/lib/server/auth';
import { open, seal } from '@/lib/server/crypto';
import { db } from '@/lib/server/db';
import { invalid, SCHEMA, type Rec } from '@/lib/schema';

export const dynamic = 'force-dynamic';

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const allowed = async () => appMode() === 'server' && (await isAuthed());

export async function GET() {
  if (!(await allowed())) return json({ error: 'unauthorized' }, 401);
  try {
    const { rows } = await (await db()).query<{ id: string; collection: string; data: string; created_at: Date; updated_at: Date }>('SELECT * FROM life_records ORDER BY created_at');
    return json({ records: rows.map(r => ({ id: r.id, c: r.collection, d: JSON.parse(open(r.data, r.id)), createdAt: r.created_at.toISOString(), updatedAt: r.updated_at.toISOString() })) });
  } catch {
    return json({ error: 'db' }, 502);
  }
}

type Body = { op: 'put'; records: Rec[] } | { op: 'delete'; id: string } | { op: 'wipe'; confirm: string };

export async function POST(req: Request) {
  if (!sameOrigin(req) || !(await allowed())) return json({ error: 'unauthorized' }, 401);
  const body = (await req.json().catch(() => null)) as Body | null;
  if (!body) return json({ error: 'bad-json' }, 400);
  try {
    const pool = await db();
    if (body.op === 'put') {
      if (!Array.isArray(body.records) || body.records.length > 500) return json({ error: 'bad-data' }, 400);
      for (const r of body.records) { const e = invalid(r); if (e) return json({ error: 'invalid', message: e }, 400); }
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        for (const r of body.records) {
          await client.query(
            `INSERT INTO life_records (id, collection, data, created_at, updated_at) VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at WHERE life_records.collection = EXCLUDED.collection`,
            [r.id, r.c, seal(JSON.stringify(r.d), r.id), r.createdAt, r.updatedAt]);
          if (SCHEMA[r.c]?.sensitive) await client.query(`INSERT INTO life_audit (action, collection, record_id) VALUES ('write', $1, $2)`, [r.c, r.id]);
        }
        await client.query('COMMIT');
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      } finally {
        client.release();
      }
    } else if (body.op === 'delete') {
      const { rows } = await pool.query<{ collection: string }>('DELETE FROM life_records WHERE id = $1 RETURNING collection', [String(body.id)]);
      if (rows[0]) await pool.query(`INSERT INTO life_audit (action, collection, record_id) VALUES ('delete', $1, $2)`, [rows[0].collection, String(body.id)]);
    } else if (body.op === 'wipe' && body.confirm === 'DELETE') {
      await pool.query('DELETE FROM life_records');
      await pool.query('DELETE FROM life_audit');
    } else return json({ error: 'bad-op' }, 400);
    return json({ ok: true });
  } catch {
    return json({ error: 'db' }, 502);
  }
}
