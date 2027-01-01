import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createStaircase, currentValue, recordResponse, staircaseResult, convergencePoint,
} from '../js/logic/staircase.js';
import { mulberry32 } from '../js/logic/dither.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

function feed(s, answers) {
  for (const a of answers) recordResponse(s, a === 1);
  return s;
}

// Cumulative normal, good to about 1e-7.
function phi(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989422804 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

test('3-down 1-up settles at 79.4% correct', () => {
  near(convergencePoint(3), 0.7937, 0.0001);
});

test('quick descent: one step harder per right answer until the first mistake', () => {
  const s = createStaircase({ unit: 0.05, startIndex: 16, minIndex: -1, maxIndex: 20 });
  feed(s, [1, 1, 1]);
  near(currentValue(s), 0.8 - 3 * 0.1);
  assert.equal(s.phase, 'descent');
  feed(s, [0]);
  assert.equal(s.phase, 'main');
  near(currentValue(s), 0.6);
  assert.equal(s.reversals.length, 1);
  near(s.reversals[0].value, 0.5);
});

test('main phase: three right in a row to go harder, one wrong to go easier', () => {
  const s = createStaircase({ unit: 0.05, startIndex: 10, quickDescent: false, bigStepUntilReversals: 0 });
  feed(s, [1, 1]);
  assert.equal(s.index, 10);
  feed(s, [1]);
  assert.equal(s.index, 9);
  feed(s, [1, 1, 0]);
  assert.equal(s.index, 10, 'a mistake resets the run and moves easier');
  feed(s, [1, 1, 1]);
  assert.equal(s.index, 9);
});

test('reversals are recorded at the level where the direction changed', () => {
  const s = createStaircase({ unit: 0.05, startIndex: 10, quickDescent: false, bigStepUntilReversals: 0 });
  feed(s, [1, 1, 1]); // down to 9
  feed(s, [0]);       // reversal at 9, up to 10
  feed(s, [1, 1, 1]); // reversal at 10, down to 9
  assert.deepEqual(s.reversals.map((r) => r.index), [9, 10]);
});

test('steps are large before the first reversals and small after', () => {
  const s = createStaircase({
    unit: 0.05, startIndex: 20, quickDescent: false, bigSteps: 2, smallSteps: 1, bigStepUntilReversals: 2,
  });
  feed(s, [1, 1, 1]);
  assert.equal(s.index, 18);
  feed(s, [0]); // reversal 1, still a big step
  assert.equal(s.index, 20);
  feed(s, [1, 1, 1]); // reversal 2 happens on this move, so the step is already small
  assert.equal(s.index, 19);
  feed(s, [0]);
  assert.equal(s.index, 20);
});

test('stops after the set number of reversals and averages the last ones', () => {
  const s = createStaircase({
    unit: 0.05, startIndex: 10, quickDescent: false, bigStepUntilReversals: 0,
    stopAfterReversals: 4, thresholdFromLastReversals: 2,
  });
  // Alternate: down, up, down, up, down -> reversals at 9, 10, 9, 10.
  feed(s, [1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1]);
  assert.equal(s.done, true);
  assert.equal(s.stopReason, 'reversals');
  const r = staircaseResult(s);
  near(r.value, (0.45 + 0.5) / 2);
  assert.equal(r.reversalsUsed, 2);
  assert.equal(r.lowConfidence, false);
  assert.throws(() => recordResponse(s, true));
});

test('never leaves the allowed range', () => {
  const s = createStaircase({ unit: 0.05, startIndex: 2, minIndex: -1, maxIndex: 3, maxTrials: 200 });
  const rand = mulberry32(5);
  while (!s.done) {
    recordResponse(s, rand() < 0.6);
    assert.ok(s.index >= -1 && s.index <= 3);
  }
});

test('floor: still right at the hardest level is reported as at the floor', () => {
  const s = createStaircase({ unit: 0.05, startIndex: 4, minIndex: -1, maxIndex: 20 });
  while (!s.done) recordResponse(s, true);
  assert.equal(s.stopReason, 'floor');
  const r = staircaseResult(s);
  assert.equal(r.atFloor, true);
  near(r.value, -0.05);
  // The quick descent alone must not end the test: the floor has to be confirmed.
  assert.ok(s.trials.length >= 3 + 6, `only ${s.trials.length} trials`);
});

test('ceiling: wrong at the easiest level is reported, with no value', () => {
  const s = createStaircase({ unit: 0.05, startIndex: 16, minIndex: -1, maxIndex: 20 });
  while (!s.done) recordResponse(s, false);
  assert.equal(s.stopReason, 'ceiling');
  const r = staircaseResult(s);
  assert.equal(r.atCeiling, true);
  assert.equal(r.value, null);
});

test('trial limit: gives a low-confidence estimate rather than nothing', () => {
  const s = createStaircase({ unit: 0.05, startIndex: 10, quickDescent: false, maxTrials: 5 });
  feed(s, [1, 1, 0, 1, 1]);
  assert.equal(s.stopReason, 'max-trials');
  const r = staircaseResult(s);
  assert.equal(r.lowConfidence, true);
  assert.ok(r.value !== null);
});

test('a start outside the range is pulled inside', () => {
  const s = createStaircase({ unit: 0.05, startIndex: 30, minIndex: 0, maxIndex: 20 });
  assert.equal(s.index, 20);
});

test('simulated observer: the estimate lands near the 79% point', () => {
  // Four-way choice: 25% by guessing. True threshold mu, slope sigma, in logMAR.
  const mu = 0.3;
  const sigma = 0.08;
  const pCorrect = (x) => 0.25 + 0.75 * phi((x - mu) / sigma);
  // 0.25 + 0.75 * phi(z) = 0.794  ->  z is about 0.60
  const expected = mu + 0.6 * sigma;
  const rand = mulberry32(2027);
  let sum = 0;
  let trials = 0;
  const runs = 400;
  for (let n = 0; n < runs; n++) {
    const s = createStaircase({ unit: 0.05, startIndex: 16, minIndex: -1, maxIndex: 20 });
    while (!s.done) recordResponse(s, rand() < pCorrect(currentValue(s)));
    const r = staircaseResult(s);
    assert.ok(r.value !== null);
    sum += r.value;
    trials += r.trials;
  }
  near(sum / runs, expected, 0.04);
  const meanTrials = trials / runs;
  assert.ok(meanTrials > 20 && meanTrials < 55, `mean trials ${meanTrials}`);
});
