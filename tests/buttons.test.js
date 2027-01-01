import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../js/config.js';
import { placeAround } from '../js/logic/buttons.js';

const cfg = CONFIG.trial.answersAround;
// An 11-inch iPad: 264 ppi at 40 cm is 72.56 device pixels per degree, 2 device pixels
// per CSS pixel, and a screen of 1180 by 820 CSS pixels.
const IPAD = 72.56 / 2;

test('on the iPad the buttons go around the stimulus at the wanted distances', () => {
  for (const [widthPx, heightPx] of [[1180, 820], [820, 1180]]) {
    const p = placeAround(cfg, { widthPx, heightPx, cssPixelsPerDegree: IPAD });
    assert.equal(p.fits, true);
    assert.equal(p.arrowEdgePx, Math.round(cfg.arrowsEdgeDeg * IPAD));
    assert.equal(p.choiceEdgePx, Math.round(cfg.choiceEdgeDeg * IPAD));
  }
});

test('the distances clear the largest stimulus of each kind', () => {
  // A crowded letter at logMAR 1.0: half a letter, a gap of one letter, one more letter.
  const letterDeg = (5 * 10) / 60;
  assert.ok(cfg.arrowsEdgeDeg > letterDeg * 2.5);
  // A crowd of patches at 2 cycles per degree with its corner marks and flash number.
  assert.ok(cfg.choiceEdgeDeg > 5.4);
});

test('a phone-sized screen does not fit, so the buttons fall back to the bottom', () => {
  const p = placeAround(cfg, { widthPx: 375, heightPx: 812, cssPixelsPerDegree: IPAD });
  assert.equal(p.fits, false);
  assert.ok(p.arrowEdgePx >= 0 && p.choiceEdgePx >= 0);
});

test('a slightly tight screen still fits, with the distance shortened', () => {
  const p = placeAround(cfg, { widthPx: 700, heightPx: 820, cssPixelsPerDegree: IPAD });
  assert.equal(p.fits, true);
  assert.ok(p.choiceEdgePx < cfg.choiceEdgeDeg * IPAD);
  assert.ok(p.choiceEdgePx >= cfg.choiceEdgeDeg * IPAD * cfg.minShare);
});
