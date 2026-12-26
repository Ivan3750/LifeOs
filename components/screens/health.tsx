'use client';
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { addDays, fmtDate, nowTime, today } from '@/lib/dates';
import { L } from '@/lib/i18n';
import { medsCalendar } from '@/lib/ics';
import { mealsBefore, sleepHours, sleepSummary } from '@/lib/insights';
import { dosesFor, intakeId, needsRefill, stockAfter, type Dose, type DoseStatus } from '@/lib/meds';
import { useStore } from '@/lib/store';
import { Records, useDisplay } from '../records';
import { Card, download, Notice, Stat, Stats } from '../ui';

const STATUS: Record<DoseStatus, ReturnType<typeof L>> = {
  scheduled: L('Заплановано', 'Scheduled', 'Planlagt'), taken: L('Прийнято', 'Taken', 'Taget'), skipped: L('Пропущено', 'Skipped', 'Sprunget over'),
  delayed: L('Відкладено', 'Delayed', 'Udskudt'), unconfirmed: L('Не підтверджено', 'Not confirmed', 'Ikke bekræftet'),
};

export function useDoses(date = today()) {
  const { list, put, remove } = useStore();
  const doses = dosesFor(list('meds'), list('intakes'), date);
  async function mark(d: Dose, status: DoseStatus | undefined) {
    const id = intakeId(d.med.id, date, d.time);
    const before = d.intake?.d.status as DoseStatus | undefined;
    let ok = true;
    if (status) ok = await put('intakes', { medId: d.med.id, medName: String(d.med.d.name), date, time: d.time, status, at: nowTime() }, id);
    else ok = await remove(id, true);
    const stock = stockAfter(d.med, before, status);
    if (ok && stock !== null) await put('meds', { ...d.med.d, remaining: stock }, d.med.id);
  }
  return { doses, mark };
}

export function DoseList({ empty = true }: { empty?: boolean }) {
  const { t, list } = useStore();
  const { doses, mark } = useDoses();
  // yesterday evening's dose stays visible until it has an answer
  const y = useDoses(addDays(today(), -1));
  const open = y.doses.filter(d => d.status === 'unconfirmed' && d.time >= '18:00' && d.med.d.start !== today() && d.med.createdAt.slice(0, 10) <= addDays(today(), -1));
  const all = [...open.map(d => ({ d, mark: y.mark, day: t(L('вчора', 'yesterday', 'i går')) })), ...doses.map(d => ({ d, mark, day: '' }))];
  const missed = all.filter(x => x.d.status === 'unconfirmed' || x.d.status === 'skipped');
  const refill = list('meds').filter(needsRefill);
  if (!all.length && !refill.length) return empty ? <p className="mute">{t(L('На сьогодні прийомів за розкладом немає. Додай ліки й час у розділі «Здоровʼя → Ліки».', 'No scheduled doses today. Add medication and times under Health → Medication.', 'Ingen doser i dag. Tilføj medicin under Sundhed → Medicin.'))}</p> : null;
  return (
    <div className="space-y-2">
      {all.map(({ d, mark, day }) => (
        <div key={d.med.id + d.time + day} className="rounded-xl bg-soft p-3">
          <div className="flex items-baseline justify-between gap-2">
            <div className="min-w-0"><b className="tabular-nums">{d.time}</b> {String(d.med.d.name)} <span className="mute">{String(d.med.d.dose ?? '')}{d.med.d.critical ? ' ❗' : ''}</span></div>
            <span className={`shrink-0 text-xs ${d.status === 'taken' ? 'text-ok' : d.status === 'unconfirmed' ? 'text-warn' : 'text-mute'}`}>{day} {t(STATUS[d.status])}</span>
          </div>
          <div className="mt-2 flex gap-2">
            {d.status === 'taken'
              ? <button className="chip" onClick={() => mark(d, undefined)}>{t(L('Скасувати відмітку', 'Undo', 'Fortryd'))}</button>
              : (['taken', 'delayed', 'skipped'] as const).map(s => <button key={s} className={`chip ${s === 'taken' ? 'chip-on' : ''} ${d.status === s ? 'border-text' : ''}`} onClick={() => d.status !== s && mark(d, s)}>{t(s === 'taken' ? L('Прийняв ✓', 'Took it ✓', 'Taget ✓') : s === 'delayed' ? L('Пізніше', 'Later', 'Senere') : L('Пропустив', 'Skipped', 'Sprang over'))}</button>)}
          </div>
        </div>
      ))}
      {!!missed.length && (
        <Notice>
          {t(L('Є непідтверджений або пропущений прийом. Дій за інструкцією свого рецепта. Не приймай подвійну дозу на власний розсуд; якщо не певен, зателефонуй лікарю чи в аптеку.', 'A dose is unconfirmed or skipped. Follow your prescription instructions. Do not take a double dose on your own; if unsure, call your doctor or a pharmacy.', 'En dosis er ikke bekræftet eller sprunget over. Følg din recept. Tag ikke dobbelt dosis på eget initiativ; er du i tvivl, så kontakt lægen eller apoteket.'))}
          {[...new Set(missed.map(x => x.d.med))].map(m => m.d.instructions ? <span key={m.id} className="mt-2 block whitespace-pre-wrap text-text"><b>{String(m.d.name)}:</b> {String(m.d.instructions)}</span> : null)}
          <Urgent />
        </Notice>
      )}
      {refill.map(m => <Notice key={m.id}>{t(L('Час поповнити', 'Time to refill', 'Tid til genbestilling'))}: <b>{String(m.d.name)}</b> ({String(m.d.remaining)})</Notice>)}
    </div>
  );
}

export const Urgent = () => {
  const { t } = useStore();
  return <span className="mt-2 block">{t(L('Небезпека для життя чи напад, що не минає: ', 'Danger to life or a seizure that does not stop: ', 'Livsfare eller anfald der ikke stopper: '))}<a className="font-semibold text-accent" href="tel:112">112</a>. {t(L('Черговий лікар (Region Midtjylland): ', 'Out-of-hours doctor (Central Denmark): ', 'Lægevagten (Region Midtjylland): '))}<a className="font-semibold text-accent" href="tel:+4570113131">70 11 31 31</a>.</span>;
};

export function Meds() {
  const { t, list } = useStore();
  const [names, setNames] = useState(false);
  return (
    <div className="space-y-4">
      <Card title={t(L('Сьогодні', 'Today', 'I dag'))}><DoseList /></Card>
      <h2 className="h2">{t(L('Мої препарати', 'My medication', 'Min medicin'))}</h2>
      <Records c="meds" order="name" />
      <Card title={t(L('Надійні нагадування на телефоні', 'Reliable phone reminders', 'Pålidelige påmindelser'))}>
        <p className="mute mb-3">{t(L('Вебзастосунок не гарантує сповіщень у фоні. Додай розклад у календар телефону: він нагадає навіть без інтернету. Після зміни розкладу видали старі події й додай файл знову. Власний будильник не вимикай.', 'A web app cannot guarantee background notifications. Add the schedule to your phone calendar; it reminds you even offline. After changing the schedule, delete old events and add the file again. Keep your own alarm.', 'En webapp kan ikke garantere notifikationer. Tilføj planen til telefonens kalender. Behold din egen alarm.'))}</p>
        <label className="mb-3 flex items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-accent" checked={names} onChange={e => setNames(e.target.checked)} />{t(L('Показувати назви ліків у календарі', 'Show medication names in the calendar', 'Vis navne i kalenderen'))}</label>
        <button className="btn-soft" onClick={() => download('lifeos-medication.ics', medsCalendar(list('meds'), today(), names), 'text/calendar')}>{t(L('Додати в календар (.ics)', 'Add to calendar (.ics)', 'Føj til kalender (.ics)'))}</button>
      </Card>
      <h2 className="h2">{t(L('Історія прийому', 'Intake history', 'Historik'))}</h2>
      <Records c="intakes" bare />
    </div>
  );
}

function Chart({ data, name, kind = 'bar' }: { data: { x: string; y: number | null }[]; name: string; kind?: 'bar' | 'line' }) {
  const axis = { tick: { fill: 'var(--mute)', fontSize: 11 }, tickLine: false, axisLine: false };
  const inner = <><CartesianGrid stroke="var(--line)" vertical={false} /><XAxis dataKey="x" {...axis} minTickGap={16} /><YAxis width={28} {...axis} /><Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 12 }} /></>;
  return (
    <div className="h-40" role="img" aria-label={name}>
      <ResponsiveContainer width="100%" height="100%">
        {kind === 'bar'
          ? <BarChart data={data}>{inner}<Bar dataKey="y" name={name} fill="var(--accent)" radius={[4, 4, 0, 0]} /></BarChart>
          : <LineChart data={data}>{inner}<Line dataKey="y" name={name} stroke="var(--accent)" strokeWidth={2} connectNulls /></LineChart>}
      </ResponsiveContainer>
    </div>
  );
}

const lastDays = (n: number) => Array.from({ length: n }, (_, i) => addDays(today(), i - n + 1));

export function Sleep() {
  const { t, loc, list } = useStore();
  const sleep = list('sleep'), s = sleepSummary(sleep, today());
  const data = lastDays(14).map(d => { const r = sleep.find(x => x.d.date === d); return { x: fmtDate(d, loc, { day: 'numeric' }), y: r ? sleepHours(r) : null }; });
  const h = (x: number | null) => (x === null ? '—' : `${x.toFixed(1)} ${t(L('год', 'h', 't'))}`);
  return (
    <div className="space-y-4">
      <Card title={t(L('Сон', 'Sleep', 'Søvn'))}>
        <Stats><Stat label={t(L('Середнє за 30 днів', '30-day average', '30 dages snit'))} value={h(s.now.hours)} note={`${s.now.nights} ${t(L('ночей', 'nights', 'nætter'))}`} /><Stat label={t(L('Попередні 30', 'Previous 30', 'Forrige 30'))} value={h(s.before.hours)} note={`${s.before.nights}`} /></Stats>
        {!!sleep.length && <Chart data={data} name={t(L('Годин сну', 'Hours slept', 'Timers søvn'))} />}
      </Card>
      <Records c="sleep" />
    </div>
  );
}

export function Symptoms() {
  const { t, loc, list } = useStore();
  const show = useDisplay();
  const all = [...list('symptoms')].sort((a, b) => String(a.d.date + '' + (a.d.time ?? '')).localeCompare(String(b.d.date + '' + (b.d.time ?? ''))));
  const last = all[all.length - 1];
  const data = lastDays(30).map(d => { const s = all.filter(x => x.d.date === d && typeof x.d.severity === 'number'); return { x: fmtDate(d, loc, { day: 'numeric' }), y: s.length ? Math.max(...s.map(x => Number(x.d.severity))) : null }; });
  return (
    <div className="space-y-4">
      <Records c="symptoms" />
      {data.some(d => d.y !== null) && <Card title={t(L('Сила симптомів, 30 днів', 'Severity, 30 days', 'Styrke, 30 dage'))}><Chart data={data} name={t(L('Сила', 'Severity', 'Styrke'))} /></Card>}
      {last && (
        <Card title={`${t(L('Їжа за 12 год до', 'Food in the 12 h before', 'Mad 12 t før'))}: ${last.d.name}`}>
          {mealsBefore(last, list('meals')).map(m => <p key={m.id} className="text-sm">{show('meals', 'date', m.d.date)} {String(m.d.time ?? '')} · {String(m.d.what)}</p>)}
          {!mealsBefore(last, list('meals')).length && <p className="mute">{t(L('Записів їжі за цей час немає.', 'No meals logged in that window.', 'Ingen måltider registreret.'))}</p>}
          <p className="mute mt-2">{t(L('Це лише послідовність у часі, а не доказ причини. Обговори повторювані симптоми з лікарем.', 'This is only order in time, not proof of a cause. Discuss recurring symptoms with a doctor.', 'Kun rækkefølge i tid, ikke bevis på en årsag.'))}</p>
          <p className="mute"><Urgent /></p>
        </Card>
      )}
    </div>
  );
}

export function FoodDiary() {
  const { t, list, put, loc } = useStore();
  const day = today();
  const meals = list('meals').filter(m => m.d.date === day);
  const water = list('water').find(w => w.id === `water_${day}`);
  const ml = Number(water?.d.ml ?? 0);
  const sum = (k: string) => meals.reduce((s, m) => s + Number(m.d[k] ?? 0), 0);
  const week = lastDays(7);
  const variety = new Set(list('meals').filter(m => week.includes(String(m.d.date))).map(m => String(m.d.what).trim().toLowerCase())).size;
  const setWater = (v: number) => put('water', { date: day, ml: Math.max(0, v) }, `water_${day}`);
  return (
    <div className="space-y-4">
      <Card title={t(L('Вода сьогодні', 'Water today', 'Vand i dag'))}>
        <div className="flex items-center gap-2"><b className="mr-auto text-2xl tabular-nums">{ml.toLocaleString(loc)} ml</b><button className="btn-soft" onClick={() => setWater(ml - 250)} aria-label="-250 ml">−</button><button className="btn" onClick={() => setWater(ml + 250)}>+250</button><button className="btn" onClick={() => setWater(ml + 500)}>+500</button></div>
      </Card>
      <Card title={t(L('Сьогодні та тиждень', 'Today and week', 'I dag og ugen'))}>
        <Stats>
          <Stat label={t(L('Записів їжі', 'Meals logged', 'Måltider'))} value={meals.length} />
          <Stat label={t(L('Різних страв за 7 днів', 'Different foods, 7 days', 'Forskellig mad, 7 dage'))} value={variety} />
          {sum('kcal') > 0 && <Stat label="kcal" value={sum('kcal')} />}
          {sum('protein') > 0 && <Stat label={t(L('Білки / вуглеводи / жири', 'Protein / carbs / fat', 'P / K / F'))} value={`${sum('protein')}/${sum('carbs')}/${sum('fat')}`} />}
          {sum('fibre') > 0 && <Stat label={t(L('Клітковина, г', 'Fibre, g', 'Fibre, g'))} value={sum('fibre')} />}
        </Stats>
        <p className="mute mt-2">{t(L('Досить написати, що ти зʼїв. Цифри необовʼязкові.', 'Just writing what you ate is enough. Numbers are optional.', 'Det er nok at skrive, hvad du spiste.'))}</p>
      </Card>
      <Records c="meals" />
    </div>
  );
}
