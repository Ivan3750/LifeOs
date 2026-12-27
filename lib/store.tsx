'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { locale, tr, type L, type Lang } from './i18n';
import { invalid, type Data, type Rec } from './schema';

const LOCAL_KEY = 'lifeos-v1';
export type Settings = { name?: string; lang?: Lang; theme?: 'system' | 'light' | 'dark'; mode?: 'relax' | 'normal' | 'focus'; widgets?: string; privateName?: string; consentAt?: string; restDay?: number; blocked?: string; hidden?: string; plan?: string; planStart?: string };
export type Status = { phase: 'loading' } | { phase: 'login' | 'setup' | 'offline' } | { phase: 'ready'; mode: 'local' | 'server'; encrypted?: boolean };
type Toast = { text: string; undo?: () => void; error?: boolean } | null;

type Store = {
  status: Status; records: Rec[]; settings: Settings; lang: Lang; loc: string; t: (l: L) => string;
  list: (c: string) => Rec[];
  put: (c: string, d: Data, id?: string) => Promise<boolean>;
  putMany: (recs: Rec[]) => Promise<boolean>;
  remove: (id: string, silent?: boolean) => Promise<boolean>;
  wipe: () => Promise<boolean>;
  set: (patch: Partial<Settings>) => void;
  login: (password: string) => Promise<string | null>;
  logout: () => Promise<void>;
  toast: Toast; dismiss: () => void; reload: () => void;
};

const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;

/** Empty strings and missing values are not stored. */
export const clean = (d: Record<string, unknown>) => Object.fromEntries(Object.entries(d).filter(([, v]) => v !== '' && v !== undefined && v !== null)) as Data;

const readLocal = (): Rec[] => { try { const v = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };

const post = async (body: unknown) => { try { return (await fetch('/api/records', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).status; } catch { return 0; } };

/** Splits uploads so that one request stays under the hosting limit. */
function chunks(recs: Rec[]) {
  const out: Rec[][] = [[]]; let size = 0;
  for (const r of recs) {
    const n = JSON.stringify(r).length;
    if (out[out.length - 1].length && (size + n > 3_000_000 || out[out.length - 1].length >= 400)) { out.push([]); size = 0; }
    out[out.length - 1].push(r); size += n;
  }
  return out;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>({ phase: 'loading' });
  const [records, setRecords] = useState<Rec[]>([]);
  const [toast, setToast] = useState<Toast>(null);
  const ref = useRef<Rec[]>([]);
  const mode = useRef<'local' | 'server'>('local');
  const pending = useRef(0);

  const show = useCallback((next: Rec[]) => { ref.current = next; setRecords(next); }, []);

  const load = useCallback(async () => {
    try {
      const s = await (await fetch('/api/session', { cache: 'no-store' })).json() as { mode: 'local' | 'server' | 'setup'; authed: boolean; encrypted?: boolean };
      if (s.mode === 'setup') return setStatus({ phase: 'setup' });
      mode.current = s.mode;
      if (s.mode === 'local') { show(readLocal()); return setStatus({ phase: 'ready', mode: 'local' }); }
      if (!s.authed) { show([]); return setStatus({ phase: 'login' }); }
      const res = await fetch('/api/records', { cache: 'no-store' });
      if (!res.ok) throw new Error('load');
      const data = await res.json() as { records: Rec[] };
      if (pending.current) return; // a save is running; the next refresh picks it up
      show(data.records);
      setStatus({ phase: 'ready', mode: 'server', encrypted: s.encrypted });
    } catch {
      // Without a network the local mode still works; a server account needs the connection.
      const local = readLocal();
      if (local.length) { mode.current = 'local'; show(local); setStatus({ phase: 'ready', mode: 'local' }); }
      else setStatus(p => (p.phase === 'ready' ? p : { phase: 'offline' }));
    }
  }, [show]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const again = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', again);
    window.addEventListener('storage', again);
    return () => { clearTimeout(first); document.removeEventListener('visibilitychange', again); window.removeEventListener('storage', again); };
  }, [load]);

  const settings = useMemo(() => (records.find(r => r.id === 'settings')?.d ?? {}) as Settings, [records]);
  const lang: Lang = settings.lang ?? 'uk';
  const t = useCallback((l: L) => tr(lang, l), [lang]);
  const fail = useCallback((uk: string, en: string) => setToast({ text: lang === 'uk' ? uk : en, error: true }), [lang]);

  /** Applies a change on screen first and rolls it back if it could not be saved: nothing pretends to be stored. */
  const commit = useCallback(async (next: Rec[], send: () => Promise<number>) => {
    const before = ref.current;
    show(next);
    if (mode.current === 'local') {
      try { localStorage.setItem(LOCAL_KEY, JSON.stringify(next)); return true; }
      catch { show(before); fail('Не збережено: у браузері закінчилось місце.', 'Not saved: browser storage is full.'); return false; }
    }
    pending.current++;
    const code = await send();
    pending.current--;
    if (code === 200) return true;
    show(before);
    if (code === 401) setStatus({ phase: 'login' });
    fail('Не збережено. Перевір інтернет і спробуй ще раз.', 'Not saved. Check the connection and try again.');
    return false;
  }, [show, fail]);

  const putMany = useCallback((recs: Rec[]) => {
    const bad = recs.map(invalid).find(Boolean);
    if (bad) { fail(`Перевір поля: ${bad}`, `Check the fields: ${bad}`); return Promise.resolve(false); }
    const ids = new Map(recs.map(r => [r.id, r]));
    const next = [...ref.current.filter(r => !ids.has(r.id)), ...recs];
    return commit(next, async () => { for (const part of chunks(recs)) { const c = await post({ op: 'put', records: part }); if (c !== 200) return c; } return 200; });
  }, [commit, fail]);

  const put = useCallback((c: string, d: Data, id?: string) => {
    const old = id ? ref.current.find(r => r.id === id) : undefined, now = new Date().toISOString();
    return putMany([{ id: id ?? crypto.randomUUID(), c, d: clean(d), createdAt: old?.createdAt ?? now, updatedAt: now }]);
  }, [putMany]);

  const remove = useCallback(async (id: string, silent?: boolean) => {
    const rec = ref.current.find(r => r.id === id);
    if (!rec) return false;
    const ok = await commit(ref.current.filter(r => r.id !== id), () => post({ op: 'delete', id }));
    if (ok && !silent) setToast({ text: lang === 'uk' ? 'Видалено' : 'Deleted', undo: () => { putMany([rec]); setToast(null); } });
    return ok;
  }, [commit, lang, putMany]);

  const set = useCallback((patch: Partial<Settings>) => {
    const cur = ref.current.find(r => r.id === 'settings')?.d ?? {};
    put('settings', { ...cur, ...patch } as Data, 'settings');
  }, [put]);

  const wipe = useCallback(async () => {
    const ok = await commit([], () => post({ op: 'wipe', confirm: 'DELETE' }));
    if (ok) localStorage.removeItem(LOCAL_KEY);
    return ok;
  }, [commit]);

  const login = useCallback(async (password: string) => {
    const res = await fetch('/api/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) }).catch(() => null);
    if (res?.ok) { await load(); return null; }
    return res?.status === 429 ? 'too-many' : res?.status === 401 ? 'wrong' : 'net';
  }, [load]);

  const logout = useCallback(async () => { await fetch('/api/session', { method: 'DELETE' }).catch(() => null); show([]); setStatus({ phase: 'login' }); }, [show]);

  const list = useCallback((c: string) => records.filter(r => r.c === c), [records]);

  const value: Store = { status, records, settings, lang, loc: locale(lang), t, list, put, putMany, remove, wipe, set, login, logout, toast, dismiss: () => setToast(null), reload: load };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
