// Progress: where the program stands, the trend of the sessions and of the vision
// evaluations against the baseline, the history, reminders and backup.

import { h, fill, button, fmt } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { VERSION } from '../version.js';
import * as store from '../store.js';
import { loadPrefs, savePrefs } from '../ui/prep.js';
import { lineChart, barChart } from '../ui/chart.js';
import { deliverFile, readFileText } from '../ui/files.js';
import { formatSnellen } from '../logic/units.js';
import { findBaseline } from '../logic/evaluation.js';
import { programStatus } from '../logic/program.js';
import { sessionSeries, evaluationSeries, sessionsByMonth, trainingTotals, kindSeries, weeklySessions, weekStreak } from '../logic/progress.js';
import { overview, processingSpeed, readingScore, readingBand, visionAge } from '../logic/measures.js';
import { ageFrom, goalLabels } from '../logic/profile.js';
import { TYPE_LABELS } from './train-text.js';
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

// The days are offered Sunday first, as on a U.S. calendar.
const DAYS_SHOWN = [...WEEKDAYS.filter((w) => w.code === 'SU'), ...WEEKDAYS.filter((w) => w.code !== 'SU')];
const points = (v) => `${v >= 10 ? v.toFixed(0) : v.toFixed(1)} point`;

// The five measures of the overview: what each is called, how a value reads, which
// word fits a rise and a fall, and what it means.
const OVERVIEW = {
  speed: {
    label: 'Processing speed', show: (v) => whole(v), up: 'higher', down: 'lower',
    about: 'From your sessions: how brief and how faint a flash was enough. The average of your first three sessions is called 100.',
  },
  comfortable: {
    label: 'Comfortable reading', show: points, up: 'larger', down: 'smaller',
    about: 'The smallest print you should read in comfort at 40 cm (16 inches): twice the smallest you can make out. Newsprint is about 8 point.',
  },
  smallest: {
    label: 'Smallest font size', show: points, up: 'larger', down: 'smaller',
    about: 'The smallest print you can make out with effort at 40 cm, from the size test of the evaluation.',
  },
  contrast: {
    label: 'Contrast sensitivity', show: (v) => `${Math.round(v)} of 100`, up: 'higher', down: 'lower',
    about: 'How faint a letter you can still tell from its background, as an index. 100 stands for a letter told at 1% contrast.',
  },
  reaction: {
    label: 'Reaction time', show: (v) => `${Math.round(v)} ms`, up: 'slower', down: 'faster',
    about: 'The time you took to answer an easy letter, from the evaluation.',
  },
};

// The overview: every measure with its first and latest value and the change between.
function overviewTable(rows, evaluated) {
  const line = (row) => {
    const o = OVERVIEW[row.id];
    if (row.first === null || row.first === undefined) {
      const why = row.id === 'speed' ? `After ${row.needed} sessions (${row.count} so far)` : evaluated ? 'No result in your evaluations yet' : 'After your first evaluation';
      return h('tr', null, h('th', { scope: 'row' }, o.label), h('td', { colspan: 3, class: 'quiet' }, why));
    }
    let text = row.id === 'speed' ? `First ${row.needed} sessions` : 'First result only';
    let cls = 'quiet';
    if (row.change !== null) {
      const size = Math.round(Math.abs(row.change));
      if (size < 1) {
        text = 'No change';
      } else {
        const up = row.change > 0;
        text = `${size}% ${up ? o.up : o.down}`;
        cls = up === row.lowerIsBetter ? 'bad-text' : 'good-text';
      }
    }
    return h('tr', null,
      h('th', { scope: 'row' }, o.label),
      h('td', null, o.show(row.first)),
      h('td', null, row.count > 1 || row.id === 'speed' ? o.show(row.latest) : '–'),
      h('td', { class: cls }, text),
    );
  };
  return [
    h('table', { class: 'table overview' },
      h('thead', null, h('tr', null, h('th', null, 'Measure'), h('th', null, 'First'), h('th', null, 'Latest'), h('th', null, 'Change'))),
      h('tbody', null, rows.map(line)),
    ),
    h('details', { class: 'about' },
      h('summary', null, 'What these figures mean'),
      h('dl', null, rows.map((row) => [h('dt', null, OVERVIEW[row.id].label), h('dd', null, OVERVIEW[row.id].about)])),
      h('p', { class: 'note' }, 'The point sizes and the index are worked out from your evaluation results by this app\'s own formulas. They describe this screen at 40 cm and are a guide, not a clinical finding.'),
    ),
  ];
}

// The reading bar: 0 to its top in colored bands, with the first and latest score.
function readingBar(first, latest) {
  const r = CONFIG.measures.reading;
  const share = (v) => `${((v / r.max) * 100).toFixed(2)}%`;
  let from = 0;
  const bands = r.bands.map((b, i) => {
    const el = h('span', { class: `reading-band band-${i + 1}`, style: { width: share(b.upTo - from) } });
    from = b.upTo;
    return el;
  });
  const ticks = [0, ...r.bands.map((b) => b.upTo)].map((v) => h('span', { class: 'reading-tick', style: { left: share(v) } }, String(v)));
  const mark = (score, cls, text) => h('span', { class: `reading-mark ${cls}`, style: { left: share(score) } }, h('span', { class: 'reading-mark-label' }, text));
  const band = readingBand(CONFIG, latest);
  const moved = first !== null && Math.round(first) !== Math.round(latest);
  return h('div', { class: 'measure wide' },
    h('h3', null, 'Reading'),
    h('p', { class: 'measure-main' }, `${Math.round(latest)} of ${r.max}: ${band.label.toLowerCase()}`),
    h('div', { class: 'reading', role: 'img', 'aria-label': `Reading score ${Math.round(latest)} of ${r.max}` },
      h('div', { class: 'reading-marks' },
        moved ? mark(first, 'then', `First ${Math.round(first)}`) : null,
        mark(latest, 'now', moved ? `Now ${Math.round(latest)}` : String(Math.round(latest))),
      ),
      h('div', { class: 'reading-track' }, bands),
      h('div', { class: 'reading-ticks' }, ticks),
    ),
    h('details', { class: 'about' },
      h('summary', null, 'What the bands mean'),
      h('ol', { class: 'band-list' }, (() => {
        let lo = 0;
        return r.bands.map((b, i) => {
          const item = h('li', null, h('span', { class: `band-key band-${i + 1}` }), `${lo} to ${b.upTo}: ${b.label}`);
          lo = b.upTo + 1;
          return item;
        });
      })()),
      h('p', { class: 'note' }, 'The score comes from the smallest letter size you read in the evaluation, at 40 cm on this screen. Newsprint means print of about 8 point. It is a guide to print sizes, not a statement about your eyes or about glasses.'),
    ),
  );
}

// The age estimate, with the user's own age beside it when they gave their year of birth.
function visionAgeBlock(first, latest, ownAge) {
  const v = CONFIG.measures.visionAge;
  const say = (a) => (a.atFloor ? `${v.anchorAge} or under` : a.atCeiling ? `${v.maxAge} or over` : `about ${a.age}`);
  const changed = first && say(first) !== say(latest);
  return h('div', { class: 'measure wide' },
    h('h3', null, 'Vision age (an estimate)'),
    h('p', { class: 'measure-main' }, say(latest).replace(/^a/, 'A')),
    changed ? h('p', { class: 'change' }, `At your first evaluation: ${say(first)}.`) : null,
    ownAge !== null ? h('p', { class: 'change' }, `Your own age: ${ownAge}.`)
      : h('p', { class: 'note' }, 'Add your year of birth in the program set-up to see your own age beside it.'),
    h('p', { class: 'note' }, `The age at which the average eye reads the smallest size you read. It rests on one published average: from the age of ${v.anchorAge}, about one chart letter is lost a year. It is a rough guide from a single test on this screen, not a clinical measure, and one evaluation can differ from the next by a few years.`),
  );
}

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
        description: 'Open Near Vision Trainer for today\'s session: about 12 minutes, 40 cm (16 inches), reading glasses off.',
        uid, now: new Date(),
      });
      const how = await deliverFile('vision-training-reminders.ics', text, 'text/calendar');
      remindNote.className = 'note';
      remindNote.textContent = how === 'canceled' ? 'Canceled. No file was made.'
        : how === 'shared' ? 'Choose Calendar in the list to add the entry. To stop the reminders later, delete that entry in your calendar.'
          : 'The file vision-training-reminders.ics was saved. Open it to add the entry to your calendar. To stop the reminders later, delete that entry in your calendar.';
    };

    // --- backup
    const backupNote = h('p', { class: 'note' }, 'A backup holds everything saved here: calibration, settings, evaluations and sessions. Keep it somewhere safe, for example in Files.');
    const saveBackup = async () => {
      const data = buildBackup(await store.exportAll(), { appVersion: VERSION, now: new Date() });
      const how = await deliverFile(backupFileName(new Date()), JSON.stringify(data), 'application/json');
      backupNote.textContent = how === 'canceled' ? 'Canceled. No backup was made.'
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
    const now = new Date();
    const rows = overview(CONFIG, { evaluations: evals, sessions });
    const speed = processingSpeed(CONFIG, sessions);
    const sizes = evals.map((e) => e.logMar).filter((v) => v !== null && v !== undefined);
    const firstSize = sizes.length ? sizes[0] : null;
    const lastSize = sizes.length ? sizes[sizes.length - 1] : null;
    const aims = goalLabels(CONFIG, prefs.setup);
    const ownAge = prefs.setup ? ageFrom(prefs.setup.birthYear, now) : null;
    const advised = CONFIG.program.sessionsPerWeekAdvised;
    const weekly = weeklySessions(sessions, now, { weeks: CONFIG.measures.weeksShown, weekStartsOn: CONFIG.measures.weekStartsOn });
    const streak = weekStreak(weekly, advised);
    const kinds = kindSeries(sessions, Object.keys(CONFIG.training.types));
    const weeksWord = (n) => `${n} week${n === 1 ? '' : 's'}`;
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

      aims.length ? h('p', { class: 'note' }, `Your aims: ${aims.join('; ')}.`) : null,

      h('h2', { class: 'results-heading' }, 'Your measures'),
      overviewTable(rows, evaluations.length > 0),
      lastSize !== null ? readingBar(firstSize === null ? null : readingScore(CONFIG, firstSize), readingScore(CONFIG, lastSize)) : null,
      lastSize !== null ? visionAgeBlock(sizes.length > 1 ? visionAge(CONFIG, firstSize) : null, visionAge(CONFIG, lastSize), ownAge) : null,
      lastSize === null ? h('p', { class: 'note' }, 'The reading bar and the age estimate appear after your first vision evaluation.') : null,

      h('h2', { class: 'results-heading' }, 'How regularly'),
      weekly.length ? h('div', { class: 'measure wide' },
        h('h3', null, 'Sessions each week'),
        h('p', { class: 'measure-sub' }, `This week: ${streak.thisWeek} of ${advised}. `
          + (streak.current ? `${weeksWord(streak.current)} in a row with ${advised} or more.` : `No run of weeks with ${advised} or more at the moment.`)
          + (streak.best > streak.current ? ` Longest run: ${weeksWord(streak.best)}.` : '')),
        barChart(weekly.map((w) => w.count), {
          reference: advised, format: (v) => String(Math.round(v)), top: advised + 1,
          xLabels: [weekly.length > 1 ? `Week of ${shortDay(weekly[0].start)}` : '', 'This week'],
          label: 'Sessions in each of the latest weeks',
        }),
        h('p', { class: 'note' }, `The dashed line is the advised ${advised} a week. Weeks run Sunday to Saturday. Sessions of the program and the short sessions after it are counted; free practice is not.`),
      ) : h('p', null, 'No session of the program yet.'),

      series.length ? h('h2', { class: 'results-heading' }, 'Your sessions') : null,
      speed.ready && speed.series.length > 1 ? h('div', { class: 'measure wide' },
        h('h3', null, 'Processing speed, session by session'),
        lineChart(speed.series, {
          format: (v) => whole(v), floor: 0, reference: 100,
          xLabels: ['First session', 'Latest'],
          label: 'Processing speed of each session',
        }),
        h('p', { class: 'note' }, 'How brief and how faint a flash was enough, with the average of your first three sessions called 100 (the dashed line).'),
      ) : null,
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

      kinds.length ? [
        h('h2', { class: 'results-heading' }, 'Each kind of round over time'),
        h('p', { class: 'note' }, 'The level you reached in each kind of round, session by session. Higher on a chart is fainter. Yes-or-No and First-or-Second sessions take turns and the settings get harder, so a line can step up and down.'),
        h('div', { class: 'kind-grid' }, kinds.map((k) => {
          const values = k.points.map((x) => x.value);
          const last = k.points[k.points.length - 1];
          const what = k.unit === 'logIncrement' ? 'stronger' : 'contrast';
          return h('div', { class: 'measure kind' },
            h('h3', null, TYPE_LABELS[k.type] || k.type),
            h('p', { class: 'measure-sub' }, `${pct(10 ** last.value)} ${what} · ${k.points.length} session${k.points.length === 1 ? '' : 's'}`),
            k.points.length > 1 ? lineChart(values, {
              format: (v) => pct(10 ** v), flip: true, ceiling: 0, small: true,
              xLabels: [k.points[0].label, last.label],
              label: `${TYPE_LABELS[k.type] || k.type}: level in each session`,
            }) : h('p', { class: 'note' }, 'The chart starts with the second session that holds this kind.'),
          );
        })),
      ] : null,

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
      h('div', { class: 'controls days' }, DAYS_SHOWN.map((w) => {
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

      h('div', { class: 'row' },
        h('a', { class: 'btn', href: '#/setup' }, 'Program set-up'),
        h('a', { class: 'btn', href: '#/help' }, 'Help'),
      ),
    );
  }

  load().catch((err) => fill(box, h('p', { class: 'warn' }, `Could not read saved results: ${err.message}`)));
  return { node: box };
}
