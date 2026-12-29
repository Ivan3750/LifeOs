'use client';
import { useState } from 'react';
import { addDays, nowTime, today } from '@/lib/dates';
import { ask, QUESTIONS } from '@/lib/ask';
import { L, type Lang } from '@/lib/i18n';
import { review } from '@/lib/insights';
import { SCHEMA, type Rec } from '@/lib/schema';
import { useStore, type Settings as S } from '@/lib/store';
import { exportJson, parseImport } from '@/lib/transfer';
import { RecordForm, Records } from '../records';
import { Card, download, Icon, Notice } from '../ui';
import { DEFAULT_WIDGETS, WIDGETS } from './Today';

export function Flashcards() {
  const { t, list, put } = useStore();
  const due = list('cards').filter(c => !c.d.due || String(c.d.due) <= today());
  const [flipped, setFlipped] = useState(false);
  const card = due[0];
  const answer = (knew: boolean) => { setFlipped(false); put('cards', { ...card.d, ...review(Number(card.d.box ?? 0), knew, today()) }, card.id); };
  return (
    <div className="space-y-4">
      <Card title={`${t(L('Повторення', 'Review', 'Gentagelse'))} · ${due.length}`}>
        {card ? <>
          <button className="w-full rounded-xl bg-soft p-8 text-center text-2xl" onClick={() => setFlipped(!flipped)}>{String(flipped ? card.d.back : card.d.front)}</button>
          {flipped && <div className="mt-2 flex gap-2"><button className="btn-soft flex-1" onClick={() => answer(false)}>{t(L('Ще раз', 'Again', 'Igen'))}</button><button className="btn flex-1" onClick={() => answer(true)}>{t(L('Знаю', 'Got it', 'Kan den'))}</button></div>}
        </> : <p className="mute">{t(L('На сьогодні все.', 'All done for today.', 'Færdig for i dag.'))}</p>}
      </Card>
      <Records c="cards" />
    </div>
  );
}

const PLANS: Record<string, { name: ReturnType<typeof L>; book: ReturnType<typeof L>; chapters: number }> = {
  john: { name: L('Євангеліє від Івана', 'Gospel of John', 'Johannesevangeliet'), book: L('Івана', 'John', 'Johannes'), chapters: 21 },
  proverbs: { name: L('Приповісті', 'Proverbs', 'Ordsprogene'), book: L('Приповісті', 'Proverbs', 'Ordsprogene'), chapters: 31 },
  psalms: { name: L('Псалми', 'Psalms', 'Salmerne'), book: L('Псалом', 'Psalm', 'Salme'), chapters: 150 },
  mark: { name: L('Євангеліє від Марка', 'Gospel of Mark', 'Markusevangeliet'), book: L('Марка', 'Mark', 'Markus'), chapters: 16 },
};

export function ReadingPlan() {
  const { t, list, put, settings, set } = useStore();
  const id = settings.plan && PLANS[settings.plan] ? settings.plan : '';
  const done = id ? list('faith').filter(r => r.id.startsWith(`read_${id}_`)).length : 0;
  const p = PLANS[id];
  return (
    <Card title={t(L('План читання Біблії', 'Bible reading plan', 'Bibellæseplan'))}>
      <select className="input" value={id} onChange={e => set({ plan: e.target.value })} aria-label="plan"><option value="">{t(L('Без плану', 'No plan', 'Ingen plan'))}</option>{Object.entries(PLANS).map(([k, v]) => <option key={k} value={k}>{t(v.name)}</option>)}</select>
      {p && (done < p.chapters
        ? <div className="mt-3 flex items-center justify-between gap-2"><span>{t(p.book)} {done + 1} <span className="mute">/ {p.chapters}</span></span><button className="btn-soft" onClick={() => put('faith', { date: today(), kind: 'reading', ref: `${t(p.book)} ${done + 1}` }, `read_${id}_${done + 1}`)}>{t(L('Прочитав', 'I read it', 'Læst'))}</button></div>
        : <p className="mt-3">{t(L('План прочитано 🙏', 'Plan finished 🙏', 'Planen er læst 🙏'))}</p>)}
      <p className="mute mt-2">{t(L('Без термінів: продовжуєш там, де зупинився.', 'No deadlines: you continue where you left off.', 'Ingen frister: fortsæt hvor du slap.'))}</p>
    </Card>
  );
}

export function HabitHelp() {
  const { t, settings, set } = useStore();
  return (
    <div className="space-y-4">
      <Card title={t(L('Коли накриває', 'When an urge comes', 'Når trangen kommer'))}>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>{t(L('Встань і вийди з кімнати, залиш телефон на кілька хвилин.', 'Stand up, leave the room, leave the phone for a few minutes.', 'Rejs dig, gå ud, læg telefonen.'))}</li>
          <li>{t(L('Зроби кілька повільних видихів, випий води, пройдися.', 'A few slow breaths out, some water, a short walk.', 'Træk vejret roligt, drik vand, gå en tur.'))}</li>
          <li>{t(L('Думка не є наміром чи вчинком. Її не треба проганяти чи перевіряти: дай їй бути й повернись до справи.', 'A thought is not an intention or an act. No need to push it away or check it: let it be and return to what you were doing.', 'En tanke er ikke en hensigt eller handling. Lad den være, og vend tilbage.'))}</li>
          <li>{t(L('Якщо щось сталося, це не провал. Жодних покарань і балів.', 'If it happened, it is not a failure. No punishment, no scores.', 'Sker det, er det ikke et nederlag.'))}</li>
          <li>{t(L('Якщо це довго заважає життю, психолог може допомогти. Почати можна з твого лікаря.', 'If this keeps affecting your life, a psychologist can help. Your GP is a place to start.', 'Påvirker det dit liv, kan en psykolog hjælpe. Start hos din læge.'))}</li>
        </ul>
      </Card>
      <Card title={t(L('Обмеження сайтів', 'Website restrictions', 'Blokering af sider'))}>
        <p className="mute mb-2">{t(L('Вебзастосунок не може блокувати сайти. Це робить сам телефон: iPhone: Параметри → Екранний час → Обмеження вмісту → Вебвміст → вибери, що обмежити. Android: Налаштування → Цифрове благополуччя або приватний DNS із сімейним фільтром.', 'A web app cannot block sites; your phone can. iPhone: Settings → Screen Time → Content Restrictions → Web Content → choose what to limit. Android: Digital Wellbeing, or a private DNS with a family filter.', 'Telefonen kan blokere: iPhone: Indstillinger → Skærmtid → Indholdsbegrænsninger. Android: Digital balance eller privat DNS.'))}</p>
        <textarea className="input" rows={2} aria-label="notes" defaultValue={settings.blocked ?? ''} placeholder={t(L('Мої домовленості із собою', 'My agreements with myself', 'Mine aftaler med mig selv'))} onBlur={e => set({ blocked: e.target.value })} />
      </Card>
    </div>
  );
}

export function Ask() {
  const { t, list, lang } = useStore();
  const [q, setQ] = useState('');
  const [result, setResult] = useState<ReturnType<typeof ask> | null>(null);
  const [edit, setEdit] = useState<{ c: string; rec: Rec } | null>(null);
  const [asked, setAsked] = useState('');
  const run = (text: string) => { setAsked(text); setQ(''); setResult(ask(text, { list, date: today(), time: nowTime(), lang })); };
  const rows = [0, 1, 2].map(r => QUESTIONS.filter((_, i) => i % 3 === r));
  return (
    <div className="flex min-h-[calc(100dvh-14rem)] flex-col gap-4">
      {!result && <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center"><h2 className="text-2xl font-medium">{t(L('Чим допомогти сьогодні?', 'How can I help today?', 'Hvad kan jeg hjælpe med?'))}</h2><p className="mute max-w-60">{t(L('Торкнись підказки або напиши своїми словами', 'Tap a suggestion or just start typing', 'Tryk på et forslag eller skriv'))}</p></div>}
      {result && <div className="flex-1 space-y-3">
        <p className="ml-auto w-fit max-w-[85%] rounded-3xl rounded-br-md bg-accent px-4 py-2.5 text-on-accent">{asked}</p>
        {result.answer && <div className="card w-fit max-w-[92%] rounded-bl-md"><p className="whitespace-pre-line">{result.answer}</p></div>}
        {!!result.hits.length && <Card title={t(L('Знайдено в записах', 'Found in records', 'Fundet'))}>{result.hits.map(h => <button key={h.rec.id} className="row text-sm" onClick={() => setEdit(h)}><span className="w-28 shrink-0 truncate text-mute">{t(SCHEMA[h.c].label)}</span><span className="truncate">{SCHEMA[h.c].title.map(k => String(h.rec.d[k] ?? '')).join(' ')}</span></button>)}</Card>}
        {!result.answer && !result.hits.length && <p className="mute">{t(L('Нічого не знайшов.', 'Nothing found.', 'Intet fundet.'))}</p>}
      </div>}
      <div className="scroll-none -mx-4 space-y-2 overflow-x-auto px-4">{rows.map((row, r) => <div key={r} className="flex w-max gap-2" style={{ paddingLeft: r * 18 }}>{row.map(x => <button key={x.id} className="chip" onClick={() => run(t(x.q))}>{t(x.q)}</button>)}</div>)}</div>
      <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (q.trim()) run(q); }}>
        <input className="input !rounded-full !px-5" value={q} onChange={e => setQ(e.target.value)} placeholder={t(L('Запитай LifeOS…', 'Ask LifeOS…', 'Spørg LifeOS…'))} aria-label="question" />
        <button className="grid size-12 shrink-0 place-items-center rounded-full bg-accent text-on-accent" aria-label={t(L('Надіслати', 'Send', 'Send'))}><Icon name="send" /></button>
      </form>
      {edit && <RecordForm c={edit.c} rec={edit.rec} onClose={() => setEdit(null)} />}
      <p className="text-center text-[11px] text-mute">{t(L('Відповіді рахуються з твоїх записів на пристрої, це не мовна модель і не лікар.', 'Answers are computed from your records on the device; not a language model or a doctor.', 'Svar beregnes fra dine data; ikke en sprogmodel eller læge.'))}</p>
    </div>
  );
}

export function ImportButton() {
  const { t, putMany, lang } = useStore();
  const [msg, setMsg] = useState('');
  return (
    <div>
      <label className="btn-soft cursor-pointer">{t(L('Імпортувати файл', 'Import a file', 'Importér fil'))}
        <input type="file" accept="application/json,.json" className="sr-only" onChange={async e => {
          const input = e.target, file = input.files?.[0]; if (!file) return;
          try {
            const { records, rejected } = parseImport(await file.text());
            const ok = await putMany(records);
            setMsg(ok ? `✓ ${records.length}${rejected ? ` (−${rejected})` : ''}` : '');
          } catch { setMsg(lang === 'uk' ? 'Це не файл LifeOS.' : 'Not a LifeOS file.'); }
          input.value = '';
        }} />
      </label>
      {msg && <span className="mute ml-2">{msg}</span>}
    </div>
  );
}

export function Settings({ sections }: { sections: (readonly [string, ReturnType<typeof L>])[] }) {
  const { t, settings, set, records, status, wipe, logout } = useStore();
  const [confirm, setConfirm] = useState('');
  const widgets = (settings.widgets ?? DEFAULT_WIDGETS).split(',').filter(Boolean);
  const move = (w: string) => { const i = widgets.indexOf(w); if (i > 0) { const a = [...widgets]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; set({ widgets: a.join(',') }); } };
  const select = (label: string, value: string, options: [string, string][], onChange: (v: string) => void) => (
    <label className="block space-y-1"><span className="mute">{label}</span><select className="input" value={value} onChange={e => onChange(e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
  );
  const hidden = (settings.hidden ?? '').split(',').filter(Boolean);
  const server = status.phase === 'ready' && status.mode === 'server';
  return (
    <div className="space-y-4">
      <Card title={t(L('Профіль і вигляд', 'Profile and appearance', 'Profil og udseende'))}>
        <div className="space-y-3">
          <label className="block space-y-1"><span className="mute">{t(L('Імʼя', 'Name', 'Navn'))}</span><input className="input" maxLength={80} defaultValue={settings.name ?? ''} onBlur={e => e.target.value !== (settings.name ?? '') && set({ name: e.target.value })} /></label>
          {select(t(L('Мова', 'Language', 'Sprog')), settings.lang ?? 'uk', [['uk', 'Українська'], ['en', 'English'], ['da', 'Dansk']], v => set({ lang: v as Lang }))}
          {select(t(L('Тема', 'Theme', 'Tema')), settings.theme ?? 'dark', [['system', t(L('Як у телефоні', 'System', 'System'))], ['light', t(L('Світла', 'Light', 'Lys'))], ['dark', t(L('Темна', 'Dark', 'Mørk'))]], v => set({ theme: v as S['theme'] }))}
          {select(t(L('Повний день відпочинку', 'Full rest day', 'Hel fridag')), String(settings.restDay ?? 0), ['—', ...Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(settings.lang === 'en' ? 'en-GB' : settings.lang === 'da' ? 'da-DK' : 'uk-UA', { weekday: 'long', timeZone: 'UTC' }).format(new Date(addDays('2024-01-01', i) + 'T12:00:00Z')))].map((l, i) => [String(i), l]), v => set({ restDay: +v }))}
          <label className="block space-y-1"><span className="mute">{t(L('Назва особистого простору', 'Name of the private space', 'Navn på privat rum'))}</span><input className="input" maxLength={80} defaultValue={settings.privateName ?? ''} onBlur={e => set({ privateName: e.target.value })} /></label>
        </div>
      </Card>
      <Card title={t(L('Розділи', 'Sections', 'Afsnit'))}>
        <p className="mute mb-1">{t(L('Залиш лише те, чим користуєшся. Записи вимкнених розділів нікуди не зникають.', 'Keep only what you use. Records in hidden sections are kept.', 'Behold kun det, du bruger. Data bevares.'))}</p>
        <div className="grid grid-cols-2 gap-x-3">{sections.map(([id, label]) => <label key={id} className="flex min-h-10 items-center gap-2"><input type="checkbox" className="size-5 accent-accent" checked={!hidden.includes(id)} onChange={() => set({ hidden: (hidden.includes(id) ? hidden.filter(x => x !== id) : [...hidden, id]).join(',') })} />{t(label)}</label>)}</div>
      </Card>
      <Card title={t(L('Головний екран', 'Dashboard', 'Forside'))}>
        {[...widgets, ...WIDGETS.map(w => w[0]).filter(w => !widgets.includes(w))].map(w => { const def = WIDGETS.find(x => x[0] === w); if (!def) return null; const on = widgets.includes(w); return (
          <div key={w} className="flex min-h-11 items-center gap-3">
            <label className="flex flex-1 items-center gap-3"><input type="checkbox" className="size-5 accent-accent" checked={on} onChange={() => set({ widgets: (on ? widgets.filter(x => x !== w) : [...widgets, w]).join(',') })} />{t(def[1])}</label>
            {on && <button className="chip" onClick={() => move(w)} aria-label="up">↑</button>}
          </div>
        ); })}
      </Card>
      <Card title={t(L('Дані та приватність', 'Data and privacy', 'Data og privatliv'))}>
        <p className="mute mb-3">
          {server
            ? t(L('Дані зберігаються у твоїй базі PostgreSQL', 'Data is stored in your PostgreSQL database', 'Data gemmes i din PostgreSQL')) + ((status as { encrypted?: boolean }).encrypted ? t(L(', записи зашифровані.', ', records are encrypted.', ', krypteret.')) : t(L('. Шифрування записів вимкнене: задай DATA_KEY.', '. Record encryption is off: set DATA_KEY.', '. Kryptering er slået fra: sæt DATA_KEY.')))
            : t(L('Локальний режим: дані лише в цьому браузері на цьому пристрої, без пароля й шифрування. Очищення браузера їх видалить, тому роби експорт.', 'Local mode: data lives only in this browser on this device, without password or encryption. Clearing the browser deletes it, so export regularly.', 'Lokal tilstand: data kun i denne browser. Eksportér jævnligt.'))}
        </p>
        <div className="flex flex-wrap items-start gap-2">
          <button className="btn-soft" onClick={() => download(`lifeos-${today()}.json`, exportJson(records), 'application/json')}>{t(L('Експортувати все', 'Export everything', 'Eksportér alt'))}</button>
          <ImportButton />
          {server && <button className="btn-soft" onClick={logout}>{t(L('Вийти', 'Sign out', 'Log ud'))}</button>}
        </div>
        <details className="mt-4">
          <summary className="text-sm text-warn">{t(L('Видалити всі дані', 'Delete all data', 'Slet alle data'))}</summary>
          <p className="mute my-2">{t(L('Видалення остаточне. Спершу зроби експорт. Напиши DELETE.', 'This is permanent. Export first. Type DELETE.', 'Permanent. Eksportér først. Skriv DELETE.'))}</p>
          <div className="flex gap-2"><input className="input" value={confirm} onChange={e => setConfirm(e.target.value)} aria-label="DELETE" /><button className="btn-soft text-warn" disabled={confirm !== 'DELETE'} onClick={() => wipe().then(() => setConfirm(''))}>OK</button></div>
        </details>
      </Card>
      <Card title={t(L('Інтеграції', 'Integrations', 'Integrationer'))}>
        <p className="mute">{t(L('Працює: експорт розкладу ліків у календар (.ics), CSV, повний експорт. Ще не підключено: синхронізація Google Calendar, Apple Health, Health Connect, годинники, банк, email, фонові push-сповіщення. Поки що вносиш вручну.', 'Working: medication schedule to calendar (.ics), CSV, full export. Not connected yet: Google Calendar sync, Apple Health, Health Connect, wearables, bank, email, background push. Enter manually for now.', 'Virker: medicinplan til kalender (.ics), CSV, eksport. Ikke endnu: Google Kalender, Apple Health, Health Connect, ure, bank, push.'))}</p>
      </Card>
    </div>
  );
}
