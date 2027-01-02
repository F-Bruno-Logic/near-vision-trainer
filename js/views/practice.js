// Free practice, outside the program: the nine-exercise session with settings chosen by
// hand, and any single exercise on its own. Nothing here counts towards the program.

import { h, fill, button, selectField, checkField } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { loadPrefs, savePrefs, calibrationNeeded, refreshWarning, checklist, answerSideField, answerLayoutFrom, soundTest } from '../ui/prep.js';
import {
  sessionExercises, totalTrials, defaultPlan, planChoices, cleanPlan, allowedMaskDelays, exerciseFor, responsesFor,
} from '../logic/session.js';
import { describePlan, orientationLabel, TYPE_LABELS, RESPONSE_LABELS, exerciseTitle } from './train-text.js';
import { runSession, pausedSession } from './run-session.js';
import { sessionSummary, formatDate } from './results.js';

const LETTERS = CONFIG.training.exercises.filter((e) => e.kind === 'letter');

export function practiceView() {
  const box = h('div', { class: 'train' });
  const holder = { stage: null };
  let tryOut = false;
  let practiseAll = false;
  let side = 'around';
  let plan = defaultPlan(CONFIG);
  // The single exercise on offer: a kind of patch exercise, or one of the letter ones.
  let single = { what: 'alone', response: 'interval' };

  async function showIntro(message) {
    const prefs = await loadPrefs();
    side = answerLayoutFrom(prefs);
    plan = cleanPlan(CONFIG, prefs.trainingPlan);
    const paused = await pausedSession();
    const mine = paused && paused.def.mode === 'standard' ? paused : null;

    const blocked = calibrationNeeded();
    if (blocked) {
      fill(box, blocked);
      return;
    }

    const exercises = sessionExercises(CONFIG);
    const choices = planChoices(CONFIG);
    const planNote = h('p', { class: 'note' });
    const describe = () => {
      const isDefault = JSON.stringify(plan) === JSON.stringify(defaultPlan(CONFIG));
      planNote.className = isDefault ? 'note' : 'warn';
      planNote.textContent = isDefault
        ? 'Using the standard starting settings.'
        : `Using these settings: ${describePlan(plan)}.`;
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

    const guard = (run) => (e) => {
      // The first start after opening the app may wait a moment for the refresh check.
      e.currentTarget.disabled = true;
      e.currentTarget.textContent = 'Starting…';
      run().catch((err) => {
        console.error(err);
        if (holder.stage) holder.stage.close();
        holder.stage = null;
        showIntro(`Something went wrong and the session stopped: ${err.message}`);
      });
    };

    // The single exercise: the answer choice follows the kind chosen.
    const whatOptions = [
      ...Object.keys(CONFIG.training.types).map((type) => ({ value: type, label: TYPE_LABELS[type] || type })),
      ...LETTERS.map((e) => ({ value: e.id, label: exerciseTitle(e.id) })),
    ];
    const isPatch = () => Boolean(CONFIG.training.types[single.what]);
    const responseBox = h('div', { class: 'field-slot' });
    const drawResponse = () => {
      if (!isPatch()) {
        fill(responseBox, h('p', { class: 'note' }, 'Answered with the four arrows.'));
        return;
      }
      const allowed = responsesFor(CONFIG, single.what);
      if (!allowed.includes(single.response)) single.response = allowed[0];
      fill(responseBox, selectField('Answered by', allowed.map((r) => ({ value: r, label: RESPONSE_LABELS[r] })), single.response, (v) => { single.response = v; }));
    };
    drawResponse();

    fill(box,
      message ? h('p', { class: 'warn' }, message) : null,
      refreshWarning(),
      h('p', null, 'Practice outside the program. Nothing here counts towards the program or its score, and it is not limited to once a day.'),
      paused && !mine ? h('p', { class: 'note' }, 'A session of the program is paused. Starting the nine-exercise session here throws it away.') : null,

      checklist(prefs.setup ? prefs.setup.glasses : null),

      h('h2', null, 'Options'),
      h('div', { class: 'controls' },
        answerSideField(side, (v) => { side = v; }),
        checkField('Practice trials before every exercise', practiseAll, (v) => { practiseAll = v; }),
      ),
      soundTest(),

      h('h2', null, 'Settings'),
      h('p', { class: 'note' }, 'These stay fixed while you practise. In the program they are chosen for you from session to session.'),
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
      planNote,

      h('h2', null, 'Try one exercise'),
      h('p', { class: 'note' }, `One exercise of ${CONFIG.training.singleTrials} trials with the settings above. Not saved.`),
      h('div', { class: 'controls' },
        selectField('Exercise', whatOptions, single.what, (v) => { single.what = v; drawResponse(); }),
        responseBox,
      ),
      h('div', { class: 'row' }, button('Try this exercise', guard(() => startSingle()), 'primary')),

      h('h2', null, 'The nine-exercise session'),
      h('p', { class: 'note' }, `${exercises.length} exercises with letters and patches, ${totalTrials(exercises)} trials, about 10 to 15 minutes. Saved under Results.`),
      mine ? h('div', { class: 'paused' },
        h('p', null, `A session started ${formatDate(mine.startedAt)} is paused after exercise ${mine.blocks.length} of ${mine.def.exercises.length}.`),
        h('div', { class: 'row' }, button('Continue session', guard(() => startStandard(mine)), 'primary')),
        h('p', { class: 'note' }, 'Starting a new session below throws the paused one away.'),
      ) : null,
      h('div', { class: 'controls' },
        checkField('Short try-out (not saved)', tryOut, (v) => { tryOut = v; }),
      ),
      h('div', { class: 'row' }, button(mine ? 'Start a new session' : 'Start session', guard(() => startStandard(null)))),
      h('p', { class: 'note' }, 'You can stop at any time with the Stop button. Progress is saved after each exercise, so you can continue later.'),
    );
  }

  async function startStandard(paused) {
    const isTryOut = paused ? false : tryOut;
    const def = paused ? { ...paused.def, side } : {
      mode: 'standard',
      exercises: sessionExercises(CONFIG, { tryOut: isTryOut }),
      plan: { ...plan },
      side,
      save: !isTryOut,
      practiseAll,
    };
    const result = await runSession(def, { paused, holder });
    if (result.status === 'stopped') {
      showIntro(isTryOut ? 'Try-out stopped.'
        : result.kept ? `Session paused after exercise ${result.done} of ${result.total}. You can continue it below.`
          : 'Session stopped before the first exercise was finished. Nothing was saved.');
      return;
    }
    showSummary(result.record, isTryOut ? 'Try-out finished (not saved)' : 'Session finished', result.saveError,
      isTryOut ? 'A try-out has very few trials, so the levels are rough and are not kept.' : null);
  }

  async function startSingle() {
    const n = CONFIG.training.singleTrials;
    const letter = LETTERS.find((e) => e.id === single.what);
    const exercise = letter ? { ...letter, trials: n } : exerciseFor(CONFIG, single.what, single.response, n);
    const result = await runSession({
      mode: 'single', exercises: [exercise], plan: { ...plan }, side, save: false, practiseAll,
    }, { holder });
    if (result.status === 'stopped') {
      showIntro('Exercise stopped.');
      return;
    }
    showSummary(result.record, 'Exercise finished (not saved)', null, null);
  }

  function showSummary(record, title, saveError, note) {
    fill(box,
      h('h2', null, title),
      saveError ? h('p', { class: 'warn' }, `The session could not be saved: ${saveError.message}`) : null,
      note ? h('p', { class: 'note' }, note) : null,
      sessionSummary(record),
      h('p', { class: 'note' }, 'These figures show a personal trend on this screen. They are not a clinical eye exam.'),
      h('div', { class: 'row' },
        button('More practice', () => showIntro(), 'primary'),
        h('a', { class: 'btn', href: '#/home' }, 'Home'),
      ),
    );
    window.scrollTo(0, 0);
  }

  showIntro().catch((err) => fill(box, h('p', { class: 'warn' }, `Could not open the practice screen: ${err.message}`)));
  return {
    node: box,
    cleanup: () => {
      if (holder.stage) holder.stage.close();
      holder.stage = null;
    },
  };
}
