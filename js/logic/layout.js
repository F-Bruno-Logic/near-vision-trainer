// Where the target, flankers, crowding patches and mask go. No DOM access.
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

function surroundElements(cfg, { arrangement, sfCpd, oriDeg, flankerDistanceWavelengths, crowdCount }) {
  const lambdaDeg = 1 / sfCpd;
  if (arrangement === 'flanked') {
    return collinearOffsets(oriDeg, flankerDistanceWavelengths * lambdaDeg).map((o) =>
      gaborElement(cfg, { sfCpd, oriDeg, contrast: cfg.flankers.contrast, ...o }),
    );
  }
  if (arrangement === 'crowded') {
    return crowdingOffsets(crowdCount, oriDeg, cfg.crowding.spacingWavelengths * lambdaDeg).map((o) =>
      gaborElement(cfg, { sfCpd, oriDeg, contrast: cfg.crowding.contrast, ...o }),
    );
  }
  if (arrangement === 'alone') return [];
  throw new RangeError(`unknown arrangement: ${arrangement}`);
}

// The target interval. `arrangement` is 'alone', 'flanked' or 'crowded'.
// With targetPresent false (a catch trial) only the surround is returned.
export function buildStimulus(cfg, spec) {
  const { sfCpd, oriDeg, targetContrast, targetPresent = true } = spec;
  const elements = surroundElements(cfg, spec);
  if (targetPresent && targetContrast > 0) {
    elements.unshift(gaborElement(cfg, { sfCpd, oriDeg, contrast: targetContrast }));
  }
  return elements;
}

// The backward mask: a Gabor at the target position, plus the flankers when present.
export function buildMask(cfg, spec) {
  const { sfCpd, oriDeg } = spec;
  const arrangement = spec.arrangement === 'flanked' ? 'flanked' : 'alone';
  return [
    gaborElement(cfg, { sfCpd, oriDeg, contrast: cfg.mask.contrast }),
    ...surroundElements(cfg, { ...spec, arrangement }),
  ];
}
