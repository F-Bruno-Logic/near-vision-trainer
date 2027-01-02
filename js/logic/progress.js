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

// --- each kind of round over time ---------------------------------------------------------

// The level reached in every round of the program and of the short sessions after it,
// grouped by kind of round, in the order the kinds are given.
//   kinds: the kinds of round, in the order to show them
//   [{ type, unit, points: [{ label, day, value }] }]   value is a log10 level
export function kindSeries(sessions, kinds) {
  const scored = [...programHistory(sessions), ...maintenanceHistory(sessions)]
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const byKind = new Map(kinds.map((type) => [type, { type, unit: null, points: [] }]));
  for (const s of scored) {
    const label = s.mode === 'maintenance' ? `Short ${s.program.number}` : `Session ${s.program.number}`;
    const seen = new Map();
    for (const b of s.blocks || []) {
      const r = b.result;
      if (!b.type || !byKind.has(b.type) || !r) continue;
      let value = null;
      if (r.atCeiling) value = 0;
      else if (r.value !== null && r.value !== undefined) value = r.value;
      else if (r.lastValue !== null && r.lastValue !== undefined) value = r.lastValue;
      if (value === null) continue;
      byKind.get(b.type).unit = r.unit;
      if (!seen.has(b.type)) seen.set(b.type, []);
      seen.get(b.type).push(value);
    }
    // A kind done more than once in a session counts once, at its average level.
    for (const [type, values] of seen) {
      const value = values.reduce((a, c) => a + c, 0) / values.length;
      byKind.get(type).points.push({ label, day: localDay(s.startedAt), value: Number(value.toFixed(4)) });
    }
  }
  return [...byKind.values()].filter((k) => k.points.length);
}

// --- how regularly ------------------------------------------------------------------------

const MS_DAY = 86400000;
const atNoon = (day) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};

// The first day of the week a day falls in. weekStartsOn: 0 = Sunday, 1 = Monday.
export function weekStart(day, weekStartsOn = 0) {
  const date = atNoon(day);
  const back = (date.getDay() - weekStartsOn + 7) % 7;
  return localDay(new Date(date.getTime() - back * MS_DAY));
}

// Sessions of the program (and short sessions after it) in each of the latest weeks,
// oldest first, ending with the present week. Never starts before the first session's
// week, and never holds more than `weeks` weeks.
//   [{ start: 'YYYY-MM-DD', count }]
export function weeklySessions(sessions, now, { weeks = 12, weekStartsOn = 0 } = {}) {
  const scored = [...programHistory(sessions), ...maintenanceHistory(sessions)];
  if (!scored.length) return [];
  const counts = new Map();
  for (const s of scored) {
    const start = weekStart(localDay(s.startedAt), weekStartsOn);
    counts.set(start, (counts.get(start) || 0) + 1);
  }
  const thisWeek = weekStart(localDay(now), weekStartsOn);
  const firstWeek = [...counts.keys()].sort()[0];
  const out = [];
  let start = thisWeek;
  while (out.length < weeks && start >= firstWeek) {
    out.unshift({ start, count: counts.get(start) || 0 });
    start = localDay(new Date(atNoon(start).getTime() - 7 * MS_DAY));
  }
  return out;
}

// Weeks in a row with at least `advised` sessions.
//   weekly: from weeklySessions, ending with the present week
//   current  the run that is still going. The present week counts once it has reached
//            the advised number; until then it neither adds to the run nor breaks it.
//   best     the longest run in the weeks given
export function weekStreak(weekly, advised) {
  let best = 0;
  let run = 0;
  for (const w of weekly) {
    run = w.count >= advised ? run + 1 : 0;
    best = Math.max(best, run);
  }
  if (!weekly.length) return { current: 0, best: 0, thisWeek: 0 };
  const last = weekly[weekly.length - 1];
  let current = 0;
  const closed = last.count >= advised ? weekly : weekly.slice(0, -1);
  for (let i = closed.length - 1; i >= 0 && closed[i].count >= advised; i--) current += 1;
  return { current, best, thisWeek: last.count };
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
