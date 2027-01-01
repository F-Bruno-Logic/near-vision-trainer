// Gabor patch maths. No DOM access.
//
// Luminance = L0 * [1 + c * cos(2*pi*f*x' + phase) * exp(-(x^2 + y^2) / (2*sigma^2))]
//
// Screen coordinates: x to the right, y downward, in degrees from the patch centre.
// Orientation 0 means vertical bars; positive angles turn the bars clockwise.
//
// An "element" is one patch:
//   { xDeg, yDeg, sfCpd, oriDeg, phaseDeg, sigmaDeg, contrast, cutoffSigmas }

const RAD = Math.PI / 180;

// The carrier multiplied by the envelope, before contrast is applied (range -1 to 1).
export function gaborValue(dxDeg, dyDeg, el) {
  const th = el.oriDeg * RAD;
  const across = dxDeg * Math.cos(th) + dyDeg * Math.sin(th);
  const r2 = dxDeg * dxDeg + dyDeg * dyDeg;
  const carrier = Math.cos(2 * Math.PI * el.sfCpd * across + el.phaseDeg * RAD);
  return carrier * Math.exp(-r2 / (2 * el.sigmaDeg * el.sigmaDeg));
}

// Add one element's contrast modulation into `field` (width w, height h, row-major).
// The field centre is the pixel boundary at (w/2, h/2). Each pixel is sampled at its centre.
export function addGabor(field, w, h, ppd, el) {
  const cx = w / 2 + el.xDeg * ppd;
  const cy = h / 2 + el.yDeg * ppd;
  const radiusDeg = el.cutoffSigmas * el.sigmaDeg;
  const radiusPx = radiusDeg * ppd;
  const r2Max = radiusDeg * radiusDeg;
  const i0 = Math.max(0, Math.floor(cx - radiusPx));
  const i1 = Math.min(w - 1, Math.ceil(cx + radiusPx));
  const j0 = Math.max(0, Math.floor(cy - radiusPx));
  const j1 = Math.min(h - 1, Math.ceil(cy + radiusPx));
  for (let j = j0; j <= j1; j++) {
    const dy = (j + 0.5 - cy) / ppd;
    for (let i = i0; i <= i1; i++) {
      const dx = (i + 0.5 - cx) / ppd;
      if (dx * dx + dy * dy > r2Max) continue;
      field[j * w + i] += el.contrast * gaborValue(dx, dy, el);
    }
  }
}

// Smallest even-sized field that holds every element out to its cut-off.
export function fieldSizeFor(elements, ppd) {
  let halfW = 1;
  let halfH = 1;
  for (const el of elements) {
    const r = el.cutoffSigmas * el.sigmaDeg * ppd;
    halfW = Math.max(halfW, Math.abs(el.xDeg) * ppd + r);
    halfH = Math.max(halfH, Math.abs(el.yDeg) * ppd + r);
  }
  return { w: 2 * Math.ceil(halfW), h: 2 * Math.ceil(halfH) };
}

// Build the summed modulation field for a list of elements.
export function renderField(elements, ppd) {
  const { w, h } = fieldSizeFor(elements, ppd);
  const field = new Float32Array(w * h);
  for (const el of elements) addGabor(field, w, h, ppd, el);
  return { field, w, h };
}

export function pixelsPerCycle(sfCpd, ppd) {
  return ppd / sfCpd;
}
