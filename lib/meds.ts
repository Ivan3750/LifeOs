import { nowParts, weekday } from './dates';
import type { Rec } from './schema';

export type DoseStatus = 'scheduled' | 'taken' | 'skipped' | 'delayed' | 'unconfirmed';
export type Dose = { med: Rec; time: string; status: DoseStatus; intake?: Rec };

export const parseTimes = (s: unknown): string[] =>
  [...new Set(String(s ?? '').split(/[,; ]+/).map(x => x.trim()).map(x => (/^\d:\d\d$/.test(x) ? '0' + x : x)).filter(x => /^([01]\d|2[0-3]):[0-5]\d$/.test(x)))].sort();

export const intakeId = (medId: string, date: string, time: string) => `intake_${medId}_${date}_${time.replace(':', '')}`.slice(-100);

export function activeOn(med: Rec, date: string) {
  const { start, end, repeat } = med.d;
  if (start && date < String(start)) return false;
  if (end && date > String(end)) return false;
  if (repeat === 'weekly') return weekday(date) === weekday(String(start || med.createdAt.slice(0, 10)));
  return true;
}

/** Scheduled doses of one day. A past dose without a record is "not confirmed", never assumed taken or missed. */
export function dosesFor(meds: Rec[], intakes: Rec[], date: string, now = nowParts()): Dose[] {
  const byId = new Map(intakes.map(i => [i.id, i]));
  return meds
    .filter(m => activeOn(m, date))
    .flatMap(med => parseTimes(med.d.times).map(time => {
      const intake = byId.get(intakeId(med.id, date, time));
      const past = date < now.date || (date === now.date && time <= now.time);
      return { med, time, intake, status: (intake?.d.status as DoseStatus) ?? (past ? 'unconfirmed' : 'scheduled') };
    }))
    .sort((a, b) => a.time.localeCompare(b.time));
}

/** New remaining quantity after a status change, or null when stock is not tracked or does not change. */
export function stockAfter(med: Rec, before: DoseStatus | undefined, after: DoseStatus | undefined): number | null {
  if (typeof med.d.remaining !== 'number') return null;
  const per = typeof med.d.perDose === 'number' ? med.d.perDose : 1;
  const delta = (before === 'taken' ? per : 0) - (after === 'taken' ? per : 0);
  return delta ? Math.max(0, med.d.remaining + delta) : null;
}

export const needsRefill = (med: Rec) => typeof med.d.remaining === 'number' && typeof med.d.refillAt === 'number' && med.d.remaining <= med.d.refillAt;
