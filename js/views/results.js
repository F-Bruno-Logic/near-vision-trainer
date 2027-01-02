// Results: the three measures of each saved evaluation with the change from baseline,
// and the levels reached in each training session.

import { h, fill, button, fmt } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import * as store from '../store.js';
import { formatSnellen } from '../logic/units.js';
import { findBaseline, compareToBaseline } from '../logic/evaluation.js';
import { crowdingTable, firstTest } from '../logic/crowdtest.js';
import { exerciseTitle, describePlan } from './train-text.js';
import { describeChange } from '../logic/program.js';
import { answerLayoutLabel, answerLayoutValue } from '../ui/prep.js';

export function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
    + ', ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

// A calendar day ('YYYY-MM-DD') in words.
export function formatDay(day) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
}

const whole = (n) => Math.round(n).toLocaleString('en-US');
const stars = (n) => '★'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n));

// The score against the target score, as a bar. status: from logic/program.js.
export function scoreBar(status) {
  const share = Math.max(0, Math.min(1, status.target ? status.score / status.target : 0));
  const sessions = status.state === 'complete'
    ? `${status.sessionsDone} sessions done.`
    : `${status.sessionsDone} of at least ${status.minSessions} sessions done.`;
  return h('div', { class: 'score' },
    h('div', { class: 'score-track', role: 'img', 'aria-label': `${Math.round(share * 100)}% of the target score` },
      h('div', { class: 'score-fill', style: { width: `${(share * 100).toFixed(1)}%` } })),
    h('p', { class: 'note' }, `Score ${whole(status.score)} of a target of ${whole(status.target)}. ${sessions}`),
  );
}

const LEVEL_NAMES = Object.fromEntries(CONFIG.program.levels.map((l) => [l.id, l.name]));

// The line that heads a session of the program.
function programLines(record) {
  const p = record.program;
  if (!p) return null;
  const head = record.mode === 'maintenance'
    ? `Short session ${p.number} after the program.`
    : `Session ${p.number} of the program. Level: ${LEVEL_NAMES[p.levelId] || p.levelId}.`;
  const score = p.score.bonus
    ? `${whole(p.score.points)} points plus ${whole(p.score.bonus)} for training on schedule: ${whole(p.score.total)}.`
    : `${whole(p.score.total)} points.`;
  return [
    h('p', null, `${head} ${score}`),
    p.change ? h('p', { class: 'note' }, describeChange(p.change)) : null,
  ];
}

function acuityText(a) {
  if (a.atCeiling) return { main: 'Could not read the largest letter', detail: 'The size test has no result.' };
  if (a.logMar === null) return { main: 'No result', detail: '' };
  const size = `logMAR ${fmt(a.logMar, 2)}`;
  const sub = `about ${formatSnellen(a.logMar)}`;
  if (a.atFloor) return { main: `${size} or smaller`, sub, detail: 'You read the smallest letter this screen can draw, so the true figure may be better.' };
  return { main: size, sub, detail: `${a.trials} letters.${a.lowConfidence ? ' A rough estimate: the test ended early.' : ''}` };
}

function reactionText(r) {
  const size = `Letter size logMAR ${fmt(r.letterLogMar, 2)}.`;
  if (r.medianMs === null) {
    return { main: 'Not enough right answers to score', detail: `${r.validTrials} of ${r.totalTrials} counted. ${size}` };
  }
  return {
    main: `${r.medianMs} ms`,
    detail: `Middle value of ${r.validTrials} right answers out of ${r.totalTrials}. ${size}`,
  };
}

function contrastPct(c) {
  const p = c * 100;
  return `${p >= 10 ? p.toFixed(0) : p >= 1 ? p.toFixed(1) : p.toFixed(2)}%`;
}

function contrastText(c) {
  if (c.atCeiling) return { main: 'Could not read a black letter at this size', detail: 'The contrast test has no result.' };
  if (c.threshold === null) return { main: 'No result', detail: '' };
  const main = `${contrastPct(c.threshold)} contrast`;
  const sub = `log sensitivity ${fmt(c.logCS, 2)}`;
  if (c.atFloor) return { main: `${main} or fainter`, sub, detail: 'You read the faintest letter the test shows.' };
  return { main, sub, detail: `The faintest letter you could read. ${c.trials} letters.${c.lowConfidence ? ' A rough estimate: the test ended early.' : ''}` };
}

function changeLine(text, better) {
  const cls = better === true ? 'change good-text' : better === false ? 'change bad-text' : 'change';
  return h('p', { class: cls }, text);
}

// Records made before version 0.3.1 have no layout: the buttons were at the bottom.
const layoutOf = (record) => answerLayoutValue(record.answerLayout) || 'center';
const sameLayout = (a, b) => layoutOf(a) === layoutOf(b);

function changes(record, baseline) {
  if (!baseline || baseline.id === record.id) return { acuity: null, reaction: null, contrast: null };
  const c = compareToBaseline(record, baseline);
  const since = `since baseline (${formatDate(baseline.startedAt).split(',')[0]})`;
  return {
    acuity: c.acuityLogMar === null ? null : changeLine(
      c.acuityBetter === null ? `No change ${since}.`
        : `${fmt(Math.abs(c.acuityLogMar), 2)} logMAR ${c.acuityBetter ? 'smaller' : 'larger'} ${since}.`,
      c.acuityBetter),
    reaction: c.reactionMs === null ? null : [
      changeLine(
        c.reactionBetter === null ? `No change ${since}.`
          : `${Math.abs(c.reactionMs)} ms ${c.reactionBetter ? 'faster' : 'slower'} ${since}.`,
        c.reactionBetter),
      sameLayout(record, baseline) ? null : h('p', { class: 'note' },
        `The answer buttons were ${answerLayoutLabel(layoutOf(baseline))} for the baseline and ${answerLayoutLabel(layoutOf(record))} here. Reaction time includes the hand movement, so these two are not like for like.`),
    ],
    contrast: c.contrastLogCS === null ? null : changeLine(
      c.contrastBetter === null ? `No change ${since}.`
        : `${fmt(Math.abs(c.contrastLogCS), 2)} log units ${c.contrastBetter ? 'more' : 'less'} sensitive ${since}.`,
      c.contrastBetter),
  };
}

function measure(title, text, change) {
  return h('div', { class: 'measure' },
    h('h3', null, title),
    h('p', { class: 'measure-main' }, text.main),
    text.sub ? h('p', { class: 'measure-sub' }, text.sub) : null,
    text.detail ? h('p', { class: 'note' }, text.detail) : null,
    change,
  );
}

// The three measures of one evaluation, as a block that any screen can show.
export function evaluationSummary(record, baseline) {
  const ch = changes(record, baseline);
  return h('div', { class: 'measures' },
    measure('Smallest readable size', acuityText(record.acuity), ch.acuity),
    measure('Reaction time', reactionText(record.reaction), ch.reaction),
    measure('Contrast sensitivity', contrastText(record.contrast), ch.contrast),
  );
}

// The level reached in one exercise, in plain words.
export function levelText(result) {
  if (result.atCeiling) return 'Not reached: the easiest level was still too hard';
  if (result.value === null || result.value === undefined) return 'No level';
  const core = result.unit === 'logMar'
    ? `logMAR ${fmt(result.value, 2)}`
    : result.unit === 'logIncrement'
      ? `${contrastPct(10 ** result.value)} stronger`
      : `${contrastPct(10 ** result.value)} contrast`;
  if (result.atFloor) return `${core} (the limit of this exercise)`;
  return result.lowConfidence ? `${core} (rough)` : core;
}

function duration(ms) {
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)} min ${total % 60} s`;
}

// The pauses around the flashes, for sessions that recorded a random wait.
function waitLine(record) {
  const t = record.settings && record.settings.training;
  if (!t || !Array.isArray(t.preStimulusWaitMs)) return null;
  const [min, max] = t.preStimulusWaitMs;
  return h('p', { class: 'note' },
    `Before each flash: ${t.preStimulusBlankMs} ms of plain gray plus a random wait of ${min} to ${max} ms. `
    + `Between the two flashes of a First or Second trial: ${t.intervalGapMs} ms.`);
}

// The blank between the patch and what follows it: frames asked for, and frames shown.
function maskLine(record) {
  const blocks = record.blocks.filter((b) => b.mask);
  if (!blocks.length) return null;
  const m = blocks[0].mask;
  const hz = record.device && record.device.scheduledHz ? record.device.scheduledHz : 60;
  const shown = blocks.flatMap((b) => b.log.flatMap((t) => t.blankFrames || []));
  const off = shown.filter((f) => f !== m.blankFrames).length;
  const ms = Math.round((m.blankFrames * 1000) / hz);
  const asked = m.blankFrames === 0
    ? 'none (it follows at once)'
    : `${m.blankFrames} frame${m.blankFrames === 1 ? '' : 's'} (${ms} ms)`;
  const from = m.delayFrom === 'target-start' ? 'counted from the start of the patch' : 'counted from the end of the patch';
  return h('p', { class: 'note' },
    `Blank between the patch and what follows it: ${asked}, from a delay of ${m.delayMs} ms ${from}. `
    + (off ? `Shown differently in ${off} of ${shown.length} flashes.` : `Shown so in all ${shown.length} flashes.`));
}

// True for a session made with the wider patches of versions before 0.3.3.
function earlierPatches(record) {
  const then = record.settings && record.settings.gabor ? record.settings.gabor.sigmaWavelengths : null;
  return then !== null && Math.abs(then - CONFIG.gabor.sigmaWavelengths) > 1e-6;
}

// --- Flashed letter test ---------------------------------------------------------------

// One cell of the table: the size reached, with the change since the first test.
function crowdedCell(result, then) {
  if (!result) return '–';
  if (result.atCeiling) return 'Not read at the largest size';
  if (result.logMar === null) return 'No result';
  let text = `logMAR ${fmt(result.logMar, 2)}`;
  if (result.atFloor) text += ' or smaller';
  if (result.lowConfidence) text += ' (rough)';
  if (then && then.logMar !== null && then.logMar !== undefined) {
    const d = result.logMar - then.logMar;
    text += Math.abs(d) < 0.005 ? ' (no change)' : ` (${d > 0 ? '+' : '−'}${fmt(Math.abs(d), 2)})`;
  }
  return text;
}

// The table of one flashed letter test. first: the test it is compared with, or null.
export function crowdedSummary(record, first = null) {
  const rows = crowdingTable(record.blocks);
  const compare = first && first.id !== record.id ? crowdingTable(first.blocks) : null;
  const thenRow = (ms) => (compare ? compare.find((r) => r.ms === ms) : null);
  const trials = record.blocks.flatMap((b) => b.log);
  const late = trials.filter((t) => t.timingOk === false).length;
  const sizes = (record.sizes || []).slice(0, 5).map((s) => fmt(s.logMar, 2)).join(', ');
  return h('div', { class: 'session-summary' },
    h('table', { class: 'table' },
      h('thead', null, h('tr', null,
        h('th', null, 'Flash'),
        h('th', null, 'Letters well apart'),
        h('th', null, 'Letters close together'),
        h('th', null, 'Extra size needed when close'))),
      h('tbody', null, rows.map((r) => {
        const then = thenRow(r.ms);
        return h('tr', null,
          h('td', null, `${r.ms} ms${r.warmUp ? ' (warm-up)' : ''}`),
          h('td', null, crowdedCell(r.wide, then ? then.wide : null)),
          h('td', null, crowdedCell(r.tight, then ? then.tight : null)),
          h('td', null, r.difference === null ? '–' : `${r.difference >= 0 ? '+' : '−'}${fmt(Math.abs(r.difference), 2)}`));
      })),
    ),
    h('p', { class: 'note' }, 'Each figure is the smallest letter size you could read in the middle of the block: lower is smaller. '
      + (compare ? 'In brackets: the change since your first test.' : '')),
    h('p', { class: 'note' }, late
      ? `Flash timing: ${late} of ${trials.length} flashes differed from the requested length.`
      : `Flash timing: all ${trials.length} flashes ran as requested.`),
    record.startMode === 'auto' ? h('p', { class: 'note' }, 'Each flash came by itself after the answer.') : null,
    sizes ? h('p', { class: 'note' },
      `Letter sizes move in whole screen pixels. On this screen the smallest are logMAR ${sizes}. A result between two of them is an average.`) : null,
  );
}

// One training session: totals, then a row per exercise.
export function sessionSummary(record, { head = true } = {}) {
  const t = record.totals;
  const allTrials = record.blocks.flatMap((b) => b.log);
  const late = allTrials.filter((x) => x.timingOk === false).length;
  const rated = record.program && Array.isArray(record.program.stars);
  return h('div', { class: 'session-summary' },
    head ? programLines(record) : null,
    h('p', null, `${t.correct} of ${t.trials} right (${Math.round(t.accuracy * 100)}%). Time on the exercises: ${duration(record.activeMs)}.`),
    h('table', { class: 'table' },
      h('thead', null, h('tr', null, h('th', null, rated ? 'Round' : 'Exercise'), h('th', null, 'Level reached'), h('th', null, 'Right'))),
      h('tbody', null, record.blocks.map((b, k) => h('tr', null,
        h('td', null, exerciseTitle(b.id), rated && record.program.stars[k] ? h('div', { class: 'note' }, stars(record.program.stars[k])) : null),
        h('td', null, levelText(b.result)),
        h('td', null, `${b.result.correct} of ${b.result.trials}`,
          b.result.emptyTrials ? h('div', { class: 'note' }, `Yes to nothing: ${b.result.falseAlarms} of ${b.result.emptyTrials}`) : null),
      ))),
    ),
    h('p', { class: 'note' }, late
      ? `Flash timing: ${late} of ${allTrials.length} trials had a flash that differed from the requested length.`
      : `Flash timing: all ${allTrials.length} trials ran as requested.`),
    maskLine(record),
    waitLine(record),
    h('p', { class: 'note' }, `Settings: ${describePlan(record.plan)}.`),
    earlierPatches(record) ? h('p', { class: 'note' },
      'Made before version 0.3.3, when the striped patches were wider, the cover exercises were different and Yes/No had fewer empty trials. Its patch levels are not like for like with later sessions.') : null,
  );
}

// What kind of session a saved record is, in a few words.
export function sessionLabel(rec) {
  if (rec.mode === 'program' && rec.program) return `Session ${rec.program.number}`;
  if (rec.mode === 'maintenance' && rec.program) return `Short session ${rec.program.number}`;
  return 'Free practice';
}

export function resultsView() {
  const box = h('div', { class: 'results-view' }, h('p', null, 'Loading…'));

  async function load() {
    const all = await store.listEvaluations();
    const crowded = await store.listCrowdedTests();
    const firstCrowded = firstTest(crowded);
    const sessions = await store.listSessions();
    const baseline = findBaseline(all);
    fill(box,
      h('p', { class: 'note' }, 'These figures show a personal trend on this screen. They are not a clinical eye exam.'),

      h('h2', { class: 'results-heading' }, 'Vision evaluations'),
      all.length ? null : h('p', null, 'No evaluations saved yet.'),
      all.length ? null : h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/evaluate' }, 'Start a vision evaluation')),
      [...all].reverse().map((rec) => h('section', { class: 'eval' },
        h('div', { class: 'eval-head' },
          h('h3', null, formatDate(rec.startedAt)),
          rec.id === baseline.id ? h('span', { class: 'tag' }, 'Baseline') : null,
        ),
        evaluationSummary(rec, baseline),
        h('div', { class: 'row' },
          button('Delete this evaluation', async () => {
            const what = rec.id === baseline.id && all.length > 1
              ? 'Delete the baseline? The next oldest evaluation becomes the baseline.'
              : 'Delete this evaluation? This cannot be undone.';
            if (!window.confirm(what)) return;
            await store.deleteEvaluation(rec.id);
            load();
          }, 'small'),
        ),
      )),

      h('h2', { class: 'results-heading' }, 'Flashed letter tests'),
      crowded.length ? null : h('p', null, 'No flashed letter tests saved yet.'),
      crowded.length ? null : h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/crowded' }, 'Start a flashed letter test')),
      [...crowded].reverse().map((rec) => h('section', { class: 'eval' },
        h('div', { class: 'eval-head' },
          h('h3', null, formatDate(rec.startedAt)),
          rec.id === firstCrowded.id ? h('span', { class: 'tag' }, 'First') : null,
          rec.complete ? null : h('span', { class: 'tag' }, `Stopped after ${rec.blocks.length} of ${rec.blocksPlanned} blocks`),
        ),
        crowdedSummary(rec, firstCrowded),
        h('div', { class: 'row' },
          button('Delete this test', async () => {
            if (!window.confirm('Delete this flashed letter test? This cannot be undone.')) return;
            await store.deleteEvaluation(rec.id);
            load();
          }, 'small'),
        ),
      )),

      h('h2', { class: 'results-heading' }, 'Training sessions'),
      sessions.length ? null : h('p', null, 'No training sessions saved yet.'),
      sessions.length ? null : h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/train' }, 'Go to today\'s session')),
      [...sessions].reverse().map((rec, n) => h('details', { class: 'session', open: n === 0 },
        h('summary', null, `${formatDate(rec.startedAt)} · ${sessionLabel(rec)} · ${rec.totals.correct} of ${rec.totals.trials} right`),
        sessionSummary(rec),
        h('div', { class: 'row' },
          button('Delete this session', async () => {
            if (!window.confirm('Delete this training session? This cannot be undone.')) return;
            await store.deleteSession(rec.id);
            load();
          }, 'small'),
        ),
      )),
    );
  }

  load().catch((err) => fill(box, h('p', { class: 'warn' }, `Could not read saved results: ${err.message}`)));
  return { node: box };
}
