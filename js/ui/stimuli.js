// Ready-made pictures of the stimuli: letters and Gabor patches, drawn in linear light.

import { CONFIG } from '../config.js';
import { coverageToCanvas, renderElements } from './render.js';
import { letterField } from '../logic/optotype.js';
import { logMarToStrokePx } from '../logic/units.js';
import { buildStimulus, buildMask } from '../logic/layout.js';
import { fieldSizeFor } from '../logic/gabor.js';

const seed = () => Math.floor(Math.random() * 2 ** 31);

// One tumbling E, or an E with four others around it.
//   crowd: null, or { gapLetters, directions: [left, right, above, below] }
export function letterPicture(logMar, direction, contrast, ppd, crowd = null) {
  const { field, w, h } = letterField({ strokePx: logMarToStrokePx(logMar, ppd), direction, crowd });
  return coverageToCanvas(field, w, h, contrast, { dither: CONFIG.display.dither, seed: seed() });
}

// A Gabor stimulus: the target (when present) with its flankers or crowd.
// Returns null when there is nothing to draw (no target and no surround).
//   spec: { arrangement, sfCpd, oriDeg, targetContrast, flankerDistanceWavelengths, crowdCount, targetPresent }
export function gaborPicture(spec, ppd) {
  const elements = buildStimulus(CONFIG, spec);
  if (!elements.length) return null;
  return renderElements(elements, ppd, { dither: CONFIG.display.dither, seed: seed() });
}

// The backward mask for a Gabor stimulus.
export function maskPicture(spec, ppd) {
  return renderElements(buildMask(CONFIG, spec), ppd, { dither: CONFIG.display.dither, seed: seed() });
}

// Half the side, in device pixels, of the square that holds a Gabor stimulus and its mask.
export function gaborHalfExtentPx(spec, ppd, withMask) {
  const full = buildStimulus(CONFIG, { ...spec, targetContrast: 1, targetPresent: true });
  const a = fieldSizeFor(full, ppd);
  const b = withMask ? fieldSizeFor(buildMask(CONFIG, spec), ppd) : { w: 0, h: 0 };
  return Math.max(a.w, a.h, b.w, b.h) / 2;
}
