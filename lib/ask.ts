import { addDays, fmtDate, startOfWeek } from './dates';
import { business, monthRange } from './finance';
import { L, locale, tr, type Lang } from './i18n';
import { freeHours, mealsBefore, sleepSummary, weekLoad } from './insights';
import { dosesFor } from './meds';
import { SCHEMA, type Rec } from './schema';

/** Built-in answers computed on the device from your own records. No language model, nothing is sent anywhere. */
type Ctx = { list: (c: string) => Rec[]; date: string; time: string; lang: Lang };
export type Question = { id: string; q: ReturnType<typeof L>; keys: RegExp; run: (x: Ctx) => string };

const kr = (x: Ctx, n: number) => `${Math.round(n).toLocaleString(locale(x.lang))} kr`;
const day = (x: Ctx, d: unknown) => fmtDate(String(d), locale(x.lang));
const latest = (list: Rec[]) => [...list].sort((a, b) => String(b.d.date).localeCompare(String(a.d.date)))[0];
const none = (x: Ctx) => tr(x.lang, L('Для відповіді ще немає записів.', 'There are no records to answer this yet.', 'Der er endnu ingen data.'));

export const QUESTIONS: Question[] = [
  { id: 'meds', q: L('Які ліки сьогодні?', 'Which medication today?', 'Hvilken medicin i dag?'), keys: /лік|med|pill|medicin|таблет/i, run: x => {
    const d = dosesFor(x.list('meds'), x.list('intakes'), x.date, { date: x.date, time: x.time });
    return d.length ? d.map(i => `${i.time} ${i.med.d.name} — ${i.intake?.d.status === 'taken' ? '✓' : '…'}`).join('\n') : none(x);
  } },
  { id: 'sleep', q: L('Як змінився сон за місяць?', 'How has my sleep changed this month?', 'Hvordan har søvnen ændret sig?'), keys: /сон|спав|sleep|søvn/i, run: x => {
    const s = sleepSummary(x.list('sleep'), x.date);
    if (s.now.hours === null) return none(x);
    return tr(x.lang, L('Останні 30 днів', 'Last 30 days', 'Sidste 30 dage')) + `: ${s.now.hours.toFixed(1)} h (${s.now.nights})\n` + tr(x.lang, L('Попередні 30', 'Previous 30', 'Forrige 30')) + `: ${s.before.hours === null ? '—' : s.before.hours.toFixed(1) + ' h'} (${s.before.nights})`;
  } },
  { id: 'food', q: L('Що я їв перед останнім симптомом?', 'What did I eat before my last symptom?', 'Hvad spiste jeg før sidste symptom?'), keys: /їв|їж|симптом|дискомфорт|eat|meal|symptom|spist/i, run: x => {
    const s = latest(x.list('symptoms'));
    if (!s) return none(x);
    const m = mealsBefore(s, x.list('meals'));
    return `${s.d.name}, ${day(x, s.d.date)}:\n` + (m.length ? m.map(r => `• ${day(x, r.d.date)} ${r.d.time ?? ''} ${r.d.what}`).join('\n') : none(x)) + '\n' + tr(x.lang, L('(Послідовність у часі не доводить причину.)', '(Order in time does not prove a cause.)', '(Rækkefølge beviser ikke årsag.)'));
  } },
  { id: 'today', q: L('Що головне сьогодні?', 'What should I prioritize today?', 'Hvad skal jeg prioritere i dag?'), keys: /пріоритет|головн|priorit|today|сьогодні/i, run: x => {
    const tasks = x.list('tasks').filter(t => !t.d.done && t.d.priority).slice(0, 3);
    const ev = x.list('events').filter(e => e.d.date === x.date);
    return [...ev.map(e => `${e.d.time ?? '·'} ${e.d.title}`), ...tasks.map(t => `☐ ${t.d.title}`)].join('\n') || tr(x.lang, L('Нічого термінового. Можна відпочити.', 'Nothing pressing. It is fine to rest.', 'Intet presserende. Hvil dig gerne.'));
  } },
  { id: 'load', q: L('Чи не перевантажений мій тиждень?', 'Am I overloading my schedule?', 'Har jeg for meget på programmet?'), keys: /перевант|навантаж|overload|busy|travlt/i, run: x => {
    const w = weekLoad(x.list('events'), x.list('tasks'), x.list('assignments'), x.date);
    return `${w.items} ${tr(x.lang, L('справ, близько', 'commitments, about', 'aftaler, ca.'))} ${w.hours} h\n` + (w.heavy ? tr(x.lang, L('Тиждень щільний. Варто щось перенести й залишити один повний день відпочинку.', 'A heavy week. Consider moving something and keeping one full rest day.', 'En tung uge. Behold en hel fridag.')) : tr(x.lang, L('Виглядає посильно.', 'It looks manageable.', 'Det ser overkommeligt ud.'))) + `\n${tr(x.lang, L('Вільно сьогодні, год', 'Free today, h', 'Fri i dag, t'))}: ${freeHours(x.list('events'), x.date)}`;
  } },
  { id: 'business', q: L('Скільки заробив бізнес цього місяця?', 'How much did the business earn this month?', 'Hvad tjente firmaet i måneden?'), keys: /бізнес|заробив|business|earn|firma/i, run: x => {
    const [a, b] = monthRange(x.date), r = business(x.list('invoices'), x.list('expenses'), a, b);
    return `${tr(x.lang, L('Дохід без moms', 'Revenue excl. VAT', 'Omsætning'))}: ${kr(x, r.revenue)}\n${tr(x.lang, L('Витрати', 'Expenses', 'Udgifter'))}: ${kr(x, r.costs)}\n${tr(x.lang, L('Прибуток до податків', 'Profit before tax', 'Resultat før skat'))}: ${kr(x, r.profit)}\nMoms: ${kr(x, r.vatDue)}`;
  } },
  { id: 'saved', q: L('Скільки я відклав?', 'How much have I saved?', 'Hvor meget har jeg sparet?'), keys: /відклав|накопич|заощад|saved|saving|opspar/i, run: x => {
    const g = x.list('savings');
    return g.length ? g.map(s => `${s.d.name}: ${kr(x, Number(s.d.saved ?? 0))}${s.d.target ? ' / ' + kr(x, Number(s.d.target)) : ''}`).join('\n') : none(x);
  } },
  { id: 'study', q: L('Що вчити цього тижня?', 'What should I study this week?', 'Hvad skal jeg læse i ugen?'), keys: /вчит|навчан|study|exam|іспит|lektie/i, run: x => {
    const to = addDays(startOfWeek(x.date), 13);
    const a = x.list('assignments').filter(r => !r.d.done && (!r.d.date || String(r.d.date) <= to));
    const cards = x.list('cards').filter(c => !c.d.due || String(c.d.due) <= x.date).length;
    return [...a.map(r => `• ${r.d.title}${r.d.date ? ' — ' + day(x, r.d.date) : ''}`), ...(cards ? [`${tr(x.lang, L('Карток на повторення', 'Cards to review', 'Kort at gentage'))}: ${cards}`] : [])].join('\n') || none(x);
  } },
  { id: 'exercise', q: L('Коли я востаннє тренувався?', 'When did I last exercise?', 'Hvornår trænede jeg sidst?'), keys: /тренув|спорт|exercise|workout|train|træn/i, run: x => {
    const w = latest(x.list('workouts'));
    return w ? `${day(x, w.d.date)} — ${w.d.type}${w.d.minutes ? `, ${w.d.minutes} min` : ''}` : none(x);
  } },
  { id: 'weekend', q: L('Що приємного на вихідні?', 'Something enjoyable this weekend?', 'Noget sjovt i weekenden?'), keys: /вихідн|weekend|розваг|fun/i, run: x => {
    const ideas = x.list('places').filter(p => p.d.kind === 'weekend' || p.d.kind === 'wish');
    if (!ideas.length) return tr(x.lang, L('Ідея: прогулянка біля води або зустріч із кимось близьким. Або просто відпочинок.', 'Idea: a walk by the water or meeting someone close. Or simply rest.', 'Idé: en gåtur ved vandet, se en du holder af, eller bare hvile.'));
    return ideas.slice(Number(x.date.slice(-2)) % ideas.length).concat(ideas).slice(0, 3).map(p => `• ${p.d.name}`).filter((v, i, a) => a.indexOf(v) === i).join('\n');
  } },
];

/** A typed question is matched to a built-in answer; anything else searches the records. */
export function ask(text: string, x: Ctx): { answer?: string; hits: { c: string; rec: Rec }[] } {
  const q = text.trim().toLowerCase();
  const hit = QUESTIONS.find(i => tr(x.lang, i.q).toLowerCase() === q) ?? QUESTIONS.find(i => i.keys.test(q));
  const hits = q.length < 2 ? [] : Object.keys(SCHEMA).filter(c => c !== 'private' && c !== 'habit').flatMap(c => x.list(c).filter(r => Object.entries(r.d).some(([k, v]) => k !== 'file' && String(v).toLowerCase().includes(q))).map(rec => ({ c, rec }))).slice(0, 30);
  return { answer: hit?.run(x), hits };
}
