// Ready-made pictures of the stimuli: letters and Gabor patches, drawn in linear light.

import { CONFIG } from '../config.js';
import { coverageToCanvas, renderElements } from './render.js';
import { letterField, gridField } from '../logic/optotype.js';
import { logMarToStrokePx } from '../logic/units.js';
import { buildStimulus, buildMask, ghosts } from '../logic/layout.js';
import { fieldSizeFor } from '../logic/gabor.js';

const seed = () => Math.floor(Math.random() * 2 ** 31);

// One tumbling E, or an E with four others around it.
//   crowd: null, or { gapLetters, directions: [left, right, above, below] }
export function letterPicture(logMar, direction, contrast, ppd, crowd = null) {
  const { field, w, h } = letterField({ strokePx: logMarToStrokePx(logMar, ppd), direction, crowd });
  return coverageToCanvas(field, w, h, contrast, { dither: CONFIG.display.dither, seed: seed() });
}

// A square block of tumbling Es at a whole-pixel stroke; directions runs row by row.
export function letterGridPicture(strokePx, directions, gapLetters, contrast) {
  const n = Math.round(Math.sqrt(directions.length));
  const { field, w, h } = gridField({ strokePx, directions, gapLetters, n });
  return coverageToCanvas(field, w, h, contrast, { dither: CONFIG.display.dither, seed: seed() });
}

const draw = (elements, ppd) => renderElements(elements, ppd, { dither: CONFIG.display.dither, seed: seed() });

// The flash that holds the target: the target (when present) with its flankers.
// Returns null when there is nothing to draw (no target and no flankers).
//   spec: { arrangement, after, sfCpd, oriDeg, targetContrast, flankerDistanceWavelengths, crowdCount, targetPresent }
export function gaborPicture(spec, ppd) {
  const elements = buildStimulus(CONFIG, spec);
  if (!elements.length) return null;
  return draw(elements, ppd);
}

// What arrives after the target. The crowd is laid out afresh on every call.
export function maskPicture(spec, ppd) {
  return draw(buildMask(CONFIG, spec), ppd);
}

// Half the side, in device pixels, of the square that holds the target flash and
// whatever follows it.
export function gaborHalfExtentPx(spec, ppd) {
  const full = buildStimulus(CONFIG, { ...spec, targetContrast: 1, targetPresent: true });
  const a = fieldSizeFor(full, ppd);
  // rand = 1 gives the largest sideways shift of the crowd.
  const b = spec.after ? fieldSizeFor(buildMask(CONFIG, spec, () => 1), ppd) : { w: 0, h: 0 };
  return Math.max(a.w, a.h, b.w, b.h) / 2;
}

// Two pictures of the same size for an instruction card: the target flash with a
// strong target, and what follows it (null when nothing does).
export function examplePictures(spec, ppd, targetContrast) {
  const first = buildStimulus(CONFIG, { ...spec, targetContrast, targetPresent: true });
  if (!spec.after) return { first: draw(first, ppd), then: null };
  const then = buildMask(CONFIG, spec, () => 0.5);
  return { first: draw([...first, ...ghosts(then)], ppd), then: draw([...then, ...ghosts(first)], ppd) };
}
