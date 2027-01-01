import test from 'node:test';
import assert from 'node:assert/strict';
import * as t from '../js/logic/timing.js';
import { CONFIG } from '../js/config.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('published durations become the published frame counts at 60 Hz', () => {
  assert.deepEqual(CONFIG.timing.targetMs.map((ms) => t.msToFrames(ms, 60)), [2, 4, 7]);
  assert.deepEqual(CONFIG.timing.gapMs.map((ms) => t.msToFrames(ms, 60)), [4, 5, 7, 9]);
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
  const rows = t.analyseRun(s, marks, p);
  assert.deepEqual(rows.map((r) => r.actualFrames), [2, 5, 2]);
  assert.ok(rows.every((r) => r.ok));
});

test('analysis: a dropped frame during the target shows up as an extra frame', () => {
  const p = 1000 / 60;
  const s = t.buildSchedule([{ name: 'target', frames: 2 }, { name: 'gap', frames: 5 }]);
  const marks = [{ index: 0, t: 0 }, { index: 1, t: 3 * p }, { index: 2, t: 7 * p }];
  const rows = t.analyseRun(s, marks, p);
  assert.equal(rows[0].actualFrames, 3);
  assert.equal(rows[0].ok, false);
  assert.equal(rows[1].actualFrames, 4);
});

test('analysis: a phase that was never drawn reports zero frames', () => {
  const p = 1000 / 60;
  const s = t.buildSchedule([{ name: 'a', frames: 2 }, { name: 'b', frames: 2 }, { name: 'c', frames: 2 }]);
  const marks = [{ index: 0, t: 0 }, { index: 2, t: 4 * p }, { index: 3, t: 6 * p }];
  const rows = t.analyseRun(s, marks, p);
  assert.deepEqual(rows.map((r) => r.actualFrames), [4, 0, 2]);
});

test('long frames are counted', () => {
  const p = 1000 / 60;
  assert.equal(t.countLongFrames([0, p, 2 * p, 4 * p, 5 * p], p), 1);
});
