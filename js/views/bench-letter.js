// Bench panel 4: the tumbling E, crisp versus anti-aliased.

import { h, fill, selectField, checkField, fmt, pct } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { display } from '../display.js';
import { coverageToCanvas, magnified } from '../ui/render.js';
import { letterField, stripField } from '../logic/optotype.js';
import {
  logMarToStrokePx, strokePxToLogMar, logMarSteps, minLogMarForDisplay, formatSnellen, logMarToStrokeArcmin,
} from '../logic/units.js';

const DIRECTION_LABELS = { right: 'Open to the right', down: 'Open downward', left: 'Open to the left', up: 'Open upward' };
const CROWD_DIRECTIONS = ['up', 'left', 'down', 'right'];

function figure(title, canvas, factor, caption) {
  return h('figure', { class: 'fig' },
    h('figcaption', null, title),
    h('div', { class: 'fig-actual' }, canvas),
    h('div', { class: 'fig-zoom' }, magnified(canvas, factor)),
    h('p', { class: 'caption' }, caption),
  );
}

export function letterPanel(state) {
  const s = state.letter;
  const ppd = display.ppd;
  const step = CONFIG.optotype.logMarStep;
  const minLogMar = minLogMarForDisplay(ppd, step, CONFIG.optotype.minStrokePx);
  const sizes = logMarSteps(Math.max(CONFIG.optotype.benchMaxLogMar, minLogMar), minLogMar, step);
  if (!sizes.includes(s.logMar)) s.logMar = sizes[Math.min(sizes.length - 1, Math.max(0, sizes.length - 8))];

  const controls = h('div', { class: 'controls' });
  const pair = h('div', { class: 'fig-pair' });
  const info = h('div', { class: 'status' });
  const strip = h('div', null);

  function set(key, value) {
    s[key] = value;
    draw();
  }

  function draw() {
    const exact = logMarToStrokePx(s.logMar, ppd);
    const snapped = Math.max(CONFIG.optotype.minStrokePx, Math.round(exact));
    const whole = Math.abs(exact - Math.round(exact)) < 0.01;
    const crowd = s.crowded ? { gapLetters: CONFIG.optotype.crowd.gapLetters, directions: CROWD_DIRECTIONS } : null;

    const aa = letterField({ strokePx: exact, direction: s.direction, crowd });
    const crisp = letterField({ strokePx: snapped, direction: s.direction, crowd });
    const options = { dither: s.dither, seed: 31 };
    const aaCanvas = coverageToCanvas(aa.field, aa.w, aa.h, s.contrast, options);
    const crispCanvas = coverageToCanvas(crisp.field, crisp.w, crisp.h, s.contrast, options);
    const factor = Math.max(2, Math.min(24, Math.floor((200 * display.dpr) / Math.max(aa.w, crisp.w))));

    const sizeError = (snapped / exact - 1) * 100;
    fill(pair,
      figure('Crisp (whole pixels only)', crispCanvas, factor,
        `Stroke drawn ${snapped} px wide: ${whole ? 'exactly the requested size' : `${sizeError > 0 ? '+' : ''}${fmt(sizeError, 0)}% off, really logMAR ${fmt(strokePxToLogMar(snapped, ppd), 2)}`}.`),
      figure('Anti-aliased (exact size)', aaCanvas, factor,
        `Stroke drawn ${fmt(exact, 2)} px wide, using grey edge pixels.`),
    );

    const arcmin = logMarToStrokeArcmin(s.logMar);
    const strokeMm = exact / display.pxPerMm;
    const rows = [
      ['Size', `logMAR ${fmt(s.logMar, 2)} (about ${formatSnellen(s.logMar)})`],
      ['Stroke', `${fmt(arcmin, 2)} arcminutes = ${fmt(strokeMm, 3)} mm = ${fmt(exact, 2)} screen pixels (${whole ? 'a whole-pixel size' : 'an in-between size'})`],
      ['Letter', `${fmt(5 * strokeMm, 2)} mm tall`],
      ['Contrast', `${pct(s.contrast)} darker than the background`],
      ['Smallest size here', `logMAR ${fmt(minLogMar, 2)} (about ${formatSnellen(minLogMar)}), where a stroke is one screen pixel`],
    ];
    fill(info, rows.map(([k, v]) => h('div', { class: 'status-row' },
      h('span', { class: 'status-label' }, k), h('span', { class: 'status-value' }, v))));
  }

  function drawStrip() {
    // The nine smallest sizes, smallest first.
    const list = sizes.slice(-9).reverse();
    const strokes = list.map((l) => logMarToStrokePx(l, ppd));
    const dirs = CONFIG.optotype.directions;
    const crisp = stripField(strokes, dirs, { snapToPixels: true });
    const aa = stripField(strokes, dirs);
    const options = { dither: false, seed: 41 };
    fill(strip,
      h('p', { class: 'caption' }, `Nine sizes in 0.05 steps, logMAR ${fmt(list[0], 2)} to ${fmt(list[list.length - 1], 2)}. Strokes: ${strokes.map((v) => fmt(v, 2)).join(', ')} px.`),
      h('p', { class: 'strip-label' }, 'Crisp (whole pixels only)'),
      h('div', { class: 'stim-stage left' }, coverageToCanvas(crisp.field, crisp.w, crisp.h, 1, options)),
      h('p', { class: 'strip-label' }, 'Anti-aliased (exact size)'),
      h('div', { class: 'stim-stage left' }, coverageToCanvas(aa.field, aa.w, aa.h, 1, options)),
    );
  }

  controls.append(
    selectField('Size', sizes.map((v) => ({ value: v, label: `logMAR ${fmt(v, 2)} (${formatSnellen(v)})` })), s.logMar, (v) => set('logMar', v)),
    selectField('Direction', CONFIG.optotype.directions.map((v) => ({ value: v, label: DIRECTION_LABELS[v] })), s.direction, (v) => set('direction', v)),
    selectField('Contrast', CONFIG.optotype.benchContrasts.map((v) => ({ value: v, label: pct(v) })), s.contrast, (v) => set('contrast', v)),
    checkField('Crowded (four letters around it)', s.crowded, (v) => set('crowded', v)),
    checkField('Dithering', s.dither, (v) => set('dither', v)),
  );
  draw();
  drawStrip();

  return h('div', null,
    h('h2', null, 'Tumbling E'),
    controls,
    h('p', { class: 'note' }, 'Each box shows the letter at its real size on top, and the same pixels enlarged underneath.'),
    pair,
    info,
    h('h2', null, 'Whole-pixel and in-between sizes'),
    strip,
    h('ul', { class: 'checks' },
      h('li', null, 'Crisp row: neighbouring letters are often the same size, then jump. Anti-aliased row: every letter is a little bigger than the one before.'),
      h('li', null, 'From 40 cm the anti-aliased letters should look like solid letters with slightly soft edges, not grey smudges.'),
      h('li', null, 'At a whole-pixel size the two versions must be identical.'),
      h('li', null, 'In the enlarged view of an in-between size, the edge pixels are grey. Their grey is set so the total light is right.'),
    ),
  );
}
