'use client';
import { useEffect, useState } from 'react';
import { addDays, fmtDate, nowTime, today, weekday } from '@/lib/dates';
import { business, monthRange, personal } from '@/lib/finance';
import { L } from '@/lib/i18n';
import { freeHours, sleepHours, weekLoad } from '@/lib/insights';
import { useStore } from '@/lib/store';
import { AddButton, Records } from '../records';
import { Card, Icon, Notice, Ring, Sheet, Stat, Stats } from '../ui';
import { DoseList, useDoses } from './health';
import { AgendaList, useAgenda, useKr } from './work';

export const WIDGETS = [
  ['meds', L('Ліки', 'Medication', 'Medicin')], ['priorities', L('Головне на сьогодні', 'Priorities', 'Prioriteter')], ['agenda', L('Сьогодні в календарі', "Today's calendar", 'I dag')],
  ['upcoming', L('Найближче', 'Coming up', 'Kommende')], ['health', L('Здоровʼя', 'Health', 'Sundhed')], ['mood', L('Самопочуття', 'Wellbeing', 'Velbefindende')], ['free', L('Вільний час', 'Free time', 'Fritid')], ['money', L('Гроші', 'Money', 'Økonomi')],
] as const;
export const DEFAULT_WIDGETS = 'meds,priorities,agenda,upcoming,health,mood,free';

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
  const start = (min: number) => { setLeft(min * 60); setEnd(inMinutes(min)); };
  const stop = () => setEnd(null);
  return (
    <Card title={t(L('Блок концентрації', 'Focus block', 'Fokusblok'))}>
      {end === null
        ? <div className="flex gap-2">{[25, 50, 90].map(m => <button key={m} className="btn-soft flex-1" onClick={() => start(m)}>{m} min</button>)}</div>
        : <div className="flex items-center gap-3"><b className="mr-auto text-4xl tabular-nums">{left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : t(L('Час перерви', 'Take a break', 'Pause'))}</b><button className="btn-soft" onClick={stop}>{t(L('Зупинити', 'Stop', 'Stop'))}</button></div>}
      <p className="mute mt-2">{t(L('Поклади телефон екраном донизу й увімкни «Не турбувати».', 'Put the phone face down and turn on Do Not Disturb.', 'Læg telefonen og slå Forstyr ikke til.'))}</p>
    </Card>
  );
}

export function Today() {
  const { t, loc, list, settings, set } = useStore();
  const agenda = useAgenda(), kr = useKr();
  const [modeInfo, setModeInfo] = useState(false);
  const day = today(), mode = settings.mode ?? 'normal';
  const widgets = (settings.widgets ?? DEFAULT_WIDGETS).split(',');
  const load = weekLoad(list('events'), list('tasks'), list('assignments'), day);
  const priorities = list('tasks').filter(x => x.d.priority && (!x.d.done || x.d.date === day));
  const restDay = !!settings.restDay && weekday(day) === settings.restDay;
  const hour = +nowTime().slice(0, 2);
  const hello = hour < 5 || hour >= 22 ? L('Доброї ночі', 'Good night', 'Godnat') : hour < 12 ? L('Доброго ранку', 'Good morning', 'Godmorgen') : hour < 18 ? L('Добрий день', 'Good afternoon', 'God eftermiddag') : L('Добрий вечір', 'Good evening', 'God aften');
  const sleep = list('sleep').find(s => s.d.date === day);
  const { doses } = useDoses();
  const clock = nowTime();
  const next = [
    ...doses.filter(d => d.status === 'scheduled').map(d => ({ time: d.time, title: String(d.med.d.name) })),
    ...agenda(day, day).filter(i => i.time >= clock).map(i => ({ time: i.time, title: i.title })),
  ].sort((a, b) => a.time.localeCompare(b.time))[0];
  const waiting = doses.filter(d => d.status === 'unconfirmed' || d.status === 'delayed');
  const water = Number(list('water').find(w => w.id === `water_${day}`)?.d.ml ?? 0);
  const [from, to] = monthRange(day);

  const render: Record<string, () => React.ReactNode> = {
    meds: () => <Card key="meds" title={t(L('Ліки', 'Medication', 'Medicin'))}><DoseList /></Card>,
    priorities: () => (
      <Card key="priorities" title={t(L('Головне на сьогодні (до 3, за бажанням)', 'Priorities (up to 3, optional)', 'Prioriteter (op til 3)'))}>
        <Records c="tasks" bare check="done" filter={x => priorities.slice(0, 3).some(p => p.id === x.id)} />
        {priorities.length < 3 && <div className="mt-2"><AddButton soft c="tasks" preset={{ priority: true, date: day }} label={t(L('Додати', 'Add', 'Tilføj'))} /></div>}
      </Card>
    ),
    agenda: () => { const items = agenda(day, day); return <Card key="agenda" title={t(L('Сьогодні', 'Today', 'I dag'))} action={<AddButton soft c="events" label={t(L('Подія', 'Event', 'Begivenhed'))} />}>{items.length ? <AgendaList items={items} withDate={false} /> : <p className="mute">{t(L('Нічого не заплановано.', 'Nothing planned.', 'Intet planlagt.'))}</p>}</Card>; },
    upcoming: () => { const items = agenda(addDays(day, 1), addDays(day, 14)).slice(0, 5); return items.length ? <Card key="upcoming" title={t(L('Найближчі два тижні', 'Next two weeks', 'Næste to uger'))}><AgendaList items={items} /></Card> : null; },
    health: () => (
      <Card key="health" title={t(L('Здоровʼя сьогодні', 'Health today', 'Sundhed i dag'))}>
        <Stats><Stat label={t(L('Сон', 'Sleep', 'Søvn'))} value={sleep ? `${sleepHours(sleep)} h` : '—'} /><Stat label={t(L('Вода', 'Water', 'Vand'))} value={`${water} ml`} /><Stat label={t(L('Симптоми за 7 днів', 'Symptoms, 7 days', 'Symptomer, 7 dage'))} value={list('symptoms').filter(s => String(s.d.date) > addDays(day, -7)).length} /></Stats>
      </Card>
    ),
    mood: () => <Card key="mood" title={t(L('Як ти?', 'How are you?', 'Hvordan har du det?'))}><div className="flex gap-2">{['😞', '😕', '😐', '🙂', '😄'].map((e, i) => <MoodButton key={e} emoji={e} value={i + 1} />)}</div></Card>,
    free: () => <Card key="free" title={t(L('Вільний час', 'Free time', 'Fritid'))}><p><b className="text-2xl">≈ {freeHours(list('events'), day)} h</b> <span className="mute">{t(L('без запланованого. Це твій час.', 'unbooked today. It is yours.', 'uden aftaler. Det er din tid.'))}</span></p></Card>,
    money: () => <Card key="money" title={t(L('Гроші цього місяця', 'Money this month', 'Penge i måneden'))}><Stats><Stat label={t(L('Особисті витрати', 'Personal spending', 'Privat forbrug'))} value={kr(personal(list('transactions'), from, to).spent)} /><Stat label={t(L('Прибуток бізнесу', 'Business profit', 'Virksomhedens resultat'))} value={kr(business(list('invoices'), list('expenses'), from, to).profit)} /></Stats></Card>,
  };
  const shown = mode === 'relax' ? ['meds', 'agenda', 'free'] : mode === 'focus' ? ['meds', 'priorities', 'agenda'] : widgets;

  return (
    <div className="space-y-4">
      <header className="hero">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-white/80 first-letter:uppercase">{fmtDate(day, loc, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            <h1 className="mt-1 text-[1.75rem] leading-tight font-bold tracking-tight">{t(hello)}{settings.name ? `, ${settings.name}` : ''}</h1>
          </div>
          {doses.length > 0 && <Ring value={doses.filter(d => d.status === 'taken').length} total={doses.length} label={t(L('Ліки', 'Medication', 'Medicin'))} />}
        </div>
        <p className="mt-4 rounded-2xl bg-white/15 px-4 py-3 text-sm">
          <span className="block text-xs text-white/75">{waiting.length ? t(L('Чекає на відмітку', 'Waiting for your answer', 'Venter på svar')) : t(L('Далі', 'Next', 'Næste'))}</span>
          <b className="block truncate">{waiting.length ? waiting.map(d => `${d.time} · ${d.med.d.name}`).join(', ') : next ? `${next.time} · ${next.title}` : t(L('На сьогодні нічого не горить', 'Nothing pressing today', 'Intet presser i dag'))}</b>
        </p>
      </header>
      <nav className="grid grid-cols-4 gap-2" aria-label="shortcuts">
        {([['health', 'pulse', L('Здоровʼя', 'Health', 'Sundhed')], ['review', 'review', L('Огляд', 'Review', 'Status')], ['food', 'drop', L('Вода', 'Water', 'Vand')], ['ask', 'ask', L('Запитати', 'Ask', 'Spørg')]] as const).map(([id, icon, label]) => <a key={id} href={`#/${id}`} className="flex min-h-19 flex-col items-center justify-center gap-1.5 rounded-2xl border border-line bg-card text-xs font-medium"><span className="text-accent"><Icon name={icon} /></span>{t(label)}</a>)}
      </nav>
      <div className="flex items-center gap-2 overflow-x-auto">
        {(Object.keys(MODES) as (keyof typeof MODES)[]).map(m => <button key={m} aria-pressed={mode === m} className={`chip ${mode === m ? 'chip-on' : ''}`} onClick={() => set({ mode: m })}>{t(MODES[m])}</button>)}
        <button className="chip" onClick={() => setModeInfo(true)} aria-label="info">?</button>
      </div>
      {modeInfo && <Sheet title={t(L('Режими', 'Modes', 'Tilstande'))} onClose={() => setModeInfo(false)}><p className="mute whitespace-pre-line">{t(L('Відпочинок: лише ліки, події та вільний час.\nЗвичайний: усі вибрані блоки.\nФокус: таймер, пріоритети й проєкти.\n\nРежим перемикаєш тільки ти.', 'Relax: only medication, events and free time.\nNormal: your chosen blocks.\nFocus: timer, priorities and projects.\n\nOnly you switch modes.', 'Afslapning: kun medicin, aftaler og fritid.\nNormal: dine valgte blokke.\nFokus: timer og prioriteter.\n\nKun du skifter tilstand.'))}</p></Sheet>}
      {load.heavy && mode === 'focus' && <Notice>{t(L('Тиждень щільний. Може, зменшити навантаження або перейти в «Відпочинок», коли закінчиш?', 'A heavy week. Maybe lighten it, or switch to Relax when you finish?', 'En tung uge. Skift til Afslapning, når du er færdig?'))}</Notice>}
      {load.heavy && mode === 'normal' && <Notice>{t(L('Тиждень виглядає перевантаженим. Що можна перенести чи відпустити?', 'This week looks overloaded. What can move or go?', 'Ugen ser overfyldt ud. Hvad kan flyttes?'))}</Notice>}
      {restDay && <Notice>{t(L('Сьогодні твій день відпочинку. Його не треба заслужити.', 'Today is your rest day. You do not have to earn it.', 'I dag er din fridag. Den skal ikke fortjenes.'))}</Notice>}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {mode === 'focus' && <FocusTimer />}
        {shown.map(w => render[w]?.())}
        {mode === 'focus' && <Card title={t(L('Активні проєкти', 'Active projects', 'Aktive projekter'))}><Records c="projects" bare filter={p => p.d.status === 'active'} /></Card>}
      </div>
    </div>
  );
}

function MoodButton({ emoji, value }: { emoji: string; value: number }) {
  const { list, put } = useStore();
  const day = today(), rec = list('mood').find(m => m.id === `mood_${day}`);
  return <button aria-pressed={rec?.d.mood === value} aria-label={`${value}/5`} className={`h-12 flex-1 rounded-xl text-2xl ${rec?.d.mood === value ? 'bg-accent' : 'bg-soft'}`} onClick={() => put('mood', { ...rec?.d, date: day, mood: value }, `mood_${day}`)}>{emoji}</button>;
}
