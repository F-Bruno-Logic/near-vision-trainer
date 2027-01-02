import test from 'node:test';
import assert from 'node:assert/strict';
import * as b from '../js/logic/backup.js';
import * as c from '../js/logic/calendar.js';
import * as g from '../js/logic/progress.js';

// --- backup --------------------------------------------------------------------------------

const DATA = {
  settings: { calibration: { pxPerMm: 10.39 }, preferences: { setup: { glasses: 'reading' } } },
  evaluations: [{ id: 1, kind: 'evaluation', startedAt: '2027-01-01T18:08:00.000Z' }, { id: 4, kind: 'crowded-letters', startedAt: '2027-01-02T01:06:00.000Z' }],
  sessions: [{ id: 2, mode: 'program', startedAt: '2027-01-02T19:00:00.000Z', complete: true }],
};

test('a backup holds everything and reads back the same', () => {
  const made = b.buildBackup(DATA, { appVersion: '0.5.0', now: new Date(2027, 0, 3, 9, 30) });
  assert.equal(made.app, 'near-vision-trainer');
  assert.equal(made.format, 1);
  const back = b.parseBackup(JSON.stringify(made));
  assert.equal(back.ok, true);
  assert.deepEqual(back.counts, { evaluations: 2, sessions: 1, settings: 2 });
  assert.deepEqual(back.data.settings, DATA.settings);
  assert.deepEqual(back.data.evaluations, DATA.evaluations);
  assert.deepEqual(back.data.sessions, DATA.sessions);
  assert.equal(back.appVersion, '0.5.0');
  assert.equal(b.backupFileName(new Date(2027, 0, 3)), 'near-vision-trainer-backup-2027-01-03.json');
});

test('a file that is not a sound backup is refused, with the reason', () => {
  assert.equal(b.parseBackup('not json').ok, false);
  assert.equal(b.parseBackup('[]').ok, false);
  assert.equal(b.parseBackup('{"app":"something-else","format":1}').ok, false);
  const good = b.buildBackup(DATA, { appVersion: '0.5.0' });
  assert.match(b.checkBackup({ ...good, format: 2 }).error, /newer version/);
  assert.match(b.checkBackup({ ...good, settings: null }).error, /settings/);
  assert.match(b.checkBackup({ ...good, sessions: 'x' }).error, /sessions/);
  assert.match(b.checkBackup({ ...good, evaluations: [{ id: 1 }] }).error, /evaluations/);
  assert.equal(b.checkBackup({ ...good, sessions: [], evaluations: [] }).ok, true);
});

// --- calendar ------------------------------------------------------------------------------

test('the calendar file: a weekly entry on the chosen days, at local time', () => {
  // Friday 1 January 2027, 8:15 in the evening.
  const now = new Date(2027, 0, 1, 20, 15);
  const text = c.calendarFile({ days: ['FR', 'MO', 'WE'], time: '19:00', durationMinutes: 15, title: 'Vision training session', description: 'Open the app; one session, about 12 minutes.', uid: 'abc@nvt', now });
  const lines = text.split('\r\n');
  assert.equal(lines[0], 'BEGIN:VCALENDAR');
  assert.equal(lines[lines.length - 2], 'END:VCALENDAR');
  assert.equal(lines[lines.length - 1], '');
  assert.ok(lines.includes('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR'));
  // 19:00 today has passed? No: the first chosen day on or after today is today, Friday.
  assert.ok(lines.includes('DTSTART:20270101T190000'));
  assert.ok(lines.includes('DTEND:20270101T191500'));
  assert.ok(lines.includes('UID:abc@nvt'));
  assert.ok(lines.includes('SUMMARY:Vision training session'));
  assert.ok(lines.includes('DESCRIPTION:Open the app\\; one session\\, about 12 minutes.'));
  assert.ok(lines.includes('BEGIN:VALARM') && lines.includes('TRIGGER:PT0M'));
  assert.ok(lines.some((l) => /^DTSTAMP:\d{8}T\d{6}Z$/.test(l)));
  assert.ok(lines.every((l) => l.length <= 75), 'no line longer than 75 characters');
  const long = c.calendarFile({ days: ['MO'], time: '19:00', title: 'x', description: 'a'.repeat(200), uid: 'u', now });
  assert.ok(long.split('\r\n').every((l) => l.length <= 75));
  // Unfolding gives the line back.
  assert.ok(long.replace(/\r\n /g, '').includes('DESCRIPTION:' + 'a'.repeat(200)));
  assert.equal(c.foldLine('short'), 'short');
  // No time zone is written, so the time stays local.
  assert.ok(!text.includes('TZID'));
});

test('the first entry falls on the first chosen day', () => {
  const sat = new Date(2027, 0, 2, 10, 0);
  assert.equal(c.firstOccurrence(['MO', 'WE'], '07:30', sat).getDate(), 4);   // Monday
  assert.equal(c.firstOccurrence(['SA'], '07:30', sat).getDate(), 2);
  assert.equal(c.firstOccurrence(['SU'], '07:30', sat).getHours(), 7);
  assert.deepEqual(c.cleanDays(['FR', 'XX', 'MO', 'FR']), ['MO', 'FR']);
  assert.deepEqual(c.parseTime('7:05'), { hour: 7, minute: 5 });
  assert.equal(c.parseTime('25:00'), null);
  assert.equal(c.parseTime('noon'), null);
  assert.throws(() => c.calendarFile({ days: [], time: '19:00', title: 'x', uid: 'u' }), RangeError);
  assert.throws(() => c.calendarFile({ days: ['MO'], time: '9pm', title: 'x', uid: 'u' }), RangeError);
});

// --- progress ------------------------------------------------------------------------------

const session = (n, iso, extra = {}) => ({
  complete: true, mode: 'program', startedAt: iso, activeMs: 11 * 60000, totals: { correct: 170, trials: 210 },
  program: { number: n, levelId: 'speed', measure: -1.5 + n * 0.01, score: { total: 5000 + n }, stars: [2, 3, 1] },
  blocks: [], ...extra,
});

test('one point per program session; free practice is left out of the program\'s line', () => {
  const list = [
    session(2, new Date(2027, 0, 6, 19).toISOString()),
    session(1, new Date(2027, 0, 4, 19).toISOString()),
    { complete: true, startedAt: new Date(2027, 0, 5, 19).toISOString(), activeMs: 600000, totals: { correct: 100, trials: 210 }, blocks: [] },
    { complete: false, mode: 'program', startedAt: new Date(2027, 0, 7, 19).toISOString(), program: { number: 3 } },
  ];
  const series = g.sessionSeries(list);
  assert.deepEqual(series.map((x) => x.number), [1, 2]);
  assert.equal(series[0].day, '2027-01-04');
  assert.ok(Math.abs(series[0].contrast - 10 ** -1.49) < 1e-9);
  assert.equal(series[1].points, 5002);
  assert.equal(series[0].stars, 6);
  assert.deepEqual(g.trainingTotals(list), { programSessions: 2, upkeepSessions: 0, freeSessions: 1, minutes: 32 });
  const months = g.sessionsByMonth(list);
  assert.equal(months.length, 1);
  assert.equal(months[0].month, '2027-01');
  assert.deepEqual(months[0].sessions.map((x) => x.mode), ['program', 'standard', 'program']);
  assert.equal(months[0].sessions[0].starsOf, 9);
  assert.equal(months[0].minutes, 32);
});

test('one point per evaluation, oldest first, with gaps where a test had no result', () => {
  const series = g.evaluationSeries([
    { startedAt: '2027-02-01T10:00:00.000Z', acuity: { logMar: 0.15 }, reaction: { medianMs: 560 }, contrast: { logCS: 1.6, threshold: 0.025 } },
    { startedAt: '2027-01-01T10:00:00.000Z', acuity: { logMar: 0.22 }, reaction: { medianMs: 616 }, contrast: { logCS: 1.5, threshold: 0.032 } },
    { startedAt: '2027-03-01T10:00:00.000Z', acuity: { logMar: null, atCeiling: true }, reaction: { medianMs: null }, contrast: { logCS: 1.7, threshold: 0.02 } },
  ]);
  assert.deepEqual(series.map((x) => x.logMar), [0.22, 0.15, null]);
  assert.deepEqual(series.map((x) => x.reactionMs), [616, 560, null]);
  assert.deepEqual(series.map((x) => x.logCS), [1.5, 1.6, 1.7]);
});

test('chart arithmetic: a range with room, points left to right, gaps kept', () => {
  const r = g.chartRange([1, 3]);
  assert.ok(r.min < 1 && r.max > 3);
  assert.deepEqual(g.chartRange([]), { min: 0, max: 1 });
  const flat = g.chartRange([5, 5]);
  assert.ok(flat.max > flat.min);
  assert.equal(g.chartRange([0.1, 0.3], { floor: 0, pad: 1 }).min, 0);
  assert.equal(g.chartRange([-2, -0.1], { ceiling: 0, pad: 1 }).max, 0);
  const pts = g.chartPoints([0, 5, null, 10], { width: 100, height: 50, min: 0, max: 10 });
  assert.deepEqual(pts[0], { x: 0, y: 50 });
  assert.deepEqual(pts[3], { x: 100, y: 0 });
  assert.equal(pts[2], null);
  assert.deepEqual(pts[1], { x: 33.33, y: 25 });
  // Lower is better: small values at the top.
  assert.deepEqual(g.chartPoints([0, 10], { width: 100, height: 50, min: 0, max: 10, flip: true }).map((q) => q.y), [0, 50]);
  assert.deepEqual(g.chartPoints([7], { width: 100, height: 50, min: 0, max: 10, inset: 10 })[0].x, 50);
  assert.deepEqual(g.chartTicks(0, 10, 3), [0, 5, 10]);
});
