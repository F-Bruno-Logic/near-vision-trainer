import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../js/logic/color.js';
import * as d from '../js/logic/dither.js';
import { CONFIG } from '../js/config.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('sRGB encode and decode are inverses and hit the known points', () => {
  assert.equal(c.srgbEncode(0), 0);
  assert.equal(c.srgbEncode(1), 1);
  near(c.srgbEncode(0.5), 0.7354, 0.0001);
  near(c.srgbDecode(0.5), 0.2140, 0.0001);
  for (let v = 0; v <= 1; v += 0.01) near(c.srgbDecode(c.srgbEncode(v)), v, 1e-12);
  for (let code = 0; code < 256; code++) near(c.linearToCodeExact(c.codeToLinear(code)), code, 1e-9);
});

test('linear mid-grey falls between levels 187 and 188; the background is level 188', () => {
  near(c.linearToCodeExact(0.5), 187.5, 0.05);
  assert.equal(CONFIG.display.backgroundCode, 188);
  near(c.codeToLinear(188), 0.503, 0.001);
});

test('one grey level at the background is about 1.2% of its luminance', () => {
  near(c.contrastStepAtCode(188), 0.0118, 0.0005);
  // So a 1% Gabor peaks at less than one grey level.
  const levels = d.contrastInGreyLevels(0.01, 188);
  assert.ok(levels > 0.7 && levels < 1, `1% contrast is ${levels} grey levels`);
});

test('mulberry32 is repeatable and stays in [0, 1)', () => {
  const a = d.mulberry32(42);
  const b = d.mulberry32(42);
  for (let i = 0; i < 1000; i++) {
    const v = a();
    assert.equal(v, b());
    assert.ok(v >= 0 && v < 1);
  }
});

test('dither only ever picks one of the two neighbouring levels', () => {
  const l0 = c.codeToLinear(188);
  const l1 = c.codeToLinear(189);
  const target = l0 + 0.3 * (l1 - l0);
  assert.equal(d.ditherLinearToCode(target, 0), 189);
  assert.equal(d.ditherLinearToCode(target, 0.29), 189);
  assert.equal(d.ditherLinearToCode(target, 0.31), 188);
  assert.equal(d.ditherLinearToCode(target, 0.999), 188);
});

test('a luminance that is exactly a grey level is never dithered', () => {
  for (const code of [0, 1, 100, 187, 188, 189, 254, 255]) {
    for (const u of [0, 0.5, 0.999999]) {
      assert.equal(d.ditherLinearToCode(c.codeToLinear(code), u), code);
    }
  }
});

test('dithered mean matches the requested luminance in linear light', () => {
  const rand = d.mulberry32(7);
  const l0 = c.codeToLinear(188);
  for (const contrast of [0.01, 0.004, -0.01, 0.0173]) {
    const target = l0 * (1 + contrast);
    let sum = 0;
    const n = 200000;
    for (let i = 0; i < n; i++) sum += c.codeToLinear(d.ditherLinearToCode(target, rand()));
    const achieved = sum / n / l0 - 1;
    near(achieved, contrast, 0.0002);
  }
});

test('without dither a 0.4% step vanishes; with dither it survives on average', () => {
  const n = 100000;
  const mod = new Float32Array(n).fill(0.004);
  const flat = d.modulationToCodes(mod, 188, { dither: false });
  assert.ok(flat.every((v) => v === 188));
  const noisy = d.modulationToCodes(mod, 188, { dither: true, rand: d.mulberry32(3) });
  const l0 = c.codeToLinear(188);
  let sum = 0;
  for (const v of noisy) sum += c.codeToLinear(v);
  near(sum / n / l0 - 1, 0.004, 0.0003);
});

test('zero modulation always gives the background level, with or without dither', () => {
  const mod = new Float32Array(5000);
  for (const dither of [true, false]) {
    const codes = d.modulationToCodes(mod, 188, { dither, rand: d.mulberry32(1) });
    assert.ok(codes.every((v) => v === 188));
  }
});

test('modulation is clipped to black and white', () => {
  const codes = d.modulationToCodes(new Float32Array([-1, -2, 1, 5]), 188, { dither: true, rand: d.mulberry32(1) });
  assert.deepEqual([...codes], [0, 0, 255, 255]);
});
