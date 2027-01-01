// Turning computed fields into canvases, one canvas pixel per device pixel.

import { CONFIG } from '../config.js';
import { modulationToCodes, mulberry32 } from '../logic/dither.js';
import { renderField } from '../logic/gabor.js';
import { coverageToModulation } from '../logic/optotype.js';

export const BG = CONFIG.display.backgroundCode;
export const BG_CSS = `rgb(${BG}, ${BG}, ${BG})`;

export function dpr() {
  return window.devicePixelRatio || 1;
}

// A canvas whose backing store is w x h device pixels and whose on-screen size is
// exactly that many device pixels (CSS size = device pixels / devicePixelRatio).
export function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  sizeToDevicePixels(canvas);
  return canvas;
}

export function sizeToDevicePixels(canvas, scale = 1) {
  canvas.style.width = `${(canvas.width * scale) / dpr()}px`;
  canvas.style.height = `${(canvas.height * scale) / dpr()}px`;
  canvas.classList.add('stim');
}

// Grey levels (one per pixel) -> canvas.
export function codesToCanvas(codes, w, h) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(w, h);
  const data = image.data;
  for (let i = 0, j = 0; i < codes.length; i++, j += 4) {
    const v = codes[i];
    data[j] = v;
    data[j + 1] = v;
    data[j + 2] = v;
    data[j + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

// Contrast modulation -> canvas, through linear light and the dither.
export function modulationToCanvas(field, w, h, { dither = CONFIG.display.dither, seed = 1 } = {}) {
  const codes = modulationToCodes(field, BG, { dither, rand: mulberry32(seed) });
  return codesToCanvas(codes, w, h);
}

// Gabor elements -> pre-rendered canvas.
export function renderElements(elements, ppd, options) {
  if (elements.length === 0) {
    const blank = makeCanvas(2, 2);
    const ctx = blank.getContext('2d');
    ctx.fillStyle = BG_CSS;
    ctx.fillRect(0, 0, 2, 2);
    return blank;
  }
  const { field, w, h } = renderField(elements, ppd);
  return modulationToCanvas(field, w, h, options);
}

// Letter coverage -> pre-rendered canvas of a dark letter at the given Weber contrast.
export function coverageToCanvas(coverage, w, h, contrast, options) {
  return modulationToCanvas(coverageToModulation(coverage, contrast), w, h, options);
}

// An enlarged copy with hard pixel edges, so individual device pixels can be seen.
export function magnified(source, factor) {
  const copy = makeCanvas(source.width, source.height);
  copy.getContext('2d').drawImage(source, 0, 0);
  sizeToDevicePixels(copy, factor);
  copy.classList.add('magnified');
  return copy;
}
