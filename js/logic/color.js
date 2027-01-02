// sRGB <-> linear luminance. No DOM access.
// "Linear" is relative luminance from 0 (black) to 1 (white).
// "Code" is the 8-bit gray level from 0 to 255 written to the screen.

export function srgbEncode(linear) {
  if (linear <= 0) return 0;
  if (linear >= 1) return 1;
  return linear <= 0.0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055;
}

export function srgbDecode(encoded) {
  if (encoded <= 0) return 0;
  if (encoded >= 1) return 1;
  return encoded <= 0.04045 ? encoded / 12.92 : ((encoded + 0.055) / 1.055) ** 2.4;
}

export const CODE_TO_LINEAR = (() => {
  const t = new Float64Array(256);
  for (let c = 0; c < 256; c++) t[c] = srgbDecode(c / 255);
  return t;
})();

export function codeToLinear(code) {
  return CODE_TO_LINEAR[code];
}

// Fractional code for a linear luminance, e.g. 0.5 -> 187.5.
export function linearToCodeExact(linear) {
  return srgbEncode(linear) * 255;
}

export function linearToNearestCode(linear) {
  return Math.round(linearToCodeExact(linear));
}

// Luminance change of one gray level at `code`, as a fraction of the luminance there.
export function contrastStepAtCode(code) {
  return (CODE_TO_LINEAR[code + 1] - CODE_TO_LINEAR[code]) / CODE_TO_LINEAR[code];
}

// Michelson contrast of a pattern that swings between two linear luminances.
export function michelson(lMax, lMin) {
  return (lMax - lMin) / (lMax + lMin);
}
