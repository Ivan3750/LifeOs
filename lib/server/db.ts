import { Pool, type PoolConfig } from 'pg';

type G = typeof globalThis & { __lifePool?: Pool; __lifeReady?: Promise<unknown> };

export function dbSettings(env: Record<string, string | undefined> = process.env): PoolConfig | null {
  let o: PoolConfig, ssl: boolean;
  const url = env.DATABASE_URL?.trim();
  if (url) {
    const u = new URL(url);
    o = { host: u.hostname, port: +u.port || 5432, user: decodeURIComponent(u.username), password: decodeURIComponent(u.password), database: decodeURIComponent(u.pathname.slice(1)) || undefined };
    ssl = env.DB_SSL ? env.DB_SSL === 'true' : /sslmode=(require|verify-ca|verify-full|prefer)/i.test(u.search);
  } else if (env.DB_HOST && env.DB_USER) {
    o = { host: env.DB_HOST, port: +(env.DB_PORT || 5432), user: env.DB_USER, password: env.DB_PASSWORD, database: env.DB_NAME };
    ssl = env.DB_SSL === 'true';
  } else return null;
  // Encrypted; the server certificate is verified only with DB_SSL_VERIFY=true.
  if (ssl) o.ssl = { rejectUnauthorized: env.DB_SSL_VERIFY === 'true' };
  return o;
}

/** Migrations are idempotent. Row level security is on with no policies, so a public REST layer (e.g. Supabase anon) can read nothing. */
export const MIGRATION = `
CREATE TABLE IF NOT EXISTS life_records (
  id VARCHAR(100) PRIMARY KEY,
  collection VARCHAR(40) NOT NULL,
  data TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS life_audit (
  id BIGSERIAL PRIMARY KEY,
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  action VARCHAR(20) NOT NULL,
  collection VARCHAR(40),
  record_id VARCHAR(100)
);
CREATE TABLE IF NOT EXISTS life_login_attempts (at TIMESTAMPTZ NOT NULL DEFAULT now(), ip VARCHAR(64) NOT NULL);
ALTER TABLE life_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE life_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE life_login_attempts ENABLE ROW LEVEL SECURITY;
`;

export async function db() {
  const g = globalThis as G;
  if (!g.__lifePool) {
    const o = dbSettings();
    if (!o) throw new Error('database is not configured');
    g.__lifePool = new Pool({ ...o, max: 5, connectionTimeoutMillis: 10000, idleTimeoutMillis: 30000, keepAlive: true });
    g.__lifePool.on('error', () => {});
  }
  g.__lifeReady ??= g.__lifePool.query(MIGRATION).catch(e => { g.__lifeReady = undefined; throw e; });
  await g.__lifeReady;
  return g.__lifePool;
}
