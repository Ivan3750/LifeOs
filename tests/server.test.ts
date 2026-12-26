import { afterEach, describe, expect, it, vi } from 'vitest';
import { appMode, checkPassword, newSession, sameOrigin, verifySession } from '@/lib/server/auth';
import { open, seal } from '@/lib/server/crypto';
import { dbSettings } from '@/lib/server/db';

afterEach(() => vi.unstubAllEnvs());

describe('server security', () => {
  it('encrypts records and binds them to their id', () => {
    vi.stubEnv('DATA_KEY', 'k');
    const s = seal('{"a":1}', 'r1');
    expect(s).not.toContain('"a"');
    expect(open(s, 'r1')).toBe('{"a":1}');
    expect(() => open(s, 'r2')).toThrow();
  });
  it('signs sessions and rejects changed or expired ones', () => {
    vi.stubEnv('APP_PASSWORD', 'long password');
    const t = newSession();
    expect(verifySession(t)).toBe(true);
    expect(verifySession(t + 'x')).toBe(false);
    expect(verifySession(newSession(0))).toBe(false);
    expect(checkPassword('long password')).toBe(true);
    expect(checkPassword('nope')).toBe(false);
    vi.stubEnv('APP_PASSWORD', 'changed');
    expect(verifySession(t)).toBe(false);
  });
  it('picks a mode and refuses a database without a password', () => {
    for (const k of ['DATABASE_URL', 'DB_HOST', 'APP_PASSWORD']) vi.stubEnv(k, '');
    expect(appMode()).toBe('local');
    vi.stubEnv('DATABASE_URL', 'postgres://u:p@h/db?sslmode=require');
    expect(appMode()).toBe('setup');
    expect(dbSettings()).toMatchObject({ host: 'h', ssl: { rejectUnauthorized: false } });
  });
  it('rejects cross-site requests', () => {
    const req = (origin: string) => new Request('http://app.test/api', { headers: { origin, host: 'app.test' } });
    expect(sameOrigin(req('http://app.test'))).toBe(true);
    expect(sameOrigin(req('http://evil.test'))).toBe(false);
  });
});
