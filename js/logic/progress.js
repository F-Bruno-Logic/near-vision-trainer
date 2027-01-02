// What the progress screen shows, worked out from the saved records. No DOM access.

import { programHistory, maintenanceHistory, sessionMeasure, localDay } from './program.js';

// One point per session of the program: its level as one figure, and its points.
export function sessionSeries(sessions) {
  return programHistory(sessions).map((s) => {
    const measure = s.program.measure ?? sessionMeasure(s);
    return {
      number: s.program.number,
      day: localDay(s.startedAt),
      levelId: s.program.levelId,
      logContrast: measure,
      contrast: measure === null || measure === undefined ? null : 10 ** measure,
      points: s.program.score ? s.program.score.total : 0,
      stars: (s.program.stars || []).reduce((a, b) => a + b, 0),
      minutes: Math.round((s.activeMs || 0) / 60000),
    };
  });
}

// One point per saved vision evaluation, oldest first.
export function evaluationSeries(evaluations) {
  return [...evaluations].sort((a, b) => a.startedAt.localeCompare(b.startedAt)).map((e) => ({
    at: e.startedAt,
    day: localDay(e.startedAt),
    logMar: e.acuity && !e.acuity.atCeiling ? e.acuity.logMar ?? null : null,
    reactionMs: e.reaction ? e.reaction.medianMs ?? null : null,
    logCS: e.contrast && !e.contrast.atCeiling ? e.contrast.logCS ?? null : null,
    contrast: e.contrast && !e.contrast.atCeiling ? e.contrast.threshold ?? null : null,
  }));
}

// Every saved session grouped by month, newest month first.
//   [{ month: '2027-01', sessions: [{ at, mode, number, minutes, stars, right, trials }], minutes }]
export function sessionsByMonth(sessions) {
  const months = new Map();
  const done = sessions.filter((s) => s.complete).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  for (const s of done) {
    const month = localDay(s.startedAt).slice(0, 7);
    if (!months.has(month)) months.set(month, []);
    months.get(month).push({
      at: s.startedAt,
      mode: s.mode || 'standard',
      number: s.program ? s.program.number : null,
      minutes: Math.round((s.activeMs || 0) / 60000),
      stars: s.program && s.program.stars ? s.program.stars.reduce((a, b) => a + b, 0) : null,
      starsOf: s.program && s.program.stars ? s.program.stars.length * 3 : null,
      points: s.program && s.program.score ? s.program.score.total : null,
      right: s.totals ? s.totals.correct : null,
      trials: s.totals ? s.totals.trials : null,
    });
  }
  return [...months.entries()].map(([month, list]) => ({
    month, sessions: list, minutes: list.reduce((sum, x) => sum + x.minutes, 0),
  }));
}

// Totals for the short summary at the top.
export function trainingTotals(sessions) {
  const program = programHistory(sessions);
  const upkeep = maintenanceHistory(sessions);
  const all = sessions.filter((s) => s.complete);
  return {
    programSessions: program.length,
    upkeepSessions: upkeep.length,
    freeSessions: all.length - program.length - upkeep.length,
    minutes: Math.round(all.reduce((sum, s) => sum + (s.activeMs || 0), 0) / 60000),
  };
}

// --- charts ------------------------------------------------------------------------------

// A range that holds every value with a little room, never of zero height.
export function chartRange(values, { pad = 0.1, floor = null, ceiling = null, include = [] } = {}) {
  const all = [...values, ...include].filter((v) => Number.isFinite(v));
  if (!all.length) return { min: 0, max: 1 };
  let min = Math.min(...all);
  let max = Math.max(...all);
  if (max - min < 1e-9) {
    const half = Math.abs(max) * 0.1 || 0.5;
    min -= half;
    max += half;
  }
  const room = (max - min) * pad;
  min -= room;
  max += room;
  if (floor !== null) min = Math.max(floor, min);
  if (ceiling !== null) max = Math.min(ceiling, max);
  if (max - min < 1e-9) max = min + 1;
  return { min, max };
}

// Where each value goes in a box of width x height, with the first value at the left
// and the last at the right. A missing value gives null (a gap in the line).
// flip: put small values at the top (for measures where lower is better).
export function chartPoints(values, { width, height, min, max, inset = 0, flip = false }) {
  const n = values.length;
  const w = width - 2 * inset;
  const hgt = height - 2 * inset;
  return values.map((v, i) => {
    if (!Number.isFinite(v)) return null;
    const x = inset + (n === 1 ? w / 2 : (i / (n - 1)) * w);
    const share = (v - min) / (max - min);
    const y = inset + (flip ? share : 1 - share) * hgt;
    return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
  });
}

// A few evenly spaced values across a range, for the labels of an axis.
export function chartTicks(min, max, count = 3) {
  return Array.from({ length: count }, (_, i) => min + ((max - min) * i) / (count - 1));
}
