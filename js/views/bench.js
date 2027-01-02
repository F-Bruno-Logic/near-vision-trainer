// Display test bench: four panels for checking that stimuli are drawn correctly.

import { h, fill, checkField } from '../ui/dom.js';
import { loadPrefs, savePrefs } from '../ui/prep.js';
import { CONFIG } from '../config.js';
import { display } from '../display.js';
import { pixelsPanel } from './bench-pixels.js';
import { gaborPanel } from './bench-gabor.js';
import { timingPanel } from './bench-timing.js';
import { letterPanel } from './bench-letter.js';

const TABS = [
  { id: 'pixels', label: 'Pixels', make: pixelsPanel },
  { id: 'gabor', label: 'Gabor', make: gaborPanel },
  { id: 'timing', label: 'Timing', make: timingPanel },
  { id: 'letter', label: 'Letter E', make: letterPanel },
];

// Settings are kept while the app stays open, and shared between the Gabor and Timing panels.
const state = {
  tab: 'pixels',
  gabor: {
    sfCpd: 4,
    oriDeg: 0,
    contrast: 0.3,
    arrangement: 'alone',
    flankerDistanceWavelengths: 3,
    crowdCount: 8,
    frame: 'target',
    dither: CONFIG.display.dither,
  },
  timing: {
    targetMs: CONFIG.timing.targetMs[1],
    useMask: true,
    after: 'flankers',
    maskDelayMs: CONFIG.timing.maskDelayMs[3],
    repeats: 1,
    results: null,
  },
  letter: {
    logMar: 0.3,
    direction: 'right',
    contrast: 1,
    crowded: false,
    dither: CONFIG.display.dither,
  },
};

export function benchView() {
  const body = h('div', { class: 'panel' });
  const tabBar = h('div', { class: 'tabs', role: 'tablist' });

  function show(id) {
    state.tab = id;
    fill(tabBar, TABS.map((t) => h('button', {
      type: 'button',
      role: 'tab',
      class: `tab ${t.id === id ? 'active' : ''}`.trim(),
      'aria-selected': t.id === id ? 'true' : 'false',
      onclick: () => show(t.id),
    }, t.label)));
    const tab = TABS.find((t) => t.id === id);
    fill(body, tab.make(state));
  }

  // For testing only, and out of the way on purpose: lets more than one session of the
  // program be done in a day.
  const testing = h('details', { class: 'prep testing-switch' }, h('summary', null, 'For testing'));
  loadPrefs().then((prefs) => {
    testing.append(
      checkField('Allow more than one program session a day', Boolean(prefs.programTesting), (v) => { savePrefs({ programTesting: v }); }),
      h('p', { class: 'note' }, 'Leave this off for real training: the program is built on one session a day at most.'),
    );
  }).catch(() => {});

  const node = h('div', { class: 'bench' },
    display.calibrated ? null : h('p', { class: 'warn' },
      'This screen is not calibrated yet, so every size here is only a rough guess. ',
      h('a', { href: '#/calibrate' }, 'Calibrate first.')),
    display.refresh && !display.refreshOk ? h('p', { class: 'warn' },
      `The screen is refreshing at ${display.refresh.hz.toFixed(1)} Hz, not ${CONFIG.display.expectedRefreshHz}. `
      + 'Timing will be off. On an iPad, turn off Low Power Mode.') : null,
    h('details', { class: 'prep' },
      h('summary', null, 'Before you judge the screen'),
      h('ul', null,
        h('li', null, 'Hold the screen at 40 cm (16 inches). A string or ruler of that length helps.'),
        h('li', null, 'Dim the room. Set brightness to a level you will keep, with auto-brightness off.'),
        h('li', null, 'Turn off True Tone, Night Shift and Low Power Mode.'),
        h('li', null, 'Keep Display Zoom on its default setting, and Safari\'s page zoom at 100%.'),
      ),
    ),
    tabBar,
    body,
    testing,
  );
  show(state.tab);
  return { node };
}
