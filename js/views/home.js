// Home screen: status of this device, and the way in to calibration and the test bench.

import { h, button, fmt } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { VERSION } from '../version.js';
import { display } from '../display.js';
import { updater } from '../update.js';
import * as store from '../store.js';

export function isInstalled() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function row(label, value, state) {
  return h('div', { class: `status-row ${state || ''}`.trim() },
    h('span', { class: 'status-label' }, label),
    h('span', { class: 'status-value' }, value),
  );
}

function refreshRow() {
  const r = display.refresh;
  if (!r) return row('Screen refresh', 'Measuring…');
  if (display.refreshOk) return row('Screen refresh', `${fmt(r.hz, 1)} Hz`, 'good');
  return row('Screen refresh',
    `${fmt(r.hz, 1)} Hz. Expected ${CONFIG.display.expectedRefreshHz}. If this is an iPad, turn off Low Power Mode.`,
    'bad');
}

function calibrationRow() {
  if (!display.calibrated) return row('Calibration', 'Not done yet', 'bad');
  const c = display.calibration;
  const how = c.source === 'card' ? 'bank card' : 'preset';
  return row('Calibration', `${fmt(display.ppi, 0)} ppi (${how}), ${fmt(display.ppd, 1)} pixels per degree`, 'good');
}

export function homeView() {
  const installed = isInstalled();
  const trainLink = h('a', { class: 'btn big primary', href: '#/train' }, 'Training session');
  store.getSessionInProgress().then((paused) => {
    if (paused && paused.blocks && paused.blocks.length) trainLink.textContent = 'Continue training session';
  }).catch(() => {});
  const storageValue = h('span', { class: 'status-value' }, 'Checking…');
  const storageRow = h('div', { class: 'status-row' }, h('span', { class: 'status-label' }, 'Saved data'), storageValue);
  store.isPersisted().then((p) => {
    if (store.isMemoryOnly()) storageValue.textContent = 'Not available in this browser mode';
    else if (p === true) storageValue.textContent = 'Kept on this device, protected from clean-up';
    else if (p === false) storageValue.textContent = 'Kept on this device';
    else storageValue.textContent = 'Kept on this device';
  });

  const updateMsg = h('p', { class: 'note' }, updater.updateReady ? 'A new version has been downloaded.' : '');
  const checkBtn = button('Check for update', async () => {
    checkBtn.disabled = true;
    updateMsg.textContent = 'Checking…';
    const result = await updater.check();
    checkBtn.disabled = false;
    if (result === 'current') updateMsg.textContent = `Version ${VERSION} is the latest.`;
    else if (result === 'offline') updateMsg.textContent = 'Could not check. Are you online?';
    // 'ready' re-renders this screen through the updater.
  });

  const node = h('div', { class: 'home' },
    h('section', { class: 'actions' },
      display.calibrated ? trainLink : h('a', { class: 'btn big primary', href: '#/calibrate' }, 'Calibrate screen'),
    ),
    h('section', { class: 'actions' },
      display.calibrated ? h('a', { class: 'btn big', href: '#/evaluate' }, 'Vision evaluation') : null,
      display.calibrated ? h('a', { class: 'btn big', href: '#/crowded' }, 'Flashed letter test') : null,
      h('a', { class: 'btn big', href: '#/results' }, 'Results'),
    ),
    h('section', { class: 'actions' },
      display.calibrated ? h('a', { class: 'btn', href: '#/calibrate' }, 'Recalibrate screen') : null,
      h('a', { class: 'btn', href: '#/bench' }, 'Display test bench'),
    ),

    h('section', null,
      h('h2', null, 'This device'),
      h('div', { class: 'status' },
        calibrationRow(),
        refreshRow(),
        row('Installed', installed ? 'Yes, running as a Home Screen app' : 'No, running in a browser tab', installed ? 'good' : ''),
        row('Works offline', updater.offlineReady ? 'Yes' : updater.supported ? 'Not yet. Reload once while online.' : 'Not supported by this browser',
          updater.offlineReady ? 'good' : ''),
        storageRow,
      ),
    ),

    installed ? null : h('section', null,
      h('h2', null, 'Install on the iPad first'),
      h('p', null, 'In Safari, tap the Share button, then "Add to Home Screen". Open the app from the Home Screen and calibrate there.'),
      h('p', { class: 'note' }, 'The Home Screen app keeps its own data, separate from Safari, so a calibration done in this tab will not carry over.'),
    ),

    h('section', null,
      h('h2', null, 'Updates'),
      h('div', { class: 'row' },
        updater.updateReady ? button('Update now', () => updater.apply(), 'primary') : checkBtn,
      ),
      updateMsg,
    ),
  );
  return { node };
}
