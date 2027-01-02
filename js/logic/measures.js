// The figures of the Progress screen, worked out from saved evaluations and sessions.
// Every formula here is this project's own unless config.js says otherwise. No DOM access.

import { programHistory, maintenanceHistory, sessionMeasure } from './program.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const known = (v) => v !== null && v !== undefined && Number.isFinite(v);
const byStart = (a, b) => a.startedAt.localeCompare(b.startedAt);

// The smallest print that can be read at the viewing distance, in points.
export function smallestPoints(cfg, logMar) {
  if (!known(logMar)) return null;
  return cfg.measures.pointsPerM * (cfg.viewing.distanceMm / 1000) * 10 ** logMar;
}

// Print that can be read in comfort, in points.
export function comfortablePoints(cfg, logMar) {
  const smallest = smallestPoints(cfg, logMar);
  return smallest === null ? null : smallest * cfg.measures.comfortReserve;
}

// Contrast sensitivity as an index from 0 to 100. logCS is log10(1 / threshold).
export function contrastIndex(cfg, logCS) {
  if (!known(logCS)) return null;
  return clamp((100 * logCS) / cfg.measures.contrastIndexTopLog, 0, 100);
}

// The reading score, 0 to max, from the smallest readable size.
export function readingScore(cfg, logMar) {
  if (!known(logMar)) return null;
  const r = cfg.measures.reading;
  return clamp(r.atLogMarZero - r.perLogMar * logMar, 0, r.max);
}

// Which band a score falls in: { index, from, upTo, label }.
export function readingBand(cfg, score) {
  if (!known(score)) return null;
  const bands = cfg.measures.reading.bands;
  const whole = Math.round(score);
  let from = 0;
  for (let i = 0; i < bands.length; i++) {
    if (whole <= bands[i].upTo || i === bands.length - 1) return { index: i, from, upTo: bands[i].upTo, label: bands[i].label };
    from = bands[i].upTo + 1;
  }
  return null;
}

// The age at which the average eye reads this size: { age, atFloor, atCeiling }.
// atFloor: the anchor age or younger. atCeiling: the oldest age the figure goes to.
export function visionAge(cfg, logMar) {
  if (!known(logMar)) return null;
  const v = cfg.measures.visionAge;
  const raw = v.anchorAge + (logMar - v.anchorLogMar) / v.perYearLogMar;
  const age = Math.round(clamp(raw, v.anchorAge, v.maxAge));
  return { age, atFloor: raw <= v.anchorAge, atCeiling: raw >= v.maxAge };
}

// --- processing speed, from the training sessions ----------------------------------------

// Sessions that count toward the program: its own and the short ones after it.
export function scoredSessions(sessions) {
  return [...programHistory(sessions), ...maintenanceHistory(sessions)].sort(byStart);
}

// log10 of the speed of one session: minus (log contrast level + log flash length in
// seconds). Null when the session has no contrast level or no flash length on record.
export function sessionLogSpeed(record) {
  const measure = record.program && known(record.program.measure) ? record.program.measure : sessionMeasure(record);
  const plan = (record.program && record.program.plan) || record.plan || {};
  if (!known(measure) || !known(plan.targetMs) || plan.targetMs <= 0) return null;
  return -(measure + Math.log10(plan.targetMs / 1000));
}

// { ready, sessions, first: 100, latest, series: [index per session] }
export function processingSpeed(cfg, sessions) {
  const n = cfg.measures.speed.sessions;
  const logs = scoredSessions(sessions).map(sessionLogSpeed).filter(known);
  if (logs.length < n) return { ready: false, sessions: logs.length, needed: n, first: null, latest: null, series: [] };
  const base = mean(logs.slice(0, n));
  const index = (log) => 100 * 10 ** (log - base);
  return {
    ready: true,
    sessions: logs.length,
    needed: n,
    first: 100,
    latest: index(mean(logs.slice(-n))),
    series: logs.map(index),
  };
}

// --- the overview -------------------------------------------------------------------------

// How far the latest value is from the first, in percent of the first. Positive means
// the figure went up. Null when there is nothing to compare.
export function percentChange(first, latest) {
  if (!known(first) || !known(latest) || first === 0) return null;
  return ((latest - first) / Math.abs(first)) * 100;
}

const firstAndLast = (list) => {
  const have = list.filter(known);
  return have.length ? { first: have[0], latest: have[have.length - 1], count: have.length } : { first: null, latest: null, count: 0 };
};

// One row per measure, in the original's order.
//   evaluations: the series from evaluationSeries (oldest first)
//   lowerIsBetter tells the screen which way to color a change
export function overview(cfg, { evaluations, sessions }) {
  const speed = processingSpeed(cfg, sessions);
  const size = firstAndLast(evaluations.map((e) => e.logMar));
  const cs = firstAndLast(evaluations.map((e) => e.logCS));
  const rt = firstAndLast(evaluations.map((e) => e.reactionMs));
  const row = (id, pair, lowerIsBetter, extra = {}) => ({
    id, lowerIsBetter, first: pair.first, latest: pair.latest, count: pair.count,
    change: pair.count > 1 ? percentChange(pair.first, pair.latest) : null, ...extra,
  });
  const mapped = (pair, f) => ({ first: f(pair.first), latest: f(pair.latest), count: pair.count });
  return [
    {
      id: 'speed', lowerIsBetter: false, first: speed.first, latest: speed.latest, count: speed.sessions,
      change: speed.ready && speed.sessions > cfg.measures.speed.sessions ? percentChange(speed.first, speed.latest) : null,
      ready: speed.ready, needed: speed.needed,
    },
    row('comfortable', mapped(size, (v) => comfortablePoints(cfg, v)), true),
    row('smallest', mapped(size, (v) => smallestPoints(cfg, v)), true),
    row('contrast', mapped(cs, (v) => contrastIndex(cfg, v)), false),
    row('reaction', rt, true),
  ];
}
