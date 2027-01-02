// Turning linear luminance into 8-bit gray levels, with noise dithering. No DOM access.

import { CODE_TO_LINEAR, srgbEncode } from './color.js';

// Small seeded random generator, so a stimulus can be rebuilt exactly.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const EPS = 1e-9;

// Pick one of the two gray levels around `linear`. `u` is a random number in [0, 1).
// The probability of the upper level is set so that the average over many pixels
// equals `linear` in linear light (not in encoded units).
export function ditherLinearToCode(linear, u) {
  if (linear <= 0) return 0;
  if (linear >= 1) return 255;
  let k = Math.floor(srgbEncode(linear) * 255);
  if (k >= 255) return 255;
  // Guard against rounding in the encode step putting us one level off.
  if (linear < CODE_TO_LINEAR[k] && k > 0) k -= 1;
  else if (linear >= CODE_TO_LINEAR[k + 1]) k += 1;
  if (k >= 255) return 255;
  const lo = CODE_TO_LINEAR[k];
  const hi = CODE_TO_LINEAR[k + 1];
  const p = (linear - lo) / (hi - lo);
  if (p <= EPS) return k;
  if (p >= 1 - EPS) return k + 1;
  return u < p ? k + 1 : k;
}

export function nearestCode(linear) {
  if (linear <= 0) return 0;
  if (linear >= 1) return 255;
  return Math.round(srgbEncode(linear) * 255);
}

// `modulation` holds m for each pixel, where luminance = L0 * (1 + m) and L0 is the
// luminance of the background gray level. Returns one gray level per pixel.
// A pixel with m exactly 0 always gets the background level itself.
export function modulationToCodes(modulation, backgroundCode, { dither = true, rand = Math.random } = {}) {
  const l0 = CODE_TO_LINEAR[backgroundCode];
  const out = new Uint8ClampedArray(modulation.length);
  for (let i = 0; i < modulation.length; i++) {
    const m = modulation[i];
    if (m === 0) {
      out[i] = backgroundCode;
      continue;
    }
    const linear = l0 * (1 + m);
    out[i] = dither ? ditherLinearToCode(linear, rand()) : nearestCode(linear);
  }
  return out;
}

// Peak size of a contrast `c` pattern, measured in gray levels above the background.
export function contrastInGrayLevels(contrast, backgroundCode) {
  const l0 = CODE_TO_LINEAR[backgroundCode];
  const step = CODE_TO_LINEAR[backgroundCode + 1] - l0;
  return (contrast * l0) / step;
}
