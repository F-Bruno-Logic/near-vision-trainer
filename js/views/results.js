// Results: the three measures of each saved evaluation, and the change from baseline.

import { h, fill, button, fmt } from '../ui/dom.js';
import * as store from '../store.js';
import { formatSnellen } from '../logic/units.js';
import { findBaseline, compareToBaseline } from '../logic/evaluation.js';

export function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
    + ', ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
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

function changes(record, baseline) {
  if (!baseline || baseline.id === record.id) return { acuity: null, reaction: null, contrast: null };
  const c = compareToBaseline(record, baseline);
  const since = `since baseline (${formatDate(baseline.startedAt).split(',')[0]})`;
  return {
    acuity: c.acuityLogMar === null ? null : changeLine(
      c.acuityBetter === null ? `No change ${since}.`
        : `${fmt(Math.abs(c.acuityLogMar), 2)} logMAR ${c.acuityBetter ? 'smaller' : 'larger'} ${since}.`,
      c.acuityBetter),
    reaction: c.reactionMs === null ? null : changeLine(
      c.reactionBetter === null ? `No change ${since}.`
        : `${Math.abs(c.reactionMs)} ms ${c.reactionBetter ? 'faster' : 'slower'} ${since}.`,
      c.reactionBetter),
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

export function resultsView() {
  const box = h('div', { class: 'results-view' }, h('p', null, 'Loading…'));

  async function load() {
    const all = await store.listEvaluations();
    if (!all.length) {
      fill(box,
        h('p', null, 'No evaluations saved yet.'),
        h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#/evaluate' }, 'Start a vision evaluation')),
      );
      return;
    }
    const baseline = findBaseline(all);
    fill(box,
      h('p', { class: 'note' }, 'These figures show a personal trend on this screen. They are not a clinical eye exam.'),
      [...all].reverse().map((rec) => h('section', { class: 'eval' },
        h('div', { class: 'eval-head' },
          h('h2', null, formatDate(rec.startedAt)),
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
    );
  }

  load().catch((err) => fill(box, h('p', { class: 'warn' }, `Could not read saved results: ${err.message}`)));
  return { node: box };
}
