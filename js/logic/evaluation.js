// The vision evaluation: three tumbling-E tests. Scoring and set-up only; no DOM access.
//
//   1. Smallest readable size   staircase on letter size (logMAR)
//   2. Reaction time            median time to answer an easy letter
//   3. Contrast sensitivity     staircase on letter contrast (log10 of Weber contrast)

import { minLogMarForDisplay, snapLogMar } from './units.js';

const idx = (value, unit) => Math.round(value / unit);

// Merge the adaptive rule with demo overrides when running the short, unsaved demo.
function rule(cfg, demo) {
  const a = cfg.adaptive;
  const base = {
    downAfterCorrect: a.downAfterCorrect,
    quickDescent: a.quickDescent,
    bigStepUntilReversals: a.bigStepUntilReversals,
    stopAfterReversals: a.stopAfterReversals,
    thresholdFromLastReversals: a.thresholdFromLastReversals,
    maxTrials: a.maxTrials,
    floorStopBlockedMoves: a.floorStopBlockedMoves,
    ceilingStopBlockedMoves: a.ceilingStopBlockedMoves,
  };
  return demo ? { ...base, ...cfg.evaluation.demo.adaptive } : base;
}

// Staircase options for the size test. Index = logMAR / 0.05.
// startLogMar, when given, replaces the usual starting size (see setup.firstSizeByAge).
export function sizeStaircaseOptions(cfg, ppd, { demo = false, startLogMar = null } = {}) {
  const t = cfg.evaluation.acuity;
  const unit = cfg.optotype.logMarStep;
  const minLogMar = minLogMarForDisplay(ppd, unit, cfg.optotype.minStrokePx);
  const maxLogMar = Math.max(t.maxLogMar, minLogMar);
  return {
    ...rule(cfg, demo),
    unit,
    minIndex: idx(minLogMar, unit),
    maxIndex: idx(maxLogMar, unit),
    startIndex: idx(Math.min(maxLogMar, Math.max(minLogMar, startLogMar === null ? t.startLogMar : startLogMar)), unit),
    bigSteps: idx(t.bigStepLogMar, unit),
    smallSteps: idx(t.smallStepLogMar, unit),
  };
}

// Staircase options for the contrast test. Value = log10(contrast), so 0 is 100%.
export function contrastStaircaseOptions(cfg, { demo = false } = {}) {
  const t = cfg.evaluation.contrast;
  const unit = t.smallStepLog;
  return {
    ...rule(cfg, demo),
    unit,
    minIndex: Math.ceil(Math.log10(t.minContrast) / unit - 1e-9),
    maxIndex: 0,
    startIndex: idx(Math.log10(t.startContrast), unit),
    bigSteps: idx(t.bigStepLog, unit),
    smallSteps: 1,
  };
}

export function contrastFromLog(log10Contrast) {
  return 10 ** log10Contrast;
}

// Log contrast sensitivity: 2.0 means a 1% letter can be read.
export function logContrastSensitivity(thresholdContrast) {
  return -Math.log10(thresholdContrast);
}

// Letter size for the reaction-time test. Once a baseline exists its size is reused,
// so every later evaluation times the same letter.
export function reactionLetterLogMar(cfg, ppd, { acuityLogMar = null, baselineLogMar = null } = {}) {
  const unit = cfg.optotype.logMarStep;
  const minLogMar = minLogMarForDisplay(ppd, unit, cfg.optotype.minStrokePx);
  const maxLogMar = Math.max(cfg.evaluation.acuity.maxLogMar, minLogMar);
  const clamp = (v) => Math.min(maxLogMar, Math.max(minLogMar, snapLogMar(v, unit)));
  if (baselineLogMar !== null) return clamp(baselineLogMar);
  if (acuityLogMar === null) return clamp(cfg.evaluation.reaction.fallbackLogMar);
  return clamp(acuityLogMar + cfg.evaluation.reaction.sizeAboveAcuityLogMar);
}

// Pick a direction at random, but never the same one three times running.
export function pickDirection(directions, history, rand = Math.random) {
  const n = history.length;
  const blocked = n >= 2 && history[n - 1] === history[n - 2] ? history[n - 1] : null;
  const pool = blocked ? directions.filter((d) => d !== blocked) : directions;
  return pool[Math.floor(rand() * pool.length)];
}

// How long the fixation cross stays before the letter, in frames. Random in the
// reaction-time test so the moment the letter appears cannot be anticipated.
export function foreperiodFrames(rangeMs, hz, rand = Math.random) {
  const [lo, hi] = rangeMs;
  const ms = lo + (hi - lo) * rand();
  return Math.max(1, Math.round((ms * hz) / 1000));
}

export function median(values) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

// trials: [{ correct, rtMs, timedOut }]. Only right answers inside the valid window count.
export function summarizeReaction(trials, cfg) {
  const r = cfg.evaluation.reaction;
  const valid = trials
    .filter((t) => t.correct && !t.timedOut && t.rtMs >= r.minValidMs && t.rtMs <= r.timeoutMs)
    .map((t) => t.rtMs);
  const correct = trials.filter((t) => t.correct).length;
  const enough = valid.length >= Math.min(r.minValidTrials, Math.ceil(trials.length / 2));
  return {
    medianMs: enough && valid.length ? Math.round(median(valid)) : null,
    validTrials: valid.length,
    totalTrials: trials.length,
    accuracy: trials.length ? correct / trials.length : null,
    fastestMs: valid.length ? Math.round(Math.min(...valid)) : null,
    slowestMs: valid.length ? Math.round(Math.max(...valid)) : null,
  };
}

// The baseline is the earliest saved evaluation.
export function findBaseline(evaluations) {
  if (!evaluations.length) return null;
  return [...evaluations].sort((a, b) => a.startedAt.localeCompare(b.startedAt))[0];
}

// Change from baseline for each measure. `better` is true, false, or null when the
// measure did not change or cannot be compared.
export function compareToBaseline(current, baseline) {
  const diff = (a, b) => (a === null || a === undefined || b === null || b === undefined ? null : a - b);
  const verdict = (d, lowerIsBetter, tolerance) => {
    if (d === null || Math.abs(d) < tolerance) return null;
    return lowerIsBetter ? d < 0 : d > 0;
  };
  const size = diff(current.acuity.logMar, baseline.acuity.logMar);
  const time = diff(current.reaction.medianMs, baseline.reaction.medianMs);
  const cs = diff(current.contrast.logCS, baseline.contrast.logCS);
  return {
    acuityLogMar: size === null ? null : Number(size.toFixed(3)),
    acuityBetter: verdict(size, true, 0.005),
    reactionMs: time === null ? null : Math.round(time),
    reactionBetter: verdict(time, true, 0.5),
    contrastLogCS: cs === null ? null : Number(cs.toFixed(3)),
    contrastBetter: verdict(cs, false, 0.005),
  };
}
