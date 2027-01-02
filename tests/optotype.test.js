import test from 'node:test';
import assert from 'node:assert/strict';
import * as o from '../js/logic/optotype.js';

const near = (a, b, tol = 1e-4) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const sum = (f) => f.reduce((s, v) => s + v, 0);

// Draw the letter as text, one character per pixel, for whole-pixel sizes.
function picture(field, w, h) {
  const rows = [];
  for (let j = 0; j < h; j++) {
    let r = '';
    for (let i = 0; i < w; i++) r += field[j * w + i] > 0.5 ? '#' : '.';
    rows.push(r);
  }
  return rows;
}

test('the E is the standard 5 x 5 letter in all four directions', () => {
  const draw = (dir) => {
    const f = new Float32Array(25);
    o.addE(f, 5, 5, 0, 0, 1, dir);
    return picture(f, 5, 5);
  };
  assert.deepEqual(draw('right'), ['#####', '#....', '#####', '#....', '#####']);
  assert.deepEqual(draw('left'), ['#####', '....#', '#####', '....#', '#####']);
  assert.deepEqual(draw('down'), ['#####', '#.#.#', '#.#.#', '#.#.#', '#.#.#']);
  assert.deepEqual(draw('up'), ['#.#.#', '#.#.#', '#.#.#', '#.#.#', '#####']);
});

test('the letter covers 17 of 25 grid squares at any size and position', () => {
  for (const s of [1, 1.21, 1.5, 2, 2.37, 3.3]) {
    for (const [x0, y0] of [[4, 4], [4.5, 4.25], [3.9, 5.7]]) {
      for (const dir of o.DIRECTIONS) {
        const w = 40;
        const f = new Float32Array(w * w);
        o.addE(f, w, w, x0, y0, s, dir);
        near(sum(f), 17 * s * s, 1e-3);
      }
    }
  }
});

test('whole-pixel sizes on pixel boundaries have no gray edge pixels', () => {
  for (const s of [1, 2, 3]) {
    const { field } = o.letterField({ strokePx: s, direction: 'right' });
    assert.ok(field.every((v) => v === 0 || v === 1), `stroke ${s}`);
  }
});

test('in-between sizes have partly covered edge pixels', () => {
  const { field } = o.letterField({ strokePx: 1.5, direction: 'right' });
  assert.ok(field.some((v) => v > 0.01 && v < 0.99));
  assert.ok(field.every((v) => v >= 0 && v <= 1));
});

test('a half-pixel shift of a 1-pixel stroke gives two half-covered pixels', () => {
  const f = new Float32Array(10 * 10);
  // A single-stroke spine from x = 2.5 to 3.5. Row 3 crosses the spine between two arms.
  o.addE(f, 10, 10, 2.5, 2, 1, 'right');
  near(f[3 * 10 + 2], 0.5);
  near(f[3 * 10 + 3], 0.5);
  assert.equal(f[3 * 10 + 4], 0);
});

test('single letter field is centered with a clear margin', () => {
  const { field, w, h } = o.letterField({ strokePx: 2.4, direction: 'up' });
  assert.equal(w, h);
  for (let i = 0; i < w; i++) {
    assert.equal(field[i], 0);
    assert.equal(field[(h - 1) * w + i], 0);
    assert.equal(field[i * w], 0);
    assert.equal(field[i * w + w - 1], 0);
  }
  near(sum(field), 17 * 2.4 * 2.4, 1e-3);
});

test('crowded field: five letters, one letter width apart', () => {
  const s = 2;
  const { field, w } = o.letterField({
    strokePx: s, direction: 'right', crowd: { gapLetters: 1, directions: ['up', 'down', 'left', 'right'] },
  });
  near(sum(field), 5 * 17 * s * s, 1e-3);
  // Width: three letters and two gaps, plus the margin each side.
  const margin = Math.ceil(2 * s) + 2;
  assert.equal(w, 5 * (5 * s) + 2 * margin);
  // The gap column between the left letter and the middle letter is empty.
  const mid = Math.floor(w / 2);
  const gapX = margin + 5 * s + Math.floor((5 * s) / 2);
  assert.equal(field[mid * w + gapX], 0);
});

test('strip: snapping to whole pixels changes the in-between sizes only', () => {
  const strokes = [1, 1.21, 1.52, 2, 2.41];
  const dirs = ['right', 'up', 'left', 'down'];
  const aa = o.stripField(strokes, dirs);
  const crisp = o.stripField(strokes, dirs, { snapToPixels: true });
  assert.equal(aa.w, crisp.w);
  assert.deepEqual(crisp.strokes, [1, 1, 2, 2, 2]);
  assert.ok(crisp.field.every((v) => v === 0 || v === 1));
  near(sum(aa.field), 17 * strokes.reduce((t, s) => t + s * s, 0), 1e-2);
});

test('modulation for a dark letter is minus contrast times coverage', () => {
  const m = o.coverageToModulation(new Float32Array([0, 0.5, 1]), 0.4);
  assert.equal(m[0], 0);
  near(m[1], -0.2);
  near(m[2], -0.4);
});
