import test from 'node:test';
import assert from 'node:assert/strict';
import * as s from '../js/logic/session.js';
import { createStaircase, currentValue } from '../js/logic/staircase.js';
import { mulberry32 } from '../js/logic/dither.js';
import { pxPerDeg, pxPerMmFromPpi } from '../js/logic/units.js';
import { CONFIG } from '../js/config.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const IPAD = pxPerDeg(pxPerMmFromPpi(264), 400);
const byId = (id) => s.sessionExercises(CONFIG).find((e) => e.id === id);
const PLAN = s.defaultPlan(CONFIG);

function phi(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989422804 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

test('a session is about 210 trials and covers every exercise in the brief', () => {
  const list = s.sessionExercises(CONFIG);
  assert.equal(s.totalTrials(list), 210);
  assert.equal(new Set(list.map((e) => e.id)).size, list.length, 'ids are unique');
  const has = (f) => assert.ok(list.some(f));
  has((e) => e.kind === 'letter' && e.adapts === 'size' && !e.crowded);
  has((e) => e.kind === 'letter' && e.adapts === 'size' && e.crowded);
  has((e) => e.kind === 'letter' && e.adapts === 'contrast');
  has((e) => e.kind === 'gabor' && e.response === 'yesno' && e.arrangement === 'alone');
  has((e) => e.kind === 'gabor' && e.response === 'interval' && e.arrangement === 'alone' && !e.mask);
  has((e) => e.kind === 'gabor' && e.arrangement === 'flanked' && !e.mask);
  has((e) => e.kind === 'gabor' && e.arrangement === 'crowded');
  has((e) => e.kind === 'gabor' && e.arrangement === 'alone' && e.mask);
  has((e) => e.kind === 'gabor' && e.arrangement === 'flanked' && e.mask);
});

test('try-out is short', () => {
  const list = s.sessionExercises(CONFIG, { tryOut: true });
  assert.equal(s.totalTrials(list), 9 * CONFIG.training.tryOutTrials);
});

test('the default plan uses values that are on offer, and bad values are replaced', () => {
  const choices = s.planChoices(CONFIG);
  for (const [key, value] of Object.entries(PLAN)) {
    assert.ok(choices[key].includes(value), `${key}=${value}`);
  }
  assert.deepEqual(choices.crowdCount, [4, 5, 6, 7, 8, 9, 10, 11]);
  const cleaned = s.cleanPlan(CONFIG, { sfCpd: 6, oriDeg: 77, targetMs: 34 });
  assert.equal(cleaned.sfCpd, 6);
  assert.equal(cleaned.oriDeg, PLAN.oriDeg);
  assert.equal(cleaned.targetMs, 34);
  assert.deepEqual(s.cleanPlan(CONFIG, null), PLAN);
});

test('signature changes only with the settings an exercise uses', () => {
  const flanked = byId('gabor-flanked');
  const alone = byId('gabor-interval');
  const letter = byId('e-size');
  const wider = { ...PLAN, flankerDistanceWavelengths: 2 };
  assert.notEqual(s.paramSignature(flanked, PLAN), s.paramSignature(flanked, wider));
  assert.equal(s.paramSignature(alone, PLAN), s.paramSignature(alone, wider));
  assert.equal(s.paramSignature(letter, PLAN), s.paramSignature(letter, { ...PLAN, sfCpd: 8 }));
  assert.notEqual(s.paramSignature(letter, PLAN), s.paramSignature(letter, { ...PLAN, letterMs: 68 }));
  assert.notEqual(s.paramSignature(alone, PLAN), s.paramSignature(alone, { ...PLAN, sfCpd: 8 }));
  const masked = byId('gabor-masked');
  assert.notEqual(s.paramSignature(masked, PLAN), s.paramSignature(masked, { ...PLAN, gapMs: 68 }));
  assert.notEqual(s.paramSignature(alone, PLAN), s.paramSignature(byId('gabor-yesno'), PLAN));
});

test('Gabor contrast staircase: starts near 30%, floor 1%, ceiling 100%, never stops by itself', () => {
  const o = s.blockStaircaseOptions(CONFIG, byId('gabor-interval'), IPAD);
  const sc = createStaircase(o);
  near(10 ** currentValue(sc), 0.3, 0.02);
  near(10 ** (o.minIndex * o.unit), 0.01, 1e-9);
  near(10 ** (o.maxIndex * o.unit), 1, 1e-9);
  assert.equal(o.bigSteps, 2);
  const rand = mulberry32(3);
  for (let i = 0; i < 300; i++) s.applyAnswer(CONFIG, sc, byId('gabor-interval'), { interval: 1 }, rand() < 0.7 ? 'first' : 'second');
  assert.equal(sc.done, false);
  assert.ok(sc.index >= o.minIndex && sc.index <= o.maxIndex);
});

test('letter staircases: size on the screen grid, fading E down to 0.5%', () => {
  const size = s.blockStaircaseOptions(CONFIG, byId('e-size'), IPAD);
  near(size.startIndex * size.unit, 0.8);
  near(size.minIndex * size.unit, -0.05);
  near(size.maxIndex * size.unit, 1.0);
  const fade = s.blockStaircaseOptions(CONFIG, byId('e-contrast'), IPAD);
  near(10 ** (fade.startIndex * fade.unit), 0.5, 0.01);
  assert.ok(10 ** (fade.minIndex * fade.unit) >= 0.005 - 1e-9);
  assert.ok(10 ** (fade.minIndex * fade.unit) < 0.0064);
});

test('carry-over: the next session starts a little easier than the level reached', () => {
  const contrast = s.blockStaircaseOptions(CONFIG, byId('gabor-interval'), IPAD, { previous: -1.5 });
  near(contrast.startIndex * contrast.unit, -1.3);
  const size = s.blockStaircaseOptions(CONFIG, byId('e-size'), IPAD, { previous: 0.22 });
  near(size.startIndex * size.unit, 0.3, 0.026);
  // Never outside the range.
  const top = s.blockStaircaseOptions(CONFIG, byId('gabor-interval'), IPAD, { previous: -0.05 });
  assert.equal(top.startIndex, top.maxIndex);
  const low = s.blockStaircaseOptions(CONFIG, byId('e-size'), IPAD, { previous: -0.4 });
  assert.equal(low.startIndex, low.minIndex);
});

test('yes-or-no plan: one empty trial in five, target first, empties never together', () => {
  const ex = byId('gabor-yesno');
  for (let seed = 1; seed <= 200; seed++) {
    const plan = s.planTrials(CONFIG, ex, mulberry32(seed));
    assert.equal(plan.length, 25);
    assert.equal(plan.filter((t) => !t.present).length, 5);
    assert.equal(plan[0].present, true);
    for (let i = 1; i < plan.length; i++) assert.ok(plan[i].present || plan[i - 1].present, `seed ${seed}`);
  }
  const short = s.planTrials(CONFIG, { ...ex, trials: 5 }, mulberry32(1));
  assert.equal(short.filter((t) => !t.present).length, 1);
});

test('first-or-second plan: balanced, no long runs', () => {
  const ex = byId('gabor-interval');
  for (let seed = 1; seed <= 200; seed++) {
    const plan = s.planTrials(CONFIG, ex, mulberry32(seed));
    const firsts = plan.filter((t) => t.interval === 1).length;
    assert.ok(firsts === 12 || firsts === 13, `firsts ${firsts}`);
    let run = 1;
    for (let i = 1; i < plan.length; i++) {
      run = plan[i].interval === plan[i - 1].interval ? run + 1 : 1;
      assert.ok(run <= 3, `seed ${seed}`);
    }
  }
});

test('right answers', () => {
  assert.equal(s.answerFor(byId('gabor-yesno'), { present: true }), 'yes');
  assert.equal(s.answerFor(byId('gabor-yesno'), { present: false }), 'no');
  assert.equal(s.answerFor(byId('gabor-interval'), { interval: 2 }), 'second');
  assert.equal(s.answerFor(byId('e-size'), { direction: 'up' }), 'up');
});

test('timeline of a letter trial at 60 Hz', () => {
  const p = s.trialPhases(CONFIG, byId('e-size'), PLAN, 60, { direction: 'up' });
  assert.deepEqual(p.map((x) => [x.show, x.frames]), [['fixation', 24], ['blank', 9], ['letter', 15]]);
  assert.ok(p[2].accepts && p[2].rtOrigin);
  assert.ok(!p.some((x) => x.marks));
});

test('timeline of a yes-or-no Gabor trial: published 116 ms is 7 frames', () => {
  const p = s.trialPhases(CONFIG, byId('gabor-yesno'), PLAN, 60, { present: false });
  assert.deepEqual(p.map((x) => [x.show, x.frames]), [['fixation', 24], ['blank', 9], ['stimulus', 7]]);
  assert.equal(p[2].target, false);
  assert.ok(p[2].marks && p[2].click && p[2].accepts);
  assert.equal(s.trialPhases(CONFIG, byId('gabor-yesno'), PLAN, 60, { present: true })[2].target, true);
});

test('timeline of a first-or-second trial: target in one flash only, answer after the second starts', () => {
  const ex = byId('gabor-flanked');
  const p = s.trialPhases(CONFIG, ex, PLAN, 60, { interval: 2 });
  assert.deepEqual(p.map((x) => x.show), ['fixation', 'blank', 'stimulus', 'blank', 'stimulus']);
  assert.deepEqual(p.map((x) => x.frames), [24, 9, 7, 36, 7]);
  assert.deepEqual([p[2].target, p[4].target], [false, true]);
  assert.deepEqual([p[2].label, p[4].label], ['1', '2']);
  assert.deepEqual([p[2].accepts, p[4].accepts], [false, true]);
  assert.equal(p[3].marks, false);
  const other = s.trialPhases(CONFIG, ex, PLAN, 60, { interval: 1 });
  assert.deepEqual([other[2].target, other[4].target], [true, false]);
});

test('timeline with a backward mask: target, gap, mask, in the published frame counts', () => {
  const ex = byId('gabor-masked');
  const p = s.trialPhases(CONFIG, ex, PLAN, 60, { interval: 1 });
  assert.deepEqual(p.map((x) => x.show),
    ['fixation', 'blank', 'stimulus', 'blank', 'mask', 'blank', 'stimulus', 'blank', 'mask']);
  assert.deepEqual(p.slice(2, 5).map((x) => x.frames), [7, 9, 7]);
  const fast = s.trialPhases(CONFIG, ex, { ...PLAN, targetMs: 34, gapMs: 68 }, 60, { interval: 1 });
  assert.deepEqual(fast.slice(2, 5).map((x) => x.frames), [2, 4, 2]);
  // Both flashes get a mask; marks stay up through gap and mask.
  assert.equal(p.filter((x) => x.show === 'mask').length, 2);
  assert.ok(p.slice(2, 5).every((x) => x.marks));
  near(s.phasesMs(p, 60), (24 + 9 + 23 + 36 + 23) * 1000 / 60, 1e-6);
});

test('answers move the staircase; a right "No" to an empty trial does not', () => {
  const ex = byId('gabor-yesno');
  const sc = createStaircase({ ...s.blockStaircaseOptions(CONFIG, ex, IPAD), quickDescent: false });
  const start = sc.index;
  assert.equal(s.applyAnswer(CONFIG, sc, ex, { present: false }, 'no'), true);
  assert.equal(sc.trials.length, 0);
  assert.equal(s.applyAnswer(CONFIG, sc, ex, { present: true }, 'yes'), true);
  assert.equal(s.applyAnswer(CONFIG, sc, ex, { present: true }, 'yes'), true);
  assert.equal(sc.index, start);
  // A false alarm is a mistake: the run of right answers is lost and the level eases.
  assert.equal(s.applyAnswer(CONFIG, sc, ex, { present: false }, 'yes'), false);
  assert.ok(sc.index > start);
  // No answer at all counts as wrong.
  assert.equal(s.applyAnswer(CONFIG, sc, ex, { present: true }, null), false);
});

test('always answering Yes does not reach the floor', () => {
  const ex = byId('gabor-yesno');
  const rand = mulberry32(11);
  let atFloor = 0;
  for (let n = 0; n < 200; n++) {
    const sc = createStaircase(s.blockStaircaseOptions(CONFIG, ex, IPAD));
    const log = [];
    for (const trial of s.planTrials(CONFIG, ex, rand)) {
      log.push({ ...trial, correct: s.applyAnswer(CONFIG, sc, ex, trial, 'yes') });
    }
    const r = s.blockResult(CONFIG, ex, sc, log);
    assert.equal(r.falseAlarms, 5);
    assert.equal(r.hits, 20);
    if (r.atFloor) atFloor += 1;
  }
  assert.equal(atFloor, 0);
});

test('block result: simulated viewer lands near the true limit', () => {
  const ex = byId('gabor-interval');
  const trueLog = Math.log10(0.03);
  const p = (x) => 0.5 + 0.5 * phi((x - trueLog) / 0.15);
  const rand = mulberry32(2027);
  let sum = 0;
  let n = 0;
  for (let run = 0; run < 300; run++) {
    const sc = createStaircase(s.blockStaircaseOptions(CONFIG, ex, IPAD));
    const log = [];
    for (const trial of s.planTrials(CONFIG, ex, rand)) {
      const right = rand() < p(currentValue(sc));
      const answer = right ? s.answerFor(ex, trial) : (trial.interval === 1 ? 'second' : 'first');
      log.push({ correct: s.applyAnswer(CONFIG, sc, ex, trial, answer) });
    }
    const r = s.blockResult(CONFIG, ex, sc, log);
    assert.equal(r.trials, 25);
    assert.equal(r.unit, 'logContrast');
    if (r.value !== null) { sum += r.value; n += 1; }
  }
  assert.ok(n > 280);
  // Two-choice guessing is 50%, so the 79% point sits a little above the 75% midpoint.
  near(sum / n, trueLog + 0.03, 0.08);
});

test('block result: at the floor and at the ceiling are flagged', () => {
  const ex = byId('gabor-interval');
  const floor = createStaircase(s.blockStaircaseOptions(CONFIG, ex, IPAD));
  const log = [];
  for (let i = 0; i < 25; i++) log.push({ correct: s.applyAnswer(CONFIG, floor, ex, { interval: 1 }, 'first') });
  const f = s.blockResult(CONFIG, ex, floor, log);
  assert.equal(f.atFloor, true);
  near(10 ** f.value, 0.01, 1e-9);
  assert.equal(f.correct, 25);

  const size = byId('e-size');
  const ceiling = createStaircase(s.blockStaircaseOptions(CONFIG, size, IPAD));
  const log2 = [];
  for (let i = 0; i < 20; i++) log2.push({ correct: s.applyAnswer(CONFIG, ceiling, size, { direction: 'up' }, 'down') });
  const c = s.blockResult(CONFIG, size, ceiling, log2);
  assert.equal(c.atCeiling, true);
  assert.equal(c.value, null);
  near(c.lastValue, 1.0);
});

test('carry-over finds the latest finished session with the same settings', () => {
  const sig = s.paramSignature(byId('gabor-flanked'), PLAN);
  const block = (value, lastValue = value) => ({ signature: sig, result: { value, lastValue } });
  const sessions = [
    { startedAt: '2027-01-02T10:00:00Z', complete: true, blocks: [block(-1.2)] },
    { startedAt: '2027-01-05T10:00:00Z', complete: true, blocks: [block(-1.4)] },
    { startedAt: '2027-01-06T10:00:00Z', complete: false, blocks: [block(-1.9)] },
    { startedAt: '2027-01-07T10:00:00Z', complete: true, blocks: [{ signature: 'other', result: { value: -0.5 } }] },
  ];
  assert.equal(s.findCarryOver(sessions, sig), -1.4);
  assert.equal(s.findCarryOver(sessions, 'nothing'), null);
  assert.equal(s.findCarryOver([], sig), null);
  // With no threshold (for example at the ceiling), the last level shown is used.
  assert.equal(s.findCarryOver([{ startedAt: '2027-01-08T10:00:00Z', complete: true, blocks: [block(null, 0)] }], sig), 0);
});

test('session totals', () => {
  const t = s.sessionTotals([{ result: { trials: 20, correct: 15 } }, { result: { trials: 25, correct: 20 } }]);
  assert.deepEqual(t, { trials: 45, correct: 35, accuracy: 35 / 45 });
});

test('only the flashes are marked as timing-critical', () => {
  const p = s.trialPhases(CONFIG, byId('gabor-masked'), PLAN, 60, { interval: 1 });
  assert.deepEqual(p.map((x) => x.critical), [false, false, true, true, true, false, true, true, true]);
  const letter = s.trialPhases(CONFIG, byId('e-size'), PLAN, 60, { direction: 'up' });
  assert.deepEqual(letter.map((x) => x.critical), [false, false, true]);
});

test('a block with a few reversals is not called rough; one with none is', () => {
  const ex = byId('gabor-interval');
  const sc = createStaircase({ ...s.blockStaircaseOptions(CONFIG, ex, IPAD), quickDescent: false });
  const log = [];
  // Right, right, right, wrong, repeated: the level goes down and up, giving reversals.
  for (let i = 0; i < 24; i++) {
    const answer = i % 4 === 3 ? 'second' : 'first';
    log.push({ correct: s.applyAnswer(CONFIG, sc, ex, { interval: 1 }, answer) });
  }
  const r = s.blockResult(CONFIG, ex, sc, log);
  assert.ok(r.reversals.length >= 6);
  assert.equal(r.lowConfidence, false);

  const none = createStaircase(s.blockStaircaseOptions(CONFIG, ex, IPAD));
  const log2 = [];
  for (let i = 0; i < 3; i++) log2.push({ correct: s.applyAnswer(CONFIG, none, ex, { interval: 1 }, 'first') });
  assert.equal(s.blockResult(CONFIG, ex, none, log2).lowConfidence, true);
});
