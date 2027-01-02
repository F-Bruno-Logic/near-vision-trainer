// Progress: where the program stands, the trend of the sessions and of the vision
// evaluations against the baseline, the history, reminders and backup.

import { h, fill, button, fmt } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { VERSION } from '../version.js';
import * as store from '../store.js';
import { loadPrefs, savePrefs } from '../ui/prep.js';
import { lineChart } from '../ui/chart.js';
import { deliverFile, readFileText } from '../ui/files.js';
import { formatSnellen } from '../logic/units.js';
import { findBaseline } from '../logic/evaluation.js';
import { programStatus } from '../logic/program.js';
import { sessionSeries, evaluationSeries, sessionsByMonth, trainingTotals } from '../logic/progress.js';
import { buildBackup, backupFileName, parseBackup } from '../logic/backup.js';
import { WEEKDAYS, cleanDays, parseTime, calendarFile } from '../logic/calendar.js';
import { scoreBar, formatDate, sessionLabel } from './results.js';

const pct = (c) => {
  const p = c * 100;
  return `${p >= 10 ? p.toFixed(0) : p >= 1 ? p.toFixed(1) : p.toFixed(2)}%`;
};
const whole = (n) => Math.round(n).toLocaleString('en-US');
const shortDay = (day) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};
const monthName = (month) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
};

// One measure against the baseline: a line of words, and a chart from the second
// evaluation on.
function measureBlock({ title, series, key, show, change, lowerIsBetter, chartFormat }) {
  const have = series.filter((x) => x[key] !== null && x[key] !== undefined);
  if (!have.length) return h('div', { class: 'measure wide' }, h('h3', null, title), h('p', { class: 'note' }, 'No result yet.'));
  const first = have[0];
  const last = have[have.length - 1];
  const diff = last[key] - first[key];
  const better = Math.abs(diff) < 1e-9 ? null : (lowerIsBetter ? diff < 0 : diff > 0);
  return h('div', { class: 'measure wide' },
    h('h3', null, title),
    h('p', { class: 'measure-main' }, show(last[key])),
    have.length > 1
      ? h('p', { class: better === true ? 'change good-text' : better === false ? 'change bad-text' : 'change' },
        better === null ? `No change since baseline (${show(first[key])}).` : `${change(diff)} since baseline (${show(first[key])}).`)
      : h('p', { class: 'note' }, 'This is the baseline. Later evaluations are compared with it.'),
    have.length > 1 ? lineChart(series.map((x) => x[key]), {
      format: chartFormat, flip: lowerIsBetter, reference: first[key],
      xLabels: [shortDay(series[0].day), shortDay(series[series.length - 1].day)],
      label: `${title} at each evaluation`,
    }) : null,
  );
}

export function progressView() {
  const box = h('div', { class: 'progress' }, h('p', null, 'Loading…'));

  async function load(message) {
    const prefs = await loadPrefs();
    const sessions = await store.listSessions();
    const evaluations = await store.listEvaluations();
    const status = programStatus(CONFIG, {
      sessions, evaluations, now: new Date(),
      finished: prefs.programFinished || null, testing: Boolean(prefs.programTesting),
    });
    const series = sessionSeries(sessions);
    const evals = evaluationSeries(evaluations);
    const totals = trainingTotals(sessions);
    const months = sessionsByMonth(sessions);
    const baseline = findBaseline(evaluations);

    // --- reminders
    const r = prefs.reminders || {};
    let days = cleanDays(r.days || CONFIG.reminders.defaultDays);
    let time = parseTime(r.time) ? r.time : CONFIG.reminders.defaultTime;
    const remindNote = h('p', { class: 'note' }, 'Nothing is sent from this app. The file adds a repeating entry to your own calendar, and your calendar reminds you.');
    const timeInput = h('input', { type: 'time', value: time, class: 'time-input', onchange: () => { time = timeInput.value; } });
    const makeCalendar = async () => {
      if (!days.length) { remindNote.textContent = 'Choose at least one day.'; remindNote.className = 'warn'; return; }
      if (!parseTime(time)) { remindNote.textContent = 'Set a time first.'; remindNote.className = 'warn'; return; }
      await savePrefs({ reminders: { days, time } });
      const uid = `${Date.now()}-${Math.floor(Math.random() * 1e9)}@near-vision-trainer`;
      const text = calendarFile({
        days, time, durationMinutes: CONFIG.reminders.durationMinutes,
        title: 'Vision training session',
        description: 'Open Near Vision Trainer for today\'s session: about 12 minutes, 40 cm, reading glasses off.',
        uid, now: new Date(),
      });
      const how = await deliverFile('vision-training-reminders.ics', text, 'text/calendar');
      remindNote.className = 'note';
      remindNote.textContent = how === 'cancelled' ? 'Cancelled. No file was made.'
        : how === 'shared' ? 'Choose Calendar in the list to add the entry. To stop the reminders later, delete that entry in your calendar.'
          : 'The file vision-training-reminders.ics was saved. Open it to add the entry to your calendar. To stop the reminders later, delete that entry in your calendar.';
    };

    // --- backup
    const backupNote = h('p', { class: 'note' }, 'A backup holds everything saved here: calibration, settings, evaluations and sessions. Keep it somewhere safe, for example in Files.');
    const saveBackup = async () => {
      const data = buildBackup(await store.exportAll(), { appVersion: VERSION, now: new Date() });
      const how = await deliverFile(backupFileName(new Date()), JSON.stringify(data), 'application/json');
      backupNote.textContent = how === 'cancelled' ? 'Cancelled. No backup was made.'
        : `Backup made: ${data.sessions.length} sessions and ${data.evaluations.length} evaluations.${how === 'shared' ? ' Choose "Save to Files" to keep it.' : ''}`;
    };
    const picker = h('input', { type: 'file', accept: '.json,application/json', class: 'file-input', onchange: async () => {
      const file = picker.files && picker.files[0];
      picker.value = '';
      if (!file) return;
      const read = parseBackup(await readFileText(file));
      if (!read.ok) {
        backupNote.className = 'warn';
        backupNote.textContent = read.error;
        return;
      }
      const when = read.exportedAt ? formatDate(read.exportedAt) : 'an unknown date';
      const ask = `Put back the backup of ${when}? It holds ${read.counts.sessions} sessions and ${read.counts.evaluations} evaluations. `
        + `Everything saved here now (${sessions.length} sessions, ${evaluations.length} evaluations and tests) is replaced. This cannot be undone.`;
      if (!window.confirm(ask)) return;
      try {
        await store.importAll(read.data);
      } catch (err) {
        backupNote.className = 'warn';
        backupNote.textContent = `The backup could not be put back: ${err.message}. Nothing was changed.`;
        return;
      }
      // Start afresh so the calibration and everything else is read from the backup.
      window.location.hash = '#/home';
      window.location.reload();
    } });

    const levels = series.map((x) => x.logContrast);
    fill(box,
      message ? h('p', { class: 'good-text' }, message) : null,
      h('p', { class: 'note' }, 'These figures show a personal trend on this screen. They are not a clinical eye exam.'),

      h('h2', { class: 'results-heading' }, 'The program'),
      status.state === 'not-started' ? h('p', null, 'The program has not started yet.') : null,
      status.state === 'running' ? h('p', null, `Next: session ${status.next.number}. Level ${status.next.levelIndex + 1} of ${status.next.levelCount}: ${status.next.levelName}.`) : null,
      status.state === 'complete' ? h('p', { class: 'good-text' }, `Program finished after ${status.sessionsDone} sessions. Short sessions done since: ${status.maintenance.done}.`) : null,
      scoreBar(status),
      h('p', { class: 'note' }, `Time trained in all: ${totals.minutes} minutes over ${totals.programSessions + totals.upkeepSessions + totals.freeSessions} sessions`
        + `${totals.freeSessions ? ` (${totals.freeSessions} of them free practice)` : ''}. Sessions in the last 7 days: ${status.sessionsLast7Days}.`),

      series.length ? h('div', { class: 'measure wide' },
        h('h3', null, 'Faintest patch seen, session by session'),
        h('p', { class: 'note' }, 'The average level of each session\'s rounds. Higher on the chart is fainter. The settings get harder as the program goes on, so a level line does not have to keep rising.'),
        series.length > 1 ? lineChart(levels, {
          format: (v) => pct(10 ** v), flip: true, ceiling: 0,
          xLabels: [`Session ${series[0].number}`, `Session ${series[series.length - 1].number}`],
          label: 'Average contrast level of each session',
        }) : h('p', null, `Session ${series[0].number}: ${series[0].contrast === null ? 'no level' : pct(series[0].contrast)} contrast. The chart starts with the second session.`),
      ) : null,
      series.length > 1 ? h('div', { class: 'measure wide' },
        h('h3', null, 'Points, session by session'),
        lineChart(series.map((x) => x.points), {
          format: (v) => whole(v), floor: 0,
          xLabels: [`Session ${series[0].number}`, `Session ${series[series.length - 1].number}`],
          label: 'Points of each session',
        }),
      ) : null,

      h('h2', { class: 'results-heading' }, 'Vision evaluations against your baseline'),
      baseline ? null : h('p', null, 'No vision evaluation saved yet. The first one becomes your baseline.'),
      baseline ? h('p', { class: 'note' }, `Baseline: ${formatDate(baseline.startedAt)}. Evaluations saved: ${evals.length}.`) : null,
      baseline ? [
        measureBlock({
          title: 'Smallest readable size', series: evals, key: 'logMar', lowerIsBetter: true,
          show: (v) => `logMAR ${fmt(v, 2)} (about ${formatSnellen(v)})`,
          change: (d) => `${fmt(Math.abs(d), 2)} logMAR ${d < 0 ? 'smaller' : 'larger'}`,
          chartFormat: (v) => fmt(v, 2),
        }),
        measureBlock({
          title: 'Reaction time', series: evals, key: 'reactionMs', lowerIsBetter: true,
          show: (v) => `${Math.round(v)} ms`,
          change: (d) => `${Math.abs(Math.round(d))} ms ${d < 0 ? 'faster' : 'slower'}`,
          chartFormat: (v) => `${Math.round(v)} ms`,
        }),
        measureBlock({
          title: 'Contrast sensitivity', series: evals, key: 'logCS', lowerIsBetter: false,
          show: (v) => `log sensitivity ${fmt(v, 2)} (${pct(10 ** -v)} contrast)`,
          change: (d) => `${fmt(Math.abs(d), 2)} log units ${d > 0 ? 'more' : 'less'} sensitive`,
          chartFormat: (v) => fmt(v, 2),
        }),
      ] : null,
      h('div', { class: 'row' },
        h('a', { class: 'btn', href: '#/evaluate' }, 'Vision evaluation'),
        h('a', { class: 'btn', href: '#/results' }, 'All results in detail'),
      ),

      h('h2', { class: 'results-heading' }, 'History'),
      months.length ? null : h('p', null, 'No sessions saved yet.'),
      months.map((m) => h('details', { class: 'session', open: m === months[0] },
        h('summary', null, `${monthName(m.month)} · ${m.sessions.length} session${m.sessions.length === 1 ? '' : 's'} · ${m.minutes} minutes`),
        h('table', { class: 'table' },
          h('thead', null, h('tr', null, h('th', null, 'Day'), h('th', null, 'Session'), h('th', null, 'Minutes'), h('th', null, 'Right'), h('th', null, 'Stars'), h('th', null, 'Points'))),
          h('tbody', null, m.sessions.map((s) => h('tr', null,
            h('td', null, formatDate(s.at)),
            h('td', null, sessionLabel({ mode: s.mode, program: s.number === null ? null : { number: s.number } })),
            h('td', null, s.minutes),
            h('td', null, s.trials ? `${s.right} of ${s.trials}` : '–'),
            h('td', null, s.stars === null ? '–' : `${s.stars} of ${s.starsOf}`),
            h('td', null, s.points === null ? '–' : whole(s.points)),
          ))),
        ),
      )),

      h('h2', { class: 'results-heading' }, 'Reminders'),
      h('p', null, 'Choose your session days and a time. Three days a week, every other day, is the advice.'),
      h('div', { class: 'controls days' }, WEEKDAYS.map((w) => {
        const input = h('input', { type: 'checkbox', onchange: () => {
          days = cleanDays(input.checked ? [...days, w.code] : days.filter((d) => d !== w.code));
        } });
        input.checked = days.includes(w.code);
        return h('label', { class: 'field field-check' }, input, h('span', null, w.label));
      })),
      h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Time'), timeInput),
      h('div', { class: 'row' }, button('Make calendar file', () => makeCalendar().catch((err) => {
        remindNote.className = 'warn';
        remindNote.textContent = `The calendar file could not be made: ${err.message}`;
      }))),
      remindNote,

      h('h2', { class: 'results-heading' }, 'Backup'),
      h('div', { class: 'row' },
        button('Save a backup file', () => saveBackup().catch((err) => {
          backupNote.className = 'warn';
          backupNote.textContent = `The backup could not be made: ${err.message}`;
        })),
        button('Put a backup back…', () => picker.click()),
      ),
      picker,
      backupNote,

      h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/setup' }, 'Program set-up')),
    );
  }

  load().catch((err) => fill(box, h('p', { class: 'warn' }, `Could not read saved results: ${err.message}`)));
  return { node: box };
}
