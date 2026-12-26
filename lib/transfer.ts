import { invalid, SCHEMA, type Rec } from './schema';

export const exportJson = (records: Rec[]) => JSON.stringify({ app: 'lifeos', version: 1, exportedAt: new Date().toISOString(), records }, null, 2);

export function parseImport(text: string): { records: Rec[]; rejected: number } {
  const j = JSON.parse(text) as { app?: string; records?: unknown[] };
  if (j?.app !== 'lifeos' || !Array.isArray(j.records)) throw new Error('not a LifeOS file');
  const records = j.records.filter(r => !invalid(r)) as Rec[];
  return { records, rejected: j.records.length - records.length };
}

/** CSV with protection against spreadsheet formula injection. */
export function toCsv(c: string, records: Rec[]) {
  const keys = SCHEMA[c].fields.filter(f => f.type !== 'file').map(f => f.key);
  const cell = (v: unknown) => { let s = String(v ?? ''); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  return [keys.join(','), ...records.filter(r => r.c === c).map(r => keys.map(k => cell(r.d[k])).join(','))].join('\n');
}
