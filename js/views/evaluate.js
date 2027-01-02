// Vision evaluation: checklist, three tumbling-E tests, then the results.

import { h, fill, button, checkField } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { VERSION } from '../version.js';
import { display } from '../display.js';
import * as store from '../store.js';
import { unlockAudio, sounds } from '../ui/audio.js';
import { createTrialStage, TrialAborted } from '../ui/trial.js';
import { letterPicture } from '../ui/stimuli.js';
import { loadPrefs, calibrationNeeded, refreshWarning, checklist, answerSideField, answerLayoutFrom, soundTest } from '../ui/prep.js';
import { minLogMarForDisplay } from '../logic/units.js';
import { createStaircase, currentValue, recordResponse, staircaseResult } from '../logic/staircase.js';
import {
  sizeStaircaseOptions, contrastStaircaseOptions, contrastFromLog, logContrastSensitivity,
  reactionLetterLogMar, pickDirection, foreperiodFrames, summarizeReaction, findBaseline,
} from '../logic/evaluation.js';
import { evaluationSummary, formatDate } from './results.js';
import { flow } from '../ui/flow.js';
import { ageFrom, firstSizeStart } from '../logic/profile.js';

const DIRECTIONS = CONFIG.optotype.directions;
const MAX_REDONE = 5;
const HOW_TO_ANSWER = 'Tap the arrow that points the same way as the open side of the E.';

export function evaluateView() {
  const box = h('div', { class: 'evaluate' });
  let stage = null;
  let answerLayoutUsed = null;
  let demo = false;
  let side = 'around';

  async function showIntro(message) {
    const prefs = await loadPrefs();
    side = answerLayoutFrom(prefs);
    const baseline = findBaseline(await store.listEvaluations());

    const blocked = calibrationNeeded();
    if (blocked) {
      fill(box, blocked);
      return;
    }

    fill(box,
      message ? h('p', { class: 'warn' }, message) : null,
      refreshWarning(),
      flow.afterEvaluation === 'train' ? h('p', { class: 'good-text' }, 'Today\'s session follows this evaluation.') : null,
      h('p', null, 'Three short tests with the letter E, about 6 to 8 minutes in all. Keep both eyes open.'),
      h('p', { class: 'note' }, baseline
        ? `Your baseline is from ${formatDate(baseline.startedAt)}. This evaluation will be compared with it.`
        : 'This will be your first evaluation, so it becomes your baseline.'),

      checklist(prefs.setup ? prefs.setup.glasses : null),

      h('h2', null, 'Options'),
      h('div', { class: 'controls' },
        answerSideField(side, (v) => { side = v; }),
        checkField('Short demo (not saved)', demo, (v) => { demo = v; }),
      ),
      soundTest(),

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

      h('h2', null, 'A further test'),
      h('p', null, 'The flashed letter test shows a block of letters for a fraction of a second. It takes 10 to 15 minutes and its results are kept apart from the three tests above.'),
      h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/crowded' }, 'Flashed letter test')),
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
    // The very first evaluation starts nearer to the likely result for the user's age.
    const setup = (await loadPrefs()).setup || {};
    const firstStart = baseline ? null : firstSizeStart(CONFIG, ageFrom(setup.birthYear, new Date()));
    const practiceCount = demo ? ev.demo.practiceTrials : ev.practiceTrials;
    const startedAt = new Date().toISOString();
    const log = { acuity: [], reaction: [], contrast: [] };
    const isDemo = demo;
    let acuity;
    let reaction;
    let contrast;
    let reactionLogMar;

    stage = createTrialStage({ side, periodMs: display.periodMs, ppd });
    answerLayoutUsed = stage.answerLayout();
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
        options: sizeStaircaseOptions(CONFIG, ppd, { demo: isDemo, startLogMar: firstStart }),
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
          'Look at the small ring. After a short wait, an easy letter E appears.',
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
      reaction = summarizeReaction(log.reaction, CONFIG);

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
      answerLayout: answerLayoutUsed || side,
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
        startLogMar: firstStart === null ? CONFIG.evaluation.acuity.startLogMar : firstStart,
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
    // Started from Today's session: its last screen leads on to the session.
    const onward = flow.afterEvaluation === 'train' && !isDemo;
    flow.afterEvaluation = null;
    fill(box,
      h('h2', null, isDemo ? 'Demo finished (not saved)' : 'Evaluation finished'),
      saveError ? h('p', { class: 'warn' }, `The result could not be saved: ${saveError.message}`) : null,
      isDemo ? h('p', { class: 'note' }, 'A demo uses very few letters, so these figures are rough and are not kept.') : null,
      first && !saveError ? h('p', null, 'Saved as your baseline. Later evaluations will be compared with it.') : null,
      evaluationSummary(record, isDemo ? null : baseline),
      h('p', { class: 'note' }, 'These figures show a personal trend on this screen. They are not a clinical eye exam.'),
      onward ? h('p', null, 'Rest your eyes for a minute. Then go on to today\'s session, or leave it for later today.') : null,
      h('div', { class: 'row' },
        onward ? h('a', { class: 'btn primary big', href: '#/train' }, 'Continue to today\'s session') : null,
        h('a', { class: onward ? 'btn' : 'btn primary', href: '#/home' }, onward ? 'Home' : 'Done'),
        h('a', { class: 'btn', href: '#/progress' }, 'Progress'),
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
