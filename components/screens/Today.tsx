'use client';
import { useEffect, useState } from 'react';
import { addDays, fmtDate, nowParts, nowTime, today, weekday } from '@/lib/dates';
import { L } from '@/lib/i18n';
import { sleepHours, weekLoad } from '@/lib/insights';
import { needsRefill } from '@/lib/meds';
import { summary } from '@/lib/reports';
import type { Rec } from '@/lib/schema';
import { useStore } from '@/lib/store';
import { Gauge, Scene } from '../glass';
import { RecordForm } from '../records';
import { Card, Icon } from '../ui';
import { Urgent, useDoses } from './health';
import { useAgenda, useKr } from './work';

export const WIDGETS = [
  ['meds', L('Ліки', 'Medication', 'Medicin')], ['priorities', L('Головні справи', 'Priorities', 'Prioriteter')], ['agenda', L('Події', 'Events', 'Aftaler')],
  ['track', L('Вода й настрій', 'Water and mood', 'Vand og humør')], ['week', L('Підсумок тижня', 'Week at a glance', 'Ugen kort')], ['upcoming', L('Найближче', 'Coming up', 'Kommende')],
] as const;
export const DEFAULT_WIDGETS = 'meds,priorities,agenda,track,week,upcoming';

const MODES = { relax: L('Відпочинок', 'Relax', 'Afslapning'), normal: L('Звичайний', 'Normal', 'Normal'), focus: L('Фокус', 'Focus', 'Fokus') } as const;

const secondsTo = (end: number) => Math.max(0, Math.round((end - Date.now()) / 1000));
const inMinutes = (min: number) => Date.now() + min * 60000;

function FocusTimer() {
  const { t } = useStore();
  const [end, setEnd] = useState<number | null>(null);
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (end === null) return;
    const id = setInterval(() => setLeft(secondsTo(end)), 500);
    return () => clearInterval(id);
  }, [end]);
  return (
    <div className="card flex items-center gap-2">
      {end === null
        ? <><span className="mr-auto font-medium">{t(L('Фокус', 'Focus', 'Fokus'))}</span>{[25, 50, 90].map(m => <button key={m} className="chip" onClick={() => { setLeft(m * 60); setEnd(inMinutes(m)); }}>{m} min</button>)}</>
        : <><b className="mr-auto text-2xl tabular-nums">{left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : t(L('Перерва', 'Break', 'Pause'))}</b><button className="chip" onClick={() => setEnd(null)}>{t(L('Стоп', 'Stop', 'Stop'))}</button></>}
    </div>
  );
}

/** One line of the day: a round button to tick it off, a time, a title. */
function Line({ done, onTick, tickLabel, time, title, note, onOpen }: { done?: boolean; onTick?: () => void; tickLabel?: string; time?: string; title: string; note?: string; onOpen?: () => void }) {
  return (
    <li className="flex min-h-12 items-center gap-3">
      {onTick
        ? <button onClick={onTick} aria-label={tickLabel} aria-pressed={done} className="-m-2 grid size-11 shrink-0 place-items-center"><span className={`grid size-6 place-items-center rounded-full border-2 ${done ? 'border-ok bg-ok text-bg' : 'border-mute/50'}`}>{done && <Icon name="check" size={14} />}</span></button>
        : <span className="grid size-7 shrink-0 place-items-center text-mute"><span className="size-1.5 rounded-full bg-current" /></span>}
      <button className="flex min-w-0 flex-1 items-baseline gap-2 py-2 text-left" onClick={onOpen} disabled={!onOpen}>
        <span className={`min-w-0 flex-1 truncate ${done ? 'text-mute line-through' : ''}`}>{title}</span>
        {note && <span className="shrink-0 text-xs text-warn">{note}</span>}
        {time && <span className="shrink-0 text-sm text-mute tabular-nums">{time}</span>}
      </button>
    </li>
  );
}

export function Today() {
  const { t, loc, list, settings, set, put } = useStore();
  const agenda = useAgenda(), kr = useKr();
  const [adding, setAdding] = useState(false);
  const [edit, setEdit] = useState<{ c: string; rec: Rec } | null>(null);
  const day = today(), mode = settings.mode ?? 'normal';
  const chosen = (settings.widgets ?? DEFAULT_WIDGETS).split(',');
  const shown = mode === 'relax' ? ['meds', 'agenda'] : mode === 'focus' ? ['meds', 'priorities'] : chosen;
  const has = (w: string) => shown.includes(w);

  const { doses, mark } = useDoses();
  const priorities = list('tasks').filter(x => x.d.priority && (x.d.date === day || !x.d.done)).slice(0, 3);
  const events = agenda(day, day).filter(i => i.c !== 'tasks');
  const upcoming = agenda(addDays(day, 1), addDays(day, 14)).slice(0, 3);
  const open = (c: string, id: string) => { const rec = list(c).find(r => r.id === id); if (rec) setEdit({ c, rec }); };

  const water = Number(list('water').find(w => w.id === `water_${day}`)?.d.ml ?? 0);
  const mood = list('mood').find(m => m.id === `mood_${day}`);
  const week = summary(list, day, 7, nowParts());
  const plan = doses.length + priorities.length, done = doses.filter(d => d.status === 'taken').length + priorities.filter(x => x.d.done).length;
  const lastSleep = list('sleep').find(s => s.d.date === day);
  const hour = +nowTime().slice(0, 2);
  const hello = hour < 5 || hour >= 22 ? L('Доброї ночі', 'Good night', 'Godnat') : hour < 12 ? L('Доброго ранку', 'Good morning', 'Godmorgen') : hour < 18 ? L('Добрий день', 'Good afternoon', 'God eftermiddag') : L('Добрий вечір', 'Good evening', 'God aften');
  const load = weekLoad(list('events'), list('tasks'), list('assignments'), day);
  const missed = doses.some(d => d.status === 'unconfirmed' || d.status === 'skipped');
  const note = load.heavy && mode !== 'relax' ? L('Тиждень щільний: щось можна перенести.', 'A busy week: something can move.', 'En travl uge: noget kan flyttes.')
    : settings.restDay === weekday(day) ? L('Сьогодні день відпочинку.', 'Today is your rest day.', 'I dag er din fridag.') : null;
  const empty = !(has('meds') && doses.length) && !(has('priorities') && priorities.length) && !(has('agenda') && events.length);
  const stats: [string, string, string][] = [
    [t(L('Сон', 'Sleep', 'Søvn')), week.sleep === null ? '—' : `${week.sleep.toFixed(1)} h`, 'body/sleep'],
    [t(L('Ліки', 'Meds', 'Medicin')), week.doses.total ? `${week.doses.taken}/${week.doses.total}` : '—', 'health'],
    [t(L('Витрати', 'Spent', 'Forbrug')), kr(week.spent), 'money'],
  ];

  return (
    <div className="space-y-3">
      <header className="relative -mx-4 -mt-[calc(0.75rem+env(safe-area-inset-top))] overflow-hidden px-5 pt-[calc(0.9rem+env(safe-area-inset-top))] pb-2 text-white md:mx-0 md:mt-0 md:rounded-3xl">
        <Scene hour={+nowTime().slice(0, 2)} />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(0_0_0/.38),rgb(0_0_0/.1)_40%,rgb(0_0_0/.28)_86%,var(--bg))]" />
        <div className="relative">
          <div className="flex items-center gap-2">
            <span className="mr-auto flex items-center gap-2 text-[15px] font-semibold"><span className="grid size-7 place-items-center rounded-full bg-black/50"><span className="size-3 rounded-full border-2 border-white" /></span>LifeOS</span>
            <select aria-label={t(L('Режим', 'Mode', 'Tilstand'))} className="glass h-10 appearance-none rounded-full px-4 text-center text-sm text-white [&>option]:text-black" value={mode} onChange={e => set({ mode: e.target.value as keyof typeof MODES })}>
              {(Object.keys(MODES) as (keyof typeof MODES)[]).map(m => <option key={m} value={m}>{t(MODES[m])}</option>)}
            </select>
            <a href="#/ask" className="round" aria-label={t(L('Запитати', 'Ask', 'Spørg'))}><Icon name="ask" size={18} /></a>
          </div>
          <p className="mono mt-5 text-xs text-white/85 first-letter:uppercase">{fmtDate(day, loc, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1 className="mt-1 text-[1.65rem] leading-tight font-medium tracking-tight">{t(hello)}{settings.name ? ',' : ''}</h1>
          {settings.name && <p className="serif truncate text-[2rem] leading-none italic">{settings.name}</p>}
          <a href="#/health/meds" className="mt-2 block"><Gauge value={done} total={plan} figure={plan ? `${done}/${plan}` : '✓'} label={plan ? t(L('зроблено сьогодні', 'done today', 'gjort i dag')) : t(L('вільний день', 'free day', 'fri dag'))} /></a>
        </div>
      </header>
      {note && <p className="mute">{t(note)}</p>}
      {mode === 'focus' && <FocusTimer />}

      <ul className="card divide-y divide-line !py-1">
        {has('meds') && doses.map(d => <Line key={d.med.id + d.time} title={String(d.med.d.name)} time={d.time} done={d.status === 'taken'} tickLabel={t(L('Прийняв', 'Took it', 'Taget'))}
          note={d.status === 'unconfirmed' ? t(L('не відмічено', 'not confirmed', 'ikke bekræftet')) : d.status === 'skipped' ? t(L('пропущено', 'skipped', 'sprunget over')) : undefined}
          onTick={() => mark(d, d.status === 'taken' ? undefined : 'taken')} onOpen={() => { location.hash = '#/health/meds'; }} />)}
        {has('priorities') && priorities.map(x => <Line key={x.id} title={String(x.d.title)} done={!!x.d.done} tickLabel={t(L('Зроблено', 'Done', 'Færdig'))} onTick={() => put('tasks', { ...x.d, done: !x.d.done }, x.id)} onOpen={() => setEdit({ c: 'tasks', rec: x })} />)}
        {has('agenda') && events.map(i => <Line key={i.c + i.id} title={i.title} time={i.time} onOpen={i.c === 'people' ? undefined : () => open(i.c, i.id)} />)}
        {has('priorities') && priorities.length < 3 && <li><button className="flex min-h-11 w-full items-center gap-3 text-sm text-accent" onClick={() => setAdding(true)}><span className="grid size-7 place-items-center"><Icon name="plus" size={18} /></span>{t(L('Головна справа', 'Priority', 'Prioritet'))}</button></li>}
        {empty && <li className="mute py-3">{t(L('На сьогодні нічого. Вільний день.', 'Nothing today. A free day.', 'Intet i dag. En fri dag.'))}</li>}
      </ul>

      {has('meds') && missed && (
        <details className="mute px-1"><summary className="cursor-pointer py-1">{t(L('Пропустив прийом: що робити', 'Missed a dose: what to do', 'Glemt dosis: hvad nu'))}</summary>
          {t(L('Дій за інструкцією з рецепта. Не подвоюй дозу на власний розсуд; якщо не певен, зателефонуй лікарю чи в аптеку.', 'Follow your prescription. Do not double a dose on your own; if unsure, call your doctor or pharmacy.', 'Følg recepten. Tag ikke dobbelt dosis selv; ring til læge eller apotek.'))}<Urgent />
        </details>
      )}
      {has('meds') && list('meds').filter(needsRefill).map(m => <p key={m.id} className="px-1 text-sm text-warn">{t(L('Час поповнити', 'Time to refill', 'Genbestil'))}: {String(m.d.name)} ({String(m.d.remaining)})</p>)}


      {has('track') && <>
        <div className="grid grid-cols-2 gap-3">
          <a href="#/body/sleep" className="card">
            <span className="flex items-center justify-between text-sm">{t(L('Сон', 'Sleep', 'Søvn'))}<Icon name="chevron" size={16} /></span>
            <span className="serif mt-3 block text-4xl">{lastSleep ? sleepHours(lastSleep).toFixed(1) : '—'}<span className="text-xl text-mute"> {t(L('год', 'h', 't'))}</span></span>
          </a>
          <button className="card text-left" onClick={() => put('water', { date: day, ml: water + 250 }, `water_${day}`)}>
            <span className="flex items-center justify-between text-sm">{t(L('Вода', 'Water', 'Vand'))}<Icon name="plus" size={16} /></span>
            <span className="serif mt-3 block text-4xl">{water}<span className="text-xl text-mute"> ml</span></span>
          </button>
        </div>
        <div className="card flex items-center justify-between gap-1 !py-2" role="group" aria-label={t(L('Настрій', 'Mood', 'Humør'))}>
          <span className="text-sm">{t(L('Настрій', 'Mood', 'Humør'))}</span>
          <div className="flex">{['😞', '😕', '😐', '🙂', '😄'].map((e, i) => <button key={e} aria-pressed={mood?.d.mood === i + 1} aria-label={`${i + 1}/5`} className={`size-10 rounded-full text-lg ${mood?.d.mood === i + 1 ? 'border border-line bg-soft' : 'opacity-55'}`} onClick={() => put('mood', { ...mood?.d, date: day, mood: i + 1 }, `mood_${day}`)}>{e}</button>)}</div>
        </div>
      </>}

      {has('week') && (
        <Card title={t(L('За 7 днів', 'Last 7 days', 'Sidste 7 dage'))} action={<a className="text-sm text-accent" href="#/review">{t(L('Огляд', 'Review', 'Status'))}</a>}>
          <div className="grid grid-cols-3 gap-2">{stats.map(([label, value, to]) => <a key={to} href={`#/${to}`}><div className="text-xs text-mute">{label}</div><div className="text-lg font-semibold">{value}</div></a>)}</div>
        </Card>
      )}

      {has('upcoming') && !!upcoming.length && (
        <ul className="card divide-y divide-line !py-1">{upcoming.map(i => <Line key={i.c + i.id} title={i.title} time={fmtDate(i.date, loc)} onOpen={i.c === 'people' ? undefined : () => open(i.c, i.id)} />)}</ul>
      )}
      {adding && <RecordForm c="tasks" preset={{ priority: true, date: day }} onClose={() => setAdding(false)} />}
      {edit && <RecordForm c={edit.c} rec={edit.rec} onClose={() => setEdit(null)} />}
    </div>
  );
}
