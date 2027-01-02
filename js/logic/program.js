// The program around the sessions: which session comes next and what it holds, the
// one-a-day rule, the pace setting, the score, and when the program ends. No DOM access.
//
// Nothing here keeps state of its own. Everything is worked out from the saved
// sessions, so deleting or restoring a session can never leave the program confused.
// A program session is a saved session with mode 'program' and a `program` part:
//   { number, levelId, response, plan, paceId, change, measure, score, stars }
// All the numbers are in cfg.program (see config.js for what is published and what is
// an assumption).

import { exerciseFor, responsesFor, allowedMaskDelays, planChoices } from './session.js';

export const PLAN_KEYS = ['sfCpd', 'oriDeg', 'targetMs', 'maskDelayMs', 'flankerDistanceWavelengths', 'crowdCount'];

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const pad = (n) => String(n).padStart(2, '0');

// --- days ------------------------------------------------------------------------------

// The calendar day of a moment, on this device's clock: 'YYYY-MM-DD'.
export function localDay(when) {
  const d = when instanceof Date ? when : new Date(when);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Whole days from one calendar day to a later one.
export function daysBetween(dayA, dayB) {
  const at = (day) => {
    const [y, m, d] = day.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((at(dayB) - at(dayA)) / 86400000);
}

export function addDays(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

// --- history ---------------------------------------------------------------------------

const byStart = (a, b) => a.startedAt.localeCompare(b.startedAt);

// The finished sessions of the program, oldest first.
export function programHistory(sessions) {
  return sessions.filter((s) => s.complete && s.mode === 'program' && s.program).sort(byStart);
}

// The finished short sessions done after the program.
export function maintenanceHistory(sessions) {
  return sessions.filter((s) => s.complete && s.mode === 'maintenance' && s.program).sort(byStart);
}

// --- what session number n holds ---------------------------------------------------------

// The level of session number n (1, 2, 3 ...).
export function levelAt(cfg, n) {
  const levels = cfg.program.levels;
  let first = 1;
  for (let i = 0; i < levels.length; i++) {
    const size = levels[i].sessions;
    if (size === null || size === undefined || n < first + size || i === levels.length - 1) {
      return { level: levels[i], index: i, count: levels.length, sessionInLevel: n - first + 1, sessionsInLevel: size ?? null };
    }
    first += size;
  }
  throw new RangeError('the program has no levels');
}

// How session number n is answered: 'interval' (first or second) or 'yesno'.
export function responseAt(cfg, n) {
  const list = cfg.program.responses;
  return list[(n - 1) % list.length];
}

// The stripe direction of session number n.
export function orientationAt(cfg, n) {
  const p = cfg.program;
  return p.orientationOrder[Math.floor((n - 1) / p.orientationEverySessions) % p.orientationOrder.length];
}

// The level of a finished session as one figure: the mean of the log contrast levels
// of its rounds (so the geometric mean of the contrasts). A round whose easiest level
// was still too hard counts as 100%. Rounds measured in another unit are left out.
export function sessionMeasure(record) {
  const values = [];
  for (const b of record.blocks || []) {
    const r = b.result;
    if (!r || r.unit !== 'logContrast') continue;
    if (r.atCeiling) values.push(0);
    else if (r.value !== null && r.value !== undefined) values.push(r.value);
    else if (r.lastValue !== null && r.lastValue !== undefined) values.push(r.lastValue);
  }
  return values.length ? Number(mean(values).toFixed(4)) : null;
}

const planOf = (cfg, record) => {
  const out = {};
  for (const key of PLAN_KEYS) out[key] = record.program.plan[key] ?? cfg.program.start[key];
  return out;
};

// One step on one of the level's ladders, or null when none can move.
function ladderStep(cfg, level, plan, history, direction) {
  const ladders = level.ladders;
  const inLevel = history.filter((s) => s.program.levelId === level.id && s.program.change && s.program.change.why === 'advance').length;
  for (let i = 0; i < ladders.length; i++) {
    // Harder: the ladders take turns. Easier: the turns run the other way.
    const k = direction > 0 ? (inLevel + i) % ladders.length : (((inLevel - 1 - i) % ladders.length) + ladders.length) % ladders.length;
    const { key, steps } = ladders[k];
    const at = steps.indexOf(plan[key]);
    if (at === -1) continue;
    const to = steps[at + direction];
    if (to === undefined) continue;
    const next = { ...plan, [key]: to };
    if (!allowedMaskDelays(cfg, next.targetMs).includes(next.maskDelayMs)) continue;
    return { key, from: plan[key], to, why: direction > 0 ? 'advance' : 'ease' };
  }
  return null;
}

// The settings of the next session, and the one change made to get them (or null).
//   history: the finished program sessions, oldest first
// PUBLISHED: the stripe direction changes every 2 sessions, and only one setting
// changes at a time. So a session whose direction changes keeps everything else, and
// in the sessions between one setting of the level may move: a step harder when the
// last session's level met the criterion, a step back when it was far off.
// The level the next step is decided on: the sessions done at the present settings, at
// most the last two, so that both ways of answering count. (The stripe direction may
// differ between them; it is not a step of difficulty.)
export function recentMeasure(cfg, history) {
  if (!history.length) return null;
  const plan = planOf(cfg, history[history.length - 1]);
  const same = (s) => PLAN_KEYS.every((key) => key === 'oriDeg' || planOf(cfg, s)[key] === plan[key]);
  const used = history.slice(-2).filter(same).map(sessionMeasure).filter((m) => m !== null);
  return used.length ? mean(used) : null;
}

export function nextPlan(cfg, history) {
  const n = history.length + 1;
  const ori = orientationAt(cfg, n);
  if (!history.length) return { plan: { ...cfg.program.start, oriDeg: ori }, change: null };
  const prev = history[history.length - 1];
  const plan = planOf(cfg, prev);
  if (plan.oriDeg !== ori) {
    return { plan: { ...plan, oriDeg: ori }, change: { key: 'oriDeg', from: plan.oriDeg, to: ori, why: 'direction' } };
  }
  const { level } = levelAt(cfg, n);
  const measure = recentMeasure(cfg, history);
  let change = null;
  if (measure !== null && measure <= Math.log10(cfg.program.advanceAtContrast) + 1e-9) {
    change = ladderStep(cfg, level, plan, history, 1);
  } else if (measure !== null && measure >= Math.log10(cfg.program.easeAtContrast) - 1e-9) {
    change = ladderStep(cfg, level, plan, history, -1);
  }
  return { plan: change ? { ...plan, [change.key]: change.to } : plan, change };
}

// Every setting of a plan is one the app can show.
export function planIsValid(cfg, plan) {
  const choices = planChoices(cfg);
  return PLAN_KEYS.every((key) => choices[key].includes(plan[key]))
    && allowedMaskDelays(cfg, plan.targetMs).includes(plan.maskDelayMs);
}

// The rounds of a session: the level's kinds of exercise, answered the session's way.
// A kind that cannot be answered that way is replaced by the patch alone.
export function roundsFor(cfg, level, response, { rounds = cfg.program.rounds, trials = cfg.program.trialsPerSession } = {}) {
  const types = level.rounds.slice(0, rounds);
  const base = Math.floor(trials / types.length);
  const extra = trials - base * types.length;
  return types.map((type, i) => {
    const use = responsesFor(cfg, type).includes(response) ? type : 'alone';
    return exerciseFor(cfg, use, response, base + (i < extra ? 1 : 0));
  });
}

// --- pace --------------------------------------------------------------------------------

export function paceStep(cfg, id) {
  const steps = cfg.program.pace.steps;
  return steps.find((s) => s.id === id) || steps.find((s) => s.id === cfg.program.pace.start);
}

// The pace of the last session, or the starting pace.
export function lastPaceId(cfg, history) {
  const last = history[history.length - 1];
  return paceStep(cfg, last ? last.program.paceId : null).id;
}

// The steps on offer for the next session: the last one and its two neighbours.
// ORIGINAL: only one step of change between sessions.
export function paceChoices(cfg, history) {
  const steps = cfg.program.pace.steps;
  const at = steps.findIndex((s) => s.id === lastPaceId(cfg, history));
  return steps.filter((_, i) => Math.abs(i - at) <= 1);
}

// --- one session a day ---------------------------------------------------------------------

// Whether a program session may start now. `all` is every saved session.
export function canStartToday(all, now, { testing = false } = {}) {
  if (testing) return { allowed: true, reason: 'testing' };
  const today = localDay(now);
  const done = all.some((s) => s.complete && (s.mode === 'program' || s.mode === 'maintenance') && localDay(s.startedAt) === today);
  return done ? { allowed: false, reason: 'done-today' } : { allowed: true, reason: null };
}

// --- score ---------------------------------------------------------------------------------

// Points for one right answer at this contrast (a fraction): more when it is fainter.
export function trialPoints(cfg, contrast) {
  const s = cfg.program.score;
  if (!Number.isFinite(contrast) || contrast <= 0) return s.basePoints;
  const steps = Math.max(0, Math.round(-Math.log10(contrast) / 0.1));
  return s.basePoints + s.pointsPerStep * steps;
}

// The points and stars of one finished round.
// Stars come from how far the level moved during the round (ORIGINAL).
export function roundScore(cfg, block) {
  const s = cfg.program.score;
  const log = block.log || [];
  const points = log.reduce((sum, t) => sum + (t.correct ? trialPoints(cfg, t.contrast) : 0), 0);
  const r = block.result || {};
  const end = r.atCeiling ? null : (r.value ?? r.lastValue ?? null);
  const start = log.length && Number.isFinite(log[0].contrast) ? Math.log10(log[0].contrast) : null;
  const moved = start !== null && end !== null ? start - end : 0;
  const stars = moved >= s.starsThreeLog - 1e-9 ? 3 : moved >= s.starsTwoLog - 1e-9 ? 2 : 1;
  return { points, stars, movedLog: Number(moved.toFixed(3)) };
}

// Whether the next session earns the bonus for training on schedule.
export function bonusDue(cfg, history, now) {
  if (!history.length) return false;
  const last = history[history.length - 1];
  return daysBetween(localDay(last.startedAt), localDay(now)) <= cfg.program.score.bonusWithinDays;
}

export function sessionScore(cfg, blocks, { bonus = false } = {}) {
  const rounds = blocks.map((b) => roundScore(cfg, b));
  const points = rounds.reduce((sum, r) => sum + r.points, 0);
  const bonusPoints = bonus ? Math.round(points * cfg.program.score.bonusShare) : 0;
  return { points, bonus: bonusPoints, total: points + bonusPoints, stars: rounds.map((r) => r.stars) };
}

export function targetScore(cfg) {
  return cfg.program.minSessions * cfg.program.score.targetPerSession;
}

export function totalScore(history) {
  return history.reduce((sum, s) => sum + ((s.program.score && s.program.score.total) || 0), 0);
}

// --- the end of the program ------------------------------------------------------------------

// PUBLISHED: the program ends, after at least 25 sessions, when results level off.
export function plateauReached(cfg, history) {
  const p = cfg.program;
  const n = p.plateau.sessions;
  if (history.length < Math.max(p.minSessions, n)) return false;
  const last = history.slice(-n);
  if (last.some((s) => s.program.change && s.program.change.why === 'advance')) return false;
  const measures = last.map(sessionMeasure);
  if (measures.some((m) => m === null)) return false;
  const half = Math.floor(n / 2);
  const gain = mean(measures.slice(0, half)) - mean(measures.slice(-half));
  return gain < p.plateau.minGainLog;
}

// Whether an evaluation should be suggested.
//   { kind: 'baseline' }  none saved yet
//   { kind: 'due' }       enough sessions since the last one
//   { kind: null }
export function evaluationDue(cfg, history, evaluations) {
  if (!evaluations.length) return { kind: 'baseline', sessionsSince: history.length };
  const latest = [...evaluations].sort(byStart)[evaluations.length - 1];
  const since = history.filter((s) => s.startedAt > latest.startedAt).length;
  return { kind: since >= cfg.program.evaluationEverySessions ? 'due' : null, sessionsSince: since };
}

// Where the program stands.
//   sessions     every saved session
//   evaluations  the saved vision evaluations
//   finished     set when the user chose to end the program at a plateau: { at, why }
export function programStatus(cfg, { sessions, evaluations = [], now = new Date(), finished = null, testing = false }) {
  const p = cfg.program;
  const history = programHistory(sessions);
  const upkeep = maintenanceHistory(sessions);
  const done = history.length;
  const score = totalScore(history);
  const target = targetScore(cfg);
  let completeWhy = null;
  if (finished) completeWhy = finished.why || 'chosen';
  else if (done >= p.maxSessions) completeWhy = 'most-sessions';
  else if (done >= p.minSessions && score >= target) completeWhy = 'target';
  const complete = completeWhy !== null;

  const today = localDay(now);
  const weekAgo = addDays(today, -6);
  const recent = [...history, ...upkeep].filter((s) => localDay(s.startedAt) >= weekAgo).length;
  const lastOfAll = [...history, ...upkeep].sort(byStart).pop() || null;
  const lastDay = lastOfAll ? localDay(lastOfAll.startedAt) : null;

  const out = {
    state: complete ? 'complete' : done ? 'running' : 'not-started',
    completeWhy,
    sessionsDone: done,
    minSessions: p.minSessions,
    maxSessions: p.maxSessions,
    score,
    target,
    plateau: !complete && plateauReached(cfg, history),
    canStart: canStartToday(sessions, now, { testing }),
    lastDay,
    daysSinceLast: lastDay ? daysBetween(lastDay, today) : null,
    sessionsLast7Days: recent,
    evaluation: evaluationDue(cfg, history, evaluations),
    maintenance: null,
  };
  if (!complete) {
    const at = levelAt(cfg, done + 1);
    out.next = { number: done + 1, levelId: at.level.id, levelName: at.level.name, levelIndex: at.index, levelCount: at.count, sessionInLevel: at.sessionInLevel, sessionsInLevel: at.sessionsInLevel };
  } else {
    const since = lastDay ? daysBetween(lastDay, today) : Infinity;
    const wait = p.maintenance.minDaysBetween;
    out.maintenance = {
      done: upkeep.length,
      due: testing || since >= wait,
      fromDay: lastDay ? addDays(lastDay, wait) : today,
    };
  }
  return out;
}

// The next session of the program, ready to run.
//   paceId: the pace chosen for it (one of paceChoices)
export function nextSession(cfg, { sessions, paceId = null }) {
  const history = programHistory(sessions);
  const number = history.length + 1;
  const at = levelAt(cfg, number);
  const response = responseAt(cfg, number);
  const { plan, change } = nextPlan(cfg, history);
  if (!planIsValid(cfg, plan)) throw new RangeError(`the program reached settings that cannot be shown: ${JSON.stringify(plan)}`);
  const allowed = paceChoices(cfg, history).map((s) => s.id);
  const pace = paceStep(cfg, allowed.includes(paceId) ? paceId : lastPaceId(cfg, history));
  return {
    mode: 'program',
    number,
    levelId: at.level.id,
    levelName: at.level.name,
    response,
    plan: { ...plan, fixationMs: pace.fixationMs },
    change,
    paceId: pace.id,
    exercises: roundsFor(cfg, at.level, response),
  };
}

// A short session for after the program: the last level's first rounds at the last
// session's settings, with the stripe direction moving on each time.
export function maintenanceSession(cfg, { sessions, paceId = null }) {
  const p = cfg.program;
  const history = programHistory(sessions);
  const upkeep = maintenanceHistory(sessions);
  const level = p.levels[p.levels.length - 1];
  const number = upkeep.length + 1;
  const last = [...history, ...upkeep].sort(byStart).pop();
  const base = last ? planOf(cfg, last) : { ...p.start };
  const lastOri = p.orientationOrder.indexOf(base.oriDeg);
  const plan = { ...base, oriDeg: last ? p.orientationOrder[(lastOri + 1) % p.orientationOrder.length] : base.oriDeg };
  const response = p.responses[(number - 1) % p.responses.length];
  const pace = paceStep(cfg, paceId || (last ? last.program.paceId : null));
  return {
    mode: 'maintenance',
    number,
    levelId: level.id,
    levelName: level.name,
    response,
    plan: { ...plan, fixationMs: pace.fixationMs },
    change: null,
    paceId: pace.id,
    exercises: roundsFor(cfg, level, response, { rounds: p.maintenance.rounds, trials: p.maintenance.trials }),
  };
}

// What is kept with a finished session of the program.
export function programRecord(cfg, def, blocks, { bonus }) {
  const score = sessionScore(cfg, blocks, { bonus });
  const plan = {};
  for (const key of PLAN_KEYS) plan[key] = def.plan[key];
  return {
    number: def.number,
    levelId: def.levelId,
    response: def.response,
    plan,
    paceId: def.paceId,
    change: def.change,
    measure: sessionMeasure({ blocks }),
    score: { points: score.points, bonus: score.bonus, total: score.total },
    stars: score.stars,
  };
}

// --- words -----------------------------------------------------------------------------------

const SETTING_WORDS = {
  sfCpd: (v) => `stripes of ${v} cycles per degree`,
  oriDeg: (v) => ({ 0: 'upright stripes', 45: 'stripes tilted 45°', 90: 'level stripes', 135: 'stripes tilted 135°' }[v] || `stripes at ${v}°`),
  targetMs: (v) => `a flash of ${v} ms`,
  maskDelayMs: (v) => `what follows the patch ${v} ms after it starts`,
  flankerDistanceWavelengths: (v) => `neighbours ${v} stripe-widths away`,
  crowdCount: (v) => `a crowd of ${v}`,
};

// One plain sentence about the change made for a session, or null.
export function describeChange(change) {
  if (!change) return null;
  const words = SETTING_WORDS[change.key] ? SETTING_WORDS[change.key](change.to) : `${change.key} ${change.to}`;
  if (change.why === 'direction') return `New this session: ${words}.`;
  if (change.why === 'advance') return `One step harder this session: ${words}.`;
  return `One step easier this session: ${words}.`;
}
