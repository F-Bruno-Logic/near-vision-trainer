import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../js/logic/crowdtest.js';
import { gridField } from '../js/logic/optotype.js';
import { mulberry32 } from '../js/logic/dither.js';
import { pxPerDeg, pxPerMmFromPpi } from '../js/logic/units.js';
import { msToFrames } from '../js/logic/timing.js';
import { CONFIG } from '../js/config.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const IPAD = pxPerDeg(pxPerMmFromPpi(264), 400);
// The study's phones: pixels of 0.078 mm, held at 40 cm.
const PHONE = pxPerDeg(1 / 0.078, 400);
const SIZES = c.letterSizes(CONFIG, IPAD);
const run = (block, answers) => { for (const a of answers) c.recordAnswer(block, a); return block; };

test('sizes are whole pixels; on the study\'s phones they match the published limits', () => {
  const phone = c.letterSizes(CONFIG, PHONE);
  assert.deepEqual(phone.map((s) => s.strokePx), Array.from({ length: phone.length }, (_, i) => i + 1));
  near(phone[0].logMar, -0.18, 0.01);                  // published smallest
  near(phone[phone.length - 1].logMar, 1.06, 0.01);    // published largest
  assert.equal(phone.length, 17);
  // Published: eight mistakes from the start reach the largest size.
  assert.equal(phone.length - 1 - c.startIndex(CONFIG, phone), 8);
});

test('sizes on the iPad: coarse at the small end, as on the phones', () => {
  assert.equal(SIZES.length, 14);
  const want = [-0.08, 0.22, 0.39, 0.52, 0.62];
  want.forEach((v, i) => near(SIZES[i].logMar, v, 0.006));
  near(SIZES[13].logMar, 1.06, 0.01);
  for (let i = 1; i < SIZES.length; i++) assert.ok(SIZES[i].logMar > SIZES[i - 1].logMar);
  // The start is the size nearest to logMAR 0.78: a stroke of 7 pixels.
  assert.equal(SIZES[c.startIndex(CONFIG, SIZES)].strokePx, 7);
});

test('the blocks come in the published order', () => {
  const list = c.blockList(CONFIG);
  assert.deepEqual(list.map((b) => `${b.ms} ${b.gap}`),
    ['238 wide', '116 tight', '116 wide', '68 tight', '68 wide', '34 tight', '34 wide']);
  assert.deepEqual(list.map((b) => b.warmUp), [true, false, false, false, false, false, false]);
  assert.deepEqual(list.map((b) => b.gapLetters), [1, 0.4, 1, 0.4, 1, 0.4, 1]);
  assert.deepEqual(list.map((b) => msToFrames(b.ms, 60)), [14, 7, 7, 4, 4, 2, 2]);
  assert.equal(msToFrames(CONFIG.evaluation.crowded.preBlankMs, 60), 18);
});

test('one size larger after each mistake, one smaller after two right in a row', () => {
  const b = c.createBlock(CONFIG, SIZES);
  const start = b.index;
  c.recordAnswer(b, true);
  assert.equal(b.index, start);          // one right answer: no change
  c.recordAnswer(b, true);
  assert.equal(b.index, start - 1);      // two in a row: smaller
  c.recordAnswer(b, true);
  assert.equal(b.index, start - 1);      // the count starts again
  c.recordAnswer(b, false);
  assert.equal(b.index, start);          // a mistake: larger at once
  c.recordAnswer(b, true);
  c.recordAnswer(b, false);
  assert.equal(b.index, start + 1);      // a mistake breaks the run of right answers
  c.recordAnswer(b, true);
  assert.equal(b.index, start + 1);
});

test('reversals are counted at the size where the direction turned', () => {
  const b = c.createBlock(CONFIG, SIZES);
  const s = b.index;
  run(b, [true, true]);                  // down to s-1
  assert.deepEqual(b.reversals, []);
  run(b, [false]);                       // up to s: turned at s-1
  assert.deepEqual(b.reversals, [s - 1]);
  run(b, [false]);                       // up again: no turn
  assert.deepEqual(b.reversals, [s - 1]);
  run(b, [true, true]);                  // down: turned at s+1
  assert.deepEqual(b.reversals, [s - 1, s + 1]);
});

test('a block ends after 8 reversals; the result is the geometric mean of the last 6', () => {
  const b = c.createBlock(CONFIG, SIZES);
  const s = b.index;
  // Down two, then up and down by one, over and over.
  run(b, [true, true, true, true]);                     // s-2
  while (!b.done) run(b, b.lastMove === -1 ? [false] : [true, true]);
  assert.equal(b.stopReason, 'reversals');
  assert.equal(b.reversals.length, 8);
  assert.deepEqual(b.reversals, [s - 2, s - 1, s - 2, s - 1, s - 2, s - 1, s - 2, s - 1]);
  const r = c.blockResult(b);
  const counted = b.reversals.slice(2);
  const geoStroke = Math.exp(counted.reduce((sum, i) => sum + Math.log(SIZES[i].strokePx), 0) / counted.length);
  near(r.logMar, Math.log10(geoStroke * 60 / IPAD), 1e-9);
  assert.equal(r.lowConfidence, false);
  assert.equal(r.reversals, 8);
  assert.throws(() => c.recordAnswer(b, true));
});

test('it ends at the smallest size after six right in a row', () => {
  const b = c.createBlock(CONFIG, SIZES);
  let guard = 0;
  while (!b.done && guard++ < 200) c.recordAnswer(b, true);
  assert.equal(b.stopReason, 'floor');
  assert.equal(b.index, 0);
  // Two right answers for each step down to the smallest size, then six there.
  assert.equal(b.trials.length, 2 * c.startIndex(CONFIG, SIZES) + 6);
  const r = c.blockResult(b);
  assert.equal(r.atFloor, true);
  near(r.logMar, SIZES[0].logMar);
});

test('it ends at the largest size on the first mistake there', () => {
  const b = c.createBlock(CONFIG, SIZES);
  const steps = SIZES.length - 1 - b.index;
  run(b, Array(steps).fill(false));
  assert.equal(b.done, false);
  assert.equal(b.index, SIZES.length - 1);
  c.recordAnswer(b, false);
  assert.equal(b.stopReason, 'ceiling');
  const r = c.blockResult(b);
  assert.equal(r.atCeiling, true);
  assert.equal(r.logMar, null);
  // A right answer at the largest size does not end it.
  const again = c.createBlock(CONFIG, SIZES);
  run(again, Array(steps).fill(false));
  c.recordAnswer(again, true);
  assert.equal(again.done, false);
});

test('the safety net ends a block that will not settle, with a rough result', () => {
  const b = c.createBlock(CONFIG, SIZES);
  // Right, wrong, right, wrong ... climbs one size every two letters and never turns.
  const wide = Array.from({ length: 400 }, (_, i) => ({ strokePx: i + 1, logMar: Math.log10((i + 1) * 60 / IPAD) }));
  const long = c.createBlock(CONFIG, wide);
  let k = 0;
  while (!long.done) c.recordAnswer(long, k++ % 2 === 0);
  assert.equal(long.stopReason, 'max-trials');
  assert.equal(long.trials.length, CONFIG.evaluation.crowded.maxTrials);
  assert.equal(c.blockResult(long).lowConfidence, true);
  assert.ok(Number.isFinite(c.blockResult(long).logMar));
  assert.equal(b.done, false);
});

test('a short try-out ends after three reversals', () => {
  const b = c.createBlock(CONFIG, SIZES, { demo: true });
  run(b, [true, true]);
  while (!b.done) run(b, b.lastMove === -1 ? [false] : [true, true]);
  assert.equal(b.stopReason, 'reversals');
  assert.equal(b.reversals.length, 3);
  assert.ok(Number.isFinite(c.blockResult(b).logMar));
});

test('a simulated viewer ends near the size they read about 7 times in 10', () => {
  // Chance of a right answer: a quarter by guessing, rising with letter size.
  const trueLogMar = 0.45;
  const pRight = (logMar) => 0.25 + 0.75 / (1 + Math.exp(-(logMar - trueLogMar) / 0.06));
  const rand = mulberry32(77);
  const results = [];
  let trials = 0;
  for (let n = 0; n < 300; n++) {
    const b = c.createBlock(CONFIG, SIZES);
    while (!b.done) c.recordAnswer(b, rand() < pRight(c.currentSize(b).logMar));
    const r = c.blockResult(b);
    assert.equal(r.stopReason, 'reversals');
    results.push(r.logMar);
    trials += r.trials;
  }
  const avg = results.reduce((a, b) => a + b, 0) / results.length;
  // Two right in a row settles where the chance of a right answer is about 71%,
  // which for this viewer is a little above the half-way point of 0.45.
  assert.ok(avg > 0.40 && avg < 0.62, `average ${avg}`);
  assert.ok(trials / results.length < 45, `letters per block ${trials / results.length}`);
});

test('the block of letters: 25 directions, the middle one is the target', () => {
  for (const target of CONFIG.optotype.directions) {
    const d = c.gridDirections(CONFIG, target, mulberry32(3));
    assert.equal(d.length, 25);
    assert.equal(d[12], target);
    assert.ok(d.every((x) => CONFIG.optotype.directions.includes(x)));
  }
  // The others vary.
  const many = c.gridDirections(CONFIG, 'up', mulberry32(8));
  assert.ok(new Set(many.filter((_, k) => k !== 12)).size >= 3);
});

test('gaps run from edge to edge: one letter, or 0.4 of a letter, in whole pixels', () => {
  for (const s of SIZES) {
    const letter = 5 * s.strokePx;
    assert.equal(c.gridExtentPx(CONFIG, s.strokePx, 1), 9 * letter);
    near(c.gridExtentPx(CONFIG, s.strokePx, 0.4), 6.6 * letter, 1e-9);
    // 0.4 of a letter is two strokes: a whole number of pixels.
    assert.ok(Number.isInteger(Math.round(0.4 * letter * 1e6) / 1e6));
  }
  const directions = c.gridDirections(CONFIG, 'right', mulberry32(1));
  for (const gapLetters of [1, 0.4]) {
    const stroke = 3;
    const g = gridField({ strokePx: stroke, directions, gapLetters, n: 5 });
    near(g.pitch, 15 + gapLetters * 15, 1e-9);
    assert.ok(Number.isInteger(g.origin));
    // Every E covers 17 squares of stroke x stroke, and no two letters touch.
    let sum = 0;
    for (const v of g.field) { sum += v; assert.ok(v === 0 || v === 1); }
    near(sum, 25 * 17 * stroke * stroke, 1e-6);
    // The middle letter sits in the middle of the picture.
    near(g.origin + 2 * g.pitch + 7.5, g.w / 2, 1e-9);
    // The gap between neighbouring letters is empty.
    const y = Math.round(g.origin + 2);
    for (let x = g.origin + 15; x < g.origin + g.pitch; x++) assert.equal(g.field[y * g.w + x], 0);
  }
  assert.throws(() => gridField({ strokePx: 2, directions: ['up'], gapLetters: 1 }), RangeError);
});

test('the answer arrows stand clear of the largest block of letters', () => {
  const half = c.largestHalfExtentPx(CONFIG, SIZES);
  assert.equal(half, (9 * 5 * 14) / 2);
  const edge = c.arrowsEdgeDeg(CONFIG, SIZES, IPAD);
  assert.ok(edge * IPAD >= half + 0.39 * IPAD);
  assert.ok(edge >= CONFIG.trial.answersAround.arrowsEdgeDeg);
  // About 4.7 degrees on the iPad, which still leaves room on its screen.
  near(edge, 4.74, 0.02);
});

test('the table of results: tight minus wide for each flash length', () => {
  const block = (ms, gap, logMar, warmUp = false) => ({ ms, gap, warmUp, result: { logMar } });
  const table = c.crowdingTable([
    block(238, 'wide', 0.2, true),
    block(116, 'tight', 0.4), block(116, 'wide', 0.25),
    block(68, 'tight', 0.5), block(68, 'wide', 0.3),
    block(34, 'tight', null), block(34, 'wide', 0.4),
  ]);
  assert.deepEqual(table.map((r) => r.ms), [238, 116, 68, 34]);
  assert.equal(table[0].warmUp, true);
  assert.equal(table[0].tight, null);
  assert.equal(table[0].difference, null);
  near(table[1].difference, 0.15);
  near(table[2].difference, 0.2);
  assert.equal(table[3].difference, null);
  // A test stopped part-way gives a shorter table.
  assert.deepEqual(c.crowdingTable([block(238, 'wide', 0.2, true), block(116, 'tight', 0.4)]).map((r) => r.ms), [238, 116]);
});

test('the first test is the one later tests are compared with', () => {
  assert.equal(c.firstTest([]), null);
  const a = { startedAt: '2027-01-02T10:00:00Z' };
  const b = { startedAt: '2027-01-01T10:00:00Z' };
  assert.equal(c.firstTest([a, b]), b);
});
