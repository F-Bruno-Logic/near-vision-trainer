import test from 'node:test';
import assert from 'node:assert/strict';
import * as g from '../js/logic/gabor.js';
import * as l from '../js/logic/layout.js';
import { CONFIG } from '../js/config.js';
import { mulberry32 } from '../js/logic/dither.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const el = (over = {}) => ({
  xDeg: 0, yDeg: 0, sfCpd: 4, oriDeg: 0, phaseDeg: 0, sigmaDeg: 0.25, contrast: 1, cutoffSigmas: 4, ...over,
});

test('gabor value: peak at the center, envelope and carrier as the formula says', () => {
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
  // 45 degrees clockwise: the bar through the center runs up and to the right (y is downward).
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

test('patch shape as in the original: exp(-r^2 / wavelength^2), ending 2 wavelengths out', () => {
  const sfCpd = 2;
  const lambda = 1 / sfCpd;
  const e = l.gaborElement(CONFIG, { sfCpd, oriDeg: 0, contrast: 1 });
  near(e.sigmaDeg, lambda / Math.SQRT2, 1e-9);
  near(e.cutoffSigmas * e.sigmaDeg, 2 * lambda, 1e-9);
  // Along the bars the carrier is 1, so the value is the envelope alone.
  for (const r of [0.25, 0.5, 1, 1.5]) {
    near(g.gaborValue(0, r * lambda, e), Math.exp(-(r * r)), 1e-9);
  }
  // At the edge the envelope is down to 1.8%: about 1% contrast for a 60% patch.
  near(Math.exp(-(CONFIG.gabor.cutoffSigmas ** 2) / 2), Math.exp(-4), 1e-9);
  assert.ok(0.6 * Math.exp(-4) < 0.012);
  // About 30% narrower than the earlier one-wavelength sigma.
  near(CONFIG.gabor.sigmaWavelengths, 0.7071, 1e-4);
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
  near(els[0].sigmaDeg, 0.25 * CONFIG.gabor.sigmaWavelengths);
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

const clearOfTarget = (els, sfCpd) => {
  // No patch reaches the middle: each center is further away than the patch's own
  // cut-off radius would need to cover it with anything but its faint skirt.
  for (const e of els) assert.ok(Math.hypot(e.xDeg, e.yDeg) >= 2 / sfCpd - 1e-9, 'a patch sits on the target');
};

test('what follows the target, late neighbors: two patches beside the middle, none on it', () => {
  for (const arrangement of ['alone', 'flanked']) {
    for (const oriDeg of CONFIG.gabor.orientationsDeg) {
      const spec = { arrangement, after: 'flankers', sfCpd: 4, oriDeg, flankerDistanceWavelengths: 3 };
      const mask = l.buildMask(CONFIG, spec);
      assert.equal(mask.length, 2);
      for (const e of mask) {
        assert.equal(e.contrast, CONFIG.mask.contrast);
        assert.equal(e.oriDeg, oriDeg);
        assert.equal(e.sfCpd, 4);
        near(Math.hypot(e.xDeg, e.yDeg), 0.75);
      }
      near(mask[0].xDeg + mask[1].xDeg, 0); near(mask[0].yDeg + mask[1].yDeg, 0);
      clearOfTarget(mask, 4);
      // The late pair sits exactly where the flankers of the target flash sit.
      const flankers = l.buildStimulus(CONFIG, { ...spec, arrangement: 'flanked', targetPresent: false });
      assert.deepEqual(mask.map((e) => [e.xDeg, e.yDeg]), flankers.map((e) => [e.xDeg, e.yDeg]));
    }
  }
});

test('what follows the target, crowd: a 3 by 3 grid with an empty middle, shifted sideways', () => {
  const spec = { arrangement: 'alone', after: 'crowd', sfCpd: 2, oriDeg: 0, crowdCount: 8 };
  const spacing = CONFIG.crowding.spacingWavelengths / 2;
  const jitter = CONFIG.crowding.jitterWavelengths / 2;
  const still = l.buildMask(CONFIG, spec, () => 0.5);
  assert.equal(still.length, 8);
  const places = new Set(still.map((e) => `${Math.round(e.xDeg / spacing)},${Math.round(e.yDeg / spacing)}`));
  assert.equal(places.size, 8);
  assert.ok(!places.has('0,0'), 'the middle is empty');
  for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (a || b) assert.ok(places.has(`${a},${b}`));
  clearOfTarget(still, 2);

  const rand = mulberry32(5);
  const seen = new Set();
  for (let n = 0; n < 50; n++) {
    const moved = l.buildMask(CONFIG, spec, rand);
    moved.forEach((e, i) => {
      assert.equal(e.yDeg, still[i].yDeg, 'the shift is sideways only');
      assert.ok(Math.abs(e.xDeg - still[i].xDeg) <= jitter + 1e-9);
      assert.equal(e.contrast, CONFIG.crowding.contrast);
      seen.add(e.xDeg.toFixed(4));
    });
    clearOfTarget(moved, 2);
  }
  assert.ok(seen.size > 100, 'each patch moves by its own amount, afresh each time');
});

test('what follows the target, crowd with the late pair: one picture, the pair steady, no two patches smeared together', () => {
  const base = { arrangement: 'flanked', after: 'crowd-pair', sfCpd: 2, oriDeg: 0, crowdCount: 8 };
  const lambda = 1 / base.sfCpd;
  const clear = CONFIG.crowding.pairClearanceWavelengths * lambda;
  // How many crowd patches stay, by the distance of the pair: at the crowd's own spacing
  // (4) and one stripe-width inside it (3) the pair takes the two in-line places; farther
  // in, all eight stay.
  const expectCrowd = { 4: 6, 3: 6, 2: 6, 1.5: 6 };
  for (const dist of CONFIG.flankers.distancesWavelengths) {
    const spec = { ...base, flankerDistanceWavelengths: dist };
    const still = l.buildMask(CONFIG, spec, () => 0.5);
    const pair = still.slice(0, 2);
    const crowd = still.slice(2);
    assert.equal(crowd.length, expectCrowd[dist], `crowd patches kept at distance ${dist}`);
    // The pair sits exactly where the neighbors of the target flash sit.
    const flankers = l.buildStimulus(CONFIG, { ...spec, targetPresent: false });
    assert.deepEqual(pair.map((e) => [e.xDeg, e.yDeg]), flankers.map((e) => [e.xDeg, e.yDeg]));
    for (const e of pair) assert.equal(e.contrast, CONFIG.mask.contrast);
    for (const c of crowd) {
      assert.equal(c.contrast, CONFIG.crowding.contrast);
      for (const p of pair) assert.ok(Math.hypot(c.xDeg - p.xDeg, c.yDeg - p.yDeg) >= clear - 1e-9);
    }
    clearOfTarget(crowd, 2);
    // The pair never moves; the crowd patches do, sideways only.
    const rand = mulberry32(9);
    for (let n = 0; n < 20; n++) {
      const moved = l.buildMask(CONFIG, spec, rand);
      assert.deepEqual(moved.slice(0, 2), pair);
      moved.slice(2).forEach((e, i) => assert.equal(e.yDeg, crowd[i].yDeg));
    }
  }
  // Turned stripes turn the whole picture with them.
  const turned = l.buildMask(CONFIG, { ...base, oriDeg: 90, flankerDistanceWavelengths: 3 }, () => 0.5);
  assert.equal(turned.length, 8);
  near(Math.abs(turned[0].xDeg), 3 * lambda); near(turned[0].yDeg, 0);
  // The crowd alone is unchanged by the pair's distance.
  const alone = (dist) => l.buildMask(CONFIG, { ...base, after: 'crowd', flankerDistanceWavelengths: dist }, () => 0.5);
  assert.deepEqual(alone(2), alone(4));
  assert.equal(alone(2).length, 8);
  assert.ok(l.isCrowd('crowd') && l.isCrowd('crowd-pair') && !l.isCrowd('flankers') && !l.isCrowd(null));
});

test('the target flash never holds a crowd, and an exercise with nothing after it has no mask', () => {
  assert.throws(() => l.buildStimulus(CONFIG, { arrangement: 'crowded', sfCpd: 2, oriDeg: 0, targetContrast: 0.1, crowdCount: 8 }));
  assert.throws(() => l.buildMask(CONFIG, { arrangement: 'alone', after: null, sfCpd: 2, oriDeg: 0 }));
});

test('ghosts keep the places and take away the contrast', () => {
  const mask = l.buildMask(CONFIG, { arrangement: 'alone', after: 'flankers', sfCpd: 2, oriDeg: 0, flankerDistanceWavelengths: 4 });
  const empty = l.ghosts(mask);
  assert.ok(empty.every((e) => e.contrast === 0));
  assert.deepEqual(g.fieldSizeFor(empty, 72.56), g.fieldSizeFor(mask, 72.56));
  const { field } = g.renderField(empty, 72.56);
  assert.ok(field.every((v) => v === 0));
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
