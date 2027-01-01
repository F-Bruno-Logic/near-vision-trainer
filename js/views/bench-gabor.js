// Bench panel 2: Gabor patches, with flanker, crowding and mask layouts.

import { h, fill, selectField, checkField, fmt, pct } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { display } from '../display.js';
import { BG, renderElements } from '../ui/render.js';
import { buildStimulus, buildMask } from '../logic/layout.js';
import { pixelsPerCycle } from '../logic/gabor.js';
import { contrastInGreyLevels } from '../logic/dither.js';

export const ARRANGEMENTS = [
  { value: 'alone', label: 'Target alone' },
  { value: 'flanked', label: 'Target with two flankers' },
  { value: 'crowded', label: 'Crowded target' },
];

// The stimulus description shared by the Gabor and Timing panels.
export function specFrom(g) {
  return {
    arrangement: g.arrangement,
    sfCpd: g.sfCpd,
    oriDeg: g.oriDeg,
    targetContrast: g.contrast,
    flankerDistanceWavelengths: g.flankerDistanceWavelengths,
    crowdCount: g.crowdCount,
  };
}

const ORIENTATION_NAMES = { 0: 'vertical', 45: 'tilted right', 90: 'horizontal', 135: 'tilted left' };

export function gaborPanel(state) {
  const g = state.gabor;
  const controls = h('div', { class: 'controls' });
  const stage = h('div', { class: 'stim-stage tall' });
  const info = h('div', { class: 'status' });

  function set(key, value, rebuild = false) {
    g[key] = value;
    if (rebuild) buildControls();
    draw();
  }

  function buildControls() {
    const crowdCounts = [];
    for (let n = CONFIG.crowding.minFlankers; n <= CONFIG.crowding.maxFlankers; n++) crowdCounts.push(n);
    fill(controls,
      selectField('Layout', ARRANGEMENTS, g.arrangement, (v) => set('arrangement', v, true)),
      selectField('Show', [
        { value: 'target', label: 'Target frame' },
        { value: 'mask', label: 'Mask frame' },
      ], g.frame, (v) => set('frame', v)),
      selectField('Frequency', CONFIG.gabor.spatialFrequenciesCpd.map((v) => ({ value: v, label: `${v} cycles/degree` })),
        g.sfCpd, (v) => set('sfCpd', v)),
      selectField('Orientation', CONFIG.gabor.orientationsDeg.map((v) => ({ value: v, label: `${v}° (${ORIENTATION_NAMES[v] || ''})` })),
        g.oriDeg, (v) => set('oriDeg', v)),
      selectField('Target contrast', CONFIG.gabor.benchContrasts.map((v) => ({ value: v, label: pct(v) })),
        g.contrast, (v) => set('contrast', v)),
      g.arrangement === 'flanked'
        ? selectField('Flanker distance', CONFIG.flankers.distancesWavelengths.map((v) => ({ value: v, label: `${v} wavelengths` })),
          g.flankerDistanceWavelengths, (v) => set('flankerDistanceWavelengths', v))
        : null,
      g.arrangement === 'crowded'
        ? selectField('Flankers', crowdCounts.map((v) => ({ value: v, label: String(v) })), g.crowdCount, (v) => set('crowdCount', v))
        : null,
      checkField('Dithering', g.dither, (v) => set('dither', v)),
    );
  }

  function draw() {
    const ppd = display.ppd;
    const spec = specFrom(g);
    const elements = g.frame === 'mask' ? buildMask(CONFIG, spec) : buildStimulus(CONFIG, spec);
    const canvas = renderElements(elements, ppd, { dither: g.dither, seed: 11 });
    fill(stage, canvas);

    const cycle = pixelsPerCycle(g.sfCpd, ppd);
    const levels = contrastInGreyLevels(g.contrast, BG);
    const rows = [
      ['One cycle', `${fmt(cycle, 1)} screen pixels${cycle < 6 ? ' (too few for a clean pattern on this screen)' : ''}`],
      ['Patch width', `${fmt((2 * CONFIG.gabor.cutoffSigmas * CONFIG.gabor.sigmaWavelengths) / g.sfCpd, 2)}° drawn, fading from the centre`],
      ['Target peak', `${pct(g.contrast)} contrast = ${fmt(levels, 2)} grey levels above the background`],
      ['Picture', `${canvas.width} × ${canvas.height} screen pixels`],
    ];
    if (g.frame === 'mask') rows.splice(2, 1, ['Mask', `${pct(CONFIG.mask.contrast)} contrast at the target position`]);
    fill(info, rows.map(([k, v]) => h('div', { class: 'status-row' },
      h('span', { class: 'status-label' }, k), h('span', { class: 'status-value' }, v))));
  }

  buildControls();
  draw();

  return h('div', null,
    h('h2', null, 'Gabor patch and layouts'),
    controls,
    stage,
    info,
    h('ul', { class: 'checks' },
      h('li', null, 'At 30% and above: smooth stripes that fade evenly into the background, with no visible square outline around the patch.'),
      h('li', null, 'At 1% to 2% with dithering on: a very faint, slightly grainy patch, at the edge of visibility from 40 cm.'),
      h('li', null, 'At 1% with dithering off: the patch should vanish or turn into flat blotches. That is why dithering is needed.'),
      h('li', null, 'Flankers sit in line with the target\'s stripes, above and below for vertical stripes.'),
      h('li', null, 'The crowded layout and the mask are drafts. Nothing was published about their exact form.'),
    ),
  );
}
