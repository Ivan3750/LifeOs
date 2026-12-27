'use client';
import { useState, type ReactNode } from 'react';
import { fmtDate, nowTime, today } from '@/lib/dates';
import { L } from '@/lib/i18n';
import { MAX_FILE_CHARS, SCHEMA, type Data, type Field, type Rec } from '@/lib/schema';
import { clean, useStore } from '@/lib/store';
import { Empty, Icon, Sheet } from './ui';

const asDataUrl = (blob: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = no; r.readAsDataURL(blob); });

/** Photos are scaled down before storing; PDFs are kept as they are. */
async function readFile(file: File) {
  if (!file.type.startsWith('image/')) return asDataUrl(file);
  const img = await createImageBitmap(file), k = Math.min(1, 1400 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8);
}

function Input({ f, value, onChange }: { f: Field; value: unknown; onChange: (v: unknown) => void }) {
  const { t, list } = useStore();
  const [error, setError] = useState('');
  const s = value === undefined ? '' : String(value);
  const common = { id: f.key, className: 'input', required: f.req, value: s };
  if (f.type === 'bool') return <input id={f.key} type="checkbox" className="size-6 accent-accent" checked={!!value} onChange={e => onChange(e.target.checked)} />;
  if (f.type === 'long') return <textarea {...common} rows={3} maxLength={20000} onChange={e => onChange(e.target.value)} />;
  if (f.type === 'select') return <select {...common} onChange={e => onChange(e.target.value)}>{!f.req && <option value="">—</option>}{f.options!.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}</select>;
  if (f.type === 'ref') return <select {...common} onChange={e => onChange(e.target.value)}><option value="">—</option>{list(f.ref!).map(r => <option key={r.id} value={r.id}>{String(r.d.name ?? r.d.title)}</option>)}</select>;
  if (f.type === 'number') return <input {...common} inputMode="decimal" pattern="-?[0-9]*[.,]?[0-9]*" onChange={e => onChange(e.target.value)} />;
  if (f.type === 'file') return (
    <div className="space-y-2">
      {s && <a href={s} download="lifeos-file" className="block text-sm text-accent">{s.startsWith('data:image') ? <img src={s} alt="" className="max-h-40 rounded-xl" /> : 'PDF'}</a>}
      <input id={f.key} type="file" accept="image/*,application/pdf" className="block w-full text-sm" onChange={async e => {
        const file = e.target.files?.[0]; if (!file) return;
        const url = await readFile(file).catch(() => '');
        if (!url || url.length > MAX_FILE_CHARS) { setError(t(L('Файл завеликий або не читається', 'File is too large or unreadable', 'Filen er for stor'))); e.target.value = ''; return; }
        setError(''); onChange(url);
      }} />
      {s && <button type="button" className="text-sm text-mute underline" onClick={() => onChange('')}>{t(L('Прибрати файл', 'Remove file', 'Fjern fil'))}</button>}
      {error && <p className="text-sm text-warn">{error}</p>}
    </div>
  );
  return <input {...common} type={f.type === 'text' ? 'text' : f.type} maxLength={500} onChange={e => onChange(e.target.value)} />;
}

const initial = (c: string, preset: Data) => Object.fromEntries(SCHEMA[c].fields.flatMap(f => {
  const v = preset[f.key] ?? (f.def === 'today' ? today() : f.def === 'now' ? nowTime() : f.def);
  return v === undefined ? [] : [[f.key, v]];
}));

export function RecordForm({ c, rec, preset = {}, onClose }: { c: string; rec?: Rec; preset?: Data; onClose: () => void }) {
  const { t, put, remove } = useStore();
  const def = SCHEMA[c];
  const [d, setD] = useState<Record<string, unknown>>(() => (rec ? { ...rec.d } : initial(c, preset)));
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const out = clean(d) as Record<string, unknown>;
    for (const f of def.fields) if (f.type === 'number' && f.key in out) out[f.key] = Number(String(out[f.key]).replace(',', '.'));
    setBusy(true);
    const ok = await put(c, out as Data, rec?.id);
    setBusy(false);
    if (ok) onClose();
  }
  return (
    <Sheet title={t(def.add)} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        {def.fields.map(f => (
          <div key={f.key} className={f.type === 'bool' ? 'flex min-h-11 items-center justify-between gap-3' : 'space-y-1'}>
            <label htmlFor={f.key} className="mute block">{t(f.label)}{f.req ? ' *' : ''}</label>
            <Input f={f} value={d[f.key]} onChange={v => setD(p => ({ ...p, [f.key]: v }))} />
            {f.hint && <p className="text-xs text-mute">{t(f.hint)}</p>}
          </div>
        ))}
        <div className="flex gap-2 pt-2">
          <button className="btn flex-1" disabled={busy}>{t(L('Зберегти', 'Save', 'Gem'))}</button>
          {rec && <button type="button" className="btn-soft text-warn" onClick={() => { remove(rec.id); onClose(); }}>{t(L('Видалити', 'Delete', 'Slet'))}</button>}
        </div>
      </form>
    </Sheet>
  );
}

/** A button that opens an empty form of one collection. */
export function AddButton({ c, preset, label, soft }: { c: string; preset?: Data; label?: string; soft?: boolean }) {
  const { t } = useStore();
  const [open, setOpen] = useState(false);
  return <>
    <button className={soft ? 'btn-soft' : 'btn'} onClick={() => setOpen(true)}><Icon name="plus" size={18} />{label ?? t(SCHEMA[c].add)}</button>
    {open && <RecordForm c={c} preset={preset} onClose={() => setOpen(false)} />}
  </>;
}

export function useDisplay() {
  const { t, loc, list } = useStore();
  return (c: string, key: string, v: unknown): string => {
    const f = SCHEMA[c].fields.find(x => x.key === key);
    if (v === undefined || v === '' || !f) return '';
    if (f.type === 'date') return fmtDate(String(v), loc, { day: 'numeric', month: 'short', year: 'numeric' });
    if (f.type === 'select') { const o = f.options!.find(x => x[0] === v); return o ? t(o[1]) : String(v); }
    if (f.type === 'ref') { const r = list(f.ref!).find(x => x.id === v); return String(r?.d.name ?? ''); }
    if (f.type === 'bool') return v ? t(f.label) : '';
    if (f.type === 'number') return ['number', 'value', 'net', 'amount', 'balance', 'ml'].includes(key) ? Number(v).toLocaleString(loc) + (key === 'ml' ? ' ml' : '') : `${t(f.label).split(',')[0]}: ${Number(v).toLocaleString(loc)}`;
    return String(v);
  };
}

type ListProps = { c: string; filter?: (r: Rec) => boolean; preset?: Data; order?: 'new' | 'old' | 'name'; check?: string; extra?: (r: Rec) => ReactNode; bare?: boolean };

/** The list of one collection: tap a row to edit, "done" style flags toggle in place. */
export function Records({ c, filter, preset, order = 'new', check, extra, bare }: ListProps) {
  const { t, list, put } = useStore();
  const show = useDisplay();
  const def = SCHEMA[c];
  const [edit, setEdit] = useState<Rec | null>(null);
  const [limit, setLimit] = useState(30);
  const key = (r: Rec) => String(order === 'name' ? r.d[def.title[0]] ?? '' : r.d.date ?? r.createdAt) + String(r.d.time ?? '');
  const items = list(c).filter(filter ?? (() => true)).sort((a, b) => (order === 'new' ? key(b).localeCompare(key(a)) : key(a).localeCompare(key(b))));
  return (
    <div className="space-y-3">
      {!bare && <AddButton c={c} preset={preset} />}
      {!items.length && (bare ? <p className="mute py-2">{t(L('Поки порожньо.', 'Nothing here yet.', 'Intet endnu.'))}</p> : <Empty icon="plus" title={t(L('Поки порожньо', 'Nothing here yet', 'Intet endnu'))}>{t(L('Додай перший запис кнопкою вгорі.', 'Add the first entry with the button above.', 'Tilføj den første med knappen.'))}</Empty>)}
      {!!items.length && (
        <ul className="card divide-y divide-line !py-1.5">
          {items.slice(0, limit).map(r => (
            <li key={r.id} className="flex items-center gap-2">
              {check && (
                <button aria-pressed={!!r.d[check]} aria-label={t(def.fields.find(f => f.key === check)!.label)} onClick={() => put(c, { ...r.d, [check]: !r.d[check] }, r.id)}
                  className={`grid size-8 shrink-0 place-items-center rounded-full border ${r.d[check] ? 'border-ok bg-ok text-bg' : 'border-line'}`}>{r.d[check] ? <Icon name="check" size={16} /> : null}</button>
              )}
              <button className="row min-w-0 flex-1" onClick={() => setEdit(r)}>
                <span className="min-w-0 flex-1">
                  <span className={`block truncate ${check && r.d[check] ? 'text-mute line-through' : ''}`}>{def.title.map(k => show(c, k, r.d[k])).filter(Boolean).join(' · ') || t(def.add)}</span>
                  {def.sub && <span className="mute block truncate">{def.sub.map(k => show(c, k, r.d[k])).filter(Boolean).join(' · ')}</span>}
                </span>
                {typeof r.d.file === 'string' && <span className="text-xs text-mute">📎</span>}
              </button>
              {extra?.(r)}
            </li>
          ))}
        </ul>
      )}
      {items.length > limit && <button className="btn-soft w-full" onClick={() => setLimit(limit + 50)}>{t(L('Показати ще', 'Show more', 'Vis mere'))}</button>}
      {edit && <RecordForm c={c} rec={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}
