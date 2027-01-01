import test from 'node:test';
import assert from 'node:assert/strict';
import * as g from '../js/logic/gabor.js';
import * as l from '../js/logic/layout.js';
import { CONFIG } from '../js/config.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const el = (over = {}) => ({
  xDeg: 0, yDeg: 0, sfCpd: 4, oriDeg: 0, phaseDeg: 0, sigmaDeg: 0.25, contrast: 1, cutoffSigmas: 4, ...over,
});

test('gabor value: peak at the centre, envelope and carrier as the formula says', () => {
  near(g.gaborValue(0, 0, el()), 1);
  // Vertical bars: moving along y changes only the envelope.
  near(g.gaborValue(0, 0.25, el()), Math.exp(-0.5));
  // Half a wavelength across the bars flips the sign.
  near(g.gaborValue(0.125, 0, el()), -Math.exp(-(0.125 ** 2) / (2 * 0.25 ** 2)));
  // One full wavelength across: carrier back to +1.
  near(g.gaborValue(0.25, 0, el()), Math.exp(-0.5));
});

test('orientation: 0 is vertical bars, 90 is horizontal bars, 45 tilts clockwise', () => {
  // 90 degrees: moving along x changes only the envelope.
  near(g.gaborValue(0.125, 0, el({ oriDeg: 90 })), Math.exp(-(0.125 ** 2) / (2 * 0.25 ** 2)));
  // 45 degrees clockwise: the bar through the centre runs up and to the right (y is downward).
  const s = 0.1;
  near(g.gaborValue(s, -s, el({ oriDeg: 45 })), Math.exp(-(2 * s * s) / (2 * 0.25 ** 2)));
  assert.ok(g.gaborValue(s, s, el({ oriDeg: 45 })) < g.gaborValue(s, -s, el({ oriDeg: 45 })));
});

test('phase of 180 degrees inverts the patch', () => {
  near(g.gaborValue(0.03, 0.07, el({ phaseDeg: 180 })), -g.gaborValue(0.03, 0.07, el()));
});

test('rendered field: symmetric, zero outside the cut-off, peak near the contrast', () => {
  const ppd = 72.56;
  const e = el({ contrast: 0.6 });
  const { field, w, h } = g.renderField([e], ppd);
  assert.equal(w % 2, 0);
  assert.equal(w, h);
  assert.ok(w >= 2 * 4 * 0.25 * ppd);
  // Corners are outside the circular cut-off.
  assert.equal(field[0], 0);
  assert.equal(field[w - 1], 0);
  // Mirror symmetry left-right and top-bottom (cosine phase).
  for (let j = 0; j < h; j += 7) {
    for (let i = 0; i < w / 2; i += 5) {
      near(field[j * w + i], field[j * w + (w - 1 - i)], 1e-6);
      near(field[j * w + i], field[(h - 1 - j) * w + i], 1e-6);
    }
  }
  let peak = 0;
  for (const v of field) peak = Math.max(peak, v);
  assert.ok(peak > 0.59 && peak <= 0.6, `peak ${peak}`);
});

test('the patch edge is negligible at the 4 sigma cut-off', () => {
  assert.ok(0.6 * Math.exp(-(CONFIG.gabor.cutoffSigmas ** 2) / 2) < 0.001);
});

test('pixels per cycle', () => {
  near(g.pixelsPerCycle(8, 72.56), 9.07, 0.01);
});

test('collinear flankers sit along the bars', () => {
  const v = l.collinearOffsets(0, 0.75);
  near(v[0].xDeg, 0); near(v[0].yDeg, -0.75);
  near(v[1].xDeg, 0); near(v[1].yDeg, 0.75);
  const hz = l.collinearOffsets(90, 0.75);
  near(Math.abs(hz[0].xDeg), 0.75); near(hz[0].yDeg, 0, 1e-12);
  const d = l.collinearOffsets(45, 1);
  near(d[0].xDeg, Math.SQRT1_2); near(d[0].yDeg, -Math.SQRT1_2);
});

test('collinear flankers are in phase with the target along its bars', () => {
  // Along the bar axis the carrier does not change, so a flanker's bright bar lines up.
  for (const ori of CONFIG.gabor.orientationsDeg) {
    const [o] = l.collinearOffsets(ori, 0.5);
    const e = el({ oriDeg: ori });
    near(g.gaborValue(o.xDeg, o.yDeg, e), Math.exp(-(0.5 ** 2) / (2 * 0.25 ** 2)), 1e-9);
  }
});

test('flanked stimulus: target plus two flankers at the right distance and contrast', () => {
  const els = l.buildStimulus(CONFIG, {
    arrangement: 'flanked', sfCpd: 4, oriDeg: 0, targetContrast: 0.1, flankerDistanceWavelengths: 3,
  });
  assert.equal(els.length, 3);
  assert.equal(els[0].contrast, 0.1);
  near(els[0].sigmaDeg, 0.25);
  assert.equal(els[1].contrast, 0.6);
  near(Math.hypot(els[1].xDeg, els[1].yDeg), 0.75);
  near(Math.hypot(els[2].xDeg, els[2].yDeg), 0.75);
});

test('catch trial: the target is left out but the flankers stay', () => {
  const els = l.buildStimulus(CONFIG, {
    arrangement: 'flanked', sfCpd: 4, oriDeg: 90, targetContrast: 0.1, flankerDistanceWavelengths: 2, targetPresent: false,
  });
  assert.equal(els.length, 2);
  assert.ok(els.every((e) => e.contrast === 0.6));
  assert.equal(l.buildStimulus(CONFIG, { arrangement: 'alone', sfCpd: 4, oriDeg: 0, targetContrast: 0.1, targetPresent: false }).length, 0);
});

test('crowding: 4 to 11 flankers, distinct positions, none on the target', () => {
  for (let n = CONFIG.crowding.minFlankers; n <= CONFIG.crowding.maxFlankers; n++) {
    const offs = l.crowdingOffsets(n, 45, 0.75);
    assert.equal(offs.length, n);
    const keys = new Set(offs.map((o) => `${o.xDeg.toFixed(6)},${o.yDeg.toFixed(6)}`));
    assert.equal(keys.size, n);
    for (const o of offs) assert.ok(Math.hypot(o.xDeg, o.yDeg) >= 0.75 - 1e-9);
  }
  assert.throws(() => l.crowdingOffsets(13, 0, 1));
});

test('mask: a Gabor at the target position, with flankers only in the flanked condition', () => {
  const alone = l.buildMask(CONFIG, { arrangement: 'alone', sfCpd: 4, oriDeg: 0 });
  assert.equal(alone.length, 1);
  assert.equal(alone[0].contrast, CONFIG.mask.contrast);
  assert.equal(alone[0].xDeg, 0);
  const flanked = l.buildMask(CONFIG, { arrangement: 'flanked', sfCpd: 4, oriDeg: 0, flankerDistanceWavelengths: 3 });
  assert.equal(flanked.length, 3);
});

test('field size grows to hold the flankers', () => {
  const ppd = 72.56;
  const alone = g.fieldSizeFor(l.buildStimulus(CONFIG, { arrangement: 'alone', sfCpd: 2, oriDeg: 0, targetContrast: 0.5 }), ppd);
  const flanked = g.fieldSizeFor(l.buildStimulus(CONFIG, {
    arrangement: 'flanked', sfCpd: 2, oriDeg: 0, targetContrast: 0.5, flankerDistanceWavelengths: 4,
  }), ppd);
  assert.equal(alone.w, alone.h);
  assert.equal(flanked.w, alone.w);
  assert.ok(flanked.h >= alone.h + 2 * 4 * 0.5 * ppd - 2);
});
