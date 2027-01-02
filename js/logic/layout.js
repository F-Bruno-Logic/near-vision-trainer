// Where the target, its flankers, and the patches that arrive after it go. No DOM access.
// Screen coordinates: x to the right, y downward, in degrees from the target center.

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

// Two neighbors side by side with the target: one each way across the bars.
export function sideOffsets(oriDeg, distanceDeg) {
  const b = acrossAxis(oriDeg);
  return [
    { xDeg: b.x * distanceDeg, yDeg: b.y * distanceDeg },
    { xDeg: -b.x * distanceDeg, yDeg: -b.y * distanceDeg },
  ];
}

// A cross of four neighbors: two in line with the bars, two side by side.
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

// The neighbors of one layout: 'flanked' or 'flankers' gives the two in line, 'cross'
// the four.
function neighborElements(cfg, spec, layout, contrast) {
  const distanceDeg = spec.flankerDistanceWavelengths / spec.sfCpd;
  const offsets = layout === 'cross' ? crossOffsets(spec.oriDeg, distanceDeg) : collinearOffsets(spec.oriDeg, distanceDeg);
  return scaled(offsets, cfg, spec, contrast);
}

// The flash that holds the target. `arrangement` is 'alone', 'flanked' (two neighbors
// in line) or 'cross' (four neighbors).
// With targetPresent false only the neighbors (if any) are returned.
// pedestalContrast, when given, is a patch at the target's place in every flash; the
// target is then that patch made stronger by targetContrast.
export function buildStimulus(cfg, spec) {
  const { sfCpd, oriDeg, targetContrast, targetPresent = true } = spec;
  if (!['alone', 'flanked', 'cross'].includes(spec.arrangement)) {
    throw new RangeError(`unknown arrangement: ${spec.arrangement}`);
  }
  const elements = spec.arrangement === 'alone' ? [] : neighborElements(cfg, spec, spec.arrangement, cfg.flankers.contrast);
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
//   after 'crowd-pair'  the crowd and, in the same picture, the two late neighbors in
//                     line with the stripes. The pair stays put; a crowd patch that
//                     would sit closer to one of the pair than
//                     crowding.pairClearanceWavelengths is left out
export function buildMask(cfg, spec, rand = Math.random) {
  const lambdaDeg = 1 / spec.sfCpd;
  if (spec.after === 'flankers' || spec.after === 'cross') {
    return neighborElements(cfg, spec, spec.after, cfg.mask.contrast);
  }
  if (isCrowd(spec.after)) {
    const jitterDeg = cfg.crowding.jitterWavelengths * lambdaDeg;
    const pair = spec.after === 'crowd-pair'
      ? collinearOffsets(spec.oriDeg, spec.flankerDistanceWavelengths * lambdaDeg)
      : [];
    const clearDeg = cfg.crowding.pairClearanceWavelengths * lambdaDeg;
    const offsets = crowdingOffsets(spec.crowdCount, spec.oriDeg, cfg.crowding.spacingWavelengths * lambdaDeg)
      .filter((o) => pair.every((p) => Math.hypot(o.xDeg - p.xDeg, o.yDeg - p.yDeg) >= clearDeg - 1e-9))
      .map((o) => ({ xDeg: o.xDeg + (2 * rand() - 1) * jitterDeg, yDeg: o.yDeg }));
    return [
      ...scaled(pair, cfg, spec, cfg.mask.contrast),
      ...scaled(offsets, cfg, spec, cfg.crowding.contrast),
    ];
  }
  throw new RangeError(`nothing follows the target: ${spec.after}`);
}

// Whether what follows the target is a crowd (with or without the late pair). A crowd
// is laid out afresh for every trial.
export function isCrowd(after) {
  return after === 'crowd' || after === 'crowd-pair';
}

// The same patches with no contrast: they add nothing to a picture but make it as
// large as the picture they came from, so two pictures line up side by side.
export function ghosts(elements) {
  return elements.map((el) => ({ ...el, contrast: 0 }));
}
