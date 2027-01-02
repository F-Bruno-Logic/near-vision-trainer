import test from 'node:test';
import assert from 'node:assert/strict';
import * as t from '../js/logic/timing.js';
import { CONFIG } from '../js/config.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('published durations become the published frame counts at 60 Hz', () => {
  assert.deepEqual(CONFIG.timing.targetMs.map((ms) => t.msToFrames(ms, 60)), [2, 4, 7]);
  assert.deepEqual(CONFIG.timing.maskDelayMs.map((ms) => t.msToFrames(ms, 60)), [4, 5, 7, 9]);
});

test('the blank before the mask is the delay from target start minus the target', () => {
  // 116 ms target (7 frames), mask 150 ms after its start (9 frames): 2 blank frames.
  assert.equal(t.maskGapFrames(116, 150, 60), 2);
  // 34 ms target (2 frames), mask at 68 ms (4 frames): 2 blank frames.
  assert.equal(t.maskGapFrames(34, 68, 60), 2);
  assert.equal(t.maskGapFrames(34, 150, 60), 7);
  // A delay equal to the target leaves no blank: the mask follows at once.
  assert.equal(t.maskGapFrames(116, 116, 60), 0);
  assert.equal(t.maskGapFrames(68, 68, 60), 0);
});

test('a delay shorter than the target is refused, never turned into another delay', () => {
  assert.equal(t.maskDelayAllowed(116, 150, 'target-start'), true);
  assert.equal(t.maskDelayAllowed(116, 116, 'target-start'), true);
  assert.equal(t.maskDelayAllowed(116, 83, 'target-start'), false);
  assert.throws(() => t.maskGapFrames(116, 68, 60), RangeError);
  assert.throws(() => t.maskGapFrames(116, 83, 60), RangeError);
  assert.throws(() => t.maskGapFrames(68, 34, 60, 'target-start'), RangeError);
  assert.throws(() => t.maskGapFrames(116, 150, 60, 'sideways'), RangeError);
  // Every pairing on offer is either refused or gives a whole number of frames that,
  // added to the target, is exactly the delay. None comes out as a made-up frame.
  const table = [];
  for (const target of CONFIG.timing.targetMs) {
    for (const delay of CONFIG.timing.maskDelayMs) {
      if (!t.maskDelayAllowed(target, delay, 'target-start')) {
        assert.ok(delay < target);
        assert.throws(() => t.maskGapFrames(target, delay, 60), RangeError);
        table.push(`${target}/${delay}:refused`);
        continue;
      }
      const gap = t.maskGapFrames(target, delay, 60);
      assert.ok(Number.isInteger(gap) && gap >= 0);
      assert.equal(t.msToFrames(target, 60) + gap, t.msToFrames(delay, 60));
      table.push(`${target}/${delay}:${gap}`);
    }
  }
  // The whole table at 60 Hz: target ms / delay ms : blank frames.
  assert.deepEqual(table, [
    '34/68:2', '34/83:3', '34/116:5', '34/150:7',
    '68/68:0', '68/83:1', '68/116:3', '68/150:5',
    '116/68:refused', '116/83:refused', '116/116:0', '116/150:2',
  ]);
});

test('counted from the end of the target, the delay is the blank itself', () => {
  assert.equal(t.maskGapFrames(116, 150, 60, 'target-end'), 9);
  assert.equal(t.maskGapFrames(116, 68, 60, 'target-end'), 4);
  assert.equal(t.maskGapFrames(116, 0, 60, 'target-end'), 0);
  assert.equal(t.maskDelayAllowed(116, 68, 'target-end'), true);
  assert.throws(() => t.maskGapFrames(116, -10, 60, 'target-end'), RangeError);
});

test('other refresh rates keep the duration, not the frame count', () => {
  assert.equal(t.msToFrames(34, 120), 4);
  assert.equal(t.msToFrames(34, 30), 1);
  assert.equal(t.msToFrames(1, 60), 1);
  near(t.framesToMs(7, 60), 116.67, 0.01);
});

test('refresh estimate from clean 60 Hz timestamps', () => {
  const ts = Array.from({ length: 100 }, (_, i) => 1000 + (i * 1000) / 60);
  const r = t.estimateRefresh(ts);
  near(r.hz, 60, 0.01);
  assert.equal(r.longFrames, 0);
  assert.equal(t.snapRefresh(r.hz), 60);
});

test('refresh estimate survives timestamps rounded to whole milliseconds', () => {
  const ts = Array.from({ length: 200 }, (_, i) => Math.round(5000 + (i * 1000) / 60));
  const r = t.estimateRefresh(ts);
  near(r.hz, 60, 0.3);
  assert.equal(t.snapRefresh(r.hz), 60);
});

test('refresh estimate ignores dropped frames but counts them', () => {
  const ts = [];
  let at = 0;
  for (let i = 0; i < 120; i++) {
    at += i === 40 || i === 90 ? 2000 / 60 : 1000 / 60;
    ts.push(at);
  }
  const r = t.estimateRefresh(ts);
  near(r.hz, 60, 0.01);
  assert.equal(r.longFrames, 2);
});

test('a 30 Hz screen (for example Low Power Mode) is reported as 30', () => {
  const ts = Array.from({ length: 60 }, (_, i) => (i * 1000) / 30);
  assert.equal(t.snapRefresh(t.estimateRefresh(ts).hz), 30);
  assert.equal(t.snapRefresh(67), null);
  assert.equal(t.estimateRefresh([1, 2, 3]), null);
});

test('schedule: phases follow each other in whole frames', () => {
  const s = t.buildSchedule([
    { name: 'fixation', frames: 30 },
    { name: 'target', frames: 2 },
    { name: 'gap', frames: 4 },
    { name: 'mask', frames: 2 },
  ]);
  assert.deepEqual(s.map((p) => [p.start, p.end]), [[0, 30], [30, 32], [32, 36], [36, 38]]);
  assert.equal(t.totalFrames(s), 38);
  assert.equal(t.phaseIndexAtFrame(s, 0), 0);
  assert.equal(t.phaseIndexAtFrame(s, 29), 0);
  assert.equal(t.phaseIndexAtFrame(s, 30), 1);
  assert.equal(t.phaseIndexAtFrame(s, 31), 1);
  assert.equal(t.phaseIndexAtFrame(s, 32), 2);
  assert.equal(t.phaseIndexAtFrame(s, 37), 3);
  assert.equal(t.phaseIndexAtFrame(s, 38), 4);
});

test('frame number from time is robust to jitter under half a frame', () => {
  const p = 1000 / 60;
  assert.equal(t.frameNumberAt(100, 100, p), 0);
  assert.equal(t.frameNumberAt(100 + 3 * p + 6, 100, p), 3);
  assert.equal(t.frameNumberAt(100 + 3 * p - 6, 100, p), 3);
});

test('analysis: a clean run matches the request', () => {
  const p = 1000 / 60;
  const s = t.buildSchedule([{ name: 'target', frames: 2 }, { name: 'gap', frames: 5 }, { name: 'mask', frames: 2 }]);
  const marks = [{ index: 0, t: 0 }, { index: 1, t: 2 * p }, { index: 2, t: 7 * p }, { index: 3, t: 9 * p }];
  const rows = t.analyzeRun(s, marks, p);
  assert.deepEqual(rows.map((r) => r.actualFrames), [2, 5, 2]);
  assert.ok(rows.every((r) => r.ok));
});

test('analysis: a dropped frame during the target shows up as an extra frame', () => {
  const p = 1000 / 60;
  const s = t.buildSchedule([{ name: 'target', frames: 2 }, { name: 'gap', frames: 5 }]);
  const marks = [{ index: 0, t: 0 }, { index: 1, t: 3 * p }, { index: 2, t: 7 * p }];
  const rows = t.analyzeRun(s, marks, p);
  assert.equal(rows[0].actualFrames, 3);
  assert.equal(rows[0].ok, false);
  assert.equal(rows[1].actualFrames, 4);
});

test('analysis: a phase that was never drawn reports zero frames', () => {
  const p = 1000 / 60;
  const s = t.buildSchedule([{ name: 'a', frames: 2 }, { name: 'b', frames: 2 }, { name: 'c', frames: 2 }]);
  const marks = [{ index: 0, t: 0 }, { index: 2, t: 4 * p }, { index: 3, t: 6 * p }];
  const rows = t.analyzeRun(s, marks, p);
  assert.deepEqual(rows.map((r) => r.actualFrames), [4, 0, 2]);
});

test('long frames are counted', () => {
  const p = 1000 / 60;
  assert.equal(t.countLongFrames([0, p, 2 * p, 4 * p, 5 * p], p), 1);
});
