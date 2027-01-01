import test from 'node:test';
import assert from 'node:assert/strict';
import * as u from '../js/logic/units.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('at 40 cm, 1 mm is 8.594 arcminutes (the brief\'s figure)', () => {
  near(u.arcminPerMm(400), 8.594, 0.001);
  near(u.mmPerDeg(400), 6.9813, 0.0001);
});

test('ppi and pixels per millimetre convert both ways', () => {
  near(u.pxPerMmFromPpi(264), 10.3937, 0.0001);
  near(u.ppiFromPxPerMm(u.pxPerMmFromPpi(260)), 260, 1e-9);
});

test('card calibration: a 264 ppi iPad at devicePixelRatio 2', () => {
  // An 85.60 mm card is 889.7 device pixels, so 444.85 CSS pixels at ratio 2.
  const cssWidth = (85.6 * 264) / 25.4 / 2;
  near(u.ppiFromPxPerMm(u.pxPerMmFromCard(cssWidth, 2, 85.6)), 264, 1e-9);
});

test('pixels per degree on the iPad at 40 cm', () => {
  near(u.pxPerDeg(u.pxPerMmFromPpi(264), 400), 72.56, 0.01);
});

test('logMAR is log10 of the stroke in arcminutes', () => {
  near(u.logMarToStrokeArcmin(0), 1);
  near(u.logMarToStrokeArcmin(0.3), 1.9953, 0.0001);
  near(u.strokeArcminToLogMar(10), 1);
  const ppd = u.pxPerDeg(u.pxPerMmFromPpi(264), 400);
  near(u.logMarToStrokePx(0, ppd), 1.2094, 0.0005);
  near(u.strokePxToLogMar(u.logMarToStrokePx(0.45, ppd), ppd), 0.45, 1e-9);
});

test('size grid: snapping and the smallest drawable size', () => {
  assert.equal(u.snapLogMar(0.3000000004), 0.3);
  assert.equal(u.snapLogMar(0.12), 0.1);
  assert.equal(u.snapLogMar(-0.074), -0.05);
  const ppd = u.pxPerDeg(u.pxPerMmFromPpi(264), 400);
  // One pixel is logMAR -0.083 on the iPad, so the smallest on-grid size is -0.05.
  near(u.strokePxToLogMar(1, ppd), -0.0826, 0.0005);
  assert.equal(u.minLogMarForDisplay(ppd), -0.05);
  assert.ok(u.logMarToStrokePx(u.minLogMarForDisplay(ppd), ppd) >= 1);
});

test('minLogMarForDisplay never returns a stroke under one pixel, for any screen', () => {
  for (const ppi of [96, 132, 160, 220, 264, 326, 460]) {
    const ppd = u.pxPerDeg(u.pxPerMmFromPpi(ppi), 400);
    const min = u.minLogMarForDisplay(ppd);
    assert.ok(u.logMarToStrokePx(min, ppd) >= 1 - 1e-9, `ppi ${ppi}`);
    assert.ok(u.logMarToStrokePx(min - 0.05, ppd) < 1, `ppi ${ppi} could go one step smaller`);
  }
});

test('logMarSteps runs from largest to smallest in 0.05 steps', () => {
  assert.deepEqual(u.logMarSteps(0.2, 0), [0.2, 0.15, 0.1, 0.05, 0]);
  assert.deepEqual(u.logMarSteps(0.05, -0.05), [0.05, 0, -0.05]);
});

test('Snellen-style fractions', () => {
  assert.equal(u.formatSnellen(0), '20/20');
  assert.equal(u.formatSnellen(0.3), '20/40');
  assert.equal(u.formatSnellen(1), '20/200');
  assert.equal(u.formatSnellen(-0.1), '20/16');
});
