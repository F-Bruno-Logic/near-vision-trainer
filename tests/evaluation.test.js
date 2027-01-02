import test from 'node:test';
import assert from 'node:assert/strict';
import * as e from '../js/logic/evaluation.js';
import { createStaircase, currentValue, recordResponse, staircaseResult } from '../js/logic/staircase.js';
import { mulberry32 } from '../js/logic/dither.js';
import { pxPerDeg, pxPerMmFromPpi } from '../js/logic/units.js';
import { CONFIG } from '../js/config.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const IPAD = pxPerDeg(pxPerMmFromPpi(264), 400);

test('size test on the iPad: starts at 0.8, runs from 1.0 down to the one-pixel floor', () => {
  const o = e.sizeStaircaseOptions(CONFIG, IPAD);
  const s = createStaircase(o);
  near(currentValue(s), 0.8);
  near(o.maxIndex * o.unit, 1.0);
  near(o.minIndex * o.unit, -0.05);
  assert.equal(o.bigSteps, 2);
  assert.equal(o.smallSteps, 1);
  assert.equal(o.downAfterCorrect, 3);
  assert.equal(o.stopAfterReversals, 8);
});

test('size test on a coarse screen: the floor rises and the start stays in range', () => {
  const coarse = pxPerDeg(pxPerMmFromPpi(96), 400);
  const o = e.sizeStaircaseOptions(CONFIG, coarse);
  assert.ok(o.minIndex * o.unit > 0.3);
  assert.ok(o.startIndex >= o.minIndex && o.startIndex <= o.maxIndex);
});

test('contrast test: starts at 50%, cannot go above 100% or below the floor', () => {
  const o = e.contrastStaircaseOptions(CONFIG);
  const s = createStaircase(o);
  near(e.contrastFromLog(currentValue(s)), 0.5, 0.002);
  assert.equal(o.maxIndex, 0);
  const floor = e.contrastFromLog(o.minIndex * o.unit);
  assert.ok(floor >= CONFIG.evaluation.contrast.minContrast - 1e-9, `floor ${floor}`);
  assert.ok(floor < CONFIG.evaluation.contrast.minContrast * 1.26);
  assert.equal(o.bigSteps, 2);
  // Going easier from the start never exceeds a black letter.
  while (!s.done) recordResponse(s, false);
  assert.ok(e.contrastFromLog(currentValue(s)) <= 1 + 1e-9);
});

test('demo run is short', () => {
  const o = e.sizeStaircaseOptions(CONFIG, IPAD, { demo: true });
  assert.equal(o.stopAfterReversals, 3);
  assert.ok(o.maxTrials <= 14);
  const s = createStaircase(o);
  const rand = mulberry32(9);
  while (!s.done) recordResponse(s, rand() < 0.5);
  assert.ok(s.trials.length <= 14);
  assert.ok('value' in staircaseResult(s));
});

test('log contrast sensitivity', () => {
  near(e.logContrastSensitivity(0.01), 2);
  near(e.logContrastSensitivity(0.1), 1);
  near(e.logContrastSensitivity(e.contrastFromLog(-1.6)), 1.6);
});

test('reaction letter: twice the smallest readable size at baseline, then fixed', () => {
  near(e.reactionLetterLogMar(CONFIG, IPAD, { acuityLogMar: 0.35 }), 0.65);
  near(e.reactionLetterLogMar(CONFIG, IPAD, { acuityLogMar: 0.3167 }), 0.6, 1e-9);
  // Never beyond the largest size on offer.
  near(e.reactionLetterLogMar(CONFIG, IPAD, { acuityLogMar: 0.9 }), 1.0);
  // No size result: fall back.
  near(e.reactionLetterLogMar(CONFIG, IPAD, {}), CONFIG.evaluation.reaction.fallbackLogMar);
  // A baseline wins over today's result.
  near(e.reactionLetterLogMar(CONFIG, IPAD, { acuityLogMar: 0.1, baselineLogMar: 0.65 }), 0.65);
});

test('directions: all four come up, never three the same in a row', () => {
  const dirs = CONFIG.optotype.directions;
  const rand = mulberry32(4);
  const seq = [];
  for (let i = 0; i < 2000; i++) seq.push(e.pickDirection(dirs, seq, rand));
  for (const d of dirs) assert.ok(seq.filter((x) => x === d).length > 300, d);
  for (let i = 2; i < seq.length; i++) {
    assert.ok(!(seq[i] === seq[i - 1] && seq[i] === seq[i - 2]), `three in a row at ${i}`);
  }
});

test('foreperiod stays inside its range, in whole frames', () => {
  const rand = mulberry32(8);
  for (let i = 0; i < 500; i++) {
    const f = e.foreperiodFrames([600, 1400], 60, rand);
    assert.ok(Number.isInteger(f) && f >= 36 && f <= 84, String(f));
  }
});

test('median', () => {
  assert.equal(e.median([]), null);
  assert.equal(e.median([5]), 5);
  assert.equal(e.median([3, 1, 2]), 2);
  assert.equal(e.median([4, 1, 3, 2]), 2.5);
});

test('reaction summary: median of right answers inside the valid window', () => {
  const t = (rtMs, correct = true, timedOut = false) => ({ rtMs, correct, timedOut });
  const trials = [
    t(500), t(520), t(480), t(610), t(450), t(700), t(530), t(560),
    t(90),             // anticipation: ignored
    t(400, false),     // wrong: ignored for time, counted for accuracy
    t(null, false, true), // no answer
    t(5000),           // too slow: ignored
  ];
  const s = e.summarizeReaction(trials, CONFIG);
  assert.equal(s.validTrials, 8);
  assert.equal(s.totalTrials, 12);
  assert.equal(s.medianMs, 525);
  near(s.accuracy, 10 / 12);
  assert.equal(s.fastestMs, 450);
  assert.equal(s.slowestMs, 700);
});

test('reaction summary: too few valid answers gives no result', () => {
  const trials = Array.from({ length: 24 }, (_, i) => ({ rtMs: 500, correct: i < 5, timedOut: false }));
  assert.equal(e.summarizeReaction(trials, CONFIG).medianMs, null);
});

test('baseline is the earliest evaluation', () => {
  const list = [{ startedAt: '2027-02-01T10:00:00Z', id: 2 }, { startedAt: '2027-01-05T10:00:00Z', id: 1 }];
  assert.equal(e.findBaseline(list).id, 1);
  assert.equal(e.findBaseline([]), null);
});

test('change from baseline: smaller size, shorter time and higher sensitivity are better', () => {
  const base = { acuity: { logMar: 0.4 }, reaction: { medianMs: 700 }, contrast: { logCS: 1.5 } };
  const now = { acuity: { logMar: 0.3 }, reaction: { medianMs: 640 }, contrast: { logCS: 1.7 } };
  const c = e.compareToBaseline(now, base);
  near(c.acuityLogMar, -0.1);
  assert.equal(c.acuityBetter, true);
  assert.equal(c.reactionMs, -60);
  assert.equal(c.reactionBetter, true);
  near(c.contrastLogCS, 0.2);
  assert.equal(c.contrastBetter, true);
  const worse = e.compareToBaseline(base, now);
  assert.equal(worse.acuityBetter, false);
  assert.equal(worse.contrastBetter, false);
  const same = e.compareToBaseline(base, base);
  assert.equal(same.acuityBetter, null);
  const missing = e.compareToBaseline({ acuity: { logMar: null }, reaction: { medianMs: null }, contrast: { logCS: null } }, base);
  assert.equal(missing.acuityLogMar, null);
  assert.equal(missing.reactionBetter, null);
});

test('reaction summary: a short run needs half its answers to count', () => {
  const trials = Array.from({ length: 6 }, (_, i) => ({ rtMs: 400 + i * 10, correct: i < 5, timedOut: false }));
  assert.equal(e.summarizeReaction(trials, CONFIG).medianMs, 420);
});
