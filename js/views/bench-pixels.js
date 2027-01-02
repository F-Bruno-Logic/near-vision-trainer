// Bench panel 1: is one canvas pixel one screen pixel, and is brightness as expected?

import { h, fmt } from '../ui/dom.js';
import { display } from '../display.js';
import { BG, codesToCanvas } from '../ui/render.js';
import { codeToLinear, contrastStepAtCode } from '../logic/color.js';

const SIDE = 240; // device pixels per square

// Three squares side by side: 1-pixel horizontal lines, solid background gray,
// 1-pixel vertical lines. Black/white lines average to 50% in linear light, which is
// what the solid gray is, so on a correct screen all three look the same from 40 cm.
function lineTestCanvas() {
  const w = SIDE * 3;
  const codes = new Uint8ClampedArray(w * SIDE);
  for (let j = 0; j < SIDE; j++) {
    for (let i = 0; i < w; i++) {
      let v = BG;
      if (i < SIDE) v = j % 2 ? 255 : 0;
      else if (i >= 2 * SIDE) v = i % 2 ? 255 : 0;
      codes[j * w + i] = v;
    }
  }
  return codesToCanvas(codes, w, SIDE);
}

// Five bars, one gray level apart, centered on the background level.
function stepTestCanvas() {
  const barW = 96;
  const w = barW * 5;
  const hgt = 96;
  const codes = new Uint8ClampedArray(w * hgt);
  for (let j = 0; j < hgt; j++) {
    for (let i = 0; i < w; i++) codes[j * w + i] = BG - 2 + Math.floor(i / barW);
  }
  return codesToCanvas(codes, w, hgt);
}

export function pixelsPanel() {
  const vv = window.visualViewport;
  const zoom = vv ? vv.scale : 1;
  const facts = [
    ['Pixel ratio', fmt(display.dpr, 2)],
    ['Window', `${window.innerWidth} × ${window.innerHeight} CSS pixels = ${Math.round(window.innerWidth * display.dpr)} × ${Math.round(window.innerHeight * display.dpr)} screen pixels`],
    ['Pinch zoom', zoom === 1 ? 'None (good)' : `${fmt(zoom, 2)}× (should be 1)`],
    ['Density', display.calibrated ? `${fmt(display.ppi, 1)} pixels per inch (calibrated)` : 'Not calibrated'],
    ['Scale', `${fmt(display.ppd, 1)} pixels per degree at 40 cm`],
    ['Background', `gray level ${BG} = ${fmt(codeToLinear(BG) * 100, 1)}% of white in linear light`],
    ['One gray level', `${fmt(contrastStepAtCode(BG) * 100, 2)}% brightness change at the background`],
  ];

  return h('div', null,
    h('h2', null, 'Pixel mapping and brightness'),
    h('div', { class: 'stim-stage' }, lineTestCanvas()),
    h('p', { class: 'caption' }, 'Left: 1-pixel horizontal lines. Middle: solid gray. Right: 1-pixel vertical lines.'),
    h('ul', { class: 'checks' },
      h('li', null, 'Close up, both striped squares should show even, razor-fine lines, with no wide bands, ripples or blur.'),
      h('li', null, 'From 40 cm all three squares should look like nearly the same gray.'),
      h('li', null, 'Wide bands or ripples mean the picture is being rescaled. Check Display Zoom and page zoom.'),
      h('li', null, 'A clearly lighter or darker striped square means brightness does not follow the standard curve. Check True Tone and Night Shift.'),
    ),

    h('h2', null, 'Single gray levels'),
    h('div', { class: 'stim-stage' }, stepTestCanvas()),
    h('p', { class: 'caption' }, `Five bars, one gray level apart (${BG - 2} to ${BG + 2}). The middle bar is the background and should vanish into the page.`),
    h('ul', { class: 'checks' },
      h('li', null, 'The outer bars should be just visible as very faint steps. That is the smallest change the screen can show without dithering.'),
    ),

    h('h2', null, 'What the app sees'),
    h('div', { class: 'status' }, facts.map(([k, v]) => h('div', { class: 'status-row' },
      h('span', { class: 'status-label' }, k), h('span', { class: 'status-value' }, v)))),
  );
}
