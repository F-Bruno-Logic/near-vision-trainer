// Today's session of the program: what it holds, the checklist, the pace, then the run
// and its summary. After the program: the short sessions that follow it.

import { h, fill, button, selectField, checkField } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import * as store from '../store.js';
import { loadPrefs, savePrefs, calibrationNeeded, refreshWarning, checklist, answerSideField, answerLayoutFrom, soundTest } from '../ui/prep.js';
import { totalTrials } from '../logic/session.js';
import {
  programStatus, programHistory, nextSession, maintenanceSession, paceChoices, lastPaceId, bonusDue, describeChange,
} from '../logic/program.js';
import { RESPONSE_LABELS } from './train-text.js';
import { runSession, pausedSession, points } from './run-session.js';
import { sessionSummary, formatDate, formatDay, scoreBar } from './results.js';
import { flow } from '../ui/flow.js';
import { localDay } from '../logic/program.js';

const inProgram = (paused) => paused && (paused.def.mode === 'program' || paused.def.mode === 'maintenance');

export function trainView() {
  const box = h('div', { class: 'train' });
  const holder = { stage: null };
  let side = 'around';
  let practiceAll = false;
  let paceId = null;

  async function read() {
    const prefs = await loadPrefs();
    const sessions = await store.listSessions();
    const evaluations = await store.listEvaluations();
    const status = programStatus(CONFIG, {
      sessions, evaluations, now: new Date(),
      finished: prefs.programFinished || null,
      testing: Boolean(prefs.programTesting),
    });
    return { prefs, sessions, evaluations, status };
  }

  async function showIntro(message) {
    const blocked = calibrationNeeded();
    if (blocked) {
      fill(box, blocked);
      return;
    }
    const { prefs, sessions, status } = await read();
    side = answerLayoutFrom(prefs);
    if (!prefs.setup) {
      fill(box,
        h('p', null, 'Before the first session, four short questions set the program up.'),
        h('div', { class: 'row' }, h('a', { class: 'btn primary big', href: '#/setup' }, 'Set up the program')),
      );
      return;
    }

    const paused = await pausedSession();
    const mine = inProgram(paused) ? paused : null;
    const history = programHistory(sessions);
    const complete = status.state === 'complete';
    const choices = paceChoices(CONFIG, history);
    if (!choices.some((c) => c.id === paceId)) paceId = lastPaceId(CONFIG, history);
    const def = complete ? maintenanceSession(CONFIG, { sessions, paceId }) : nextSession(CONFIG, { sessions, paceId });
    const testing = Boolean(prefs.programTesting);
    const allowed = complete ? (status.canStart.allowed && status.maintenance.due) : status.canStart.allowed;

    const go = (resume) => (e) => {
      e.currentTarget.disabled = true;
      e.currentTarget.textContent = 'Starting…';
      start(resume ? mine : null).catch((err) => {
        console.error(err);
        if (holder.stage) holder.stage.close();
        holder.stage = null;
        showIntro(`Something went wrong and the session stopped: ${err.message}`);
      });
    };

    const what = complete
      ? [
        h('p', null, `The program is finished (${status.sessionsDone} sessions). From here, about two short sessions a month keep it up.`),
        h('p', null, `Short session ${def.number}: ${def.exercises.length} rounds, ${totalTrials(def.exercises)} trials, about 6 minutes. Answered by ${RESPONSE_LABELS[def.response]}.`),
      ]
      : [
        h('p', null, `Session ${def.number} of the program. Level ${status.next.levelIndex + 1} of ${status.next.levelCount}: ${def.levelName}.`),
        h('p', null, `${def.exercises.length} rounds, ${totalTrials(def.exercises)} trials, about 12 minutes. Every round is answered by ${RESPONSE_LABELS[def.response]}. Keep both eyes open.`),
        def.change ? h('p', { class: 'note' }, describeChange(def.change)) : null,
      ];

    // ORIGINAL: a session began with the evaluation tests when they were due. Here the
    // evaluation comes first, on its own screen, and can be put off for the day.
    const today = localDay(new Date());
    const skipped = prefs.evaluationSkipped && prefs.evaluationSkipped.day === today;
    const evaluationFirst = allowed && !mine && !skipped
      && (status.evaluation.kind === 'baseline' || status.evaluation.kind === 'due');

    let wait = null;
    if (!allowed && !mine) {
      wait = complete && !status.maintenance.due
        ? `The next short session is due from ${formatDay(status.maintenance.fromDay)}.`
        : 'Today\'s session is done. One session a day is the limit: the next one can start tomorrow.';
    }

    fill(box,
      message ? h('p', { class: 'warn' }, message) : null,
      refreshWarning(),
      testing ? h('p', { class: 'warn' }, 'Testing switch on: the one-session-a-day rule is off. Turn it off in the Display test bench.') : null,
      what,
      scoreBar(status),

      mine ? h('div', { class: 'paused' },
        h('p', null, `A session started ${formatDate(mine.startedAt)} is paused after round ${mine.blocks.length} of ${mine.def.exercises.length}.`),
        h('div', { class: 'row' }, button('Continue session', go(true), 'primary big')),
      ) : null,
      paused && !mine ? h('p', { class: 'note' }, 'A free practice session is paused. Starting a session here throws it away.') : null,

      status.plateau ? h('div', { class: 'paused' },
        h('p', null, `Your results have leveled off over the last ${CONFIG.program.plateau.sessions} sessions, which is where the program is meant to end. You can finish now, or carry on.`),
        h('div', { class: 'row' }, button('Finish the program', async () => {
          if (!window.confirm('Finish the program now? After this only the short upkeep sessions are offered.')) return;
          await savePrefs({ programFinished: { at: new Date().toISOString(), why: 'plateau' } });
          showIntro();
        }, 'small')),
      ) : null,

      wait ? h('p', { class: 'warn' }, wait) : null,
      wait ? h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/practice' }, 'Free practice'), h('a', { class: 'btn', href: '#/progress' }, 'Progress')) : null,

      evaluationFirst ? h('div', { class: 'paused' },
        h('h2', null, 'First today: a vision evaluation'),
        h('p', null, status.evaluation.kind === 'baseline'
          ? 'Before your first session, a vision evaluation sets your baseline. Every later evaluation is compared with it.'
          : `You have done ${status.evaluation.sessionsSince} sessions since your last vision evaluation, so today starts with one. It shows the trend against your baseline.`),
        h('p', { class: 'note' }, 'Three short tests with the letter E, about 6 to 8 minutes. Your session follows it.'),
        h('div', { class: 'row' },
          button('Start the evaluation', () => {
            flow.afterEvaluation = 'train';
            window.location.hash = '#/evaluate';
          }, 'primary big'),
          button('Skip it today', async () => {
            await savePrefs({ evaluationSkipped: { day: today } });
            showIntro();
          }),
        ),
        status.evaluation.kind === 'baseline'
          ? h('p', { class: 'note' }, 'Without a baseline the Progress screen has nothing to compare later results with, so it is best not skipped.') : null,
      ) : null,

      wait || evaluationFirst ? null : [
        checklist(prefs.setup.glasses),

        h('h2', null, 'Options'),
        h('div', { class: 'controls' },
          selectField('Pace (pause before each trial)', choices.map((c) => ({ value: c.id, label: c.label })), paceId, (v) => { paceId = v; }),
          answerSideField(side, (v) => { side = v; }),
          checkField('Practice before every round', practiceAll, (v) => { practiceAll = v; }),
        ),
        h('p', { class: 'note' }, 'The pace can move one step between sessions. A kind of round you have not done before starts with four easy practice trials that do not count.'),
        soundTest(),

        mine ? null : h('div', { class: 'row' }, button(complete ? 'Start short session' : 'Start session', go(false), 'primary big')),
        mine ? h('div', { class: 'row' }, button('Start it again from round 1', go(false))) : null,
        h('p', { class: 'note' }, 'Pause rests a session; it also pauses by itself after 30 seconds without an answer. Stop ends it for now: what is done is kept after each round, and you can continue later the same day or another day.'),
      ],
    );
  }

  async function start(paused) {
    let def;
    if (paused) {
      def = { ...paused.def, side };
    } else {
      const { sessions, status } = await read();
      const program = status.state === 'complete'
        ? maintenanceSession(CONFIG, { sessions, paceId })
        : nextSession(CONFIG, { sessions, paceId });
      def = {
        mode: program.mode,
        exercises: program.exercises,
        plan: program.plan,
        side,
        save: true,
        practiceAll,
        program,
        bonus: program.mode === 'program' && bonusDue(CONFIG, programHistory(sessions), new Date()),
      };
    }
    const result = await runSession(def, { paused, holder });
    if (result.status === 'stopped') {
      showIntro(result.kept
        ? `Session paused after round ${result.done} of ${result.total}. You can continue it below.`
        : 'Session stopped before the first round was finished. Nothing was saved.');
      return;
    }
    await showSummary(result.record, result.saveError);
  }

  async function showSummary(record, saveError) {
    const { status } = await read();
    const p = record.program;
    fill(box,
      h('h2', null, record.mode === 'maintenance' ? 'Short session finished' : `Session ${p.number} finished`),
      saveError ? h('p', { class: 'warn' }, `The session could not be saved: ${saveError.message}`) : null,
      h('p', { class: 'score-line' }, p.score.bonus
        ? `${points(p.score.points)} points, plus ${points(p.score.bonus)} for training on schedule: ${points(p.score.total)}.`
        : `${points(p.score.total)} points.`),
      record.mode === 'program' ? scoreBar(status) : null,
      status.state === 'complete' && record.mode === 'program'
        ? h('p', { class: 'good-text' }, 'That completes the program. A vision evaluation now shows where you stand against your baseline.') : null,
      status.evaluation.kind === 'due' && status.state !== 'complete'
        ? h('p', { class: 'note' }, `You have done ${status.evaluation.sessionsSince} sessions since your last vision evaluation. Your next session will start with one.`) : null,
      p.change ? h('p', { class: 'note' }, describeChange(p.change)) : null,
      sessionSummary(record, { head: false }),
      h('p', { class: 'note' }, 'These figures show a personal trend on this screen. They are not a clinical eye exam.'),
      h('div', { class: 'row' },
        h('a', { class: 'btn primary', href: '#/home' }, 'Done'),
        h('a', { class: 'btn', href: '#/progress' }, 'Progress'),
      ),
    );
    window.scrollTo(0, 0);
  }

  showIntro().catch((err) => fill(box, h('p', { class: 'warn' }, `Could not open the session: ${err.message}`)));
  return {
    node: box,
    cleanup: () => {
      if (holder.stage) holder.stage.close();
      holder.stage = null;
    },
  };
}
