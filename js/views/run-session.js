// Runs a training session of any kind: a session of the program, a short one for after
// the program, the free practice session, or one exercise on its own.
//
// A session is described by a "definition":
//   mode         'program', 'maintenance', 'standard' (free practice) or 'single'
//   exercises    the rounds, in order (see logic/session.js)
//   plan         the settings that stay fixed for the session
//   side         where the answer buttons sit
//   save         keep the finished session (false for a try-out)
//   practiceAll  practice before every round, not only before new ones
//   program      for 'program' and 'maintenance': what logic/program.js worked out
//   bonus        for the program: this session earns the bonus for training on schedule

import { CONFIG } from '../config.js';
import { VERSION } from '../version.js';
import { display } from '../display.js';
import * as store from '../store.js';
import { unlockAudio, sounds } from '../ui/audio.js';
import { createTrialStage, TrialAborted } from '../ui/trial.js';
import { letterPicture, gaborPicture, maskPicture, gaborHalfExtentPx, examplePictures } from '../ui/stimuli.js';
import { loadPrefs, savePrefs } from '../ui/prep.js';
import { minLogMarForDisplay } from '../logic/units.js';
import { pickDirection } from '../logic/evaluation.js';
import { createStaircase, currentValue } from '../logic/staircase.js';
import {
  paramSignature, blockStaircaseOptions, planTrials, answerFor, trialPhases, applyAnswer, blockResult,
  findCarryOver, findKindCarryOver, sessionTotals, maskTiming, needsPractice, practiceTrials, practicePlan, practiceValue, practicePassed,
} from '../logic/session.js';
import { programRecord, roundScore, programHistory, maintenanceHistory } from '../logic/program.js';
import { exerciseText } from './train-text.js';
import { isCrowd } from '../logic/layout.js';

const DIRECTIONS = CONFIG.optotype.directions;
const MAX_REDONE = 5;
// Marks a paused session saved by this version; older ones are thrown away.
export const PAUSED_FORMAT = 3;
const BUTTONS = { direction: 'arrows', yesno: 'yesno', interval: 'intervals' };
const randomDirection = () => DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)];

export const starText = (n) => '★'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n));
export const points = (n) => Math.round(n).toLocaleString('en-US');

// Builds the pictures and timeline for the trials of one round.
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

  const stronger = exercise.task === 'stronger';
  const base = {
    arrangement: exercise.arrangement,
    after: exercise.after,
    sfCpd: plan.sfCpd,
    oriDeg: plan.oriDeg,
    flankerDistanceWavelengths: plan.flankerDistanceWavelengths,
    crowdCount: plan.crowdCount,
    ...(stronger ? { pedestalContrast: CONFIG.training.stronger.pedestalContrast } : {}),
  };
  // The pictures that do not depend on the target's contrast are made once per round.
  // The crowd is the exception: its patches are shifted afresh for every trial.
  const surround = gaborPicture({ ...base, targetContrast: 0, targetPresent: false }, ppd);
  const fixedMask = exercise.after && !isCrowd(exercise.after) ? maskPicture(base, ppd) : null;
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
      const mask = isCrowd(exercise.after) ? maskPicture(base, ppd) : fixedMask;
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
      if (stronger) {
        return [
          { canvas: surround, caption: text.example },
          { canvas: gaborPicture({ ...base, targetContrast: 0.4, targetPresent: true }, ppd), caption: text.exampleThen },
        ];
      }
      const pics = examplePictures(base, ppd, 0.5);
      const list = [{ canvas: pics.first, caption: text.example }];
      if (pics.then) list.push({ canvas: pics.then, caption: text.exampleThen });
      return list;
    },
  };
}

// The blank frames shown between each target flash and what followed it. A flash with
// no blank phase (what follows comes at once) counts as 0.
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

const roundWord = (def) => (def.mode === 'program' || def.mode === 'maintenance' ? 'Round' : 'Exercise');
const scored = (def) => def.mode === 'program' || def.mode === 'maintenance';

// The paused session, if this version can continue it. Otherwise it is cleared.
export async function pausedSession() {
  const paused = await store.getSessionInProgress();
  if (!paused) return null;
  const ok = paused.format === PAUSED_FORMAT && paused.def && Array.isArray(paused.def.exercises)
    && Array.isArray(paused.blocks) && paused.blocks.length > 0 && paused.blocks.length < paused.def.exercises.length;
  if (!ok) {
    await store.clearSessionInProgress();
    return null;
  }
  return paused;
}

// Run a session from its definition, or continue a paused one.
//   holder: { stage } is kept up to date so the screen that owns the run can close it
// Resolves to
//   { status: 'finished', record, saveError }
//   { status: 'stopped', done, total, kept }   kept: it can be continued later
export async function runSession(def, { paused = null, holder = {} } = {}) {
  unlockAudio();
  if (!display.refresh) await display.measureRefresh();
  const ppd = display.ppd;
  const hz = display.hz;
  const exercises = def.exercises;
  const plan = def.plan;
  const word = roundWord(def);
  const saved = await store.listSessions();
  const earlier = def.save ? saved : [];
  let practiced = (await loadPrefs()).practiced || [];
  const startedAt = paused ? paused.startedAt : new Date().toISOString();
  const blocks = paused ? [...paused.blocks] : [];
  if (!paused && def.save) await store.clearSessionInProgress();

  const stage = createTrialStage({ side: def.side, periodMs: display.periodMs, ppd, pausable: true });
  holder.stage = stage;
  const answerLayoutUsed = stage.answerLayout();

  // One trial, shown again after a pause or after the app was in the background.
  async function trialOnce(spec, state) {
    for (;;) {
      const r = await stage.runTrial({ ...spec, idleMs: CONFIG.program.idlePauseMs });
      if (r.paused) {
        await stage.showCard({
          title: 'Paused',
          lines: [
            r.paused === 'idle' ? 'No answer for 30 seconds, so the session paused itself.' : 'The session is paused.',
            'The trial you were on will be shown again.',
          ],
          button: 'Continue',
        });
        continue;
      }
      if (r.interrupted && state.redone < MAX_REDONE) { state.redone += 1; continue; }
      return r;
    }
  }

  // A few easy trials that do not count. Returns how many were answered right.
  async function runPractice(exercise, builder, label) {
    const list = practiceTrials(CONFIG, exercise);
    const history = [];
    const state = { redone: 0 };
    let right = 0;
    for (let i = 0; i < list.length; i++) {
      const { slow, ...trial } = list[i];
      if (exercise.response === 'direction') trial.direction = pickDirection(DIRECTIONS, history);
      stage.setProgress(`${label} · practice ${i + 1} of ${list.length}`);
      const value = practiceValue(CONFIG, exercise, slow);
      const spec = builder.trialSpec(trial, value, practicePlan(CONFIG, plan, slow));
      spec.debug = { exercise: exercise.id, practice: true, slow, value, trial };
      const r = await trialOnce(spec, state);
      if (trial.direction) history.push(trial.direction);
      if (r.correct) right += 1;
    }
    return { right, of: list.length };
  }

  async function runBlock(exercise, k, previous, practice) {
    const text = exerciseText(exercise.id);
    const builder = blockBuilder(exercise, plan, ppd, hz);
    const label = `${word} ${k + 1} of ${exercises.length}`;
    const title = `${label}: ${text.title}`;
    stage.setProgress(label);
    if (practice) {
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
        score = await runPractice(exercise, builder, label);
        if (practicePassed(CONFIG, score.right)) break;
      }
      if (!practiced.includes(exercise.id)) {
        practiced = [...practiced, exercise.id];
        await savePrefs({ practiced });
      }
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
    const state = { redone: 0 };
    const began = performance.now();
    for (let n = 0; n < trials.length; n++) {
      const trial = { ...trials[n] };
      if (exercise.response === 'direction') trial.direction = pickDirection(DIRECTIONS, history);
      const value = currentValue(staircase);
      stage.setProgress(`${label} · ${n + 1} of ${trials.length}`);
      const spec = builder.trialSpec(trial, value);
      spec.debug = { exercise: exercise.id, unit: exercise.adapts, value, trial };
      const r = await trialOnce(spec, state);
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
    }
    return {
      id: exercise.id,
      ...(exercise.type ? { type: exercise.type } : {}),
      signature: paramSignature(CONFIG, exercise, plan),
      response: exercise.response,
      durationMs: Math.round(performance.now() - began),
      result: blockResult(CONFIG, exercise, staircase, log),
      // What was asked of the timing of what follows the target.
      ...(exercise.after ? { mask: maskTiming(CONFIG, plan, hz) } : {}),
      log,
    };
  }

  try {
    for (let k = blocks.length; k < exercises.length; k++) {
      const exercise = exercises[k];
      let previous = def.save ? findCarryOver(earlier, paramSignature(CONFIG, exercise, plan)) : null;
      if (previous === null && scored(def)) {
        const kind = findKindCarryOver([...programHistory(earlier), ...maintenanceHistory(earlier)], exercise);
        if (kind !== null) previous = kind + CONFIG.program.kindCarryOverEasierLog;
      }
      const practice = Boolean(def.practiceAll) || needsPractice(exercise.id, saved, practiced);
      const block = await runBlock(exercise, k, previous, practice);
      blocks.push(block);
      if (def.save && k + 1 < exercises.length) {
        await store.setSessionInProgress({ format: PAUSED_FORMAT, def, startedAt, blocks, savedAt: new Date().toISOString() });
      }
      // ORIGINAL: after each round, its points and stars.
      if (scored(def)) {
        const s = roundScore(CONFIG, block);
        stage.setProgress(`${word} ${k + 1} of ${exercises.length}`);
        await stage.showCard({
          title: `${word} ${k + 1} of ${exercises.length} done`,
          lines: [`${starText(s.stars)}   ${points(s.points)} points`, `${block.result.correct} of ${block.result.trials} right.`],
          button: k + 1 < exercises.length ? 'Next round' : 'Finish',
        });
      }
    }
    sounds.finished();
  } catch (err) {
    stage.close();
    holder.stage = null;
    if (err instanceof TrialAborted) {
      return { status: 'stopped', done: blocks.length, total: exercises.length, kept: Boolean(def.save && blocks.length) };
    }
    throw err;
  }
  stage.close();
  holder.stage = null;

  const record = {
    schema: 1,
    kind: 'session',
    mode: def.mode,
    startedAt,
    finishedAt: new Date().toISOString(),
    appVersion: VERSION,
    complete: true,
    viewingDistanceMm: CONFIG.viewing.distanceMm,
    answerLayout: answerLayoutUsed || def.side,
    plan,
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
      ...(scored(def) ? { program: CONFIG.program } : {}),
    },
  };
  if (scored(def)) record.program = programRecord(CONFIG, def.program, blocks, { bonus: Boolean(def.bonus) });

  let saveError = null;
  if (def.save) {
    try {
      record.id = await store.addSession(record);
      await store.clearSessionInProgress();
      await store.requestPersistence();
    } catch (err) {
      saveError = err;
    }
  }
  return { status: 'finished', record, saveError };
}
