import { describe, expect, it } from 'vitest';
import { ask } from '@/lib/ask';
import { addDays, nowParts } from '@/lib/dates';
import { business, monthsLeft, quarterRange } from '@/lib/finance';
import { medsCalendar } from '@/lib/ics';
import { nextBirthday, sleepHours, weekLoad } from '@/lib/insights';
import { dosesFor, intakeId, needsRefill, parseTimes, stockAfter } from '@/lib/meds';
import { invalid, type Data, type Rec } from '@/lib/schema';
import { doseHistory, doseTotals, foodsBeforeSymptoms, labSeries, months, parseRef } from '@/lib/reports';
import { exportJson, parseImport, toCsv } from '@/lib/transfer';

const rec = (c: string, d: Data, id = `${c}-1`): Rec => ({ id, c, d, createdAt: '2027-01-01T10:00:00.000Z', updatedAt: '2027-01-01T10:00:00.000Z' });
const med = rec('meds', { name: 'Example', kind: 'prescribed', times: '21:00, 9:00', remaining: 10, perDose: 2, refillAt: 8 });

describe('medication', () => {
  it('parses times and ignores nonsense', () => expect(parseTimes('21:00, 9:00 25:00 abc 21:00')).toEqual(['09:00', '21:00']));
  it('never assumes a past dose was taken or missed', () => {
    const d = dosesFor([med], [], '2027-03-10', { date: '2027-03-10', time: '12:00' });
    expect(d.map(x => x.status)).toEqual(['unconfirmed', 'scheduled']);
  });
  it('reads the recorded status', () => {
    const i = rec('intakes', { medId: med.id, date: '2027-03-10', time: '09:00', status: 'taken' }, intakeId(med.id, '2027-03-10', '09:00'));
    expect(dosesFor([med], [i], '2027-03-10', { date: '2027-03-10', time: '12:00' })[0].status).toBe('taken');
  });
  it('respects start, end and weekly repeat', () => {
    const weekly = rec('meds', { name: 'W', kind: 'otc', times: '08:00', repeat: 'weekly', start: '2027-03-01', end: '2027-03-31' });
    const on = (date: string) => dosesFor([weekly], [], date, { date, time: '00:00' }).length;
    expect([on('2027-03-08'), on('2027-03-09'), on('2027-02-22'), on('2027-04-05')]).toEqual([1, 0, 0, 0]);
  });
  it('tracks stock both ways', () => {
    expect(stockAfter(med, undefined, 'taken')).toBe(8);
    expect(stockAfter(med, 'taken', 'skipped')).toBe(12);
    expect(stockAfter(med, 'delayed', 'skipped')).toBeNull();
    expect(needsRefill({ ...med, d: { ...med.d, remaining: 8 } })).toBe(true);
  });
  it('builds calendar alarms without drug names when asked', () => {
    const ics = medsCalendar([med], '2027-03-10', false);
    expect(ics).toContain('DTSTART;TZID=Europe/Copenhagen:20270310T090000');
    expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(2);
    expect(ics).not.toContain('Example');
  });
});

describe('money', () => {
  const inv = [rec('invoices', { number: '1', date: '2027-02-01', net: 1000, vatRate: 25, status: 'paid' }), rec('invoices', { number: '2', date: '2027-02-02', net: 500, vatRate: 25, status: 'draft' }, 'd')];
  const exp = [rec('expenses', { what: 'x', date: '2027-02-03', net: 200, vat: 50 })];
  it('keeps VAT out of revenue and profit', () => expect(business(inv, exp, '2027-02-01', '2027-02-28')).toMatchObject({ revenue: 1000, vatDue: 200, profit: 800, cashFlow: 1000, unpaid: 0 }));
  it('knows quarters', () => expect(quarterRange('2027-05-15')).toEqual(['2027-04-01', '2027-06-31']));
  it('projects savings only with a monthly plan', () => {
    expect(monthsLeft(rec('savings', { name: 'a', target: 1000, saved: 100, monthly: 300 }))).toBe(3);
    expect(monthsLeft(rec('savings', { name: 'a', target: 1000 }))).toBeNull();
  });
});

describe('time', () => {
  it('uses Danish local time', () => expect(nowParts(new Date('2027-07-01T22:30:00Z'))).toEqual({ date: '2027-07-02', time: '00:30' }));
  it('adds days over month ends', () => expect(addDays('2027-02-28', 1)).toBe('2027-03-01'));
  it('counts sleep across midnight', () => expect(sleepHours(rec('sleep', { date: '2027-01-02', bed: '23:30', wake: '07:00' }))).toBe(7.5));
  it('finds the next birthday', () => expect(nextBirthday('2000-02-29', '2027-03-01')).toBe('2028-02-29'));
  it('notices a week without rest', () => {
    const events = Array.from({ length: 7 }, (_, i) => rec('events', { title: 'w', date: addDays('2027-03-08', i), category: 'work' }, `e${i}`));
    expect(weekLoad(events, [], [], '2027-03-10').noRestDay).toBe(true);
  });
});

describe('data safety', () => {
  it('validates records', () => {
    expect(invalid(med)).toBeNull();
    expect(invalid(rec('meds', { name: 'x', kind: 'magic' }))).toContain('kind');
    expect(invalid(rec('meds', { name: 'x', kind: 'otc', extra: 1 }))).not.toBeNull();
    expect(invalid(rec('nope', {}))).toBe('unknown collection');
    expect(invalid(rec('documents', { name: 'x', date: '2027-01-01', file: 'javascript:alert(1)' }))).not.toBeNull();
  });
  it('round-trips an export and drops invalid rows', () => {
    const out = parseImport(exportJson([med, rec('nope', {})]));
    expect(out).toEqual({ records: [med], rejected: 1 });
    expect(() => parseImport('{"records":[]}')).toThrow();
  });
  it('neutralises spreadsheet formulas', () => expect(toCsv('expenses', [rec('expenses', { what: '=1+1', date: '2027-01-01', net: -5 })])).toContain(`"'=1+1","2027-01-01","-5"`));
  it('answers from records and never searches private ones', () => {
    const data = [med, rec('private', { title: 'secretword', date: '2027-01-01' })];
    const x = { list: (c: string) => data.filter(r => r.c === c), date: '2027-03-10', time: '12:00', lang: 'en' as const };
    expect(ask('Which medication today?', x).answer).toContain('Example');
    expect(ask('secretword', x).hits).toHaveLength(0);
  });
});

describe('reports', () => {
  it('does not count days before a medication existed', () => {
    const h = doseHistory([med], [], ['2026-12-31', '2027-01-01', '2027-01-02'], { date: '2027-01-02', time: '23:00' });
    expect(h.map(d => d.total)).toEqual([0, 2, 2]);
    expect(doseTotals(h)).toEqual({ total: 4, taken: 0, skipped: 0, open: 4 });
  });
  it('reads printed reference ranges and nothing else', () => {
    expect(parseRef('3,5 – 5,0')).toEqual({ low: 3.5, high: 5 });
    expect(parseRef('< 5')).toEqual({ high: 5 });
    expect(parseRef('negative')).toBeNull();
  });
  it('never mixes units in one lab series', () => {
    const lab = (unit: string, date: string) => rec('labs', { name: 'X', value: 1, unit, date }, unit + date);
    expect(labSeries([lab('a', '2027-02-01'), lab('b', '2027-01-01'), lab('a', '2027-01-01')]).map(s => s.length)).toEqual([2, 1]);
  });
  it('lists months across a year boundary', () => expect(months('2027-02-10', 4)).toEqual(['2026-11', '2026-12', '2027-01', '2027-02']));
  it('counts a food once per symptom and only repeats', () => {
    const s = (date: string) => rec('symptoms', { name: 'x', date, time: '20:00' }, 's' + date);
    const m = (date: string, what: string, time = '18:00') => rec('meals', { what, date, time }, what + date + time);
    const out = foodsBeforeSymptoms([s('2027-01-01'), s('2027-01-02')], [m('2027-01-01', 'Milk'), m('2027-01-01', 'milk', '19:00'), m('2027-01-02', 'milk'), m('2027-01-02', 'rice')]);
    expect(out).toEqual([{ food: 'milk', n: 2, of: 2 }]);
  });
});
