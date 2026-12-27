'use client';
import { useState } from 'react';
import { addDays, fmtDate, startOfWeek, today, weekday } from '@/lib/dates';
import { business, monthRange, monthsLeft, personal, quarterRange } from '@/lib/finance';
import { L } from '@/lib/i18n';
import { nextBirthday } from '@/lib/insights';
import { SCHEMA } from '@/lib/schema';
import { businessByMonth, months, personalByMonth } from '@/lib/reports';
import { useStore } from '@/lib/store';
import { Chart } from '../charts';
import { toCsv } from '@/lib/transfer';
import { AddButton, RecordForm, Records } from '../records';
import { Card, download, Icon, Notice, Stat, Stats } from '../ui';

export const useKr = () => { const { loc } = useStore(); return (n: number) => `${Math.round(n).toLocaleString(loc)} kr`; };

export function Business() {
  const { t, list, loc } = useStore();
  const kr = useKr();
  const [period, setPeriod] = useState<'month' | 'quarter' | 'year'>('month');
  const [from, to] = period === 'month' ? monthRange(today()) : period === 'quarter' ? quarterRange(today()) : [today().slice(0, 4) + '-01-01', today().slice(0, 4) + '-12-31'];
  const b = business(list('invoices'), list('expenses'), from, to);
  const ads = list('campaigns').filter(c => String(c.d.date) >= from && String(c.d.date) <= to);
  const sum = (k: string) => ads.reduce((s, c) => s + Number(c.d[k] ?? 0), 0);
  const open = list('projects').filter(p => p.d.status !== 'done');
  return (
    <div className="space-y-4">
      <div className="flex gap-2">{(['month', 'quarter', 'year'] as const).map(p => <button key={p} className={`chip ${period === p ? 'chip-on' : ''}`} onClick={() => setPeriod(p)}>{t(p === 'month' ? L('Місяць', 'Month', 'Måned') : p === 'quarter' ? L('Квартал', 'Quarter', 'Kvartal') : L('Рік', 'Year', 'År'))}</button>)}</div>
      <Card title={t(L('Фінанси бізнесу', 'Business finances', 'Virksomhedens økonomi'))}>
        <Stats>
          <Stat label={t(L('Дохід без moms', 'Revenue excl. VAT', 'Omsætning ekskl. moms'))} value={kr(b.revenue)} />
          <Stat label={t(L('Витрати без moms', 'Expenses excl. VAT', 'Udgifter'))} value={kr(b.costs)} />
          <Stat label={t(L('Прибуток до податків', 'Profit before tax', 'Resultat før skat'))} value={kr(b.profit)} />
          <Stat label={t(L('Moms до сплати', 'VAT payable', 'Moms at betale'))} value={kr(b.vatDue)} note={`${kr(b.vatOut)} − ${kr(b.vatIn)}`} />
          <Stat label={t(L('Ще не оплачено', 'Unpaid invoices', 'Ubetalt'))} value={kr(b.unpaid)} />
          <Stat label={t(L('Грошовий потік', 'Cash flow', 'Pengestrøm'))} value={kr(b.cashFlow)} />
        </Stats>
        <p className="mute mt-2">{t(L('Прибуток не є особистим доходом. Це облік для тебе, а не бухгалтерія: перевір moms і податки з бухгалтером або на skat.dk.', 'Profit is not personal income. This is your own overview, not accounting: check VAT and tax with an accountant or skat.dk.', 'Overskud er ikke privat indkomst. Tjek moms og skat med en revisor eller på skat.dk.'))}</p>
        <div className="mt-2 flex flex-wrap gap-2">{['invoices', 'expenses'].map(c => <button key={c} className="btn-soft" onClick={() => download(`${c}.csv`, toCsv(c, list(c)), 'text/csv')}>CSV: {t(SCHEMA[c].label)}</button>)}</div>
      </Card>
      {!!(list('invoices').length || list('expenses').length) && (
        <Card title={t(L('Останні 6 місяців', 'Last 6 months', 'Seneste 6 måneder'))}>
          <Chart unit="kr" series={[{ key: 'r', name: t(L('Дохід', 'Revenue', 'Omsætning')) }, { key: 'c', name: t(L('Витрати', 'Expenses', 'Udgifter')) }]} data={businessByMonth(list('invoices'), list('expenses'), months(today(), 6)).map(m => ({ x: fmtDate(`${m.month}-01`, loc, { month: 'short' }), r: m.revenue, c: m.costs }))} />
        </Card>
      )}
      {!!ads.length && (
        <Card title={t(L('Реклама', 'Marketing', 'Markedsføring'))}>
          <Stats>
            <Stat label={t(L('Витрачено', 'Spend', 'Forbrug'))} value={kr(sum('spend'))} />
            <Stat label={t(L('Ліди', 'Leads', 'Leads'))} value={sum('leads')} note={sum('leads') ? `${kr(sum('spend') / sum('leads'))} / lead` : undefined} />
            <Stat label={t(L('Конверсія лід → клієнт', 'Lead → client', 'Lead → kunde'))} value={sum('leads') ? `${Math.round(sum('conversions') / sum('leads') * 100)}%` : '—'} />
          </Stats>
        </Card>
      )}
      {!!open.length && (
        <Card title={t(L('Проєкти в роботі', 'Open projects', 'Igangværende'))}>
          {open.map(p => { const price = Number(p.d.price ?? 0), margin = price - Number(p.d.costs ?? 0); return <p key={p.id} className="flex justify-between gap-2 py-1 text-sm"><span className="truncate">{String(p.d.name)}</span><span className="mute shrink-0">{price ? kr(margin) : '—'}{price && p.d.hours ? ` · ${kr(margin / Number(p.d.hours))}/${t(L('год', 'h', 't'))}` : ''}</span></p>; })}
        </Card>
      )}
    </div>
  );
}

export function Finance() {
  const { t, list, loc } = useStore();
  const kr = useKr();
  const [from, to] = monthRange(today());
  const p = personal(list('transactions'), from, to);
  const balance = list('accounts').reduce((s, a) => s + Number(a.d.balance ?? 0), 0);
  const subs = list('subscriptions').reduce((s, a) => s + Number(a.d.amount ?? 0) / (a.d.period === 'year' ? 12 : 1), 0);
  const budgets = list('budgets');
  return (
    <div className="space-y-4">
      <Card title={t(L('Цей місяць', 'This month', 'Denne måned'))}>
        <Stats>
          <Stat label={t(L('На рахунках', 'Balances', 'Saldi'))} value={kr(balance)} />
          <Stat label={t(L('Дохід', 'Income', 'Indtægt'))} value={kr(p.income)} />
          <Stat label={t(L('Витрати', 'Spent', 'Forbrug'))} value={kr(p.spent)} />
          <Stat label={t(L('Залишилось', 'Left over', 'Tilbage'))} value={kr(p.left)} />
          <Stat label={t(L('Підписки на місяць', 'Subscriptions / month', 'Abonnementer'))} value={kr(subs)} />
        </Stats>
        {budgets.map(b => { const used = p.byCategory[String(b.d.category)] ?? 0, limit = Number(b.d.limit ?? 0); return (
          <div key={b.id} className="mt-3 text-sm"><div className="flex justify-between"><span>{String(b.d.category)}</span><span className="mute">{kr(used)} / {kr(limit)}</span></div><div className="h-1.5 rounded bg-soft"><div className="h-1.5 rounded bg-accent" style={{ width: `${Math.min(100, limit ? used / limit * 100 : 0)}%` }} /></div></div>
        ); })}
      </Card>
      {!!list('transactions').length && (
        <Card title={t(L('Дохід і витрати, 6 місяців', 'Income and spending, 6 months', 'Indtægt og forbrug'))}>
          <Chart unit="kr" series={[{ key: 'i', name: t(L('Дохід', 'Income', 'Indtægt')) }, { key: 's', name: t(L('Витрати', 'Spent', 'Forbrug')) }]} data={personalByMonth(list('transactions'), months(today(), 6)).map(m => ({ x: fmtDate(`${m.month}-01`, loc, { month: 'short' }), i: m.income, s: m.spent }))} />
        </Card>
      )}
      {!!Object.keys(p.byCategory).length && (
        <Card title={t(L('Куди пішли гроші', 'Where the money went', 'Hvor pengene gik hen'))}>
          {Object.entries(p.byCategory).sort((a, b) => b[1] - a[1]).map(([name, v]) => <div key={name} className="mb-2 text-sm"><div className="mb-1 flex justify-between gap-2"><span className="truncate">{name}</span><span className="text-mute">{kr(v)}</span></div><div className="h-2 rounded-full bg-soft"><div className="h-2 rounded-full bg-accent" style={{ width: `${(v / Math.max(...Object.values(p.byCategory), 1)) * 100}%` }} /></div></div>)}
        </Card>
      )}
      <Records c="transactions" />
    </div>
  );
}

export function Savings() {
  const { t, list } = useStore();
  const kr = useKr();
  const goals = list('savings');
  return (
    <div className="space-y-4">
      {goals.map(g => { const target = Number(g.d.target ?? 0), saved = Number(g.d.saved ?? 0), m = monthsLeft(g); return (
        <Card key={g.id} title={String(g.d.name)}>
          <div className="flex justify-between text-sm"><span>{kr(saved)}</span><span className="mute">{target ? kr(target) : t(L('суму не вказано', 'no target set', 'intet mål'))}</span></div>
          <div className="my-1 h-2 rounded bg-soft"><div className="h-2 rounded bg-accent" style={{ width: `${target ? Math.min(100, saved / target * 100) : 0}%` }} /></div>
          {target > 0 && m !== null && m > 0 && <p className="mute">≈ {m} {t(L('міс. за планом', 'months at the planned amount', 'mdr. med planen'))}</p>}
        </Card>
      ); })}
      <Records c="savings" order="name" />
      <Notice>{t(L('Не бери ризикований борг, щоб отримати покупку швидше.', 'Do not take on risky debt to get a purchase sooner.', 'Tag ikke risikabel gæld for at købe hurtigere.'))}</Notice>
    </div>
  );
}

type Item = { id: string; date: string; time: string; title: string; c: string };

/** Everything with a date in one list: events, tasks, appointments, assignments, invoices, birthdays. */
export function useAgenda() {
  const { list, t } = useStore();
  return (from: string, to: string): Item[] => {
    const of = (c: string, title: (d: Record<string, unknown>) => string, key = 'date') => list(c).filter(r => r.d[key] && !r.d.done).map(r => ({ id: r.id, c, date: String(r.d[key]), time: String(r.d.time ?? ''), title: title(r.d) }));
    return [
      ...of('events', d => String(d.title)), ...of('tasks', d => `☐ ${d.title}`), ...of('appointments', d => `🩺 ${d.title}`), ...of('appointments', d => `🩺 ${t(L('Повторний візит', 'Follow-up', 'Opfølgning'))}: ${d.title}`, 'followUp'),
      ...of('assignments', d => `🎓 ${d.title}`), ...of('invoices', d => `🧾 ${d.number}`, 'due').filter(x => list('invoices').find(r => r.id === x.id)?.d.status !== 'paid'),
      ...list('people').filter(p => p.d.birthday).map(p => ({ id: p.id, c: 'people', date: nextBirthday(String(p.d.birthday), from), time: '', title: `🎂 ${p.d.name}` })),
    ].filter(x => x.date >= from && x.date <= to).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  };
}

export function AgendaList({ items, withDate = true }: { items: Item[]; withDate?: boolean }) {
  const { list, loc } = useStore();
  const [edit, setEdit] = useState<Item | null>(null);
  const rec = edit && list(edit.c).find(r => r.id === edit.id);
  return <>
    {items.map(i => <button key={i.c + i.id + i.date} className="row text-sm" onClick={() => setEdit(i)}><span className="w-20 shrink-0 text-mute">{withDate ? fmtDate(i.date, loc) : i.time || '·'}</span><span className="min-w-0 flex-1 truncate">{i.title}{withDate && i.time ? ` · ${i.time}` : ''}</span></button>)}
    {rec && <RecordForm c={edit.c} rec={rec} onClose={() => setEdit(null)} />}
  </>;
}

export function Calendar() {
  const { t, loc } = useStore();
  const agenda = useAgenda();
  const [selected, setSelected] = useState(today());
  const month = selected.slice(0, 7);
  const first = `${month}-01`, start = startOfWeek(first);
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i)).filter((d, i) => i < 35 || d.startsWith(month));
  const items = agenda(start, addDays(start, 41));
  const move = (n: number) => { const d = new Date(first + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); setSelected(d.toISOString().slice(0, 10)); };
  return (
    <div className="space-y-4">
      <Card>
        <div className="mb-2 flex items-center justify-between"><button className="btn-soft" onClick={() => move(-1)} aria-label="previous">‹</button><b className="inline-block first-letter:uppercase">{fmtDate(first, loc, { month: 'long', year: 'numeric' })}</b><button className="btn-soft" onClick={() => move(1)} aria-label="next">›</button></div>
        <div className="grid grid-cols-7 text-center">
          {days.slice(0, 7).map(d => <span key={d} className="text-xs text-mute">{fmtDate(d, loc, { weekday: 'short' })}</span>)}
          {days.map(d => (
            <button key={d} onClick={() => setSelected(d)} aria-label={d} className={`relative mx-auto my-0.5 grid size-10 place-items-center rounded-full text-sm ${d === selected ? 'bg-accent text-on-accent' : d === today() ? 'border border-accent' : d.startsWith(month) ? '' : 'text-mute opacity-50'} ${weekday(d) > 5 ? 'font-light' : ''}`}>
              {+d.slice(8)}{items.some(i => i.date === d) && <span className="absolute bottom-1 size-1 rounded-full bg-current" />}
            </button>
          ))}
        </div>
      </Card>
      <Card title={fmtDate(selected, loc, { weekday: 'long', day: 'numeric', month: 'long' })} action={<AddButton soft c="events" preset={{ date: selected }} label={t(L('Подія', 'Event', 'Begivenhed'))} />}>
        <AgendaList items={items.filter(i => i.date === selected)} withDate={false} />
        {!items.some(i => i.date === selected) && <p className="mute flex items-center gap-2"><Icon name="check" size={16} />{t(L('Вільний день', 'Free day', 'Fri dag'))}</p>}
      </Card>
    </div>
  );
}
