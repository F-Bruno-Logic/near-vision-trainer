// The training session: which exercises, in what order, how each trial is laid out in
// time, how answers move the staircase, and how a block is summed up. No DOM access.
//
// A session is a list of blocks, one per exercise. Within a block one thing adapts
// (letter size or contrast). Everything else (stripe width, direction, flash length,
// spacing, delay of what follows the target) is fixed for the session and held in the
// "plan".

import { minLogMarForDisplay } from './units.js';
import { msToFrames, maskGapFrames, maskDelayAllowed } from './timing.js';
import { isCrowd } from './layout.js';
import { createStaircase, currentValue, recordResponse, staircaseResult } from './staircase.js';

const idx = (value, unit) => Math.round(value / unit);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// The exercises of one session, with the trial count for a full run or a short try-out.
export function sessionExercises(cfg, { tryOut = false } = {}) {
  return cfg.training.exercises.map((e) => ({ ...e, trials: tryOut ? cfg.training.tryOutTrials : e.trials }));
}

export function totalTrials(exercises) {
  return exercises.reduce((sum, e) => sum + e.trials, 0);
}

// The six combinations that existed before the kinds were listed keep their names, so
// that results saved under them still line up.
const EARLIER_IDS = {
  'alone|yesno': 'gabor-yesno',
  'alone|interval': 'gabor-interval',
  'flanked|interval': 'gabor-flanked',
  'then-crowd|yesno': 'gabor-then-crowd',
  'then-flankers|interval': 'gabor-then-flankers',
  'flanked-then-flankers|interval': 'gabor-flanked-then-flankers',
};

// The answers a kind of patch exercise can take.
export function responsesFor(cfg, type) {
  const t = cfg.training.types[type];
  if (!t) throw new RangeError(`unknown kind of exercise: ${type}`);
  return t.responses || ['interval', 'yesno'];
}

// One patch exercise: a kind, how it is answered, and how many trials.
export function exerciseFor(cfg, type, response, trials = cfg.training.singleTrials) {
  if (!responsesFor(cfg, type).includes(response)) {
    throw new RangeError(`${type} cannot be answered by ${response}`);
  }
  const t = cfg.training.types[type];
  const id = t.task === 'stronger' ? 'gabor-stronger' : (EARLIER_IDS[`${type}|${response}`] || `gabor-${type}-${response}`);
  const out = { id, type, kind: 'gabor', adapts: 'contrast', response, arrangement: t.arrangement, after: t.after, trials };
  if (t.task) out.task = t.task;
  return out;
}

// Every patch exercise there is: each kind with each answer it can take.
export function allPatchExercises(cfg, trials) {
  return Object.keys(cfg.training.types).flatMap((type) =>
    responsesFor(cfg, type).map((response) => exerciseFor(cfg, type, response, trials)));
}

// The settings that stay fixed within a session.
export function defaultPlan(cfg) {
  return { ...cfg.training.defaults };
}

// The choices offered for each plan setting.
export function planChoices(cfg) {
  return {
    sfCpd: cfg.gabor.spatialFrequenciesCpd,
    oriDeg: cfg.gabor.orientationsDeg,
    targetMs: cfg.timing.targetMs,
    maskDelayMs: cfg.timing.maskDelayMs,
    flankerDistanceWavelengths: cfg.flankers.distancesWavelengths,
    crowdCount: Array.from({ length: cfg.crowding.maxFlankers - cfg.crowding.minFlankers + 1 }, (_, i) => cfg.crowding.minFlankers + i),
    letterMs: cfg.training.letterDurationsMs,
  };
}

// The delays that can be shown with a target flash of this length.
export function allowedMaskDelays(cfg, targetMs) {
  return cfg.timing.maskDelayMs.filter((d) => maskDelayAllowed(targetMs, d, cfg.timing.maskDelayFrom));
}

// Keep only valid values, falling back to the defaults. A delay that cannot be shown
// with the chosen target flash is replaced by the shortest one that can.
export function cleanPlan(cfg, plan) {
  const choices = planChoices(cfg);
  const out = defaultPlan(cfg);
  for (const key of Object.keys(out)) {
    if (plan && choices[key].includes(plan[key])) out[key] = plan[key];
  }
  const allowed = allowedMaskDelays(cfg, out.targetMs);
  if (!allowed.length) throw new RangeError(`no mask delay can follow a ${out.targetMs} ms target`);
  if (!allowed.includes(out.maskDelayMs)) out.maskDelayMs = Math.min(...allowed);
  return out;
}

// The timing of what follows the target, in whole frames, as asked for. For the record.
export function maskTiming(cfg, plan, hz) {
  const from = cfg.timing.maskDelayFrom;
  const maskMs = cfg.timing.maskMs === 'same-as-target' ? plan.targetMs : cfg.timing.maskMs;
  return {
    delayFrom: from,
    delayMs: plan.maskDelayMs,
    targetFrames: msToFrames(plan.targetMs, hz),
    blankFrames: maskGapFrames(plan.targetMs, plan.maskDelayMs, hz, from),
    maskFrames: msToFrames(maskMs, hz),
  };
}

// The plan settings that matter to one exercise, as a string. Two blocks with the same
// signature are the same task, so the level reached in one can seed the other.
// For patches the signature also holds the patch shape, so a level reached with a
// differently shaped patch is never carried over.
export function paramSignature(cfg, exercise, plan) {
  if (exercise.kind === 'letter') {
    return `${exercise.id}|letterMs=${plan.letterMs}`;
  }
  const g = cfg.gabor;
  const parts = [
    `shape=${g.sigmaWavelengths.toFixed(3)}x${g.cutoffSigmas.toFixed(3)}`,
    `sf=${plan.sfCpd}`, `ori=${plan.oriDeg}`, `targetMs=${plan.targetMs}`,
  ];
  const neighbors = (x) => x === 'flanked' || x === 'flankers' || x === 'cross' || x === 'crowd-pair';
  if (neighbors(exercise.arrangement) || neighbors(exercise.after)) parts.push(`dist=${plan.flankerDistanceWavelengths}`);
  if (exercise.task === 'stronger') parts.push(`ped=${cfg.training.stronger.pedestalContrast}`);
  if (isCrowd(exercise.after)) parts.push(`crowd=${plan.crowdCount}`);
  if (exercise.after === 'crowd-pair') parts.push('pair');
  if (exercise.after) {
    parts.push(`delayMs=${plan.maskDelayMs}`);
    if (cfg.timing.maskDelayFrom !== 'target-start') parts.push(`from=${cfg.timing.maskDelayFrom}`);
  }
  return `${exercise.id}|${parts.join('|')}`;
}

// What the staircase value means for this exercise.
//   logMar        letter size
//   logContrast   log10 of the contrast of the letter or patch
//   logIncrement  log10 of how much stronger the stronger patch is ("which was stronger")
export function levelUnit(exercise) {
  if (exercise.adapts === 'size') return 'logMar';
  return exercise.task === 'stronger' ? 'logIncrement' : 'logContrast';
}

// Staircase options for one block. The block has a fixed number of trials, so the
// staircase itself never stops. `previous` is the level reached last time (same units
// as the staircase value), or null.
export function blockStaircaseOptions(cfg, exercise, ppd, { previous = null } = {}) {
  const a = cfg.adaptive;
  const t = cfg.training;
  const base = {
    downAfterCorrect: a.downAfterCorrect,
    quickDescent: a.quickDescent,
    bigStepUntilReversals: a.bigStepUntilReversals,
    thresholdFromLastReversals: a.thresholdFromLastReversals,
    stopAfterReversals: Infinity,
    maxTrials: Infinity,
    floorStopBlockedMoves: Infinity,
    ceilingStopBlockedMoves: Infinity,
  };

  if (exercise.adapts === 'size') {
    const unit = cfg.optotype.logMarStep;
    const minLogMar = minLogMarForDisplay(ppd, unit, cfg.optotype.minStrokePx);
    const maxLogMar = Math.max(t.letters.maxLogMar, minLogMar);
    const start = previous === null ? t.letters.startLogMar : previous + t.carryOver.sizeEasierLogMar;
    return {
      ...base,
      unit,
      minIndex: idx(minLogMar, unit),
      maxIndex: idx(maxLogMar, unit),
      startIndex: idx(clamp(start, minLogMar, maxLogMar), unit),
      bigSteps: idx(t.letters.bigStepLogMar, unit),
      smallSteps: idx(t.letters.smallStepLogMar, unit),
    };
  }

  const letter = exercise.kind === 'letter';
  const stronger = exercise.task === 'stronger';
  const unit = t.contrast.smallStepLog;
  const floor = letter ? t.letters.fadingMinContrast : cfg.gabor.contrastFloor;
  const startContrast = letter ? t.letters.fadingStartContrast : stronger ? t.stronger.startIncrement : t.contrast.startContrast;
  // The stronger patch is the weaker one plus the difference, and cannot pass 100%.
  const ceiling = stronger ? Math.min(t.contrast.maxContrast, 1 - t.stronger.pedestalContrast) : t.contrast.maxContrast;
  const minIndex = Math.ceil(Math.log10(floor) / unit - 1e-9);
  const maxIndex = Math.floor(Math.log10(ceiling) / unit + 1e-9);
  const start = previous === null ? Math.log10(startContrast) : previous + t.carryOver.contrastEasierLog;
  return {
    ...base,
    unit,
    minIndex,
    maxIndex,
    startIndex: clamp(idx(start, unit), minIndex, maxIndex),
    bigSteps: idx(t.contrast.bigStepLog, unit),
    smallSteps: 1,
  };
}

function shuffle(list, rand) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function longestRun(list, key) {
  let best = 0;
  let run = 0;
  for (let i = 0; i < list.length; i++) {
    run = i > 0 && list[i][key] === list[i - 1][key] ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

// The random extra wait before a trial's flash, in milliseconds: any length between
// the two ends of training.preStimulusWaitMs, each as likely as another.
export function drawWaitMs(cfg, rand = Math.random) {
  const [min, max] = cfg.training.preStimulusWaitMs;
  return Math.round(min + rand() * (max - min));
}

// What each trial of a block holds, decided before the block starts.
//   yesno:     { present }   the target is there on half the trials (the odd one at
//                            random), never more than three alike running
//   interval:  { interval }  1 or 2, half each, never more than three the same running
//   direction: {}            the letter's direction is picked trial by trial
// Every trial also holds waitMs, its random extra wait before the flash.
export function planTrials(cfg, exercise, rand = Math.random) {
  return planAnswers(cfg, exercise, rand).map((trial) => ({ ...trial, waitMs: drawWaitMs(cfg, rand) }));
}

function planAnswers(cfg, exercise, rand) {
  const n = exercise.trials;
  if (exercise.response === 'yesno') {
    const share = n * cfg.training.targetPresentShare;
    const withTarget = Math.floor(share) + (share % 1 && rand() < share % 1 ? 1 : 0);
    const base = Array.from({ length: n }, (_, i) => ({ present: i < withTarget }));
    for (let attempt = 0; attempt < 500; attempt++) {
      const order = shuffle(base, rand);
      if (longestRun(order, 'present') <= cfg.training.yesNoMaxRun) return order;
    }
    return base.map((_, i) => ({ present: i % 2 === 0 }));
  }
  if (exercise.response === 'interval') {
    const firsts = Math.floor(n / 2) + (n % 2 && rand() < 0.5 ? 1 : 0);
    const base = Array.from({ length: n }, (_, i) => ({ interval: i < firsts ? 1 : 2 }));
    for (let attempt = 0; attempt < 500; attempt++) {
      const order = shuffle(base, rand);
      if (longestRun(order, 'interval') <= 3) return order;
    }
    return base.map((_, i) => ({ interval: (i % 2) + 1 }));
  }
  return Array.from({ length: n }, () => ({}));
}

// The right answer for a trial.
export function answerFor(exercise, trial) {
  if (exercise.response === 'yesno') return trial.present ? 'yes' : 'no';
  if (exercise.response === 'interval') return trial.interval === 1 ? 'first' : 'second';
  return trial.direction;
}

// The blank before a trial's flash, in milliseconds: the fixed part plus the trial's
// own random extra. A trial without its extra is an error, never a quiet default.
export function preStimulusMs(cfg, trial) {
  const wait = trial ? trial.waitMs : undefined;
  if (!Number.isFinite(wait) || wait < 0) throw new RangeError('this trial has no wait before the flash (waitMs)');
  return cfg.training.preStimulusBlankMs + wait;
}

// The timeline of one trial, in whole frames at the screen's refresh rate.
// Each phase: { name, show, frames, target, marks, label, click, accepts, rtOrigin, critical }
//   show     'fixation', 'blank', 'stimulus', 'mask' or 'letter'
//   target   for 'stimulus': whether this flash holds the target
//   marks    draw the corner marks (Gabor exercises, during each flash)
//   accepts  answers are accepted from the start of this phase
//   rtOrigin answer time is counted from the start of this phase
//   critical its length matters to the result (the letter, the target, the blank
//            before what follows it, and what follows); the ring and the pauses are not
// 'mask' is what arrives after the target. Where its delay is counted from is set by
// timing.maskDelayFrom. Counted from the start of the target, the blank between them
// is the delay minus the target's length; it is left out when that is nothing, and a
// delay shorter than the target is an error.
// After the last phase the screen is blank until the answer.
export function trialPhases(cfg, exercise, plan, hz, trial) {
  const t = cfg.training;
  const phaseOf = (name, show, frames, extra = {}) => ({
    name, show, frames, target: false, marks: false, label: null, click: false, accepts: false, rtOrigin: false, critical: false, ...extra,
  });
  const phase = (name, show, ms, extra) => phaseOf(name, show, msToFrames(ms, hz), extra);
  // The ring's length can be set for the session (the pace setting of the program).
  const ringMs = Number.isFinite(plan.fixationMs) ? plan.fixationMs : t.fixationMs;
  const phases = [
    phase('fixation', 'fixation', ringMs),
    phase('blank', 'blank', preStimulusMs(cfg, trial)),
  ];

  if (exercise.kind === 'letter') {
    phases.push(phase('letter', 'letter', plan.letterMs, { accepts: true, rtOrigin: true, critical: true }));
    return phases;
  }

  const maskMs = cfg.timing.maskMs === 'same-as-target' ? plan.targetMs : cfg.timing.maskMs;
  const flash = (tag, target, label, last) => {
    const list = [phase(`${tag}target`, 'stimulus', plan.targetMs, {
      target, marks: true, label, click: true, accepts: last, rtOrigin: last, critical: true,
    })];
    if (exercise.after) {
      const gap = maskGapFrames(plan.targetMs, plan.maskDelayMs, hz, cfg.timing.maskDelayFrom);
      if (gap > 0) list.push(phaseOf(`${tag}gap`, 'blank', gap, { marks: true, label, critical: true }));
      list.push(phase(`${tag}mask`, 'mask', maskMs, { marks: true, label, critical: true }));
    }
    return list;
  };

  if (exercise.response === 'interval') {
    phases.push(...flash('first-', trial.interval === 1, '1', false));
    phases.push(phase('between', 'blank', t.intervalGapMs));
    phases.push(...flash('second-', trial.interval === 2, '2', true));
  } else {
    phases.push(...flash('', trial.present, null, true));
  }
  return phases;
}

// How long a trial's timeline lasts, in milliseconds (not counting the answer).
export function phasesMs(phases, hz) {
  return (phases.reduce((sum, p) => sum + p.frames, 0) * 1000) / hz;
}

// Score an answer and move the staircase. Returns whether the answer was right.
// Every answer counts, in every exercise: in a yes-or-no exercise a right "No" is a
// right answer and a wrong "Yes" is a mistake.
export function applyAnswer(cfg, staircase, exercise, trial, response) {
  const correct = response !== null && response === answerFor(exercise, trial);
  recordResponse(staircase, correct);
  return correct;
}

// The kind of a patch exercise, also for the exercises of the standard session, which
// do not carry it.
export function typeOf(cfg, exercise) {
  if (exercise.kind !== 'gabor') return null;
  if (exercise.type) return exercise.type;
  const found = Object.entries(cfg.training.types).find(([, t]) =>
    t.arrangement === exercise.arrangement && t.after === exercise.after && (t.task || null) === (exercise.task || null));
  return found ? found[0] : null;
}

// --- Practice before an exercise that is new to the user -------------------------------

// New means: never practiced, and not in any finished session.
export function needsPractice(exerciseId, sessions, practiced) {
  if ((practiced || []).includes(exerciseId)) return false;
  return !sessions.some((s) => s.complete && (s.blocks || []).some((b) => b.id === exerciseId));
}

// The practice trials: the slow ones first, in a fixed order (target first, then none;
// flash 1, then flash 2), then the ones at real speed in a random order.
export function practiceTrials(cfg, exercise, rand = Math.random) {
  const p = cfg.training.practice;
  const make = (i) => {
    if (exercise.response === 'yesno') return { present: i % 2 === 0 };
    if (exercise.response === 'interval') return { interval: (i % 2) + 1 };
    return {};
  };
  const group = (n, slow) => Array.from({ length: n }, (_, i) => ({ ...make(i), slow }));
  return [...group(p.slowTrials, true), ...shuffle(group(p.fastTrials, false), rand)]
    .map((trial) => ({ ...trial, waitMs: drawWaitMs(cfg, rand) }));
}

// The session's settings, with the long flashes of a slow practice trial.
export function practicePlan(cfg, plan, slow) {
  return slow ? { ...plan, ...cfg.training.practice.slow } : plan;
}

// The easy level of a practice trial, in the staircase's own units.
export function practiceValue(cfg, exercise, slow) {
  const p = cfg.training.practice;
  if (exercise.adapts === 'size') return p.letterLogMar;
  if (exercise.kind === 'letter') return Math.log10(p.letterContrast);
  return Math.log10(slow ? p.slowContrast : p.fastContrast);
}

export function practicePassed(cfg, correct) {
  return correct >= cfg.training.practice.passCorrect;
}

// Sum up a finished block.
//   log: one entry per trial shown, { correct, present? }
// value is the level reached, in the staircase's own units (logMAR or log10 contrast):
// the mean of the later reversals, or the last level if there were too few.
export function blockResult(cfg, exercise, staircase, log) {
  const o = staircase.options;
  const r = staircaseResult(staircase);
  const run = cfg.training.limitRunTrials;
  const tail = staircase.trials.slice(-run);
  const full = tail.length === run;
  const atFloor = full && tail.every((t) => t.index === o.minIndex && t.correct);
  const atCeiling = full && tail.every((t) => t.index === o.maxIndex) && tail.filter((t) => !t.correct).length >= 2;
  let value = r.value;
  if (atFloor) value = Number((o.minIndex * o.unit).toFixed(6));
  if (atCeiling) value = null;

  const out = {
    id: exercise.id,
    unit: levelUnit(exercise),
    value,
    lastValue: staircase.trials.length ? currentValue(staircase) : null,
    atFloor,
    atCeiling,
    lowConfidence: !atFloor && !atCeiling && r.reversalsUsed < 2,
    reversals: r.reversals,
    trials: log.length,
    correct: log.filter((t) => t.correct).length,
  };
  if (exercise.response === 'yesno') {
    const present = log.filter((t) => t.present);
    const absent = log.filter((t) => !t.present);
    out.hits = present.filter((t) => t.correct).length;
    out.targetTrials = present.length;
    out.falseAlarms = absent.filter((t) => !t.correct).length;
    out.emptyTrials = absent.length;
  }
  return out;
}

// The level to carry into a new block: the level reached in the most recent finished
// session that ran the same exercise with the same settings. Null if there is none.
export function findCarryOver(sessions, signature) {
  const done = sessions
    .filter((s) => s.complete)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  for (const s of done) {
    const block = (s.blocks || []).find((b) => b.signature === signature);
    if (block && block.result) {
      if (block.result.value !== null && block.result.value !== undefined) return block.result.value;
      if (block.result.lastValue !== null && block.result.lastValue !== undefined) return block.result.lastValue;
    }
  }
  return null;
}

// The level last reached in the same kind of round in the program, whatever its
// settings were: first a round answered the same way, else the same kind answered the
// other way. Null if there is none. `sessions`: the program's finished sessions.
export function findKindCarryOver(sessions, exercise) {
  if (!exercise.type) return null;
  const unit = levelUnit(exercise);
  const done = sessions
    .filter((s) => s.complete)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const level = (block) => (block.result.value ?? block.result.lastValue ?? null);
  for (const match of [(b) => b.id === exercise.id, (b) => b.type === exercise.type]) {
    for (const s of done) {
      const block = (s.blocks || []).find((b) => b.result && b.result.unit === unit && !b.result.atCeiling && match(b) && level(b) !== null);
      if (block) return level(block);
    }
  }
  return null;
}

// Totals for a session made of finished blocks.
export function sessionTotals(blocks) {
  const trials = blocks.reduce((sum, b) => sum + b.result.trials, 0);
  const correct = blocks.reduce((sum, b) => sum + b.result.correct, 0);
  return { trials, correct, accuracy: trials ? correct / trials : null };
}

export { createStaircase, currentValue };
