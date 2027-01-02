// Where the target, its flankers, and the patches that arrive after it go. No DOM access.
// Screen coordinates: x to the right, y downward, in degrees from the target centre.

const RAD = Math.PI / 180;

// Unit vector along the bars of a Gabor with this orientation (0 = vertical bars).
export function barAxis(oriDeg) {
  const th = oriDeg * RAD;
  return { x: Math.sin(th), y: -Math.cos(th) };
}

// Unit vector across the bars.
export function acrossAxis(oriDeg) {
  const th = oriDeg * RAD;
  return { x: Math.cos(th), y: Math.sin(th) };
}

// Two flankers, collinear with the target: one each way along the bars.
export function collinearOffsets(oriDeg, distanceDeg) {
  const a = barAxis(oriDeg);
  return [
    { xDeg: a.x * distanceDeg, yDeg: a.y * distanceDeg },
    { xDeg: -a.x * distanceDeg, yDeg: -a.y * distanceDeg },
  ];
}

// Two neighbours side by side with the target: one each way across the bars.
export function sideOffsets(oriDeg, distanceDeg) {
  const b = acrossAxis(oriDeg);
  return [
    { xDeg: b.x * distanceDeg, yDeg: b.y * distanceDeg },
    { xDeg: -b.x * distanceDeg, yDeg: -b.y * distanceDeg },
  ];
}

// A cross of four neighbours: two in line with the bars, two side by side.
export function crossOffsets(oriDeg, distanceDeg) {
  return [...collinearOffsets(oriDeg, distanceDeg), ...sideOffsets(oriDeg, distanceDeg)];
}

// Grid steps (along the bars, across the bars) in the order they are filled.
export const CROWD_GRID_ORDER = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [-1, -1], [1, -1], [-1, 1],
  [2, 0], [-2, 0], [0, 2], [0, -2],
];

export function crowdingOffsets(count, oriDeg, spacingDeg) {
  if (count > CROWD_GRID_ORDER.length) {
    throw new RangeError(`crowding supports at most ${CROWD_GRID_ORDER.length} flankers`);
  }
  const a = barAxis(oriDeg);
  const b = acrossAxis(oriDeg);
  return CROWD_GRID_ORDER.slice(0, count).map(([p, q]) => ({
    xDeg: spacingDeg * (p * a.x + q * b.x),
    yDeg: spacingDeg * (p * a.y + q * b.y),
  }));
}

export function gaborElement(cfg, { sfCpd, oriDeg, contrast, xDeg = 0, yDeg = 0 }) {
  return {
    xDeg,
    yDeg,
    sfCpd,
    oriDeg,
    contrast,
    phaseDeg: cfg.gabor.phaseDeg,
    sigmaDeg: cfg.gabor.sigmaWavelengths / sfCpd,
    cutoffSigmas: cfg.gabor.cutoffSigmas,
  };
}

const scaled = (offsets, cfg, spec, contrast) => offsets.map((o) =>
  gaborElement(cfg, { sfCpd: spec.sfCpd, oriDeg: spec.oriDeg, contrast, ...o }));

// The neighbours of one layout: 'flanked' or 'flankers' gives the two in line, 'cross'
// the four.
function neighbourElements(cfg, spec, layout, contrast) {
  const distanceDeg = spec.flankerDistanceWavelengths / spec.sfCpd;
  const offsets = layout === 'cross' ? crossOffsets(spec.oriDeg, distanceDeg) : collinearOffsets(spec.oriDeg, distanceDeg);
  return scaled(offsets, cfg, spec, contrast);
}

// The flash that holds the target. `arrangement` is 'alone', 'flanked' (two neighbours
// in line) or 'cross' (four neighbours).
// With targetPresent false only the neighbours (if any) are returned.
// pedestalContrast, when given, is a patch at the target's place in every flash; the
// target is then that patch made stronger by targetContrast.
export function buildStimulus(cfg, spec) {
  const { sfCpd, oriDeg, targetContrast, targetPresent = true } = spec;
  if (!['alone', 'flanked', 'cross'].includes(spec.arrangement)) {
    throw new RangeError(`unknown arrangement: ${spec.arrangement}`);
  }
  const elements = spec.arrangement === 'alone' ? [] : neighbourElements(cfg, spec, spec.arrangement, cfg.flankers.contrast);
  const middle = (spec.pedestalContrast || 0) + (targetPresent ? targetContrast : 0);
  if (middle > 0) {
    elements.unshift(gaborElement(cfg, { sfCpd, oriDeg, contrast: middle }));
  }
  return elements;
}

// What arrives after the target (the backward mask). Nothing is ever placed on the
// target itself.
//   after 'flankers'  two patches where collinear flankers sit
//   after 'cross'     four patches, two in line and two side by side
//   after 'crowd'     the crowd around the empty middle, each patch moved sideways by a
//                     random amount up to crowding.jitterWavelengths (rand gives 0 to 1)
export function buildMask(cfg, spec, rand = Math.random) {
  const lambdaDeg = 1 / spec.sfCpd;
  if (spec.after === 'flankers' || spec.after === 'cross') {
    return neighbourElements(cfg, spec, spec.after, cfg.mask.contrast);
  }
  if (spec.after === 'crowd') {
    const jitterDeg = cfg.crowding.jitterWavelengths * lambdaDeg;
    const offsets = crowdingOffsets(spec.crowdCount, spec.oriDeg, cfg.crowding.spacingWavelengths * lambdaDeg)
      .map((o) => ({ xDeg: o.xDeg + (2 * rand() - 1) * jitterDeg, yDeg: o.yDeg }));
    return scaled(offsets, cfg, spec, cfg.crowding.contrast);
  }
  throw new RangeError(`nothing follows the target: ${spec.after}`);
}

// The same patches with no contrast: they add nothing to a picture but make it as
// large as the picture they came from, so two pictures line up side by side.
export function ghosts(elements) {
  return elements.map((el) => ({ ...el, contrast: 0 }));
}
