'use client';
import { useState } from 'react';
import { addDays, fmtDate, nowParts, today } from '@/lib/dates';
import { L } from '@/lib/i18n';
import { sleepHours } from '@/lib/insights';
import { doseHistory, doseTotals, foodsBeforeSymptoms, labSeries, parseRef, range, summary, type DayDoses } from '@/lib/reports';
import { useStore } from '@/lib/store';
import { Chart } from '../charts';
import { Records, useDisplay } from '../records';
import { Gauge, Orb } from '../glass';
import { Card, Empty, Notice, Stat, Stats } from '../ui';
import { DoseList } from './health';
import { AgendaList, useAgenda, useKr } from './work';

const dayLabel = (loc: string) => (d: string) => fmtDate(d, loc, { day: 'numeric', month: 'numeric' });

/** 30 days of medication as dots: filled = all taken, half = partly, hollow = nothing confirmed. */
function DoseDots({ days }: { days: DayDoses[] }) {
  const { t, loc } = useStore();
  return (
    <>
      <div className="grid grid-cols-10 gap-2">
        {days.map(d => {
          const all = d.total > 0 && d.taken === d.total, part = d.taken > 0 && !all;
          const text = `${fmtDate(d.date, loc)}: ${d.total ? `${d.taken}/${d.total}` : '—'}`;
          return <span key={d.date} title={text} aria-label={text} role="img" className={`aspect-square rounded-full border-2 ${all ? 'border-accent bg-accent' : part ? 'border-accent bg-[linear-gradient(90deg,var(--accent)_50%,transparent_50%)]' : d.total ? 'border-warn' : 'border-transparent bg-soft'}`} />;
        })}
      </div>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-mute">
        <span><span className="mr-1 inline-block size-2.5 rounded-full bg-accent" />{t(L('усе прийнято', 'all taken', 'alt taget'))}</span>
        <span><span className="mr-1 inline-block size-2.5 rounded-full bg-[linear-gradient(90deg,var(--accent)_50%,var(--line)_50%)]" />{t(L('частково', 'partly', 'delvist'))}</span>
        <span><span className="mr-1 inline-block size-2.5 rounded-full border-2 border-warn" />{t(L('без підтвердження', 'not confirmed', 'ikke bekræftet'))}</span>
        <span><span className="mr-1 inline-block size-2.5 rounded-full bg-soft" />{t(L('немає даних', 'no data', 'ingen data'))}</span>
      </p>
    </>
  );
}

export function HealthOverview() {
  const { t, loc, list } = useStore();
  const agenda = useAgenda();
  const day = today(), dates = range(day, 30), label = dayLabel(loc);
  const history = doseHistory(list('meds'), list('intakes'), dates, nowParts()), totals = doseTotals(history);
  const sleep = list('sleep'), water = list('water');
  const last14 = range(day, 14);
  const symptoms = list('symptoms').filter(s => String(s.d.date) >= dates[0]);
  const visits = agenda(day, addDays(day, 90)).filter(i => i.c === 'appointments');
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-2 pt-1">
        <Orb href="#/health/meds" icon="pill" value={list('meds').length} label={t(L('Ліки', 'Medication', 'Medicin'))} />
        <Orb href="#/health/symptoms" icon="pulse" value={symptoms.length} label={t(L('Симптоми', 'Symptoms', 'Symptomer'))} />
        <Orb href="#/health/visits" icon="plan" value={visits.length} label={t(L('Візити', 'Visits', 'Aftaler'))} />
        <Orb href="#/health/labs" icon="drop" value={list('labs').length} label={t(L('Аналізи', 'Labs', 'Prøver'))} />
      </div>
      <Gauge value={totals.taken} total={totals.total} icon="health" figure={totals.total ? `${totals.taken}` : '—'} label={totals.total ? `${t(L('прийомів із', 'doses of', 'doser af'))} ${totals.total} · 30 ${t(L('днів', 'days', 'dage'))}` : t(L('прийомів ще немає', 'no doses yet', 'ingen doser endnu'))} />
      <a href="#/health/report" className="block rounded-3xl border border-line bg-[linear-gradient(105deg,rgb(60_90_200/.28),rgb(130_60_170/.24)_45%,rgb(190_90_60/.2)_75%,rgb(150_160_60/.18))] p-5 text-center text-[17px] leading-snug">
        {t(L('Візит до лікаря?', 'Seeing a doctor?', 'Skal du til læge?'))}<br />{t(L('Зібрати звіт за місяць', 'Build the monthly report', 'Saml månedens rapport'))} <span className="bg-[linear-gradient(90deg,#8cc2ff,#c9a2ff,#f0b08a)] bg-clip-text font-semibold text-transparent">{t(L('одним дотиком', 'in one tap', 'med ét tryk'))}</span>
      </a>
      <Card title={t(L('Ліки сьогодні', 'Medication today', 'Medicin i dag'))}><DoseList /></Card>
      {totals.total > 0 && (
        <Card title={t(L('Прийом ліків, 30 днів', 'Medication, 30 days', 'Medicin, 30 dage'))}>
          <p className="mute mb-3">{t(L('Прийнято', 'Taken', 'Taget'))} <b className="text-text">{totals.taken}</b> {t(L('із', 'of', 'af'))} {totals.total} · {t(L('пропущено', 'skipped', 'sprunget over'))} {totals.skipped} · {t(L('без відмітки', 'no answer', 'uden svar'))} {totals.open}</p>
          <DoseDots days={history} />
        </Card>
      )}
      {!!sleep.length && <Card title={t(L('Сон, 14 ночей', 'Sleep, 14 nights', 'Søvn, 14 nætter'))}><Chart unit={t(L('год', 'h', 't'))} series={[{ key: 'h', name: t(L('Годин сну', 'Hours', 'Timer')) }]} data={last14.map(d => { const r = sleep.find(x => x.d.date === d); return { x: label(d), h: r ? sleepHours(r) : null }; })} /></Card>}
      {!!water.length && <Card title={t(L('Вода, 14 днів', 'Water, 14 days', 'Vand, 14 dage'))}><Chart unit="ml" series={[{ key: 'ml', name: t(L('Вода', 'Water', 'Vand')) }]} data={last14.map(d => { const r = water.find(x => x.d.date === d); return { x: label(d), ml: r ? Number(r.d.ml ?? 0) : null }; })} /></Card>}
      <Card title={t(L('Симптоми, 30 днів', 'Symptoms, 30 days', 'Symptomer, 30 dage'))} action={<a className="chip" href="#/health/symptoms">{t(L('Усі', 'All', 'Alle'))}</a>}>
        {symptoms.length ? <Records c="symptoms" bare filter={s => String(s.d.date) >= dates[0]} /> : <p className="mute">{t(L('Нічого не записано.', 'Nothing recorded.', 'Intet registreret.'))}</p>}
      </Card>
      {!!visits.length && <Card title={t(L('Наступні візити', 'Upcoming visits', 'Kommende aftaler'))}><AgendaList items={visits} /></Card>}
    </div>
  );
}

const H = ({ children }: { children: React.ReactNode }) => <h3 className="mb-2 border-b border-line pb-1 text-sm font-semibold uppercase tracking-wide">{children}</h3>;

export function DoctorReport() {
  const { t, loc, list, settings } = useStore();
  const show = useDisplay();
  const [days, setDays] = useState(30);
  const day = today(), from = addDays(day, 1 - days), label = dayLabel(loc);
  const s = summary(list, day, days, nowParts());
  const meds = list('meds').filter(m => !m.d.end || String(m.d.end) >= from);
  const byDate = (c: string) => list(c).filter(r => String(r.d.date ?? '') >= from && String(r.d.date ?? '') <= day).sort((a, b) => String(a.d.date).localeCompare(String(b.d.date)));
  const questions = list('appointments').filter(a => a.d.questions && String(a.d.date) >= day);
  const conditions = list('conditions');
  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center gap-2">
        {[30, 90, 180].map(n => <button key={n} className={`chip ${days === n ? 'chip-on' : ''}`} onClick={() => setDays(n)}>{n} {t(L('днів', 'days', 'dage'))}</button>)}
        <button className="btn ml-auto" onClick={() => window.print()}>{t(L('Друк / PDF', 'Print / PDF', 'Udskriv / PDF'))}</button>
      </div>
      <p className="no-print mute">{t(L('Щоденник, приватні розділи й гроші у звіт не потрапляють. Перевір сторінку, перш ніж показувати.', 'Journal, private sections and money are never included. Check the page before showing it.', 'Dagbog, private afsnit og økonomi er ikke med.'))}</p>
      <article className="card space-y-5 text-sm">
        <header><h2 className="text-xl font-semibold">{t(L('Звіт про здоровʼя', 'Health summary', 'Helbredsoversigt'))}{settings.name ? `: ${settings.name}` : ''}</h2><p className="mute">{show('symptoms', 'date', from)} – {show('symptoms', 'date', day)} · {t(L('складено з власних записів, не медичний документ', 'compiled from self-recorded data, not a medical record', 'egne registreringer, ikke en journal'))}</p></header>
        <section><H>{t(L('Медичний профіль', 'Medical profile', 'Sundhedsprofil'))}</H>
          {conditions.length ? <ul className="space-y-1">{conditions.map(c => <li key={c.id}><b>{String(c.d.name)}</b> <span className="text-mute">({[show('conditions', 'kind', c.d.kind), show('conditions', 'source', c.d.source)].join(', ')})</span></li>)}</ul> : '—'}</section>
        <section><H>{t(L('Ліки та добавки', 'Medication and supplements', 'Medicin og tilskud'))}</H>
          {meds.length ? <ul className="space-y-1">{meds.map(m => <li key={m.id}><b>{String(m.d.name)}</b> · {[m.d.dose, m.d.frequency, m.d.times, show('meds', 'kind', m.d.kind)].filter(Boolean).join(' · ')}</li>)}</ul> : '—'}
          {s.doses.total > 0 && <p className="mt-2">{t(L('Відмітки за період', 'Records for the period', 'Registreringer'))}: {t(L('прийнято', 'taken', 'taget'))} {s.doses.taken}/{s.doses.total}, {t(L('пропущено', 'skipped', 'sprunget over'))} {s.doses.skipped}, {t(L('без відповіді', 'unanswered', 'uden svar'))} {s.doses.open}.</p>}</section>
        <section><H>{t(L('Симптоми', 'Symptoms', 'Symptomer'))} ({s.symptoms})</H>
          {byDate('symptoms').length ? <table className="w-full"><tbody>{byDate('symptoms').map(r => <tr key={r.id} className="border-b border-line align-top"><td className="whitespace-nowrap py-1 pr-2">{label(String(r.d.date))} {String(r.d.time ?? '')}</td><td className="py-1"><b>{String(r.d.name)}</b>{r.d.severity !== undefined ? ` ${r.d.severity}/10` : ''}<span className="block text-mute">{[r.d.location, r.d.duration, r.d.triggers, r.d.associated, r.d.notes].filter(Boolean).join(' · ')}</span></td></tr>)}</tbody></table> : '—'}</section>
        <section><H>{t(L('Сон і самопочуття', 'Sleep and wellbeing', 'Søvn og velvære'))}</H>
          <p>{t(L('Середній сон', 'Average sleep', 'Gennemsnitlig søvn'))}: {s.sleep === null ? '—' : `${s.sleep.toFixed(1)} h (${s.nights})`} · {t(L('енергія', 'energy', 'energi'))}: {s.energy === null ? '—' : `${s.energy.toFixed(1)}/5`}</p></section>
        <section><H>{t(L('Аналізи', 'Lab results', 'Prøvesvar'))}</H>
          {byDate('labs').length ? <table className="w-full"><tbody>{byDate('labs').map(r => <tr key={r.id} className="border-b border-line"><td className="py-1 pr-2">{label(String(r.d.date))}</td><td>{String(r.d.name)}</td><td className="text-right">{String(r.d.value ?? '')} {String(r.d.unit ?? '')}</td><td className="pl-2 text-right text-mute">{String(r.d.ref ?? '')}</td></tr>)}</tbody></table> : '—'}</section>
        <section><H>{t(L('Мої запитання', 'My questions', 'Mine spørgsmål'))}</H>{questions.length ? questions.map(q => <p key={q.id} className="whitespace-pre-wrap">{String(q.d.questions)}</p>) : <p className="text-mute">{t(L('Додай запитання у майбутньому візиті, і вони зʼявляться тут.', 'Add questions to an upcoming visit and they appear here.', 'Tilføj spørgsmål til en kommende aftale.'))}</p>}</section>
      </article>
    </div>
  );
}

export function Labs() {
  const { t, loc, list } = useStore();
  const series = labSeries(list('labs')).filter(s => s.length > 1);
  return (
    <div className="space-y-4">
      {series.map(s => { const lastRec = s[s.length - 1], band = parseRef(lastRec.d.ref); return (
        <Card key={lastRec.id} title={`${lastRec.d.name}${lastRec.d.unit ? `, ${lastRec.d.unit}` : ''}`}>
          <Chart kind="line" band={band} series={[{ key: 'v', name: String(lastRec.d.name) }]} data={s.map(r => ({ x: fmtDate(String(r.d.date), loc, { day: 'numeric', month: 'short' }), v: Number(r.d.value) }))} />
          {band && <p className="mute">{t(L('Сіра смуга: референс з останнього бланка', 'Grey band: reference range from the latest report', 'Gråt bånd: seneste referenceinterval'))} ({String(lastRec.d.ref)}).</p>}
        </Card>
      ); })}
      <Records c="labs" />
      <Notice>{t(L('Не змінюй лікування на основі цифр. Значення поза референсом обговори з лікарем.', 'Do not change treatment based on numbers. Discuss values outside the range with your doctor.', 'Ændr ikke behandling ud fra tal. Tal med lægen.'))}</Notice>
    </div>
  );
}

export function FoodPatterns() {
  const { t, list } = useStore();
  const found = foodsBeforeSymptoms(list('symptoms'), list('meals'));
  return (
    <div className="space-y-4">
      {found.length ? (
        <Card title={t(L('Що траплялось перед симптомами', 'What appeared before symptoms', 'Hvad kom før symptomer'))}>
          <ul className="divide-y divide-line">{found.map(f => <li key={f.food} className="row justify-between"><span className="capitalize">{f.food}</span><span className="mute">{f.n} {t(L('із', 'of', 'af'))} {f.of}</span></li>)}</ul>
          <p className="mute mt-2">{t(L('Це збіг у часі, а не причина: часта їжа тут зʼявиться в будь-якому разі. Не виключай продукти без поради лікаря.', 'This is co-occurrence, not cause: frequent foods show up anyway. Do not cut foods without medical advice.', 'Sammenfald, ikke årsag. Udelad ikke mad uden råd fra lægen.'))}</p>
        </Card>
      ) : <Empty icon="food" title={t(L('Ще замало даних', 'Not enough data yet', 'Ikke nok data'))}>{t(L('Збіги зʼявляться, коли буде кілька симптомів і записів їжі перед ними.', 'Patterns appear once there are several symptoms with meals logged before them.', 'Mønstre vises efter flere symptomer og måltider.'))}</Empty>}
    </div>
  );
}

export function Review() {
  const { t, loc, list } = useStore();
  const kr = useKr();
  const [days, setDays] = useState(7);
  const day = today(), now = nowParts();
  const a = summary(list, day, days, now), b = summary(list, addDays(day, -days), days, now);
  const num = (v: number | null, unit = '', digits = 1) => (v === null ? '—' : `${v.toLocaleString(loc, { maximumFractionDigits: digits })}${unit}`);
  const prev = (v: string) => `${t(L('було', 'before', 'før'))}: ${v}`;
  const block = (title: ReturnType<typeof L>, items: [ReturnType<typeof L>, string, string][]) => (
    <Card title={t(title)}><Stats>{items.map(([label, value, before]) => <Stat key={label[1]} label={t(label)} value={value} note={prev(before)} />)}</Stats></Card>
  );
  const pair = (label: ReturnType<typeof L>, f: (s: typeof a) => string): [ReturnType<typeof L>, string, string] => [label, f(a), f(b)];
  return (
    <div className="space-y-4">
      <div className="flex gap-2">{[7, 30].map(n => <button key={n} className={`chip ${days === n ? 'chip-on' : ''}`} onClick={() => setDays(n)}>{n === 7 ? t(L('Тиждень', 'Week', 'Uge')) : t(L('Місяць', 'Month', 'Måned'))}</button>)}</div>
      <p className="mute">{fmtDate(a.from, loc)} – {fmtDate(a.to, loc)} · {t(L('Без оцінок і балів: лише записане, поруч із попереднім періодом.', 'No grades or scores: just what was recorded, next to the previous period.', 'Ingen karakterer: kun det registrerede.'))}</p>
      {block(L('Тіло', 'Body', 'Krop'), [pair(L('Сон у середньому', 'Average sleep', 'Søvn i snit'), s => num(s.sleep, ' h')), pair(L('Активностей', 'Activities', 'Aktiviteter'), s => String(s.workouts)), pair(L('Хвилин руху', 'Minutes moving', 'Minutter aktiv'), s => String(s.moveMinutes)), pair(L('Вода в день', 'Water per day', 'Vand pr. dag'), s => num(s.water, ' ml', 0))])}
      {block(L('Здоровʼя та стан', 'Health and mind', 'Helbred og sind'), [pair(L('Прийомів ліків', 'Doses taken', 'Doser taget'), s => `${s.doses.taken}/${s.doses.total}`), pair(L('Симптомів', 'Symptoms', 'Symptomer'), s => String(s.symptoms)), pair(L('Настрій', 'Mood', 'Humør'), s => num(s.mood, '/5')), pair(L('Енергія', 'Energy', 'Energi'), s => num(s.energy, '/5'))])}
      {block(L('Справи та люди', 'Life and people', 'Liv og mennesker'), [pair(L('Хвилин навчання', 'Study minutes', 'Studieminutter'), s => String(s.studyMinutes)), pair(L('Зустрічей', 'Meetings', 'Møder'), s => String(s.meetings)), pair(L('Записів віри', 'Faith entries', 'Troindlæg'), s => String(s.faith))])}
      {block(L('Гроші', 'Money', 'Økonomi'), [pair(L('Особисті витрати', 'Personal spending', 'Privat forbrug'), s => kr(s.spent)), pair(L('Особистий дохід', 'Personal income', 'Privat indkomst'), s => kr(s.income)), pair(L('Дохід бізнесу без moms', 'Business revenue', 'Omsætning'), s => kr(s.revenue))])}
      <Card title={t(L('Твої висновки', 'Your reflection', 'Din refleksion'))}>
        <p className="mute mb-3">{t(L('Що було добрим? Чого бракувало? Що одне хочеться змінити?', 'What was good? What was missing? What one thing would you change?', 'Hvad var godt? Hvad manglede? Hvad vil du ændre?'))}</p>
        <Records c="journal" preset={{ kind: 'review' }} filter={r => r.d.kind === 'review'} />
      </Card>
    </div>
  );
}
