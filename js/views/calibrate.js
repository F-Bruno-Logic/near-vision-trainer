// One-time screen calibration: match an on-screen rectangle to a bank card.

import { h, button, fmt } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { display } from '../display.js';
import { pxPerMmFromCard, pxPerMmFromPpi, ppiFromPxPerMm, pxPerDeg } from '../logic/units.js';

export function calibrateView() {
  const { cardWidthMm, cardHeightMm, cardCornerMm, checkLineMm, presets } = CONFIG.calibration;
  const ratio = display.dpr;
  const onePixel = 1 / ratio; // one device pixel, in CSS pixels
  const minW = 120;
  const maxW = () => Math.max(320, window.innerWidth - 40);

  // Card width on screen, in CSS pixels.
  let widthCss = (cardWidthMm * display.pxPerMm) / ratio;
  let source = display.calibrated ? display.calibration.source : 'card';
  let dirty = false;

  const card = h('div', { class: 'cal-card' },
    h('span', { class: 'cal-card-label' }, 'Bank card'),
    h('div', { class: 'cal-handle', title: 'Drag to resize' }),
  );
  const line = h('div', { class: 'cal-line' });
  const readout = h('p', { class: 'readout' });
  const saved = h('p', { class: 'note' });
  const fitNote = h('p', { class: 'warn' });
  fitNote.hidden = true;
  const slider = h('input', { type: 'range', min: minW, max: maxW(), step: onePixel, 'aria-label': 'Rectangle width' });

  const current = () => pxPerMmFromCard(widthCss, ratio, cardWidthMm);

  function update() {
    const pxPerMm = current();
    card.style.width = `${widthCss}px`;
    card.style.height = `${(widthCss * cardHeightMm) / cardWidthMm}px`;
    card.style.borderRadius = `${(cardCornerMm * pxPerMm) / ratio}px`;
    line.style.width = `${(checkLineMm * pxPerMm) / ratio}px`;
    slider.max = String(maxW());
    slider.value = String(widthCss);
    // A preset can ask for a rectangle wider than the window (a phone held upright).
    fitNote.hidden = widthCss <= maxW();
    fitNote.textContent = fitNote.hidden ? '' : 'The rectangle is wider than this window, so its right-hand edge is cut off. Turn the device sideways to check it against a card.';
    readout.textContent =
      `${fmt(ppiFromPxPerMm(pxPerMm), 1)} pixels per inch · ` +
      `${fmt(pxPerDeg(pxPerMm, CONFIG.viewing.distanceMm), 1)} pixels per degree at ` +
      `${CONFIG.viewing.distanceMm / 10} cm · pixel ratio ${fmt(ratio, 2)}`;
    if (dirty) saved.textContent = 'Not saved yet.';
  }

  function setWidth(value, from) {
    // Adjusting by hand stays inside the window; a preset is taken as given.
    widthCss = from === 'card' ? Math.min(maxW(), Math.max(minW, value)) : value;
    source = from;
    dirty = true;
    update();
  }

  slider.addEventListener('input', () => setWidth(Number(slider.value), 'card'));

  // Drag the right-hand edge of the rectangle.
  const handle = card.querySelector('.cal-handle');
  let drag = null;
  handle.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, w: widthCss };
    handle.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  handle.addEventListener('pointermove', (e) => {
    if (drag) setWidth(drag.w + (e.clientX - drag.x), 'card');
  });
  const endDrag = () => { drag = null; };
  handle.addEventListener('pointerup', endDrag);
  handle.addEventListener('pointercancel', endDrag);

  const nudge = (pixels) => button(`${pixels > 0 ? '+' : '−'}${Math.abs(pixels)}`,
    () => setWidth(widthCss + pixels * onePixel, 'card'), 'small');

  const node = h('div', { class: 'calibrate' },
    h('section', null,
      h('ol', { class: 'steps' },
        h('li', null, 'Hold a bank card flat against the screen, with its top-left corner on the top-left corner of the white rectangle.'),
        h('li', null, 'Drag the right-hand edge, or use the slider and the buttons, until the rectangle is exactly as wide as the card.'),
        h('li', null, 'Check the line underneath with a ruler, then save.'),
      ),
    ),

    h('section', { class: 'cal-area' }, card),
    fitNote,

    h('section', null,
      slider,
      h('div', { class: 'row' },
        nudge(-10), nudge(-1), h('span', { class: 'note' }, 'screen pixels'), nudge(1), nudge(10),
      ),
      h('div', { class: 'row' },
        presets.map((p) => button(p.label, () => setWidth((cardWidthMm * pxPerMmFromPpi(p.ppi)) / ratio, `preset:${p.id}`), 'small')),
      ),
      h('p', { class: 'note' }, 'A preset sets the size from the screen\'s published pixel density. Check it against the card anyway.'),
    ),

    h('section', null,
      h('h2', null, `Ruler check: this line should be ${checkLineMm} mm long`),
      h('div', { class: 'cal-line-wrap' }, line),
      readout,
    ),

    h('section', null,
      h('div', { class: 'row' },
        button('Save calibration', async () => {
          await display.saveCalibration(current(), source);
          dirty = false;
          saved.textContent = `Saved: ${fmt(display.ppi, 1)} pixels per inch.`;
        }, 'primary'),
        h('a', { class: 'btn', href: '#/bench' }, 'Go to the test bench'),
      ),
      saved,
    ),
  );

  if (display.calibrated) {
    saved.textContent = `Current calibration: ${fmt(display.ppi, 1)} pixels per inch, saved ${display.calibration.savedAt.slice(0, 10)}.`;
  } else {
    saved.textContent = 'Not calibrated yet. The size shown is only the browser\'s guess.';
  }
  update();
  const onResize = () => update();
  window.addEventListener('resize', onResize);
  return { node, cleanup: () => window.removeEventListener('resize', onResize) };
}
