// Vision evaluation: checklist, three tumbling-E tests, then the results.

import { h, fill, button, selectField, checkField, fmt } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { VERSION } from '../version.js';
import { display } from '../display.js';
import * as store from '../store.js';
import { unlockAudio, audioState, sounds } from '../ui/audio.js';
import { createTrialStage, TrialAborted } from '../ui/trial.js';
import { coverageToCanvas } from '../ui/render.js';
import { letterField } from '../logic/optotype.js';
import { logMarToStrokePx, minLogMarForDisplay } from '../logic/units.js';
import { createStaircase, currentValue, recordResponse, staircaseResult } from '../logic/staircase.js';
import {
  sizeStaircaseOptions, contrastStaircaseOptions, contrastFromLog, logContrastSensitivity,
  reactionLetterLogMar, pickDirection, foreperiodFrames, summariseReaction, findBaseline,
} from '../logic/evaluation.js';
import { evaluationSummary, formatDate } from './results.js';

const PREFS_KEY = 'preferences';
const DIRECTIONS = CONFIG.optotype.directions;
const MAX_REDONE = 5;
const HOW_TO_ANSWER = 'Tap the arrow that points the same way as the open side of the E.';

// A ready-made picture of one letter, drawn in linear light with exact pixel coverage.
function letterPicture(logMar, direction, contrast, ppd) {
  const { field, w, h: hgt } = letterField({ strokePx: logMarToStrokePx(logMar, ppd), direction });
  return coverageToCanvas(field, w, hgt, contrast, { dither: CONFIG.display.dither, seed: Math.floor(Math.random() * 2 ** 31) });
}

export function evaluateView() {
  const box = h('div', { class: 'evaluate' });
  let stage = null;
  let demo = false;
  let side = 'centre';

  async function showIntro(message) {
    const prefs = (await store.get(PREFS_KEY)) || {};
    side = prefs.answerSide || 'centre';
    const baseline = findBaseline(await store.listEvaluations());

    if (!display.calibrated) {
      fill(box,
        h('p', { class: 'warn' }, 'Calibrate the screen first. Without it the letter sizes would be wrong.'),
        h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#/calibrate' }, 'Calibrate screen')),
      );
      return;
    }

    const soundNote = h('p', { class: 'note' }, 'Tap Test sound to check that you can hear the tones.');
    const testSound = () => {
      const available = unlockAudio();
      sounds.correct();
      setTimeout(() => sounds.wrong(), 450);
      setTimeout(() => {
        const state = audioState();
        soundNote.textContent = !available || state === 'none'
          ? 'This browser cannot play the tones. The tick and cross still show.'
          : state === 'running'
            ? 'You should have heard a high tone, then a low tone. If not, turn the volume up. The tick and cross show either way.'
            : `The browser has not started sound yet (${state}). Tap Test sound again.`;
      }, 800);
    };

    fill(box,
      message ? h('p', { class: 'warn' }, message) : null,
      display.refresh && !display.refreshOk ? h('p', { class: 'warn' },
        `The screen is refreshing at ${fmt(display.refresh.hz, 1)} Hz, not ${CONFIG.display.expectedRefreshHz}. On an iPad, turn off Low Power Mode before you start.`) : null,
      h('p', null, 'Three short tests with the letter E, about 6 to 8 minutes in all. Keep both eyes open.'),
      h('p', { class: 'note' }, baseline
        ? `Your baseline is from ${formatDate(baseline.startedAt)}. This evaluation will be compared with it.`
        : 'This will be your first evaluation, so it becomes your baseline.'),

      h('h2', null, 'Before you start'),
      h('ul', { class: 'checks' },
        h('li', null, 'Take off reading glasses. Distance glasses, if you wear them, stay on.'),
        h('li', null, 'Hold the screen 40 cm from your eyes. A 40 cm string or ruler helps. Keep that distance throughout.'),
        h('li', null, 'Dim the room, and avoid reflections on the screen.'),
        h('li', null, 'True Tone, Night Shift, Low Power Mode and auto-brightness off.'),
        h('li', null, 'Brightness at the level you always use for this app.'),
        h('li', null, 'Volume up, if you want to hear whether each answer was right.'),
      ),

      h('h2', null, 'Options'),
      h('div', { class: 'controls' },
        selectField('Answer buttons', [
          { value: 'left', label: 'Bottom left' },
          { value: 'centre', label: 'Bottom centre' },
          { value: 'right', label: 'Bottom right' },
        ], side, (v) => {
          side = v;
          store.set(PREFS_KEY, { ...prefs, answerSide: v });
        }),
        checkField('Short demo (not saved)', demo, (v) => { demo = v; }),
      ),
      h('div', { class: 'row' }, button('Test sound', testSound)),
      soundNote,

      h('div', { class: 'row' },
        button('Start evaluation', (e) => {
          // The first start after opening the app may wait a moment for the refresh check.
          e.currentTarget.disabled = true;
          e.currentTarget.textContent = 'Starting…';
          start().catch((err) => {
            console.error(err);
            showIntro(`Something went wrong and the evaluation stopped: ${err.message}`);
          });
        }, 'primary big'),
      ),
      h('p', { class: 'note' }, 'You can stop at any time with the Stop button. A stopped evaluation is not saved.'),
    );
  }

  // One test whose difficulty adapts. Returns the finished staircase.
  async function adaptiveTest({ options, label, picture, log, describe }) {
    const sc = createStaircase(options);
    const history = [];
    let redone = 0;
    while (!sc.done) {
      const value = currentValue(sc);
      const direction = pickDirection(DIRECTIONS, history);
      stage.setProgress(`${label} · letter ${sc.trials.length + 1}`);
      const r = await stage.runTrial({ picture: picture(value, direction), direction });
      // The app was in the background: show that letter again (a few times at most).
      if (r.interrupted && redone < MAX_REDONE) { redone += 1; continue; }
      history.push(direction);
      recordResponse(sc, r.correct);
      log.push({ ...describe(value), direction, response: r.response, correct: r.correct, rtMs: r.rtMs === null ? null : Math.round(r.rtMs) });
    }
    return sc;
  }

  async function warmUp(label, pictures) {
    const history = [];
    for (let n = 0; n < pictures.length; n++) {
      const direction = pickDirection(DIRECTIONS, history);
      history.push(direction);
      stage.setProgress(`${label} · warm-up ${n + 1} of ${pictures.length}`);
      await stage.runTrial({ picture: pictures[n](direction), direction });
    }
  }

  async function start() {
    unlockAudio();
    if (!display.refresh) await display.measureRefresh();
    const ppd = display.ppd;
    const hz = display.hz;
    const baseline = findBaseline(await store.listEvaluations());
    const ev = CONFIG.evaluation;
    const practiceCount = demo ? ev.demo.practiceTrials : ev.practiceTrials;
    const startedAt = new Date().toISOString();
    const log = { acuity: [], reaction: [], contrast: [] };
    const isDemo = demo;
    let acuity;
    let reaction;
    let contrast;
    let reactionLogMar;

    stage = createTrialStage({ side, periodMs: display.periodMs, ppd });
    try {
      // --- Test 1: smallest readable size ------------------------------------------------
      await stage.showCard({
        title: 'Test 1 of 3: smallest readable size',
        lines: [
          'A letter E will appear in the middle of the screen. It stays until you answer.',
          HOW_TO_ANSWER,
          'There is no time limit. The letters get smaller until they are hard to read. When you cannot tell, guess.',
        ],
      });
      await warmUp('Test 1 of 3', ev.acuity.practiceLogMar.slice(0, practiceCount)
        .map((size) => (dir) => letterPicture(size, dir, ev.acuity.contrast, ppd)));
      const sizeRun = await adaptiveTest({
        options: sizeStaircaseOptions(CONFIG, ppd, { demo: isDemo }),
        label: 'Test 1 of 3',
        picture: (value, dir) => letterPicture(value, dir, ev.acuity.contrast, ppd),
        log: log.acuity,
        describe: (value) => ({ logMar: value }),
      });
      acuity = staircaseResult(sizeRun);

      // --- Test 2: reaction time -----------------------------------------------------------
      reactionLogMar = reactionLetterLogMar(CONFIG, ppd, {
        acuityLogMar: acuity.value,
        baselineLogMar: baseline ? baseline.reaction.letterLogMar : null,
      });
      await stage.showCard({
        title: 'Test 2 of 3: reaction time',
        lines: [
          'Look at the small cross. After a short wait, an easy letter E appears.',
          HOW_TO_ANSWER,
          'Answer as fast as you can without making mistakes. Keep your finger close to the arrows.',
        ],
      });
      const timed = (dir) => ({
        picture: letterPicture(reactionLogMar, dir, ev.reaction.contrast, ppd),
        direction: dir,
        fixationFrames: foreperiodFrames(ev.reaction.foreperiodMs, hz),
        timeoutMs: ev.reaction.timeoutMs,
      });
      const history = [];
      let redone = 0;
      for (let n = 0; n < practiceCount; n++) {
        const dir = pickDirection(DIRECTIONS, history);
        history.push(dir);
        stage.setProgress(`Test 2 of 3 · warm-up ${n + 1} of ${practiceCount}`);
        await stage.runTrial(timed(dir));
      }
      const total = isDemo ? ev.demo.reactionTrials : ev.reaction.trials;
      while (log.reaction.length < total) {
        const dir = pickDirection(DIRECTIONS, history);
        stage.setProgress(`Test 2 of 3 · letter ${log.reaction.length + 1} of ${total}`);
        const r = await stage.runTrial(timed(dir));
        if (r.interrupted && redone < MAX_REDONE) { redone += 1; continue; }
        history.push(dir);
        log.reaction.push({
          direction: dir,
          response: r.response,
          correct: r.correct,
          timedOut: r.timedOut,
          rtMs: r.rtMs === null ? null : Math.round(r.rtMs * 10) / 10,
          waitFrames: r.fixationFramesRequested,
          waitFramesActual: r.fixationFramesActual,
        });
      }
      reaction = summariseReaction(log.reaction, CONFIG);

      // --- Test 3: contrast sensitivity -----------------------------------------------------
      const bigLogMar = Math.max(ev.contrast.letterLogMar, minLogMarForDisplay(ppd, CONFIG.optotype.logMarStep, CONFIG.optotype.minStrokePx));
      await stage.showCard({
        title: 'Test 3 of 3: contrast sensitivity',
        lines: [
          'A large letter E will appear. It stays until you answer.',
          HOW_TO_ANSWER,
          'There is no time limit. The letters get fainter until they are hard to see. When you cannot tell, guess.',
        ],
      });
      await warmUp('Test 3 of 3', ev.contrast.practiceContrast.slice(0, practiceCount)
        .map((c) => (dir) => letterPicture(bigLogMar, dir, c, ppd)));
      const contrastRun = await adaptiveTest({
        options: contrastStaircaseOptions(CONFIG, { demo: isDemo }),
        label: 'Test 3 of 3',
        picture: (value, dir) => letterPicture(bigLogMar, dir, contrastFromLog(value), ppd),
        log: log.contrast,
        describe: (value) => ({ contrast: Number(contrastFromLog(value).toFixed(5)) }),
      });
      contrast = { ...staircaseResult(contrastRun), letterLogMar: bigLogMar };
      sounds.finished();
    } catch (err) {
      if (stage) stage.close();
      stage = null;
      if (err instanceof TrialAborted) {
        showIntro('Evaluation stopped. Nothing was saved.');
        return;
      }
      throw err;
    }
    stage.close();
    stage = null;

    const threshold = contrast.value === null ? null : contrastFromLog(contrast.value);
    const record = {
      schema: 1,
      kind: 'evaluation',
      startedAt,
      finishedAt: new Date().toISOString(),
      appVersion: VERSION,
      viewingDistanceMm: CONFIG.viewing.distanceMm,
      device: {
        pxPerMm: display.pxPerMm,
        pixelsPerDegree: ppd,
        devicePixelRatio: display.dpr,
        measuredHz: display.refresh ? display.refresh.hz : null,
        scheduledHz: hz,
        calibrationSource: display.calibration ? display.calibration.source : null,
      },
      acuity: {
        logMar: acuity.value,
        atFloor: acuity.atFloor,
        atCeiling: acuity.atCeiling,
        lowConfidence: acuity.lowConfidence,
        stopReason: acuity.stopReason,
        trials: acuity.trials,
        reversals: acuity.reversals,
      },
      reaction: { ...reaction, letterLogMar: reactionLogMar },
      contrast: {
        threshold: threshold === null ? null : Number(threshold.toFixed(5)),
        logCS: threshold === null ? null : Number(logContrastSensitivity(threshold).toFixed(3)),
        atFloor: contrast.atFloor,
        atCeiling: contrast.atCeiling,
        lowConfidence: contrast.lowConfidence,
        stopReason: contrast.stopReason,
        trials: contrast.trials,
        reversals: contrast.reversals,
        letterLogMar: contrast.letterLogMar,
      },
      trials: log,
      settings: { adaptive: CONFIG.adaptive, evaluation: CONFIG.evaluation, trial: CONFIG.trial },
    };

    let saveError = null;
    if (!isDemo) {
      try {
        record.id = await store.addEvaluation(record);
        await store.requestPersistence();
      } catch (err) {
        saveError = err;
      }
    }
    showSummary(record, baseline, isDemo, saveError);
  }

  function showSummary(record, baseline, isDemo, saveError) {
    const first = !baseline && !isDemo;
    fill(box,
      h('h2', null, isDemo ? 'Demo finished (not saved)' : 'Evaluation finished'),
      saveError ? h('p', { class: 'warn' }, `The result could not be saved: ${saveError.message}`) : null,
      isDemo ? h('p', { class: 'note' }, 'A demo uses very few letters, so these figures are rough and are not kept.') : null,
      first && !saveError ? h('p', null, 'Saved as your baseline. Later evaluations will be compared with it.') : null,
      evaluationSummary(record, isDemo ? null : baseline),
      h('p', { class: 'note' }, 'These figures show a personal trend on this screen. They are not a clinical eye exam.'),
      h('div', { class: 'row' },
        h('a', { class: 'btn primary', href: '#/home' }, 'Done'),
        h('a', { class: 'btn', href: '#/results' }, 'All results'),
      ),
    );
    window.scrollTo(0, 0);
  }

  showIntro().catch((err) => fill(box, h('p', { class: 'warn' }, `Could not open the evaluation: ${err.message}`)));
  return {
    node: box,
    cleanup: () => {
      if (stage) stage.close();
      stage = null;
    },
  };
}
