import { addDays, diffDays, minutes, startOfWeek, weekday } from './dates';
import type { Rec } from './schema';

export const avg = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);

/** Hours slept, also across midnight. */
export const sleepHours = (r: Rec) => { const m = (minutes(String(r.d.wake)) - minutes(String(r.d.bed)) + 1440) % 1440; return Math.round((m / 60) * 10) / 10; };

export function sleepSummary(sleep: Rec[], date: string) {
  const window = (to: string) => sleep.filter(r => { const d = diffDays(String(r.d.date), to); return d >= 0 && d < 30; });
  const of = (list: Rec[]) => ({ nights: list.length, hours: avg(list.map(sleepHours)) });
  return { now: of(window(date)), before: of(window(addDays(date, -30))) };
}

/** Meals logged within the hours before a symptom. A time order, not a cause. */
export function mealsBefore(symptom: Rec, meals: Rec[], hours = 12) {
  const stamp = (r: Rec) => new Date(`${r.d.date}T${r.d.time || '12:00'}:00Z`).getTime();
  const at = stamp(symptom);
  return meals.filter(m => { const d = (at - stamp(m)) / 36e5; return d >= 0 && d <= hours; }).sort((a, b) => stamp(a) - stamp(b));
}

/** Commitments of the current week: events and open dated tasks. */
export function weekLoad(events: Rec[], tasks: Rec[], assignments: Rec[], date: string) {
  const from = startOfWeek(date), to = addDays(from, 6);
  const within = (r: Rec) => String(r.d.date ?? '') >= from && String(r.d.date ?? '') <= to;
  const busy = events.filter(e => within(e) && (e.d.category === 'work' || e.d.category === 'study'));
  const hours = busy.reduce((s, e) => s + (e.d.time && e.d.end ? Math.max(0, minutes(String(e.d.end)) - minutes(String(e.d.time))) / 60 : 1), 0)
    + tasks.filter(t => within(t) && !t.d.done && (t.d.area === 'business' || t.d.area === 'study')).reduce((s, t) => s + (Number(t.d.hours) || 1), 0);
  const items = busy.length + tasks.filter(t => within(t) && !t.d.done).length + assignments.filter(a => within(a) && !a.d.done).length;
  const busyDays = new Set([...busy, ...tasks.filter(t => within(t) && !t.d.done && t.d.area !== 'personal')].map(r => weekday(String(r.d.date))));
  return { hours: Math.round(hours * 10) / 10, items, noRestDay: busyDays.size >= 7, heavy: hours > 45 || items > 25 || busyDays.size >= 7 };
}

export function freeHours(events: Rec[], date: string) {
  const booked = events.filter(e => e.d.date === date && e.d.category !== 'rest').reduce((s, e) => s + (e.d.time && e.d.end ? Math.max(0, minutes(String(e.d.end)) - minutes(String(e.d.time))) / 60 : e.d.time ? 1 : 0), 0);
  return Math.max(0, Math.round((16 - booked) * 2) / 2); // of roughly 16 waking hours
}

/** Next occurrence of a birthday on or after the given date. */
export function nextBirthday(birthday: string, date: string) {
  const md = birthday.slice(5), y = +date.slice(0, 4);
  const fix = (yy: number) => `${yy}-${md === '02-29' && new Date(Date.UTC(yy, 1, 29)).getUTCMonth() !== 1 ? '02-28' : md}`;
  return fix(y) >= date ? fix(y) : fix(y + 1);
}

/** Leitner boxes: a known card waits longer, an unknown one comes back tomorrow. */
export const review = (box: number, knew: boolean, date: string) => { const b = knew ? Math.min(5, box + 1) : 0; return { box: b, due: addDays(date, [1, 2, 4, 7, 14, 30][b]) }; };
