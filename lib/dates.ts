/** All "today" and "now" values follow Danish local time, wherever the server or phone is. */
export const TZ = 'Europe/Copenhagen';

export function nowParts(at: Date = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(at).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
export const today = () => nowParts().date;
export const nowTime = () => nowParts().time;

const utc = (d: string) => new Date(d + 'T12:00:00Z');
export const addDays = (d: string, n: number) => { const x = utc(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const diffDays = (a: string, b: string) => Math.round((utc(b).getTime() - utc(a).getTime()) / 864e5);
/** Monday = 1 … Sunday = 7 */
export const weekday = (d: string) => utc(d).getUTCDay() || 7;
export const startOfWeek = (d: string) => addDays(d, 1 - weekday(d));
export const fmtDate = (d: string, loc: string, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
  /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Intl.DateTimeFormat(loc, { ...o, timeZone: 'UTC' }).format(utc(d)) : d;
export const minutes = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
