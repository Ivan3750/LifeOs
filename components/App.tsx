'use client';
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { L } from '@/lib/i18n';
import { SCHEMA } from '@/lib/schema';
import { StoreProvider, useStore } from '@/lib/store';
import { RecordForm, Records } from './records';
import { DoctorReport, FoodPatterns, HealthOverview, Labs, Review } from './screens/insight';
import { FoodDiary, Meds, Sleep, Symptoms } from './screens/health';
import { Ask, Flashcards, HabitHelp, ImportButton, ReadingPlan, Settings } from './screens/life';
import { Today } from './screens/Today';
import { Business, Calendar, Finance, Savings } from './screens/work';
import { Icon, Notice, Sheet } from './ui';

type Tab = { id: string; label: ReturnType<typeof L>; view: () => ReactNode };
type Section = { id: string; label: ReturnType<typeof L>; tabs: Tab[] };

const rec = (c: string, extra: Partial<React.ComponentProps<typeof Records>> = {}, id = c, label = SCHEMA[c].label): Tab => ({ id, label, view: () => <Records key={c} c={c} {...extra} /> });
const tab = (id: string, label: ReturnType<typeof L>, view: () => ReactNode): Tab => ({ id, label, view });

const SECTIONS: Section[] = [
  { id: 'today', label: L('Сьогодні', 'Today', 'I dag'), tabs: [tab('', L('', '', ''), () => <Today />)] },
  { id: 'health', label: L('Здоровʼя', 'Health', 'Sundhed'), tabs: [
    tab('overview', L('Огляд', 'Overview', 'Overblik'), () => <HealthOverview />), tab('meds', L('Ліки', 'Medication', 'Medicin'), () => <Meds />), tab('symptoms', SCHEMA.symptoms.label, () => <Symptoms />), rec('appointments', {}, 'visits', L('Візити', 'Visits', 'Aftaler')),
    tab('labs', SCHEMA.labs.label, () => <Labs />), tab('report', L('Звіт лікарю', 'Doctor report', 'Lægerapport'), () => <DoctorReport />), rec('conditions', { order: 'name' }, 'profile', L('Профіль', 'Profile', 'Profil')), rec('documents', {}, 'docs', L('Документи', 'Documents', 'Dokumenter'))] },
  { id: 'plan', label: L('План', 'Plan', 'Plan'), tabs: [
    tab('calendar', L('Календар', 'Calendar', 'Kalender'), () => <Calendar />), rec('tasks', { check: 'done' }), rec('goals', { order: 'name' })] },
  { id: 'money', label: L('Гроші', 'Money', 'Penge'), tabs: [
    tab('overview', L('Огляд', 'Overview', 'Overblik'), () => <Finance />), tab('savings', L('Накопичення', 'Savings', 'Opsparing'), () => <Savings />), rec('accounts', { order: 'name' }), rec('subscriptions', { order: 'name' }), rec('budgets', { order: 'name' })] },
  { id: 'review', label: L('Огляд', 'Review', 'Status'), tabs: [tab('', L('', '', ''), () => <Review />)] },
  { id: 'food', label: L('Харчування', 'Nutrition', 'Kost'), tabs: [
    tab('diary', L('Щоденник', 'Diary', 'Dagbog'), () => <FoodDiary />), rec('foods', { order: 'name' }, 'saved', L('Страви', 'Foods', 'Retter')), tab('patterns', L('Звʼязки', 'Patterns', 'Mønstre'), () => <FoodPatterns />), rec('mealplan', { order: 'old' }, 'plan', L('План', 'Plan', 'Plan')), rec('grocery', { check: 'done' }, 'grocery', L('Покупки', 'Groceries', 'Indkøb'))] },
  { id: 'body', label: L('Сон і тіло', 'Sleep & body', 'Søvn og krop'), tabs: [
    tab('sleep', SCHEMA.sleep.label, () => <Sleep />), rec('workouts', {}, 'activity', L('Рух', 'Activity', 'Aktivitet')), rec('body'), rec('skincare', {}, 'care', L('Догляд', 'Care', 'Pleje'))] },
  { id: 'mind', label: L('Душевний стан', 'Mind', 'Trivsel'), tabs: [
    rec('journal'), rec('mood'), rec('habit', {}, 'habit', SCHEMA.habit.label), tab('help', L('Підтримка', 'Support', 'Støtte'), () => <HabitHelp />)] },
  { id: 'faith', label: L('Віра', 'Faith', 'Tro'), tabs: [tab('', L('', '', ''), () => <div className="space-y-4"><ReadingPlan /><Records c="faith" /></div>)] },
  { id: 'business', label: L('Бізнес', 'Business', 'Firma'), tabs: [
    tab('overview', L('Огляд', 'Overview', 'Overblik'), () => <Business />), rec('clients', { order: 'name' }), rec('projects', { order: 'name' }), rec('invoices'), rec('expenses', {}, 'expenses', L('Витрати', 'Expenses', 'Udgifter')), rec('campaigns')] },
  { id: 'people', label: L('Люди', 'People', 'Mennesker'), tabs: [rec('people', { order: 'name' }), rec('activities', {}, 'activities', L('Зустрічі', 'Activities', 'Aktiviteter')), rec('private')] },
  { id: 'learn', label: L('Навчання', 'Learning', 'Læring'), tabs: [rec('assignments', { check: 'done', order: 'old' }, 'work', L('Завдання', 'Assignments', 'Opgaver')), rec('study', {}, 'sessions', L('Сесії', 'Sessions', 'Sessioner')), tab('cards', L('Картки', 'Cards', 'Kort'), () => <Flashcards />)] },
  { id: 'adventure', label: L('Пригоди', 'Adventures', 'Eventyr'), tabs: [tab('', L('', '', ''), () => <Records c="places" />)] },
  { id: 'ask', label: L('Запитати', 'Ask', 'Spørg'), tabs: [tab('', L('', '', ''), () => <Ask />)] },
  { id: 'settings', label: L('Налаштування', 'Settings', 'Indstillinger'), tabs: [tab('', L('', '', ''), () => <Settings sections={SECTIONS.filter(s => !FIXED.includes(s.id)).map(s => [s.id, s.label] as const)} />)] },
];
const BOTTOM = ['today', 'health', 'money'];
const FIXED = [...BOTTOM, 'settings'];
const PRIVATE = ['people/private', 'mind/habit'];

const subscribe = (cb: () => void) => { window.addEventListener('hashchange', cb); return () => window.removeEventListener('hashchange', cb); };
const useHash = () => useSyncExternalStore(subscribe, () => location.hash.slice(2), () => '');

const QUICK: [string, string, ReturnType<typeof L>][] = [
  ['meals', 'food', L('Їжа', 'Meal', 'Måltid')], ['symptoms', 'pulse', L('Симптом', 'Symptom', 'Symptom')], ['sleep', 'body', L('Сон', 'Sleep', 'Søvn')],
  ['tasks', 'check', L('Справа', 'Task', 'Opgave')], ['events', 'plan', L('Подія', 'Event', 'Begivenhed')], ['transactions', 'money', L('Витрата', 'Expense', 'Udgift')],
];

function QuickAdd() {
  const { t } = useStore();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState('');
  return <>
    <button className="flex min-h-14 items-center justify-center md:fixed md:right-6 md:bottom-6 md:z-40" onClick={() => setOpen(true)} aria-label={t(L('Швидко додати', 'Quick add', 'Tilføj hurtigt'))}><span className="grid size-11 place-items-center rounded-full bg-accent text-on-accent"><Icon name="plus" size={24} /></span></button>
    {open && <Sheet title={t(L('Швидко додати', 'Quick add', 'Tilføj hurtigt'))} onClose={() => setOpen(false)}><div className="grid grid-cols-3 gap-2">{QUICK.map(([c, icon, label]) => <button key={c} className="flex min-h-22 flex-col items-center justify-center gap-2 rounded-2xl bg-soft text-xs font-medium" onClick={() => { setOpen(false); setForm(c); }}><span className="text-accent"><Icon name={icon} /></span>{t(label)}</button>)}</div></Sheet>}
    {form && <RecordForm c={form} onClose={() => setForm('')} />}
  </>;
}

function Shell() {
  const { t, settings } = useStore();
  const hidden = (settings.hidden ?? '').split(',');
  const visible = SECTIONS.filter(s => FIXED.includes(s.id) || !hidden.includes(s.id));
  const [sec, sub] = useHash().split('/');
  const [more, setMore] = useState(false);
  const [revealed, setRevealed] = useState('');
  const section = SECTIONS.find(s => s.id === sec) ?? SECTIONS[0];
  const current = section.tabs.find(x => x.id === sub) ?? section.tabs[0];
  const path = `${section.id}/${current.id}`;
  useEffect(() => { window.scrollTo(0, 0); }, [path]);
  const label = (x: Tab) => (x.id === 'private' && settings.privateName ? settings.privateName : t(x.label));
  const link = (s: Section, cls: string, size = 22) => (
    <a key={s.id} href={`#/${s.id}`} onClick={() => { setMore(false); setRevealed(''); }} aria-current={s.id === section.id ? 'page' : undefined} className={`${cls} ${s.id === section.id ? 'text-accent' : 'text-mute'}`}><Icon name={s.id} size={size} /><span>{t(s.label)}</span></a>
  );
  return (
    <div className="md:flex">
      <nav className="sticky top-0 hidden h-dvh w-56 shrink-0 overflow-y-auto border-r border-line p-3 md:block">
        <b className="block px-3 py-2">LifeOS</b>
        {visible.map(s => link(s, `flex items-center gap-3 rounded-xl px-3 py-2 text-sm ${s.id === section.id ? 'bg-soft' : ''}`, 18))}
      </nav>
      <main className="mx-auto w-full max-w-4xl min-w-0 flex-1 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-28 md:px-8 md:pb-24">
        {section.id !== 'today' && <header className="no-print mb-1"><h1 className="text-[22px] font-medium tracking-tight">{t(section.label)}</h1><p className="mono text-[11px] text-mute">LifeOS · {t(current.label) || t(L('особистий центр', 'personal center', 'personligt center'))}</p></header>}
        {section.tabs.length > 1 && <div className="scroll-none no-print sticky top-0 z-30 -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 py-2 backdrop-blur-xl md:-mx-8 md:px-8">{section.tabs.map(x => <a key={x.id} href={`#/${section.id}/${x.id}`} onClick={() => setRevealed('')} className={`chip ${x.id === current.id ? 'chip-on' : ''}`}>{label(x)}</a>)}</div>}
        {PRIVATE.includes(path) && revealed !== path
          ? <div className="card text-center"><p className="mute mb-3">{t(L('Приватний розділ. Відкрий, коли поруч нікого.', 'A private section. Open it when nobody is looking.', 'Privat. Åbn når ingen kigger.'))}</p><button className="btn" onClick={() => setRevealed(path)}>{t(L('Показати', 'Show', 'Vis'))}</button></div>
          : <div key={path} className="rise">{current.view()}</div>}
      </main>
      <nav className="no-print fixed inset-x-3 bottom-[calc(0.5rem+env(safe-area-inset-bottom))] z-40 grid grid-cols-5 rounded-full border border-line bg-solid/95 px-1 backdrop-blur-2xl md:contents">
        <div className="contents md:hidden">{['today', 'health'].map(id => link(SECTIONS.find(s => s.id === id)!, 'flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px]', 20))}</div>
        <QuickAdd />
        <div className="contents md:hidden">
          {link(SECTIONS.find(s => s.id === 'money')!, 'flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px]', 20)}
          <button onClick={() => setMore(true)} className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] ${BOTTOM.includes(section.id) ? 'text-mute' : 'text-accent'}`}><Icon name="more" size={20} /><span>{t(L('Ще', 'More', 'Mere'))}</span></button>
        </div>
      </nav>
      {more && <Sheet title={t(L('Ще', 'More', 'Mere'))} onClose={() => setMore(false)}><div className="grid grid-cols-2 gap-x-4">{visible.filter(s => !BOTTOM.includes(s.id)).map(s => link(s, 'flex min-h-11 items-center gap-3 text-[15px]', 19))}</div></Sheet>}
    </div>
  );
}

function Welcome() {
  const { t, set, lang } = useStore();
  const [ok, setOk] = useState(false);
  return (
    <Center>
      <h1 className="text-2xl font-semibold">LifeOS</h1>
      <p className="mute">{t(L('Життя спершу, продуктивність потім.', 'Life first, productivity second.', 'Livet først, produktivitet bagefter.'))}</p>
      <div className="flex gap-2">{(['uk', 'en', 'da'] as const).map(l => <button key={l} className={`chip ${lang === l ? 'chip-on' : ''}`} onClick={() => set({ lang: l })}>{l.toUpperCase()}</button>)}</div>
      <label className="flex gap-3 text-sm"><input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-accent" checked={ok} onChange={e => setOk(e.target.checked)} />{t(L('Я згоден зберігати свої дані, зокрема про здоровʼя, щоб застосунок міг їх показувати. Їх можна експортувати чи видалити будь-коли. Застосунок не замінює лікаря.', 'I agree to store my data, including health data, so the app can show it to me. I can export or delete it at any time. The app does not replace a doctor.', 'Jeg giver samtykke til, at mine data, også helbredsdata, gemmes. Appen erstatter ikke en læge.'))}</label>
      <button className="btn w-full" disabled={!ok} onClick={() => set({ consentAt: new Date().toISOString() })}>{t(L('Почати', 'Start', 'Start'))}</button>
      {ok && <div className="space-y-2"><p className="mute">{t(L('Маєш особистий файл зі стартовими записами? Імпортуй його, потім натисни «Почати».', 'Have a personal file with starting records? Import it, then press Start.', 'Har du en fil med startdata? Importér den.'))}</p><ImportButton /></div>}
    </Center>
  );
}

const Center = ({ children }: { children: ReactNode }) => <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 p-6">{children}</main>;

function Login() {
  const { login } = useStore();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Center>
      <h1 className="text-2xl font-semibold">LifeOS</h1>
      <form className="space-y-3" onSubmit={async e => {
        e.preventDefault(); setBusy(true);
        const r = await login(password);
        setBusy(false);
        if (r) setError(r === 'wrong' ? 'Неправильний пароль' : r === 'too-many' ? 'Забагато спроб, зачекай 10 хвилин' : 'Немає звʼязку з базою');
      }}>
        <input className="input" type="password" autoComplete="current-password" placeholder="Пароль" aria-label="Пароль" value={password} onChange={e => setPassword(e.target.value)} />
        <button className="btn w-full" disabled={busy || !password}>Увійти</button>
        {error && <p className="text-sm text-warn">{error}</p>}
      </form>
    </Center>
  );
}

function Gate() {
  const { status, settings, toast, dismiss, reload, t } = useStore();
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme ?? 'dark';
    document.documentElement.lang = settings.lang ?? 'uk';
  }, [settings.theme, settings.lang]);
  useEffect(() => { if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {}); }, []);
  useEffect(() => { if (!toast) return; const id = setTimeout(dismiss, 6000); return () => clearTimeout(id); }, [toast, dismiss]);
  return <>
    {status.phase === 'loading' ? <Center><p className="mute text-center">LifeOS…</p></Center>
      : status.phase === 'login' ? <Login />
      : status.phase === 'setup' ? <Center><Notice>База налаштована, а пароль ні. Додай змінну APP_PASSWORD у налаштуваннях хостингу й перезапусти.</Notice></Center>
      : status.phase === 'offline' ? <Center><Notice>Немає звʼязку з сервером.</Notice><button className="btn" onClick={reload}>Спробувати ще</button></Center>
      : settings.consentAt ? <Shell /> : <Welcome />}
    {toast && <div role="status" className="fixed inset-x-4 bottom-20 z-[60] mx-auto flex max-w-sm items-center gap-3 rounded-xl bg-text p-3 text-sm text-bg md:bottom-4"><span className="flex-1">{toast.text}</span>{toast.undo && <button className="font-semibold underline" onClick={toast.undo}>{t(L('Скасувати', 'Undo', 'Fortryd'))}</button>}</div>}
  </>;
}

export default function App() {
  return <StoreProvider><Gate /></StoreProvider>;
}
