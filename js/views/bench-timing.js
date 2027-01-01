// Bench panel 3: refresh rate, and flash timing in requested versus actual frames.

import { h, clear, fill, selectField, checkField, button, fmt } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { display } from '../display.js';
import { renderElements } from '../ui/render.js';
import { createFlashStage, fixationPicture } from '../ui/flash.js';
import { buildStimulus, buildMask } from '../logic/layout.js';
import { msToFrames, maskGapFrames, maskDelayAllowed, framesToMs, buildSchedule, analyseRun, countLongFrames } from '../logic/timing.js';
import { specFrom, ARRANGEMENTS, FOLLOWERS } from './bench-gabor.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function timingPanel(state) {
  const g = state.gabor;
  const t = state.timing;
  const refreshBox = h('div', { class: 'status' });
  const controls = h('div', { class: 'controls' });
  const results = h('div', { class: 'results' });

  function frameLabel(ms) {
    const frames = msToFrames(ms, display.hz);
    return `${ms} ms = ${frames} frame${frames === 1 ? '' : 's'} (${fmt(framesToMs(frames, display.hz), 1)} ms)`;
  }

  function showRefresh() {
    const r = display.refresh;
    const rows = r ? [
      ['Measured', `${fmt(r.hz, 2)} Hz (one frame = ${fmt(r.periodMs, 2)} ms)`],
      ['Steadiness', `${fmt(r.jitterMs, 2)} ms variation; ${r.longFrames} long frame${r.longFrames === 1 ? '' : 's'} in ${r.samples}`],
      ['Scheduling at', `${fmt(display.hz, 0)} Hz${display.refreshOk ? '' : ' (not the expected 60: check Low Power Mode)'}`],
    ] : [['Measured', 'Not measured yet']];
    fill(refreshBox, rows.map(([k, v]) => h('div', { class: `status-row ${r && !display.refreshOk ? 'bad' : ''}`.trim() },
      h('span', { class: 'status-label' }, k), h('span', { class: 'status-value' }, v))));
  }

  function buildControls() {
    // Only delays that can follow the chosen target length are offered.
    const from = CONFIG.timing.maskDelayFrom;
    const delays = CONFIG.timing.maskDelayMs.filter((d) => maskDelayAllowed(t.targetMs, d, from));
    if (!delays.includes(t.maskDelayMs)) t.maskDelayMs = delays[0];
    fill(controls,
      selectField('Layout', ARRANGEMENTS, g.arrangement, (v) => { g.arrangement = v; }),
      selectField('Target duration', CONFIG.timing.targetMs.map((v) => ({ value: v, label: frameLabel(v) })),
        t.targetMs, (v) => { t.targetMs = v; buildControls(); }),
      checkField('Follow with a mask', t.useMask, (v) => { t.useMask = v; buildControls(); }),
      t.useMask ? selectField('What follows', FOLLOWERS, t.after, (v) => { t.after = v; }) : null,
      t.useMask
        ? selectField(from === 'target-start' ? 'Mask starts (from target start)' : 'Blank before mask', delays.map((v) => ({ value: v, label: frameLabel(v) })),
          t.maskDelayMs, (v) => { t.maskDelayMs = v; })
        : null,
      selectField('Flashes', [1, 5, 20].map((v) => ({ value: v, label: String(v) })), t.repeats, (v) => { t.repeats = v; }),
    );
  }

  async function runFlashes() {
    const hz = display.hz;
    const periodMs = display.periodMs;
    const ppd = display.ppd;
    const spec = { ...specFrom(g), after: t.useMask ? t.after : null };

    // Everything is drawn into ready-made pictures before the first frame.
    const fixation = fixationPicture(ppd);
    const target = renderElements(buildStimulus(CONFIG, spec), ppd, { dither: g.dither, seed: 21 });
    const mask = t.useMask ? renderElements(buildMask(CONFIG, spec), ppd, { dither: g.dither, seed: 22 }) : null;

    const targetFrames = msToFrames(t.targetMs, hz);
    const phases = [
      { name: 'Fixation', frames: msToFrames(CONFIG.bench.fixationMs, hz), picture: fixation, report: false },
      { name: 'Target', frames: targetFrames, picture: target, report: true },
    ];
    if (t.useMask) {
      const gap = maskGapFrames(t.targetMs, t.maskDelayMs, hz, CONFIG.timing.maskDelayFrom);
      if (gap > 0) phases.push({ name: 'Gap', frames: gap, picture: null, report: true });
      phases.push({ name: 'Mask', frames: targetFrames, picture: mask, report: true });
    }
    phases.push({ name: 'Blank', frames: msToFrames(CONFIG.bench.endBlankMs, hz), picture: null, report: false });
    const schedule = buildSchedule(phases);
    const pictures = phases.map((p) => p.picture);

    const stage = createFlashStage();
    const runs = [];
    try {
      await sleep(300);
      for (let n = 0; n < t.repeats; n++) {
        const { marks, stamps } = await stage.run(schedule, pictures, periodMs);
        runs.push({
          rows: analyseRun(schedule, marks, periodMs).filter((_, i) => phases[i].report),
          longFrames: countLongFrames(stamps, periodMs),
        });
        await sleep(CONFIG.bench.interRunMs);
      }
    } finally {
      stage.close();
    }
    t.results = { runs, hz };
    showResults();
  }

  function showResults() {
    clear(results);
    if (!t.results) return;
    const { runs, hz } = t.results;
    const all = runs.flatMap((r) => r.rows);
    const off = all.filter((r) => !r.ok).length;
    const long = runs.reduce((s, r) => s + r.longFrames, 0);
    results.append(
      h('p', { class: off === 0 ? 'good-text' : 'warn' },
        off === 0
          ? `All ${all.length} timed phases in ${runs.length} flash${runs.length === 1 ? '' : 'es'} matched the request, at ${fmt(hz, 0)} Hz.`
          : `${off} of ${all.length} timed phases did not match the request.`,
        long ? ` ${long} long frame${long === 1 ? '' : 's'} seen.` : ''),
      h('table', { class: 'table' },
        h('thead', null, h('tr', null,
          ['Flash', 'Phase', 'Requested frames', 'Actual frames', 'Actual ms', ''].map((c) => h('th', null, c)))),
        h('tbody', null, runs.flatMap((run, n) => run.rows.map((r) => h('tr', { class: r.ok ? '' : 'bad' },
          h('td', null, String(n + 1)),
          h('td', null, r.name),
          h('td', null, String(r.requestedFrames)),
          h('td', null, String(r.actualFrames)),
          h('td', null, fmt(r.actualMs, 1)),
          h('td', null, r.ok ? 'OK' : 'Off'),
        )))),
      ),
    );
  }

  const measureBtn = button('Measure again', async () => {
    measureBtn.disabled = true;
    await display.measureRefresh();
    measureBtn.disabled = false;
    showRefresh();
    buildControls();
  }, 'small');

  showRefresh();
  buildControls();
  showResults();

  return h('div', null,
    h('h2', null, 'Screen refresh rate'),
    refreshBox,
    h('div', { class: 'row' }, measureBtn),

    h('h2', null, 'Flash timing'),
    h('p', { class: 'note' }, 'Uses the frequency, orientation and contrast set on the Gabor tab. The screen goes blank, shows a small ring, then flashes.'),
    controls,
    h('div', { class: 'row' }, button('Run flash', runFlashes, 'primary')),
    results,
    h('ul', { class: 'checks' },
      h('li', null, 'Actual frames should equal requested frames on every line. Run 20 flashes to be sure.'),
      h('li', null, 'The flash should look like one clean blink, with no tearing or flicker.'),
      h('li', null, '"Actual" is worked out from the time between screen refreshes as the browser reports them. A slow-motion video of the screen is the only independent check.'),
    ),
  );
}
