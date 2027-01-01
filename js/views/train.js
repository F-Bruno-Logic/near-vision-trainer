// Training session: checklist, nine exercises one after another, then a summary.

import { h, fill, button, selectField, checkField } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { VERSION } from '../version.js';
import { display } from '../display.js';
import * as store from '../store.js';
import { unlockAudio, sounds } from '../ui/audio.js';
import { createTrialStage, TrialAborted } from '../ui/trial.js';
import { letterPicture, gaborPicture, maskPicture, gaborHalfExtentPx, examplePictures } from '../ui/stimuli.js';
import { loadPrefs, savePrefs, calibrationNeeded, refreshWarning, checklist, answerSideField, answerLayoutFrom, soundTest } from '../ui/prep.js';
import { minLogMarForDisplay } from '../logic/units.js';
import { pickDirection } from '../logic/evaluation.js';
import { createStaircase, currentValue } from '../logic/staircase.js';
import {
  sessionExercises, totalTrials, defaultPlan, planChoices, cleanPlan, paramSignature,
  blockStaircaseOptions, planTrials, answerFor, trialPhases, applyAnswer, blockResult,
  findCarryOver, sessionTotals, allowedMaskDelays, maskTiming, needsPractice, practiceTrials, practicePlan, practiceValue, practicePassed,
} from '../logic/session.js';
import { EXERCISE_TEXT, exerciseTitle, describePlan, orientationLabel } from './train-text.js';
import { sessionSummary, formatDate } from './results.js';

const DIRECTIONS = CONFIG.optotype.directions;
const MAX_REDONE = 5;
// Marks a paused session saved by this version. One saved by an earlier version used
// differently shaped patches and is thrown away.
const PAUSED_FORMAT = 2;
const BUTTONS = { direction: 'arrows', yesno: 'yesno', interval: 'intervals' };
const randomDirection = () => DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)];

// Builds the pictures and timeline for the trials of one block.
function blockBuilder(exercise, plan, ppd, hz) {
  const letters = CONFIG.training.letters;
  const minLogMar = minLogMarForDisplay(ppd, CONFIG.optotype.logMarStep, CONFIG.optotype.minStrokePx);

  if (exercise.kind === 'letter') {
    const picture = (value, direction) => {
      if (exercise.adapts === 'contrast') {
        return letterPicture(Math.max(letters.fadingLogMar, minLogMar), direction, 10 ** value, ppd);
      }
      const crowd = exercise.crowded
        ? { gapLetters: CONFIG.optotype.crowd.gapLetters, directions: [0, 1, 2, 3].map(randomDirection) }
        : null;
      return letterPicture(value, direction, letters.contrast, ppd, crowd);
    };
    return {
      trialSpec(trial, value, timings = plan) {
        const pic = picture(value, trial.direction);
        const phases = trialPhases(CONFIG, exercise, timings, hz, trial).map((ph) => ({
          ...ph, picture: ph.show === 'fixation' ? 'fixation' : ph.show === 'letter' ? pic : null,
        }));
        return { phases, answer: answerFor(exercise, trial), buttons: 'arrows' };
      },
      examples(text) {
        if (exercise.adapts === 'contrast') {
          return [{ canvas: letterPicture(Math.max(letters.fadingLogMar, minLogMar), 'right', 0.5, ppd), caption: text.example }];
        }
        const crowd = exercise.crowded
          ? { gapLetters: CONFIG.optotype.crowd.gapLetters, directions: ['up', 'down', 'left', 'up'] }
          : null;
        return [{ canvas: letterPicture(Math.max(0.7, minLogMar), 'right', 1, ppd, crowd), caption: text.example }];
      },
    };
  }

  const base = {
    arrangement: exercise.arrangement,
    after: exercise.after,
    sfCpd: plan.sfCpd,
    oriDeg: plan.oriDeg,
    flankerDistanceWavelengths: plan.flankerDistanceWavelengths,
    crowdCount: plan.crowdCount,
  };
  // The pictures that do not depend on the target's contrast are made once per block.
  // The crowd is the exception: its patches are shifted afresh for every trial.
  const surround = gaborPicture({ ...base, targetContrast: 0, targetPresent: false }, ppd);
  const fixedMask = exercise.after === 'flankers' ? maskPicture(base, ppd) : null;
  const withTarget = new Map();
  const targetPicture = (value) => {
    const key = value.toFixed(4);
    if (!withTarget.has(key)) {
      withTarget.set(key, gaborPicture({ ...base, targetContrast: 10 ** value, targetPresent: true }, ppd));
    }
    return withTarget.get(key);
  };
  const boxHalfPx = gaborHalfExtentPx(base, ppd) + CONFIG.training.marks.marginDeg * ppd;

  return {
    trialSpec(trial, value, timings = plan) {
      const mask = exercise.after === 'crowd' ? maskPicture(base, ppd) : fixedMask;
      const phases = trialPhases(CONFIG, exercise, timings, hz, trial).map((ph) => ({
        ...ph,
        picture: ph.show === 'fixation' ? 'fixation'
          : ph.show === 'stimulus' ? (ph.target ? targetPicture(value) : surround)
            : ph.show === 'mask' ? mask : null,
      }));
      return { phases, answer: answerFor(exercise, trial), buttons: BUTTONS[exercise.response], boxHalfPx };
    },
    // The target flash with a strong target, and beside it what follows, if anything.
    examples(text) {
      const pics = examplePictures(base, ppd, 0.5);
      const list = [{ canvas: pics.first, caption: text.example }];
      if (pics.then) list.push({ canvas: pics.then, caption: text.exampleThen });
      return list;
    },
  };
}

// The blank frames shown between each target flash and what followed it. A flash with
// no blank phase (the mask follows at once) counts as 0.
function blanksShown(phases) {
  const out = [];
  phases.forEach((p, i) => {
    if (!/mask$/.test(p.name)) return;
    const before = phases[i - 1];
    out.push(before && /gap$/.test(before.name) ? before.actual : 0);
  });
  return out;
}

// What is stored for a level: contrast as a fraction, or logMAR.
function levelForLog(exercise, value) {
  return exercise.adapts === 'size' ? { logMar: value } : { contrast: Number((10 ** value).toFixed(5)) };
}

export function trainView() {
  const box = h('div', { class: 'train' });
  let stage = null;
  let answerLayoutUsed = null;
  let tryOut = false;
  let practiseAll = false;
  let side = 'around';
  let plan = defaultPlan(CONFIG);

  async function showIntro(message) {
    const prefs = await loadPrefs();
    side = answerLayoutFrom(prefs);
    plan = cleanPlan(CONFIG, prefs.trainingPlan);
    const paused = await validPaused();

    const blocked = calibrationNeeded();
    if (blocked) {
      fill(box, blocked);
      return;
    }

    const exercises = sessionExercises(CONFIG);
    const choices = planChoices(CONFIG);
    const changed = JSON.stringify(plan) !== JSON.stringify(defaultPlan(CONFIG));
    const planNote = h('p', { class: changed ? 'warn' : 'note' });
    const describe = () => {
      const isDefault = JSON.stringify(plan) === JSON.stringify(defaultPlan(CONFIG));
      planNote.className = isDefault ? 'note' : 'warn';
      planNote.textContent = isDefault
        ? 'Using the standard starting settings.'
        : `Using test settings: ${describePlan(plan)}.`;
    };
    describe();
    const fromStart = CONFIG.timing.maskDelayFrom === 'target-start';
    // A delay that cannot follow the chosen patch flash is greyed out, and a plan that
    // holds one is moved to the shortest delay that can.
    let delayField = null;
    const delayNote = h('p', { class: 'note' });
    const syncDelay = (moved) => {
      const select = delayField.querySelector('select');
      const allowed = allowedMaskDelays(CONFIG, plan.targetMs);
      choices.maskDelayMs.forEach((v, i) => { select.options[i].disabled = !allowed.includes(v); });
      select.selectedIndex = choices.maskDelayMs.indexOf(plan.maskDelayMs);
      delayNote.textContent = !fromStart ? ''
        : moved ? `The delay was changed to ${plan.maskDelayMs} ms: counted from the start of the patch, it cannot be shorter than the patch flash.`
          : 'The delay is counted from the start of the patch, so it cannot be shorter than the patch flash. Shorter ones are greyed out.';
    };
    const setPlan = (key) => (v) => {
      const asked = { ...plan, [key]: v };
      plan = cleanPlan(CONFIG, asked);
      savePrefs({ trainingPlan: plan });
      syncDelay(plan.maskDelayMs !== asked.maskDelayMs);
      describe();
    };
    const pick = (label, key, format) => selectField(label,
      choices[key].map((v) => ({ value: v, label: format(v) })), plan[key], setPlan(key));
    delayField = pick('Delay of what follows the patch', 'maskDelayMs',
      (v) => (fromStart ? `${v} ms after the patch starts` : `${v} ms after the patch ends`));
    syncDelay(false);

    const go = (resume) => (e) => {
      // The first start after opening the app may wait a moment for the refresh check.
      e.currentTarget.disabled = true;
      e.currentTarget.textContent = 'Starting…';
      start(resume ? paused : null).catch((err) => {
        console.error(err);
        if (stage) stage.close();
        stage = null;
        showIntro(`Something went wrong and the session stopped: ${err.message}`);
      });
    };

    fill(box,
      message ? h('p', { class: 'warn' }, message) : null,
      refreshWarning(),
      h('p', null, `${exercises.length} short exercises, ${totalTrials(exercises)} trials in all, about 10 to 15 minutes. Keep both eyes open.`),

      paused ? h('div', { class: 'paused' },
        h('p', null, `A session started ${formatDate(paused.startedAt)} is paused after exercise ${paused.blocks.length} of ${exercises.length}.`),
        h('div', { class: 'row' },
          button('Continue session', go(true), 'primary big'),
        ),
        h('p', { class: 'note' }, 'Starting a new session below throws the paused one away.'),
      ) : null,

      checklist(),

      h('h2', null, 'Options'),
      h('div', { class: 'controls' },
        answerSideField(side, (v) => { side = v; }),
        checkField('Short try-out (not saved)', tryOut, (v) => { tryOut = v; }),
        checkField('Practice before every exercise', practiseAll, (v) => { practiseAll = v; }),
      ),
      h('p', { class: 'note' }, 'An exercise you have not done before always starts with four easy practice trials that do not count.'),
      soundTest(),

      h('details', { class: 'test-settings' },
        h('summary', null, 'Test settings'),
        h('p', { class: 'note' }, 'These stay fixed during a session. They are here for testing; a later version will choose them for you from session to session.'),
        h('div', { class: 'controls' },
          pick('Stripe width', 'sfCpd', (v) => `${v} cycles per degree`),
          pick('Stripe direction', 'oriDeg', (v) => orientationLabel(v)),
          pick('Patch flash', 'targetMs', (v) => `${v} ms`),
          delayField,
          pick('Neighbour distance', 'flankerDistanceWavelengths', (v) => `${v} stripe-widths`),
          pick('Crowd size', 'crowdCount', (v) => `${v} patches`),
          pick('Letter flash', 'letterMs', (v) => `${v} ms`),
        ),
        delayNote,
        h('div', { class: 'row' },
          button('Back to standard settings', async () => {
            await savePrefs({ trainingPlan: null });
            showIntro();
          }, 'small'),
        ),
      ),
      planNote,

      h('div', { class: 'row' },
        button(paused ? 'Start a new session' : 'Start session', go(false), paused ? 'big' : 'primary big'),
      ),
      h('p', { class: 'note' }, 'You can stop at any time with the Stop button. Progress is saved after each exercise, so you can continue later.'),
    );
  }

  // The paused session, if it still matches this version's list of exercises.
  async function validPaused() {
    const paused = await store.getSessionInProgress();
    if (!paused || !Array.isArray(paused.blocks) || !paused.blocks.length) return null;
    const ids = sessionExercises(CONFIG).map((e) => e.id);
    const ok = paused.format === PAUSED_FORMAT
      && paused.blocks.length < ids.length && paused.blocks.every((b, i) => b.id === ids[i]);
    if (!ok) {
      await store.clearSessionInProgress();
      return null;
    }
    return paused;
  }

  // A few easy trials that do not count. Returns how many were answered right.
  async function runPractice(exercise, builder, sessionPlan, label) {
    const list = practiceTrials(CONFIG, exercise);
    const history = [];
    let right = 0;
    for (let i = 0; i < list.length; i++) {
      const { slow, ...trial } = list[i];
      if (exercise.response === 'direction') trial.direction = pickDirection(DIRECTIONS, history);
      stage.setProgress(`${label} · practice ${i + 1} of ${list.length}`);
      const value = practiceValue(CONFIG, exercise, slow);
      const spec = builder.trialSpec(trial, value, practicePlan(CONFIG, sessionPlan, slow));
      spec.debug = { exercise: exercise.id, practice: true, slow, value, trial };
      const r = await stage.runTrial(spec);
      if (trial.direction) history.push(trial.direction);
      if (r.correct) right += 1;
    }
    return { right, of: list.length };
  }

  async function runBlock(exercise, k, total, sessionPlan, previous, ppd, hz, practise) {
    const text = EXERCISE_TEXT[exercise.id];
    const builder = blockBuilder(exercise, sessionPlan, ppd, hz);
    const label = `Exercise ${k + 1} of ${total}`;
    const title = `${label}: ${text.title}`;
    stage.setProgress(label);
    if (practise) {
      const rounds = CONFIG.training.practice.maxRounds;
      let score = null;
      for (let round = 1; round <= rounds; round++) {
        await stage.showCard({
          title,
          lines: score
            ? [`Practice: ${score.right} of ${score.of} right. Here is the task once more.`, ...text.lines]
            : [...text.lines, 'First a short practice that does not count: two slow, easy trials, then two at full speed.'],
          pictures: builder.examples(text),
          button: round === 1 ? 'Practice' : 'Practice again',
        });
        score = await runPractice(exercise, builder, sessionPlan, label);
        if (practicePassed(CONFIG, score.right)) break;
      }
      await rememberPractised(exercise.id);
      stage.setProgress(label);
      await stage.showCard({
        title,
        lines: [
          `Practice: ${score.right} of ${score.of} right.`,
          'Now the exercise itself. From here on every answer counts, and it gets harder as you get them right.',
        ],
      });
    } else {
      await stage.showCard({ title, lines: text.lines, pictures: builder.examples(text) });
    }

    const staircase = createStaircase(blockStaircaseOptions(CONFIG, exercise, ppd, { previous }));
    const trials = planTrials(CONFIG, exercise);
    const log = [];
    const history = [];
    let redone = 0;
    const began = performance.now();
    for (let n = 0; n < trials.length;) {
      const trial = { ...trials[n] };
      if (exercise.response === 'direction') trial.direction = pickDirection(DIRECTIONS, history);
      const value = currentValue(staircase);
      stage.setProgress(`Exercise ${k + 1} of ${total} · ${n + 1} of ${trials.length}`);
      const spec = builder.trialSpec(trial, value);
      spec.debug = { exercise: exercise.id, unit: exercise.adapts, value, trial };
      const r = await stage.runTrial(spec);
      // The app was in the background: show that trial again (a few times at most).
      if (r.interrupted && redone < MAX_REDONE) { redone += 1; continue; }
      if (trial.direction) history.push(trial.direction);
      const correct = applyAnswer(CONFIG, staircase, exercise, trial, r.response);
      log.push({
        ...levelForLog(exercise, value),
        ...trial,
        response: r.response,
        correct,
        rtMs: r.rtMs === null ? null : Math.round(r.rtMs),
        timingOk: r.timingOk,
        frames: r.phases.map((p) => p.actual),
        // Blank frames actually shown before what follows the target, one per flash.
        ...(exercise.after ? { blankFrames: blanksShown(r.phases) } : {}),
      });
      n += 1;
    }
    return {
      id: exercise.id,
      signature: paramSignature(CONFIG, exercise, sessionPlan),
      response: exercise.response,
      durationMs: Math.round(performance.now() - began),
      result: blockResult(CONFIG, exercise, staircase, log),
      // What was asked of the timing of what follows the target.
      ...(exercise.after ? { mask: maskTiming(CONFIG, sessionPlan, hz) } : {}),
      log,
    };
  }

  // Exercises whose practice has been done, kept with the other preferences.
  let practised = [];
  async function rememberPractised(id) {
    if (practised.includes(id)) return;
    practised = [...practised, id];
    await savePrefs({ practised });
  }

  async function start(paused) {
    unlockAudio();
    if (!display.refresh) await display.measureRefresh();
    const ppd = display.ppd;
    const hz = display.hz;
    const isTryOut = paused ? false : tryOut;
    const sessionPlan = paused ? cleanPlan(CONFIG, paused.plan) : { ...plan };
    const exercises = sessionExercises(CONFIG, { tryOut: isTryOut });
    const saved = await store.listSessions();
    const earlier = isTryOut ? [] : saved;
    practised = (await loadPrefs()).practised || [];
    const startedAt = paused ? paused.startedAt : new Date().toISOString();
    const blocks = paused ? [...paused.blocks] : [];
    if (!paused && !isTryOut) await store.clearSessionInProgress();

    stage = createTrialStage({ side, periodMs: display.periodMs, ppd });
    answerLayoutUsed = stage.answerLayout();
    try {
      for (let k = blocks.length; k < exercises.length; k++) {
        const exercise = exercises[k];
        const previous = isTryOut ? null : findCarryOver(earlier, paramSignature(CONFIG, exercise, sessionPlan));
        const practise = practiseAll || needsPractice(exercise.id, saved, practised);
        const block = await runBlock(exercise, k, exercises.length, sessionPlan, previous, ppd, hz, practise);
        blocks.push(block);
        if (!isTryOut && k + 1 < exercises.length) {
          await store.setSessionInProgress({ format: PAUSED_FORMAT, startedAt, plan: sessionPlan, blocks, savedAt: new Date().toISOString() });
        }
      }
      sounds.finished();
    } catch (err) {
      stage.close();
      stage = null;
      if (err instanceof TrialAborted) {
        showIntro(isTryOut ? 'Try-out stopped.'
          : blocks.length ? `Session paused after exercise ${blocks.length} of ${exercises.length}. You can continue it below.`
            : 'Session stopped before the first exercise was finished. Nothing was saved.');
        return;
      }
      throw err;
    }
    stage.close();
    stage = null;

    const record = {
      schema: 1,
      kind: 'session',
      startedAt,
      finishedAt: new Date().toISOString(),
      appVersion: VERSION,
      complete: true,
      viewingDistanceMm: CONFIG.viewing.distanceMm,
      answerLayout: answerLayoutUsed || side,
      plan: sessionPlan,
      device: {
        pxPerMm: display.pxPerMm,
        pixelsPerDegree: ppd,
        devicePixelRatio: display.dpr,
        measuredHz: display.refresh ? display.refresh.hz : null,
        scheduledHz: hz,
        calibrationSource: display.calibration ? display.calibration.source : null,
      },
      activeMs: blocks.reduce((sum, b) => sum + b.durationMs, 0),
      totals: sessionTotals(blocks),
      blocks,
      settings: {
        adaptive: CONFIG.adaptive,
        training: CONFIG.training,
        gabor: CONFIG.gabor,
        flankers: CONFIG.flankers,
        crowding: CONFIG.crowding,
        mask: CONFIG.mask,
        timing: CONFIG.timing,
        optotype: CONFIG.optotype,
        trial: CONFIG.trial,
      },
    };

    let saveError = null;
    if (!isTryOut) {
      try {
        record.id = await store.addSession(record);
        await store.clearSessionInProgress();
        await store.requestPersistence();
      } catch (err) {
        saveError = err;
      }
    }
    showSummary(record, isTryOut, saveError);
  }

  function showSummary(record, isTryOut, saveError) {
    fill(box,
      h('h2', null, isTryOut ? 'Try-out finished (not saved)' : 'Session finished'),
      saveError ? h('p', { class: 'warn' }, `The session could not be saved: ${saveError.message}`) : null,
      isTryOut ? h('p', { class: 'note' }, 'A try-out has very few trials, so the levels are rough and are not kept.') : null,
      sessionSummary(record),
      h('p', { class: 'note' }, 'These figures show a personal trend on this screen. They are not a clinical eye exam.'),
      h('div', { class: 'row' },
        h('a', { class: 'btn primary', href: '#/home' }, 'Done'),
        h('a', { class: 'btn', href: '#/results' }, 'All results'),
      ),
    );
    window.scrollTo(0, 0);
  }

  showIntro().catch((err) => fill(box, h('p', { class: 'warn' }, `Could not open the training session: ${err.message}`)));
  return {
    node: box,
    cleanup: () => {
      if (stage) stage.close();
      stage = null;
    },
  };
}
