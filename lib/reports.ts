import { addDays, diffDays } from './dates';
import { business, personal } from './finance';
import { avg, mealsBefore, sleepHours } from './insights';
import { dosesFor, type DoseStatus } from './meds';
import type { Rec } from './schema';

export const range = (to: string, days: number) => Array.from({ length: days }, (_, i) => addDays(to, i - days + 1));
const within = (from: string, to: string) => (r: Rec) => String(r.d.date ?? '') >= from && String(r.d.date ?? '') <= to;

export type DayDoses = { date: string; total: number; taken: number; skipped: number; open: number };

/** Doses per day as recorded. Days before a medication was added (or started) are not counted against it. */
export function doseHistory(meds: Rec[], intakes: Rec[], dates: string[], now: { date: string; time: string }): DayDoses[] {
  return dates.map(date => {
    const tracked = meds.filter(m => date >= String(m.d.start || m.createdAt.slice(0, 10)) || intakes.some(i => i.d.medId === m.id && i.d.date === date));
    const doses = dosesFor(tracked, intakes, date, now).filter(d => d.status !== 'scheduled');
    const count = (...s: DoseStatus[]) => doses.filter(d => s.includes(d.status)).length;
    return { date, total: doses.length, taken: count('taken'), skipped: count('skipped'), open: count('unconfirmed', 'delayed') };
  });
}

export const doseTotals = (days: DayDoses[]) => days.reduce((s, d) => ({ total: s.total + d.total, taken: s.taken + d.taken, skipped: s.skipped + d.skipped, open: s.open + d.open }), { total: 0, taken: 0, skipped: 0, open: 0 });

/** Reads "3.5-5.0", "3,5 – 5,0", "< 5" or "> 30" as printed by a laboratory. Anything else gives no range. */
export function parseRef(text: unknown): { low?: number; high?: number } | null {
  const s = String(text ?? '').replace(/,/g, '.').trim();
  let m = s.match(/^(-?\d+(?:\.\d+)?)\s*[-–—]\s*(-?\d+(?:\.\d+)?)/);
  if (m) return { low: +m[1], high: +m[2] };
  m = s.match(/^([<>])\s*=?\s*(-?\d+(?:\.\d+)?)/);
  return m ? (m[1] === '<' ? { high: +m[2] } : { low: +m[2] }) : null;
}

/** Results grouped by test and unit (values in different units are never drawn together), oldest first. */
export function labSeries(labs: Rec[]) {
  const groups = new Map<string, Rec[]>();
  for (const l of labs) {
    if (typeof l.d.value !== 'number') continue;
    const k = `${String(l.d.name).trim().toLowerCase()}|${l.d.unit ?? ''}`;
    groups.set(k, [...(groups.get(k) ?? []), l]);
  }
  return [...groups.values()].map(list => list.sort((a, b) => String(a.d.date).localeCompare(String(b.d.date))));
}

/** The last n months ending with the month of `date`, as "YYYY-MM". */
export function months(date: string, n: number) {
  const y = +date.slice(0, 4), m = +date.slice(5, 7) - 1;
  return Array.from({ length: n }, (_, i) => new Date(Date.UTC(y, m - n + 1 + i, 1)).toISOString().slice(0, 7));
}

export const personalByMonth = (tx: Rec[], list: string[]) => list.map(m => ({ month: m, ...personal(tx, `${m}-01`, `${m}-31`) }));
export const businessByMonth = (inv: Rec[], exp: Rec[], list: string[]) => list.map(m => ({ month: m, ...business(inv, exp, `${m}-01`, `${m}-31`) }));

/** Foods logged in the 12 hours before symptoms, counted per symptom. Co-occurrence only: it says nothing about cause. */
export function foodsBeforeSymptoms(symptoms: Rec[], meals: Rec[], min = 2) {
  const count = new Map<string, number>();
  for (const s of symptoms) for (const food of new Set(mealsBefore(s, meals).map(m => String(m.d.what).trim().toLowerCase()))) count.set(food, (count.get(food) ?? 0) + 1);
  return [...count].filter(([, n]) => n >= min).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([food, n]) => ({ food, n, of: symptoms.length }));
}

export type Summary = ReturnType<typeof summary>;

/** Plain totals of one period. No score and no grade: only what was recorded. */
export function summary(list: (c: string) => Rec[], to: string, days: number, now: { date: string; time: string }) {
  const from = addDays(to, 1 - days), dates = range(to, days), pick = (c: string) => list(c).filter(within(from, to));
  const nums = (c: string, k: string) => pick(c).map(r => r.d[k]).filter((v): v is number => typeof v === 'number');
  const water = pick('water').map(w => Number(w.d.ml ?? 0));
  const [p, b] = [personal(list('transactions'), from, to), business(list('invoices'), list('expenses'), from, to)];
  return {
    from, to, days: diffDays(from, to) + 1,
    nights: pick('sleep').length, sleep: avg(pick('sleep').map(sleepHours)), mood: avg(nums('mood', 'mood')), energy: avg(nums('mood', 'energy')),
    water: avg(water), doses: doseTotals(doseHistory(list('meds'), list('intakes'), dates, now)),
    workouts: pick('workouts').length, moveMinutes: nums('workouts', 'minutes').reduce((s, x) => s + x, 0), symptoms: pick('symptoms').length,
    studyMinutes: nums('study', 'minutes').reduce((s, x) => s + x, 0), tasksDone: pick('tasks').filter(t => t.d.done).length,
    meetings: pick('activities').length, faith: pick('faith').length, spent: p.spent, income: p.income, revenue: b.revenue, profit: b.profit,
  };
}
