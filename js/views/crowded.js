// Flashed letter test: a block of 5 x 5 Es shown for a fraction of a second; the answer
// is the direction of the middle one. Seven blocks, each with its own flash length and
// spacing. Kept apart from the three tests of the vision evaluation.

import { h, fill, button, checkField, selectField } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { VERSION } from '../version.js';
import { display } from '../display.js';
import * as store from '../store.js';
import { unlockAudio, sounds } from '../ui/audio.js';
import { createTrialStage, TrialAborted } from '../ui/trial.js';
import { letterGridPicture } from '../ui/stimuli.js';
import { loadPrefs, savePrefs, calibrationNeeded, refreshWarning, checklist, answerSideField, answerLayoutFrom, soundTest } from '../ui/prep.js';
import { msToFrames } from '../logic/timing.js';
import { pickDirection } from '../logic/evaluation.js';
import {
  letterSizes, blockList, createBlock, currentSize, recordAnswer, blockResult,
  gridDirections, arrowsEdgeDeg, firstTest,
} from '../logic/crowdtest.js';
import { crowdedSummary, formatDate } from './results.js';

const DIRECTIONS = CONFIG.optotype.directions;
const MAX_REDONE = 5;
const GAP_WORDS = { wide: 'well apart', tight: 'close together' };

export function crowdedView() {
  const box = h('div', { class: 'evaluate' });
  let stage = null;
  let demo = false;
  let side = 'around';
  let startMode = CONFIG.evaluation.crowded.startDefault;

  async function showIntro(message) {
    const prefs = await loadPrefs();
    side = answerLayoutFrom(prefs);
    if (prefs.crowdedStart === 'tap' || prefs.crowdedStart === 'auto') startMode = prefs.crowdedStart;
    const first = firstTest(await store.listCrowdedTests());

    const blocked = calibrationNeeded();
    if (blocked) {
      fill(box, blocked);
      return;
    }

    const count = blockList(CONFIG).length;
    fill(box,
      message ? h('p', { class: 'warn' }, message) : null,
      refreshWarning(),
      h('p', null, 'A block of letters flashes for a fraction of a second. You say which way the middle E points. '
        + `${count} short blocks, about 10 to 15 minutes in all. Keep both eyes open.`),
      h('p', { class: 'note' }, first
        ? `Your first test is from ${formatDate(first.startedAt)}. This one will be compared with it.`
        : 'This will be your first test, so later ones are compared with it.'),

      checklist(prefs.setup ? prefs.setup.glasses : null),

      h('h2', null, 'Options'),
      h('div', { class: 'controls' },
        answerSideField(side, (v) => { side = v; }),
        selectField('Each flash comes', [
          { value: 'auto', label: 'By itself, after your answer' },
          { value: 'tap', label: 'When you tap the screen' },
        ], startMode, (v) => { startMode = v; savePrefs({ crowdedStart: v }); }),
        checkField('Short try-out (not saved)', demo, (v) => { demo = v; }),
      ),
      soundTest(),

      h('div', { class: 'row' },
        button('Start test', (e) => {
          e.currentTarget.disabled = true;
          e.currentTarget.textContent = 'Starting…';
          start().catch((err) => {
            console.error(err);
            showIntro(`Something went wrong and the test stopped: ${err.message}`);
          });
        }, 'primary big'),
      ),
      h('p', { class: 'note' }, 'You can stop at any time with the Stop button. Blocks you have finished are kept.'),
    );
  }

  async function start() {
    unlockAudio();
    if (!display.refresh) await display.measureRefresh();
    const ppd = display.ppd;
    const hz = display.hz;
    const c = CONFIG.evaluation.crowded;
    const isDemo = demo;
    const sizes = letterSizes(CONFIG, ppd);
    const plan = blockList(CONFIG);
    const earlier = await store.listCrowdedTests();
    const startedAt = new Date().toISOString();
    const blankFrames = msToFrames(c.preBlankMs, hz);
    const byTap = startMode === 'tap';
    const ready = byTap
      ? { name: 'ready', picture: 'fixation', frames: null, waitForTap: true }
      : { name: 'ready', picture: 'fixation', frames: msToFrames(c.autoRingMs, hz) };
    const done = [];
    let stopped = false;

    // The arrows stand clear of the largest block of letters the test can show.
    stage = createTrialStage({
      side, periodMs: display.periodMs, ppd,
      around: { arrowsEdgeDeg: arrowsEdgeDeg(CONFIG, sizes, ppd), minShare: 1 },
    });
    const answerLayoutUsed = stage.answerLayout();

    const example = () => {
      const directions = gridDirections(CONFIG, 'right');
      const stroke = Math.min(sizes[sizes.length - 1].strokePx, Math.max(3, Math.round(ppd / 18)));
      return [{ canvas: letterGridPicture(stroke, directions, c.gaps.wide, c.contrast), caption: 'The answer is the middle letter: here, Right.' }];
    };

    try {
      for (let k = 0; k < plan.length; k++) {
        const spec = plan[k];
        const label = `Block ${k + 1} of ${plan.length}`;
        const flashFrames = msToFrames(spec.ms, hz);
        stage.setProgress(label);
        await stage.showCard(k === 0 ? {
          title: `${label}: warm-up`,
          lines: [
            byTap ? 'Look at the small ring. Tap anywhere on the screen when you are ready.'
              : 'Look at the small ring. It shows for a moment, then the letters flash by themselves.',
            'A block of letters flashes. Which way does the open side of the middle E point? Tap that arrow. The letters around it do not count.',
            'There is no time limit for the answer. The letters get smaller after two right answers in a row and larger after a mistake. When you cannot tell, guess.',
          ],
          pictures: example(),
        } : {
          title: `${label}: flash of ${spec.ms} ms, letters ${GAP_WORDS[spec.gap]}`,
          lines: [
            byTap ? 'The same task: tap the screen, then say which way the middle E points.'
              : 'The same task: say which way the middle E points.',
            spec.gap === 'tight' ? 'The letters now stand closer together.' : 'The letters stand well apart again.',
            'To end here, tap Stop. The blocks you have finished are kept.',
          ],
        });

        const block = createBlock(CONFIG, sizes, { demo: isDemo });
        const log = [];
        const history = [];
        let redone = 0;
        while (!block.done) {
          const size = currentSize(block);
          const direction = pickDirection(DIRECTIONS, history);
          const picture = letterGridPicture(size.strokePx, gridDirections(CONFIG, direction), spec.gapLetters, c.contrast);
          stage.setProgress(`${label} · letter ${block.trials.length + 1}${byTap ? ' · tap the screen for the flash' : ''}`);
          const r = await stage.runTrial({
            phases: [
              ready,
              { name: 'blank', picture: null, frames: blankFrames },
              { name: 'letters', picture, frames: flashFrames, accepts: true, rtOrigin: true, critical: true },
            ],
            answer: direction,
            buttons: 'arrows',
            debug: { test: 'crowded', block: k + 1, ms: spec.ms, gap: spec.gap, strokePx: size.strokePx, logMar: size.logMar },
          });
          // The app was in the background: show that letter again (a few times at most).
          if (r.interrupted && redone < MAX_REDONE) { redone += 1; continue; }
          history.push(direction);
          recordAnswer(block, r.correct);
          log.push({
            strokePx: size.strokePx,
            logMar: Number(size.logMar.toFixed(4)),
            direction,
            response: r.response,
            correct: r.correct,
            rtMs: r.rtMs === null ? null : Math.round(r.rtMs),
            blankFrames: r.phases[1].actual,
            flashFrames: r.phases[2].actual,
            timingOk: r.timingOk,
          });
        }
        done.push({
          ms: spec.ms,
          gap: spec.gap,
          gapLetters: spec.gapLetters,
          warmUp: spec.warmUp,
          flashFramesAsked: flashFrames,
          result: blockResult(block),
          reversalSizes: block.reversals.map((i) => sizes[i].strokePx),
          log,
        });
      }
      sounds.finished();
    } catch (err) {
      if (stage) stage.close();
      stage = null;
      if (!(err instanceof TrialAborted)) throw err;
      stopped = true;
    }
    if (stage) stage.close();
    stage = null;

    // A stopped test is kept only when it holds a block that counts.
    if (stopped && (isDemo || !done.some((b) => !b.warmUp))) {
      showIntro('Test stopped. Nothing was saved.');
      return;
    }

    const record = {
      schema: 1,
      kind: 'crowded-letters',
      startedAt,
      finishedAt: new Date().toISOString(),
      appVersion: VERSION,
      complete: !stopped,
      blocksPlanned: plan.length,
      startMode,
      viewingDistanceMm: CONFIG.viewing.distanceMm,
      answerLayout: answerLayoutUsed || side,
      device: {
        pxPerMm: display.pxPerMm,
        pixelsPerDegree: ppd,
        devicePixelRatio: display.dpr,
        measuredHz: display.refresh ? display.refresh.hz : null,
        scheduledHz: hz,
        calibrationSource: display.calibration ? display.calibration.source : null,
      },
      sizes: sizes.map((s) => ({ strokePx: s.strokePx, logMar: Number(s.logMar.toFixed(4)) })),
      blocks: done,
      settings: { crowded: c, optotype: CONFIG.optotype, trial: CONFIG.trial },
    };

    const first = firstTest(earlier);
    let saveError = null;
    if (!isDemo) {
      try {
        record.id = await store.addCrowdedTest(record);
        await store.requestPersistence();
      } catch (err) {
        saveError = err;
      }
    }
    showSummary(record, first, isDemo, saveError);
  }

  function showSummary(record, first, isDemo, saveError) {
    fill(box,
      h('h2', null, isDemo ? 'Try-out finished (not saved)' : record.complete ? 'Test finished' : 'Test stopped'),
      saveError ? h('p', { class: 'warn' }, `The result could not be saved: ${saveError.message}`) : null,
      isDemo ? h('p', { class: 'note' }, 'A try-out uses very few letters, so these figures are rough and are not kept.') : null,
      !isDemo && !record.complete && !saveError
        ? h('p', null, `Stopped after block ${record.blocks.length} of ${record.blocksPlanned}. The finished blocks were saved.`) : null,
      !isDemo && record.complete && !first && !saveError
        ? h('p', null, 'Saved as your first test. Later tests will be compared with it.') : null,
      crowdedSummary(record, isDemo ? null : first),
      h('p', { class: 'note' }, 'These figures show a personal trend on this screen. They are not a clinical eye exam.'),
      h('div', { class: 'row' },
        h('a', { class: 'btn primary', href: '#/home' }, 'Done'),
        h('a', { class: 'btn', href: '#/results' }, 'All results'),
      ),
    );
    window.scrollTo(0, 0);
  }

  showIntro().catch((err) => fill(box, h('p', { class: 'warn' }, `Could not open the test: ${err.message}`)));
  return {
    node: box,
    cleanup: () => {
      if (stage) stage.close();
      stage = null;
    },
  };
}
