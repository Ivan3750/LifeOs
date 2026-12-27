'use client';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { L } from '@/lib/i18n';
import { useStore } from '@/lib/store';

type Row = { x: string } & Record<string, number | string | null>;
type Series = { key: string; name: string };

/** One axis, thin marks, a tooltip on every chart, a legend for two series and a table for everyone who prefers numbers. */
export function Chart({ data, series, kind = 'bar', band, unit = '' }: { data: Row[]; series: Series[]; kind?: 'bar' | 'line'; band?: { low?: number; high?: number } | null; unit?: string }) {
  const { t, loc } = useStore();
  const color = (i: number) => (i ? 'var(--s2)' : 'var(--s1)');
  const fmt = (v: unknown) => (typeof v === 'number' ? `${v.toLocaleString(loc, { maximumFractionDigits: 1 })}${unit ? ' ' + unit : ''}` : '—');
  const axis = { tick: { fill: 'var(--mute)', fontSize: 11 }, tickLine: false, axisLine: false };
  const frame = <>
    <CartesianGrid stroke="var(--line)" vertical={false} />
    <XAxis dataKey="x" {...axis} minTickGap={18} />
    <YAxis width={44} {...axis} tickFormatter={(v: number) => (Math.abs(v) >= 1000 ? `${+(v / 1000).toFixed(1)}k` : String(v))} domain={kind === 'line' ? ['auto', 'auto'] : [0, 'auto']} />
    <Tooltip cursor={{ fill: 'var(--soft)' }} formatter={v => fmt(v)} contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 14, color: 'var(--text)', fontSize: 13 }} />
  </>;
  return (
    <figure className="min-w-0">
      {series.length > 1 && <div className="mb-2 flex gap-4 text-xs text-mute">{series.map((s, i) => <span key={s.key} className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: color(i) }} />{s.name}</span>)}</div>}
      <div className="h-44" role="img" aria-label={series.map(s => s.name).join(', ')}>
        <ResponsiveContainer width="100%" height="100%">
          {kind === 'bar'
            ? <BarChart data={data} barGap={2}>{frame}{series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.name} fill={color(i)} radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />)}</BarChart>
            : <LineChart data={data} margin={{ right: 8 }}>{band && <ReferenceArea y1={band.low} y2={band.high} fill="var(--mute)" fillOpacity={0.12} ifOverflow="extendDomain" />}{frame}{series.map((s, i) => <Line key={s.key} dataKey={s.key} name={s.name} stroke={color(i)} strokeWidth={2} dot={{ r: 4, fill: color(i) }} connectNulls isAnimationActive={false} />)}</LineChart>}
        </ResponsiveContainer>
      </div>
      <details className="no-print mt-1 text-xs text-mute">
        <summary className="min-h-8 cursor-pointer py-1.5">{t(L('Таблиця', 'Table', 'Tabel'))}</summary>
        <table className="w-full tabular-nums"><thead><tr><th className="text-left font-medium" />{series.map(s => <th key={s.key} className="text-right font-medium">{s.name}</th>)}</tr></thead>
          <tbody>{data.filter(r => series.some(s => r[s.key] !== null)).map(r => <tr key={r.x} className="border-t border-line"><td className="py-1">{r.x}</td>{series.map(s => <td key={s.key} className="text-right">{fmt(r[s.key])}</td>)}</tr>)}</tbody></table>
      </details>
    </figure>
  );
}
