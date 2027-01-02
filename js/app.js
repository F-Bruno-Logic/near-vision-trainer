// App shell: routing between screens, header and footer, start-up.

import { h, fill } from './ui/dom.js';
import { VERSION, STAGE_LABEL } from './version.js';
import { display } from './display.js';
import { updater } from './update.js';
import { homeView } from './views/home.js';
import { calibrateView } from './views/calibrate.js';
import { benchView } from './views/bench.js';
import { evaluateView } from './views/evaluate.js';
import { crowdedView } from './views/crowded.js';
import { practiceView } from './views/practice.js';
import { setupView } from './views/setup.js';
import { progressView } from './views/progress.js';
import { resultsView } from './views/results.js';
import { trainView } from './views/train.js';
import { helpView } from './views/help.js';
import { flow } from './ui/flow.js';

const routes = {
  home: { title: 'Near Vision Trainer', view: homeView },
  calibrate: { title: 'Screen calibration', view: calibrateView },
  bench: { title: 'Display test bench', view: benchView },
  train: { title: 'Today\'s session', view: trainView },
  practice: { title: 'Free practice', view: practiceView },
  setup: { title: 'Program set-up', view: setupView },
  progress: { title: 'Progress', view: progressView },
  evaluate: { title: 'Vision evaluation', view: evaluateView },
  crowded: { title: 'Flashed letter test', view: crowdedView },
  results: { title: 'Results', view: resultsView },
  help: { title: 'Help', view: helpView },
};

const root = document.getElementById('app');
let cleanup = null;

function routeName() {
  const name = window.location.hash.replace(/^#\/?/, '').split('/')[0];
  return routes[name] ? name : 'home';
}

function render() {
  if (cleanup) {
    try { cleanup(); } catch (err) { console.warn(err); }
    cleanup = null;
  }
  const name = routeName();
  const route = routes[name];
  // "The session follows this evaluation" holds only while the evaluation is open.
  if (name !== 'evaluate') flow.afterEvaluation = null;
  const result = route.view({ rerender: render });
  cleanup = result.cleanup || null;
  fill(root,
    h('header', { class: 'top' },
      name === 'home' ? null : h('a', { class: 'back', href: '#/home' }, '‹ Home'),
      h('h1', null, route.title),
    ),
    h('main', null, result.node),
    h('footer', { class: 'bottom' },
      h('p', null, `Version ${VERSION} · ${STAGE_LABEL}`),
      h('p', null, 'The tests in this app show a personal trend. They are not a clinical eye exam.'),
    ),
  );
}

// Safari ignores "user-scalable=no" in a normal tab, so pinch and double-tap zoom are
// blocked here as well. Zoom would break the one-canvas-pixel-per-screen-pixel rule.
function blockZoom() {
  const stop = (e) => e.preventDefault();
  document.addEventListener('gesturestart', stop, { passive: false });
  document.addEventListener('gesturechange', stop, { passive: false });
  document.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1) e.preventDefault();
  }, { passive: false });
}

async function start() {
  blockZoom();
  await display.load();
  window.addEventListener('hashchange', () => {
    render();
    window.scrollTo(0, 0);
  });
  render();
  updater.onChange(() => {
    if (routeName() === 'home') render();
  });
  updater.init();
  await display.measureRefresh();
  if (routeName() === 'home') render();
}

start().catch((err) => {
  console.error(err);
  fill(root, h('p', { class: 'warn' }, `The app could not start: ${err.message}`));
});
