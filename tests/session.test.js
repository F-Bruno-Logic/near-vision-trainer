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
  has((e) => e.kind === 'gabor' && e.response === 'interval' && e.arrangement === 'alone' && !e.after);
  has((e) => e.kind === 'gabor' && e.arrangement === 'flanked' && !e.after);
  has((e) => e.kind === 'gabor' && e.arrangement === 'alone' && e.after === 'crowd-pair');
  has((e) => e.kind === 'gabor' && e.arrangement === 'alone' && e.after === 'flankers');
  has((e) => e.kind === 'gabor' && e.arrangement === 'flanked' && e.after === 'flankers');
  // The target flash itself holds the target alone or between two flankers, nothing else.
  for (const e of list.filter((x) => x.kind === 'gabor')) assert.ok(['alone', 'flanked'].includes(e.arrangement));
  // The earlier "cover" exercises are gone, so their results are never carried over.
  for (const old of ['gabor-crowded', 'gabor-masked', 'gabor-flanked-masked']) assert.ok(!list.some((e) => e.id === old));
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
  assert.notEqual(s.paramSignature(CONFIG, flanked, PLAN), s.paramSignature(CONFIG, flanked, wider));
  assert.equal(s.paramSignature(CONFIG, alone, PLAN), s.paramSignature(CONFIG, alone, wider));
  assert.equal(s.paramSignature(CONFIG, letter, PLAN), s.paramSignature(CONFIG, letter, { ...PLAN, sfCpd: 8 }));
  assert.notEqual(s.paramSignature(CONFIG, letter, PLAN), s.paramSignature(CONFIG, letter, { ...PLAN, letterMs: 68 }));
  assert.notEqual(s.paramSignature(CONFIG, alone, PLAN), s.paramSignature(CONFIG, alone, { ...PLAN, sfCpd: 8 }));
  const masked = byId('gabor-then-flankers');
  assert.notEqual(s.paramSignature(CONFIG, masked, PLAN), s.paramSignature(CONFIG, masked, { ...PLAN, maskDelayMs: 68 }));
  // The late neighbors sit at the flanker distance, so that setting matters here too.
  assert.notEqual(s.paramSignature(CONFIG, masked, PLAN), s.paramSignature(CONFIG, masked, wider));
  const crowd = byId('gabor-then-crowd');
  assert.notEqual(s.paramSignature(CONFIG, crowd, PLAN), s.paramSignature(CONFIG, crowd, { ...PLAN, crowdCount: 4 }));
  // Its crowd holds the pair of late neighbors, which sit at the neighbor distance.
  assert.notEqual(s.paramSignature(CONFIG, crowd, PLAN), s.paramSignature(CONFIG, crowd, wider));
  // The crowd alone does not: only the neighbors shown with the target use the distance.
  const crowdOnly = { ...crowd, id: 'x', after: 'crowd' };
  assert.equal(s.paramSignature(CONFIG, crowdOnly, PLAN), s.paramSignature(CONFIG, crowdOnly, wider));
  assert.notEqual(s.paramSignature(CONFIG, crowdOnly, PLAN), s.paramSignature(CONFIG, { ...crowd, id: 'x' }, PLAN));
  assert.notEqual(s.paramSignature(CONFIG, alone, PLAN), s.paramSignature(CONFIG, byId('gabor-yesno'), PLAN));
});

test('patch levels start afresh when the patch shape changes; letter levels carry over', () => {
  const wide = { ...CONFIG, gabor: { ...CONFIG.gabor, sigmaWavelengths: 1, cutoffSigmas: 4 } };
  const patch = byId('gabor-interval');
  const letter = byId('e-size');
  const before = s.paramSignature(wide, patch, PLAN);
  const now = s.paramSignature(CONFIG, patch, PLAN);
  assert.notEqual(before, now);
  // A signature as written by versions before 0.3.3 (no shape in it) matches nothing now.
  const old = 'gabor-interval|sf=2|ori=0|targetMs=116';
  const sessions = [{ startedAt: '2027-01-01T15:11:00Z', complete: true, blocks: [
    { id: 'gabor-interval', signature: old, result: { value: -1.2 } },
    { id: 'e-size', signature: s.paramSignature(wide, letter, PLAN), result: { value: 0.35 } },
  ] }];
  assert.equal(s.findCarryOver(sessions, now), null);
  assert.equal(s.findCarryOver(sessions, s.paramSignature(CONFIG, letter, PLAN)), 0.35);
  const o = s.blockStaircaseOptions(CONFIG, patch, IPAD, { previous: s.findCarryOver(sessions, now) });
  near(10 ** (o.startIndex * o.unit), CONFIG.training.contrast.startContrast, 0.02);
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

test('yes-or-no plan: the target on half the trials, shuffled, never more than three alike running', () => {
  const ex = byId('gabor-yesno');
  let firstEmpty = 0;
  let thirteen = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const plan = s.planTrials(CONFIG, ex, mulberry32(seed));
    assert.equal(plan.length, 25);
    const withTarget = plan.filter((t) => t.present).length;
    assert.ok(withTarget === 12 || withTarget === 13, `with target ${withTarget}`);
    if (withTarget === 13) thirteen += 1;
    if (!plan[0].present) firstEmpty += 1;
    let run = 1;
    for (let i = 1; i < plan.length; i++) {
      run = plan[i].present === plan[i - 1].present ? run + 1 : 1;
      assert.ok(run <= CONFIG.training.yesNoMaxRun, `seed ${seed}`);
    }
  }
  // The odd trial and the first trial go either way.
  assert.ok(thirteen > 120 && thirteen < 280, `thirteen ${thirteen}`);
  assert.ok(firstEmpty > 120 && firstEmpty < 280, `first empty ${firstEmpty}`);
  const even = s.planTrials(CONFIG, { ...ex, trials: 6 }, mulberry32(1));
  assert.equal(even.filter((t) => t.present).length, 3);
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
  const p = s.trialPhases(CONFIG, byId('e-size'), PLAN, 60, { waitMs: 500, direction: 'up' });
  assert.deepEqual(p.map((x) => [x.show, x.frames]), [['fixation', 24], ['blank', 48], ['letter', 15]]);
  assert.ok(p[2].accepts && p[2].rtOrigin);
  assert.ok(!p.some((x) => x.marks));
});

test('timeline of a yes-or-no Gabor trial: published 116 ms is 7 frames', () => {
  const p = s.trialPhases(CONFIG, byId('gabor-yesno'), PLAN, 60, { waitMs: 500, present: false });
  assert.deepEqual(p.map((x) => [x.show, x.frames]), [['fixation', 24], ['blank', 48], ['stimulus', 7]]);
  assert.equal(p[2].target, false);
  assert.ok(p[2].marks && p[2].click && p[2].accepts);
  assert.equal(s.trialPhases(CONFIG, byId('gabor-yesno'), PLAN, 60, { waitMs: 500, present: true })[2].target, true);
});

test('timeline of a first-or-second trial: target in one flash only, answer after the second starts', () => {
  const ex = byId('gabor-flanked');
  const p = s.trialPhases(CONFIG, ex, PLAN, 60, { waitMs: 500, interval: 2 });
  assert.deepEqual(p.map((x) => x.show), ['fixation', 'blank', 'stimulus', 'blank', 'stimulus']);
  // Ring 400 ms; blank 300 ms plus this trial's 500 ms wait; 800 ms between the flashes.
  assert.deepEqual(p.map((x) => x.frames), [24, 48, 7, 48, 7]);
  assert.deepEqual([p[2].target, p[4].target], [false, true]);
  assert.deepEqual([p[2].label, p[4].label], ['1', '2']);
  assert.deepEqual([p[2].accepts, p[4].accepts], [false, true]);
  assert.equal(p[3].marks, false);
  const other = s.trialPhases(CONFIG, ex, PLAN, 60, { waitMs: 500, interval: 1 });
  assert.deepEqual([other[2].target, other[4].target], [true, false]);
});

test('timeline with late neighbors: the delay is counted from the start of the target', () => {
  const ex = byId('gabor-then-flankers');
  const p = s.trialPhases(CONFIG, ex, PLAN, 60, { waitMs: 500, interval: 1 });
  assert.deepEqual(p.map((x) => x.show),
    ['fixation', 'blank', 'stimulus', 'blank', 'mask', 'blank', 'stimulus', 'blank', 'mask']);
  // 116 ms target = 7 frames; mask 150 ms after its start = frame 9; so 2 blank frames.
  assert.deepEqual(p.slice(2, 5).map((x) => x.frames), [7, 2, 7]);
  const fast = s.trialPhases(CONFIG, ex, { ...PLAN, targetMs: 34, maskDelayMs: 68 }, 60, { waitMs: 500, interval: 1 });
  assert.deepEqual(fast.slice(2, 5).map((x) => x.frames), [2, 2, 2]);
  // Both flashes get the mask; the target is in one only; marks stay up throughout.
  assert.equal(p.filter((x) => x.show === 'mask').length, 2);
  assert.deepEqual(p.filter((x) => x.show === 'stimulus').map((x) => x.target), [true, false]);
  assert.ok(p.slice(2, 5).every((x) => x.marks));
  near(s.phasesMs(p, 60), (24 + 48 + 16 + 48 + 16) * 1000 / 60, 1e-6);
  // Start of target to start of mask is the delay asked for, in every published pairing.
  for (const targetMs of CONFIG.timing.targetMs) {
    for (const maskDelayMs of CONFIG.timing.maskDelayMs) {
      if (maskDelayMs < targetMs) {
        assert.throws(() => s.trialPhases(CONFIG, ex, { ...PLAN, targetMs, maskDelayMs }, 60, { waitMs: 500, interval: 1 }), RangeError);
        continue;
      }
      const q = s.trialPhases(CONFIG, ex, { ...PLAN, targetMs, maskDelayMs }, 60, { waitMs: 500, interval: 1 });
      const t0 = q.findIndex((x) => x.name === 'first-target');
      const m0 = q.findIndex((x) => x.name === 'first-mask');
      const between = q.slice(t0, m0).reduce((sum, x) => sum + x.frames, 0);
      assert.equal(between, Math.round(maskDelayMs * 0.06));
    }
  }
});

test('a delay equal to the target leaves no blank: the mask follows at once', () => {
  const p = s.trialPhases(CONFIG, byId('gabor-then-flankers'), { ...PLAN, targetMs: 116, maskDelayMs: 116 }, 60, { waitMs: 500, interval: 2 });
  assert.deepEqual(p.map((x) => x.show), ['fixation', 'blank', 'stimulus', 'mask', 'blank', 'stimulus', 'mask']);
  assert.ok(p.every((x) => x.frames >= 1));
});

test('a delay shorter than the target never reaches the screen', () => {
  // The timeline refuses it outright; no phase is quietly made one frame long.
  assert.throws(() => s.trialPhases(CONFIG, byId('gabor-then-flankers'), { ...PLAN, targetMs: 116, maskDelayMs: 83 }, 60, { waitMs: 500, interval: 2 }), RangeError);
  assert.throws(() => s.trialPhases(CONFIG, byId('gabor-then-crowd'), { ...PLAN, targetMs: 116, maskDelayMs: 68 }, 60, { waitMs: 500, present: true }), RangeError);
  // The settings cannot hold one: a saved plan with such a delay is moved to the
  // shortest delay that can be shown.
  assert.deepEqual(s.allowedMaskDelays(CONFIG, 116), [116, 150]);
  assert.deepEqual(s.allowedMaskDelays(CONFIG, 68), [68, 83, 116, 150]);
  assert.deepEqual(s.allowedMaskDelays(CONFIG, 34), [68, 83, 116, 150]);
  assert.equal(s.cleanPlan(CONFIG, { ...PLAN, targetMs: 116, maskDelayMs: 68 }).maskDelayMs, 116);
  assert.equal(s.cleanPlan(CONFIG, { ...PLAN, targetMs: 116, maskDelayMs: 83 }).maskDelayMs, 116);
  assert.equal(s.cleanPlan(CONFIG, { ...PLAN, targetMs: 68, maskDelayMs: 68 }).maskDelayMs, 68);
  // Every plan the settings can produce gives a timeline.
  for (const targetMs of CONFIG.timing.targetMs) {
    for (const maskDelayMs of CONFIG.timing.maskDelayMs) {
      const plan = s.cleanPlan(CONFIG, { ...PLAN, targetMs, maskDelayMs });
      assert.ok(plan.maskDelayMs >= plan.targetMs);
      for (const id of ['gabor-then-crowd', 'gabor-then-flankers', 'gabor-flanked-then-flankers']) {
        assert.ok(s.trialPhases(CONFIG, byId(id), plan, 60, { waitMs: 500, interval: 1, present: true }).length > 0);
      }
    }
  }
  // Counted from the end of the target instead, every delay is allowed.
  const fromEnd = { ...CONFIG, timing: { ...CONFIG.timing, maskDelayFrom: 'target-end' } };
  assert.deepEqual(s.allowedMaskDelays(fromEnd, 116), CONFIG.timing.maskDelayMs);
  const p = s.trialPhases(fromEnd, byId('gabor-then-flankers'), { ...PLAN, targetMs: 116, maskDelayMs: 68 }, 60, { waitMs: 500, interval: 1 });
  assert.deepEqual(p.slice(2, 5).map((x) => x.frames), [7, 4, 7]);
  assert.notEqual(s.paramSignature(fromEnd, byId('gabor-then-flankers'), PLAN), s.paramSignature(CONFIG, byId('gabor-then-flankers'), PLAN));
});

test('the timing asked of what follows the target is put on record', () => {
  assert.deepEqual(s.maskTiming(CONFIG, PLAN, 60),
    { delayFrom: 'target-start', delayMs: 150, targetFrames: 7, blankFrames: 2, maskFrames: 7 });
  assert.deepEqual(s.maskTiming(CONFIG, { ...PLAN, targetMs: 34, maskDelayMs: 68 }, 60),
    { delayFrom: 'target-start', delayMs: 68, targetFrames: 2, blankFrames: 2, maskFrames: 2 });
});

test('timeline of the crowd exercise: the crowd comes after the target, also when there is no target', () => {
  const ex = byId('gabor-then-crowd');
  for (const present of [true, false]) {
    const p = s.trialPhases(CONFIG, ex, PLAN, 60, { waitMs: 500, present });
    assert.deepEqual(p.map((x) => x.show), ['fixation', 'blank', 'stimulus', 'blank', 'mask']);
    assert.equal(p[2].target, present);
    assert.ok(p[2].accepts && p[2].rtOrigin);
  }
});

test('neighbors twice: flankers with the target flash, and again as the mask', () => {
  const ex = byId('gabor-flanked-then-flankers');
  assert.equal(ex.arrangement, 'flanked');
  assert.equal(ex.after, 'flankers');
  const p = s.trialPhases(CONFIG, ex, PLAN, 60, { waitMs: 500, interval: 2 });
  assert.deepEqual(p.filter((x) => x.show === 'stimulus').map((x) => x.target), [false, true]);
  assert.equal(p.filter((x) => x.show === 'mask').length, 2);
});

test('every answer moves the staircase, a right "No" included', () => {
  const ex = byId('gabor-yesno');
  const sc = createStaircase({ ...s.blockStaircaseOptions(CONFIG, ex, IPAD), quickDescent: false });
  const start = sc.index;
  // Three right answers in a row make it harder, whichever kind they are.
  assert.equal(s.applyAnswer(CONFIG, sc, ex, { present: false }, 'no'), true);
  assert.equal(sc.trials.length, 1);
  assert.equal(s.applyAnswer(CONFIG, sc, ex, { present: true }, 'yes'), true);
  assert.equal(sc.index, start);
  assert.equal(s.applyAnswer(CONFIG, sc, ex, { present: false }, 'no'), true);
  assert.ok(sc.index < start, 'harder after three right');
  const harder = sc.index;
  // A wrong "Yes" to nothing is a mistake, and so is a missed target.
  assert.equal(s.applyAnswer(CONFIG, sc, ex, { present: false }, 'yes'), false);
  assert.ok(sc.index > harder);
  const eased = sc.index;
  assert.equal(s.applyAnswer(CONFIG, sc, ex, { present: true }, 'no'), false);
  assert.ok(sc.index > eased);
  // No answer at all counts as wrong.
  assert.equal(s.applyAnswer(CONFIG, sc, ex, { present: true }, null), false);
  assert.equal(sc.trials.length, 6);
});

test('always answering Yes, or always No, is right half the time and never reaches the floor', () => {
  const ex = byId('gabor-yesno');
  const rand = mulberry32(11);
  for (const always of ['yes', 'no']) {
    let atFloor = 0;
    for (let n = 0; n < 200; n++) {
      const sc = createStaircase(s.blockStaircaseOptions(CONFIG, ex, IPAD));
      const log = [];
      for (const trial of s.planTrials(CONFIG, ex, rand)) {
        log.push({ ...trial, correct: s.applyAnswer(CONFIG, sc, ex, trial, always) });
      }
      const r = s.blockResult(CONFIG, ex, sc, log);
      assert.equal(r.targetTrials + r.emptyTrials, 25);
      assert.ok(r.emptyTrials === 12 || r.emptyTrials === 13);
      assert.equal(r.falseAlarms, always === 'yes' ? r.emptyTrials : 0);
      assert.equal(r.hits, always === 'yes' ? r.targetTrials : 0);
      assert.ok(r.correct === 12 || r.correct === 13);
      if (r.atFloor) atFloor += 1;
    }
    assert.equal(atFloor, 0);
  }
});

test('yes-or-no block: a simulated viewer lands near the true limit', () => {
  const ex = byId('gabor-then-crowd');
  const trueLog = Math.log10(0.04);
  // Sees the target with this chance; says Yes to nothing one time in ten.
  const seen = (x) => phi((x - trueLog) / 0.15);
  const rand = mulberry32(404);
  let sum = 0;
  let n = 0;
  for (let run = 0; run < 300; run++) {
    const sc = createStaircase(s.blockStaircaseOptions(CONFIG, ex, IPAD));
    const log = [];
    for (const trial of s.planTrials(CONFIG, ex, rand)) {
      const yes = trial.present ? rand() < Math.max(0.1, seen(currentValue(sc))) : rand() < 0.1;
      log.push({ ...trial, correct: s.applyAnswer(CONFIG, sc, ex, trial, yes ? 'yes' : 'no') });
    }
    const r = s.blockResult(CONFIG, ex, sc, log);
    if (r.value !== null) { sum += r.value; n += 1; }
  }
  assert.ok(n > 280);
  // 79% right overall, with one Yes in ten to nothing, means the target is seen about
  // two times in three: a little above the half-seen point, by about 0.1 log units.
  near(sum / n, trueLog + 0.1, 0.1);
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
  const sig = s.paramSignature(CONFIG, byId('gabor-flanked'), PLAN);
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
  const p = s.trialPhases(CONFIG, byId('gabor-then-flankers'), PLAN, 60, { waitMs: 500, interval: 1 });
  assert.deepEqual(p.map((x) => x.critical), [false, false, true, true, true, false, true, true, true]);
  const letter = s.trialPhases(CONFIG, byId('e-size'), PLAN, 60, { waitMs: 500, direction: 'up' });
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

test('practice is offered for an exercise that is new, and not again', () => {
  const sessions = [
    { complete: true, blocks: [{ id: 'gabor-yesno' }, { id: 'gabor-masked' }] },
    { complete: false, blocks: [{ id: 'e-size' }] },
  ];
  assert.equal(s.needsPractice('gabor-yesno', sessions, []), false);
  // The renamed exercises are new tasks, whatever was done under the old names.
  assert.equal(s.needsPractice('gabor-then-flankers', sessions, []), true);
  assert.equal(s.needsPractice('gabor-then-flankers', sessions, ['gabor-then-flankers']), false);
  // An unfinished session does not count.
  assert.equal(s.needsPractice('e-size', sessions, []), true);
  assert.equal(s.needsPractice('e-size', [], undefined), true);
});

test('practice trials: two slow then two at real speed, both answers covered', () => {
  const p = CONFIG.training.practice;
  for (let seed = 1; seed <= 50; seed++) {
    const yn = s.practiceTrials(CONFIG, byId('gabor-then-crowd'), mulberry32(seed));
    assert.equal(yn.length, p.slowTrials + p.fastTrials);
    assert.deepEqual(yn.map((t) => t.slow), [true, true, false, false]);
    assert.deepEqual(yn.slice(0, 2).map((t) => t.present), [true, false]);
    assert.deepEqual(yn.slice(2).map((t) => t.present).sort(), [false, true]);
    const iv = s.practiceTrials(CONFIG, byId('gabor-then-flankers'), mulberry32(seed));
    assert.deepEqual(iv.slice(0, 2).map((t) => t.interval), [1, 2]);
    assert.deepEqual(iv.slice(2).map((t) => t.interval).sort(), [1, 2]);
    const letter = s.practiceTrials(CONFIG, byId('e-size'), mulberry32(seed));
    assert.deepEqual(letter.map((t) => Object.keys(t)), [['slow', 'waitMs'], ['slow', 'waitMs'], ['slow', 'waitMs'], ['slow', 'waitMs']]);
    for (const t of [...yn, ...iv, ...letter]) assert.ok(t.waitMs >= 250 && t.waitMs <= 750);
  }
});

test('practice is easy: strong, and slow for the first trials only', () => {
  const ex = byId('gabor-then-flankers');
  const slow = s.practicePlan(CONFIG, PLAN, true);
  assert.equal(slow.targetMs, 500);
  assert.equal(slow.sfCpd, PLAN.sfCpd);
  assert.deepEqual(s.practicePlan(CONFIG, PLAN, false), PLAN);
  const p = s.trialPhases(CONFIG, ex, slow, 60, { waitMs: 500, interval: 1 });
  // Half a second of target, a quarter of blank, half a second of neighbors.
  assert.deepEqual(p.slice(2, 5).map((x) => [x.show, x.frames]), [['stimulus', 30], ['blank', 15], ['mask', 30]]);
  near(10 ** s.practiceValue(CONFIG, ex, true), 0.5);
  near(10 ** s.practiceValue(CONFIG, ex, false), 0.3);
  assert.ok(s.practiceValue(CONFIG, ex, false) >= Math.log10(CONFIG.training.contrast.startContrast) - 1e-9);
  assert.equal(s.practiceValue(CONFIG, byId('e-size'), true), 0.8);
  assert.equal(s.practiceValue(CONFIG, byId('e-contrast'), false), 0);
  const letter = s.trialPhases(CONFIG, byId('e-size'), slow, 60, { waitMs: 500, direction: 'up' });
  assert.equal(letter[2].frames, 60);
});

test('practice is passed with three of four right', () => {
  assert.equal(s.practicePassed(CONFIG, 4), true);
  assert.equal(s.practicePassed(CONFIG, 3), true);
  assert.equal(s.practicePassed(CONFIG, 2), false);
  assert.equal(CONFIG.training.practice.maxRounds, 2);
});

test('the wait before a flash: 300 ms plus a random extra of 250 to 750 ms, about 500 on average', () => {
  assert.equal(CONFIG.training.preStimulusBlankMs, 300);
  assert.deepEqual(CONFIG.training.preStimulusWaitMs, [250, 750]);
  assert.equal(CONFIG.training.intervalGapMs, 800);
  const rand = mulberry32(5);
  const draws = Array.from({ length: 20000 }, () => s.drawWaitMs(CONFIG, rand));
  assert.ok(draws.every((w) => Number.isInteger(w) && w >= 250 && w <= 750));
  near(draws.reduce((a, b) => a + b, 0) / draws.length, 500, 5);
  // Evenly spread: about a fifth of the draws in each fifth of the range.
  for (let k = 0; k < 5; k++) {
    const share = draws.filter((w) => w >= 250 + 100 * k && w < 350 + 100 * k).length / draws.length;
    near(share, 0.2, 0.02);
  }
  // The ends can be reached.
  assert.equal(s.drawWaitMs(CONFIG, () => 0), 250);
  assert.equal(s.drawWaitMs(CONFIG, () => 0.999999), 750);
});

test('every planned trial carries its own wait, and the waits differ', () => {
  for (const ex of s.sessionExercises(CONFIG)) {
    const plan = s.planTrials(CONFIG, ex, mulberry32(9));
    assert.equal(plan.length, ex.trials);
    assert.ok(plan.every((t) => t.waitMs >= 250 && t.waitMs <= 750), ex.id);
    assert.ok(new Set(plan.map((t) => t.waitMs)).size > ex.trials / 2, ex.id);
    // The wait does not disturb what was planned before: half and half, short runs.
    if (ex.response === 'interval') assert.ok(Math.abs(plan.filter((t) => t.interval === 1).length - ex.trials / 2) <= 0.5);
  }
});

test('the blank before the flash follows the trial\'s wait, in whole frames', () => {
  const ex = byId('gabor-yesno');
  const frames = (waitMs) => s.trialPhases(CONFIG, ex, PLAN, 60, { present: true, waitMs })[1].frames;
  assert.equal(frames(250), 33); // 550 ms
  assert.equal(frames(500), 48); // 800 ms
  assert.equal(frames(750), 63); // 1050 ms
  assert.equal(frames(0), 18);   // the fixed 300 ms alone
  assert.equal(s.preStimulusMs(CONFIG, { waitMs: 417 }), 717);
  // Only the blank changes with the wait; the ring and the flash do not.
  const a = s.trialPhases(CONFIG, ex, PLAN, 60, { present: true, waitMs: 250 });
  const b = s.trialPhases(CONFIG, ex, PLAN, 60, { present: true, waitMs: 750 });
  assert.deepEqual([a[0].frames, a[2].frames], [b[0].frames, b[2].frames]);
  assert.equal(a[1].critical, false);
  // In a first-or-second trial the wait comes once, before the first flash; the pause
  // between the flashes is fixed.
  const two = (waitMs) => s.trialPhases(CONFIG, byId('gabor-interval'), PLAN, 60, { interval: 1, waitMs }).map((x) => x.frames);
  assert.deepEqual(two(250), [24, 33, 7, 48, 7]);
  assert.deepEqual(two(750), [24, 63, 7, 48, 7]);
});

test('a trial without its wait is refused, not given a default', () => {
  const ex = byId('gabor-yesno');
  assert.throws(() => s.trialPhases(CONFIG, ex, PLAN, 60, { present: true }), RangeError);
  assert.throws(() => s.trialPhases(CONFIG, ex, PLAN, 60, { present: true, waitMs: -1 }), RangeError);
  assert.throws(() => s.trialPhases(CONFIG, ex, PLAN, 60, { present: true, waitMs: NaN }), RangeError);
  assert.throws(() => s.preStimulusMs(CONFIG, undefined), RangeError);
});

test('a session of 210 trials lasts about two and a half minutes longer than before', () => {
  // Flash timelines only, without the answers: the average trial of each exercise.
  let now = 0;
  let before = 0;
  const old = { ...CONFIG, training: { ...CONFIG.training, preStimulusBlankMs: 150, intervalGapMs: 600 } };
  for (const ex of s.sessionExercises(CONFIG)) {
    const trial = { present: true, interval: 1, direction: 'up' };
    now += ex.trials * s.phasesMs(s.trialPhases(CONFIG, ex, PLAN, 60, { ...trial, waitMs: 500 }), 60);
    before += ex.trials * s.phasesMs(s.trialPhases(old, ex, PLAN, 60, { ...trial, waitMs: 0 }), 60);
  }
  near((now - before) / 60000, 2.6, 0.1);
});
