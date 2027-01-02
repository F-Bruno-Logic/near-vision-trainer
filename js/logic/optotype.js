// Tumbling E on a 5 x 5 grid, with exact pixel coverage. No DOM access.
//
// "Coverage" is the fraction of each device pixel that the ideal letter covers
// (0 to 1). Luminance is then L0 * (1 - contrast * coverage), computed in linear light.
// The letter is made of axis-aligned rectangles, so coverage is computed exactly.

export const DIRECTIONS = ['right', 'down', 'left', 'up'];

// Rectangles [x0, y0, x1, y1] in stroke units for an E whose open side faces right.
const BASE_RECTS = [
  [0, 0, 1, 5], // spine
  [1, 0, 5, 1], // top arm
  [1, 2, 5, 3], // middle arm
  [1, 4, 5, 5], // bottom arm
];

// Rectangles for an E whose open side faces `direction`. y runs downward.
export function eRects(direction) {
  return BASE_RECTS.map(([x0, y0, x1, y1]) => {
    switch (direction) {
      case 'right': return [x0, y0, x1, y1];
      case 'left': return [5 - x1, y0, 5 - x0, y1];
      case 'down': return [y0, x0, y1, x1];
      case 'up': return [y0, 5 - x1, y1, 5 - x0];
      default: throw new RangeError(`unknown direction: ${direction}`);
    }
  });
}

// Add the coverage of one letter into `field` (width w, height h, row-major).
// (x0, y0) is the letter's top-left corner in pixels and may be fractional.
export function addE(field, w, h, x0, y0, strokePx, direction) {
  for (const [ux0, uy0, ux1, uy1] of eRects(direction)) {
    const rx0 = x0 + ux0 * strokePx;
    const rx1 = x0 + ux1 * strokePx;
    const ry0 = y0 + uy0 * strokePx;
    const ry1 = y0 + uy1 * strokePx;
    const i0 = Math.max(0, Math.floor(rx0));
    const i1 = Math.min(w - 1, Math.ceil(rx1) - 1);
    const j0 = Math.max(0, Math.floor(ry0));
    const j1 = Math.min(h - 1, Math.ceil(ry1) - 1);
    for (let j = j0; j <= j1; j++) {
      const oy = Math.min(j + 1, ry1) - Math.max(j, ry0);
      if (oy <= 0) continue;
      for (let i = i0; i <= i1; i++) {
        const ox = Math.min(i + 1, rx1) - Math.max(i, rx0);
        if (ox <= 0) continue;
        const k = j * w + i;
        field[k] = Math.min(1, field[k] + ox * oy);
      }
    }
  }
}

function isWhole(v) {
  return Math.abs(v - Math.round(v)) < 1e-6;
}

// Coverage field for a single letter, or a letter with four surrounding letters.
// crowd: null, or { gapLetters, directions: [left, right, above, below] }.
// A whole-pixel stroke lands exactly on pixel boundaries; other sizes are centered.
export function letterField({ strokePx, direction, crowd = null }) {
  const size = 5 * strokePx;
  const gap = crowd ? crowd.gapLetters * size : 0;
  const total = crowd ? size + 2 * (gap + size) : size;
  const margin = Math.ceil(2 * strokePx) + 2;
  const span = isWhole(total) ? Math.round(total) : Math.ceil(total);
  const w = span + 2 * margin;
  const h = w;
  const origin = (w - total) / 2;
  const field = new Float32Array(w * h);
  const mid = origin + (crowd ? size + gap : 0);
  addE(field, w, h, mid, mid, strokePx, direction);
  if (crowd) {
    const far = mid + size + gap;
    const [dl, dr, du, dd] = crowd.directions;
    addE(field, w, h, origin, mid, strokePx, dl);
    addE(field, w, h, far, mid, strokePx, dr);
    addE(field, w, h, mid, origin, strokePx, du);
    addE(field, w, h, mid, far, strokePx, dd);
  }
  return { field, w, h };
}

// Coverage field for a square block of n x n letters. directions runs row by row. The
// gap is from the edge of one letter to the edge of the next, in letter widths. With a
// whole-pixel stroke and a gap that comes to whole pixels, every letter lands exactly
// on pixel boundaries.
export function gridField({ strokePx, directions, gapLetters, n = 5 }) {
  if (directions.length !== n * n) throw new RangeError(`a block of ${n} x ${n} letters needs ${n * n} directions`);
  const size = 5 * strokePx;
  const pitch = size + gapLetters * size;
  const total = n * size + (n - 1) * gapLetters * size;
  const margin = Math.ceil(2 * strokePx) + 2;
  const span = isWhole(total) ? Math.round(total) : Math.ceil(total);
  const w = span + 2 * margin;
  const h = w;
  const origin = (w - total) / 2;
  const field = new Float32Array(w * h);
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      addE(field, w, h, origin + col * pitch, origin + row * pitch, strokePx, directions[row * n + col]);
    }
  }
  return { field, w, h, origin, pitch, size };
}

// A row of letters at the given stroke widths, for comparing sizes side by side.
// With snapToPixels true each stroke is rounded to whole pixels first (never below 1).
export function stripField(strokesPx, directions, { snapToPixels = false, padPx = 8 } = {}) {
  const strokes = strokesPx.map((s) => (snapToPixels ? Math.max(1, Math.round(s)) : s));
  const cell = Math.ceil(5 * Math.max(...strokesPx.map((s) => Math.max(1, Math.round(s))), ...strokesPx)) + 2 * padPx;
  const w = cell * strokes.length;
  const h = cell;
  const field = new Float32Array(w * h);
  strokes.forEach((s, n) => {
    const size = 5 * s;
    let x0 = n * cell + (cell - size) / 2;
    let y0 = (cell - size) / 2;
    if (isWhole(s)) {
      x0 = Math.round(x0);
      y0 = Math.round(y0);
    }
    addE(field, w, h, x0, y0, s, directions[n % directions.length]);
  });
  return { field, w, h, cell, strokes };
}

// Contrast modulation for a dark letter: m = -contrast * coverage.
export function coverageToModulation(coverage, contrast) {
  const out = new Float32Array(coverage.length);
  for (let i = 0; i < coverage.length; i++) {
    out[i] = coverage[i] === 0 ? 0 : -contrast * coverage[i];
  }
  return out;
}
