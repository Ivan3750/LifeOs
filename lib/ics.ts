import { parseTimes } from './meds';
import type { Rec } from './schema';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/[,;]/g, m => '\\' + m).replace(/\r?\n/g, '\\n');
const d = (date: string, time: string) => `${date.replace(/-/g, '')}T${time.replace(':', '')}00`;
const ZONE = ['BEGIN:VTIMEZONE', 'TZID:Europe/Copenhagen', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT', 'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE'];

/** Repeating phone-calendar alarms for the medication schedule. With showNames off the calendar gets no drug names. */
export function medsCalendar(meds: Rec[], from: string, showNames: boolean) {
  const events = meds.flatMap(m => parseTimes(m.d.times).flatMap(time => {
    const start = m.d.start && String(m.d.start) > from ? String(m.d.start) : String(m.d.start || from);
    const first = m.d.repeat === 'weekly' ? start : start > from ? start : from;
    if (m.d.end && String(m.d.end) < from) return [];
    const until = m.d.end ? `;UNTIL=${String(m.d.end).replace(/-/g, '')}T235959Z` : '';
    const title = esc(showNames ? `💊 ${m.d.name}` : '💊 LifeOS');
    return ['BEGIN:VEVENT', `UID:${m.id}-${time.replace(':', '')}@lifeos`, `DTSTAMP:${m.updatedAt.replace(/[-:]|\.\d+/g, '')}`, `DTSTART;TZID=Europe/Copenhagen:${d(first, time)}`, 'DURATION:PT10M',
      `RRULE:FREQ=${m.d.repeat === 'weekly' ? 'WEEKLY' : 'DAILY'}${until}`, `SUMMARY:${title}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'];
  }));
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LifeOS//Meds//EN', ...ZONE, ...events, 'END:VCALENDAR'].join('\r\n') + '\r\n';
}
