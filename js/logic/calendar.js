// Reminders: a calendar file (iCalendar, .ics) with a weekly entry on the chosen days.
// The user adds it to their own calendar, which then does the reminding. No DOM access,
// and nothing is sent anywhere.

export const WEEKDAYS = [
  { code: 'MO', label: 'Monday', js: 1 },
  { code: 'TU', label: 'Tuesday', js: 2 },
  { code: 'WE', label: 'Wednesday', js: 3 },
  { code: 'TH', label: 'Thursday', js: 4 },
  { code: 'FR', label: 'Friday', js: 5 },
  { code: 'SA', label: 'Saturday', js: 6 },
  { code: 'SU', label: 'Sunday', js: 0 },
];

const pad = (n) => String(n).padStart(2, '0');
const localStamp = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
const utcStamp = (d) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
const escapeText = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// A long line is continued on the next one, which then starts with a space.
export function foldLine(line, width = 75) {
  if (line.length <= width) return line;
  const parts = [line.slice(0, width)];
  for (let i = width; i < line.length; i += width - 1) parts.push(' ' + line.slice(i, i + width - 1));
  return parts.join('\r\n');
}

// The chosen days in week order, without repeats or unknown codes.
export function cleanDays(days) {
  return WEEKDAYS.map((w) => w.code).filter((code) => (days || []).includes(code));
}

// 'HH:MM' -> { hour, minute }, or null.
export function parseTime(time) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(time || ''));
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  return hour <= 23 && minute <= 59 ? { hour, minute } : null;
}

// The first of the chosen days on or after `from`, at the chosen time (local).
export function firstOccurrence(days, time, from) {
  const wanted = WEEKDAYS.filter((w) => days.includes(w.code)).map((w) => w.js);
  const t = parseTime(time);
  for (let i = 0; i < 7; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i, t.hour, t.minute, 0, 0);
    if (wanted.includes(d.getDay())) return d;
  }
  throw new RangeError('no day chosen');
}

// The text of the calendar file.
//   days: ['MO', 'WE', 'FR'], time: '19:00' (local, and it stays local when travelling)
//   uid: any unique string; now: when the file is made
export function calendarFile({ days, time, durationMinutes = 15, title, description = '', uid, now = new Date() }) {
  const chosen = cleanDays(days);
  if (!chosen.length) throw new RangeError('choose at least one day');
  if (!parseTime(time)) throw new RangeError('the time must look like 19:00');
  const start = firstOccurrence(chosen, time, now);
  const end = new Date(start.getTime() + durationMinutes * 60000);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Near Vision Trainer//Reminders//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART:${localStamp(start)}`,
    `DTEND:${localStamp(end)}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${chosen.join(',')}`,
    `SUMMARY:${escapeText(title)}`,
    description ? `DESCRIPTION:${escapeText(description)}` : null,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(title)}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean);
  return `${lines.map((l) => foldLine(l)).join('\r\n')}\r\n`;
}
