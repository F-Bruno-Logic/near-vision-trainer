// Unit conversion: visual angle, millimeters, device pixels, logMAR. No DOM access.
//
// Visual angle uses the small-angle (arc length) form, so that at 40 cm
// 1 mm = 8.594 arcminutes, as the brief states.

export const MM_PER_INCH = 25.4;

export function mmPerDeg(distanceMm) {
  return (distanceMm * Math.PI) / 180;
}

export function arcminPerMm(distanceMm) {
  return 60 / mmPerDeg(distanceMm);
}

export function pxPerMmFromPpi(ppi) {
  return ppi / MM_PER_INCH;
}

export function ppiFromPxPerMm(pxPerMm) {
  return pxPerMm * MM_PER_INCH;
}

// Calibration: an on-screen rectangle `widthCssPx` wide matches a card `cardWidthMm` wide.
export function pxPerMmFromCard(widthCssPx, devicePixelRatio, cardWidthMm) {
  return (widthCssPx * devicePixelRatio) / cardWidthMm;
}

// Device pixels per degree of visual angle.
export function pxPerDeg(pxPerMm, distanceMm) {
  return mmPerDeg(distanceMm) * pxPerMm;
}

export function degToPx(deg, ppd) {
  return deg * ppd;
}

export function pxToDeg(px, ppd) {
  return px / ppd;
}

export function mmToPx(mm, pxPerMm) {
  return mm * pxPerMm;
}

// logMAR = log10(stroke width in arcminutes).
export function logMarToStrokeArcmin(logMar) {
  return 10 ** logMar;
}

export function strokeArcminToLogMar(arcmin) {
  return Math.log10(arcmin);
}

export function logMarToStrokePx(logMar, ppd) {
  return (logMarToStrokeArcmin(logMar) / 60) * ppd;
}

export function strokePxToLogMar(strokePx, ppd) {
  return strokeArcminToLogMar((strokePx / ppd) * 60);
}

// Round to the size grid (0.05 logMAR steps) without floating-point dust.
export function snapLogMar(logMar, step = 0.05) {
  const n = Math.round(logMar / step);
  return Number((n * step).toFixed(4));
}

// The smallest on-grid logMAR whose stroke is at least `minStrokePx` device pixels.
export function minLogMarForDisplay(ppd, step = 0.05, minStrokePx = 1) {
  const exact = strokePxToLogMar(minStrokePx, ppd);
  const n = Math.ceil(exact / step - 1e-9);
  return Number((n * step).toFixed(4));
}

// Sizes from largest to smallest, on the grid, inclusive.
export function logMarSteps(maxLogMar, minLogMar, step = 0.05) {
  const out = [];
  const nMax = Math.round(maxLogMar / step);
  const nMin = Math.round(minLogMar / step);
  for (let n = nMax; n >= nMin; n--) out.push(Number((n * step).toFixed(4)));
  return out;
}

// Snellen-style fraction for a logMAR value, e.g. 0.3 -> 20/40.
export function snellenDenominator(logMar, numerator = 20) {
  return numerator * 10 ** logMar;
}

export function formatSnellen(logMar, numerator = 20) {
  const d = snellenDenominator(logMar, numerator);
  const shown = d >= 100 ? Math.round(d / 5) * 5 : Math.round(d);
  return `${numerator}/${shown}`;
}
