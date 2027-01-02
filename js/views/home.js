// Home screen: status of this device, and the way in to calibration and the test bench.

import { h, fill, button, fmt } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { VERSION } from '../version.js';
import { display } from '../display.js';
import { updater } from '../update.js';
import * as store from '../store.js';
import { loadPrefs } from '../ui/prep.js';
import { programStatus } from '../logic/program.js';
import { scoreBar, formatDay } from './results.js';
import { weeklySessions, weekStreak } from '../logic/progress.js';

// The program at a glance: what is next, the score, and what is due.
async function programPanel(box) {
  const prefs = await loadPrefs();
  const sessions = await store.listSessions();
  const evaluations = await store.listEvaluations();
  const paused = await store.getSessionInProgress();
  const status = programStatus(CONFIG, {
    sessions, evaluations, now: new Date(),
    finished: prefs.programFinished || null, testing: Boolean(prefs.programTesting),
  });
  const pausedProgram = paused && paused.def && (paused.def.mode === 'program' || paused.def.mode === 'maintenance')
    && paused.blocks && paused.blocks.length;

  let line;
  let action;
  if (!prefs.setup) {
    line = 'The program: one session a day at most, three a week advised, at least 25 sessions. Four short questions set it up.';
    action = h('a', { class: 'btn big primary', href: '#/setup' }, 'Set up the program');
  } else if (pausedProgram) {
    line = `A session is paused after round ${paused.blocks.length} of ${paused.def.exercises.length}.`;
    action = h('a', { class: 'btn big primary', href: '#/train' }, 'Continue session');
  } else if (status.state === 'complete') {
    line = status.maintenance.due
      ? 'The program is finished. A short session is due.'
      : `The program is finished. The next short session is due from ${formatDay(status.maintenance.fromDay)}.`;
    action = h('a', { class: `btn big ${status.maintenance.due && status.canStart.allowed ? 'primary' : ''}`.trim(), href: '#/train' }, 'Short session');
  } else if (!status.canStart.allowed) {
    line = `Today's session is done. Session ${status.next.number} can start tomorrow.`;
    action = h('a', { class: 'btn big', href: '#/train' }, 'The program');
  } else {
    line = `Session ${status.next.number}. Level ${status.next.levelIndex + 1} of ${status.next.levelCount}: ${status.next.levelName}.`;
    action = h('a', { class: 'btn big primary', href: '#/train' }, status.sessionsDone ? 'Start today\'s session' : 'Start the first session');
  }

  let due = null;
  if (prefs.setup && status.evaluation.kind === 'baseline') {
    due = h('p', { class: 'note' }, 'Your first session starts with a vision evaluation. It becomes the baseline that later ones are compared with.');
  } else if (status.evaluation.kind === 'due') {
    due = h('p', { class: 'note' }, `${status.evaluation.sessionsSince} sessions since your last vision evaluation: your next session starts with one.`);
  } else if (status.state === 'complete' && status.evaluation.sessionsSince > 0) {
    due = h('p', { class: 'note' }, 'The program is finished: a vision evaluation now shows where you stand against your baseline.');
  }

  // How regularly: this week against the advice, and the run of weeks that met it.
  const advised = CONFIG.program.sessionsPerWeekAdvised;
  const streak = weekStreak(weeklySessions(sessions, new Date(), { weeks: CONFIG.measures.weeksShown, weekStartsOn: CONFIG.measures.weekStartsOn }), advised);
  const regular = prefs.setup && status.sessionsDone > 0 && status.state !== 'complete'
    ? `This week: ${streak.thisWeek} of ${advised} sessions.${streak.current > 1 ? ` ${streak.current} weeks in a row with ${advised} or more.` : ''}`
    : null;

  fill(box,
    h('p', { class: 'program-line' }, line),
    h('div', { class: 'actions' }, action),
    prefs.setup ? scoreBar(status) : null,
    regular ? h('p', { class: 'note' }, regular) : null,
    status.plateau ? h('p', { class: 'note' }, 'Your results have leveled off. You can finish the program on the session screen.') : null,
    prefs.programTesting ? h('p', { class: 'warn' }, 'Testing switch on: the one-session-a-day rule is off.') : null,
    due,
  );
}

export function isInstalled() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function row(label, value, state) {
  return h('div', { class: `status-row ${state || ''}`.trim() },
    h('span', { class: 'status-label' }, label),
    h('span', { class: 'status-value' }, value),
  );
}

function refreshRow() {
  const r = display.refresh;
  if (!r) return row('Screen refresh', 'Measuring…');
  if (display.refreshOk) return row('Screen refresh', `${fmt(r.hz, 1)} Hz`, 'good');
  return row('Screen refresh',
    `${fmt(r.hz, 1)} Hz. Expected ${CONFIG.display.expectedRefreshHz}. If this is an iPad, turn off Low Power Mode.`,
    'bad');
}

function calibrationRow() {
  if (!display.calibrated) return row('Calibration', 'Not done yet', 'bad');
  const c = display.calibration;
  const how = c.source === 'card' ? 'bank card' : 'preset';
  return row('Calibration', `${fmt(display.ppi, 0)} ppi (${how}), ${fmt(display.ppd, 1)} pixels per degree`, 'good');
}

export function homeView() {
  const installed = isInstalled();
  const program = h('section', { class: 'program-panel' }, h('p', { class: 'note' }, 'Loading…'));
  if (display.calibrated) {
    programPanel(program).catch((err) => fill(program, h('p', { class: 'warn' }, `Could not read the program: ${err.message}`)));
  }
  const storageValue = h('span', { class: 'status-value' }, 'Checking…');
  const storageRow = h('div', { class: 'status-row' }, h('span', { class: 'status-label' }, 'Saved data'), storageValue);
  store.isPersisted().then((p) => {
    if (store.isMemoryOnly()) storageValue.textContent = 'Not available in this browser mode';
    else if (p === true) storageValue.textContent = 'Kept on this device, protected from clean-up';
    else if (p === false) storageValue.textContent = 'Kept on this device';
    else storageValue.textContent = 'Kept on this device';
  });

  const updateMsg = h('p', { class: 'note' }, updater.updateReady ? 'A new version has been downloaded.' : '');
  const checkBtn = button('Check for update', async () => {
    checkBtn.disabled = true;
    updateMsg.textContent = 'Checking…';
    const result = await updater.check();
    checkBtn.disabled = false;
    if (result === 'current') updateMsg.textContent = `Version ${VERSION} is the latest.`;
    else if (result === 'offline') updateMsg.textContent = 'Could not check. Are you online?';
    // 'ready' re-renders this screen through the updater.
  });

  const node = h('div', { class: 'home' },
    display.calibrated ? program : h('section', { class: 'actions' },
      h('a', { class: 'btn big primary', href: '#/calibrate' }, 'Calibrate screen'),
    ),
    h('section', { class: 'actions' },
      display.calibrated ? h('a', { class: 'btn big', href: '#/evaluate' }, 'Vision evaluation') : null,
      h('a', { class: 'btn big', href: '#/progress' }, 'Progress'),
      h('a', { class: 'btn big', href: '#/results' }, 'Results'),
    ),
    h('section', { class: 'actions' },
      display.calibrated ? h('a', { class: 'btn', href: '#/practice' }, 'Free practice') : null,
      display.calibrated ? h('a', { class: 'btn', href: '#/crowded' }, 'Flashed letter test') : null,
      display.calibrated ? h('a', { class: 'btn', href: '#/setup' }, 'Program set-up') : null,
      display.calibrated ? h('a', { class: 'btn', href: '#/calibrate' }, 'Recalibrate screen') : null,
      h('a', { class: 'btn', href: '#/bench' }, 'Display test bench'),
      h('a', { class: 'btn', href: '#/help' }, 'Help'),
    ),

    h('section', null,
      h('h2', null, 'This device'),
      h('div', { class: 'status' },
        calibrationRow(),
        refreshRow(),
        row('Installed', installed ? 'Yes, running as a Home Screen app' : 'No, running in a browser tab', installed ? 'good' : ''),
        row('Works offline', updater.offlineReady ? 'Yes' : updater.supported ? 'Not yet. Reload once while online.' : 'Not supported by this browser',
          updater.offlineReady ? 'good' : ''),
        storageRow,
      ),
    ),

    installed ? null : h('section', null,
      h('h2', null, 'Install on the iPad first'),
      h('p', null, 'In Safari, tap the Share button, then "Add to Home Screen". Open the app from the Home Screen and calibrate there.'),
      h('p', { class: 'note' }, 'The Home Screen app keeps its own data, separate from Safari, so a calibration done in this tab will not carry over.'),
    ),

    h('section', null,
      h('h2', null, 'Updates'),
      h('div', { class: 'row' },
        updater.updateReady ? button('Update now', () => updater.apply(), 'primary') : checkBtn,
      ),
      updateMsg,
    ),
  );
  return { node };
}
