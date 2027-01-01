// What we know about this screen: calibration and refresh rate.

import { CONFIG } from './config.js';
import * as store from './store.js';
import { pxPerDeg, pxPerMmFromPpi, ppiFromPxPerMm } from './logic/units.js';
import { estimateRefresh, snapRefresh } from './logic/timing.js';

const CALIBRATION_KEY = 'calibration';

export const display = {
  calibration: null, // { pxPerMm, source, devicePixelRatio, savedAt }
  refresh: null,     // { hz, periodMs, jitterMs, longFrames, samples, snappedHz }

  async load() {
    this.calibration = (await store.get(CALIBRATION_KEY)) || null;
  },

  get dpr() {
    return window.devicePixelRatio || 1;
  },

  get calibrated() {
    return Boolean(this.calibration);
  },

  // Device pixels per millimetre. Before calibration this is only the browser's nominal
  // guess (96 CSS pixels per inch), which is wrong on most screens.
  get pxPerMm() {
    return this.calibration ? this.calibration.pxPerMm : pxPerMmFromPpi(96) * this.dpr;
  },

  get ppi() {
    return ppiFromPxPerMm(this.pxPerMm);
  },

  // Device pixels per degree of visual angle at the viewing distance.
  get ppd() {
    return pxPerDeg(this.pxPerMm, CONFIG.viewing.distanceMm);
  },

  async saveCalibration(pxPerMm, source) {
    this.calibration = {
      pxPerMm,
      source,
      devicePixelRatio: this.dpr,
      savedAt: new Date().toISOString(),
    };
    await store.set(CALIBRATION_KEY, this.calibration);
    await store.requestPersistence();
  },

  // Frame period to schedule with: the nearest standard rate if there is one.
  get periodMs() {
    if (!this.refresh) return 1000 / CONFIG.display.expectedRefreshHz;
    return this.refresh.snappedHz ? 1000 / this.refresh.snappedHz : this.refresh.periodMs;
  },

  get hz() {
    return 1000 / this.periodMs;
  },

  get refreshOk() {
    if (!this.refresh) return null;
    return Math.abs(this.refresh.hz - CONFIG.display.expectedRefreshHz) <= CONFIG.display.refreshToleranceHz;
  },

  async measureRefresh() {
    const { refreshSampleFrames, refreshSkipFrames } = CONFIG.display;
    const stamps = await collectFrames(refreshSampleFrames + refreshSkipFrames);
    const est = estimateRefresh(stamps.slice(refreshSkipFrames));
    this.refresh = est ? { ...est, snappedHz: snapRefresh(est.hz) } : null;
    return this.refresh;
  },
};

function collectFrames(count) {
  return new Promise((resolve) => {
    const stamps = [];
    function tick(t) {
      stamps.push(t);
      if (stamps.length >= count) resolve(stamps);
      else requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
}
