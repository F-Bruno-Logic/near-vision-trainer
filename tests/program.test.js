import test from 'node:test';
import assert from 'node:assert/strict';
import * as p from '../js/logic/program.js';
import * as s from '../js/logic/session.js';
import { buildStimulus, buildMask, crossOffsets } from '../js/logic/layout.js';
import { msToFrames } from '../js/logic/timing.js';
import { EXERCISE_TEXT, TYPE_LABELS } from '../js/views/train-text.js';
import { CONFIG } from '../js/config.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const P = CONFIG.program;

// A finished program session with every round at the same contrast level.
function fake(history, { contrast = 0.03, day, paceId = 'medium', total = 5000 } = {}) {
  const def = p.nextSession(CONFIG, { sessions: history, paceId });
  const value = Math.log10(contrast);
  const blocks = def.exercises.map((e) => ({
    id: e.id,
    result: { unit: s.levelUnit(e), value, lastValue: value, atCeiling: false, trials: e.trials, correct: e.trials },
    log: [],
  }));
  const program = p.programRecord(CONFIG, def, blocks, { bonus: false });
  program.score = { points: total, bonus: 0, total };
  const n = history.length;
  return { complete: true, mode: 'program', startedAt: day || new Date(2027, 0, 2 + n * 2, 19, 0).toISOString(), blocks, program };
}
function run(count, opts = () => ({})) {
  const history = [];
  for (let i = 0; i < count; i++) history.push(fake(history, opts(i)));
  return history;
}

// --- the new kinds of exercise -------------------------------------------------------------

test('every kind of patch exercise can be built, with a name of its own', () => {
  const all = s.allPatchExercises(CONFIG, 25);
  assert.equal(all.length, 21); // eleven kinds, two answers each, "stronger" only one
  assert.equal(Object.keys(CONFIG.training.types).length, 11);
  // Every one has its own words, and a name in the list to choose from.
  for (const e of all) assert.ok(EXERCISE_TEXT[e.id], `words for ${e.id}`);
  for (const type of Object.keys(CONFIG.training.types)) assert.ok(TYPE_LABELS[type], `label for ${type}`);
  // The three crowd kinds, as the original's program told them apart.
  const kind = (type) => CONFIG.training.types[type];
  assert.deepEqual(kind('then-crowd'), { arrangement: 'alone', after: 'crowd-pair' });
  assert.deepEqual(kind('flanked-then-crowd'), { arrangement: 'flanked', after: 'crowd-pair' });
  assert.deepEqual(kind('flanked-then-crowd-only'), { arrangement: 'flanked', after: 'crowd' });
  // The program uses every kind somewhere.
  const used = new Set(CONFIG.program.levels.flatMap((level) => level.rounds));
  for (const type of Object.keys(CONFIG.training.types)) assert.ok(used.has(type), `${type} is in a level`);
  assert.equal(new Set(all.map((e) => e.id)).size, all.length);
  // The six that existed before keep their names.
  for (const e of CONFIG.training.exercises.filter((x) => x.kind === 'gabor')) {
    const made = s.exerciseFor(CONFIG, s.typeOf(CONFIG, e), e.response, e.trials);
    assert.equal(made.id, e.id);
    assert.equal(made.arrangement, e.arrangement);
    assert.equal(made.after, e.after);
  }
  assert.equal(s.exerciseFor(CONFIG, 'stronger', 'interval').id, 'gabor-stronger');
  assert.throws(() => s.exerciseFor(CONFIG, 'stronger', 'yesno'), RangeError);
  assert.throws(() => s.exerciseFor(CONFIG, 'nothing', 'yesno'), RangeError);
  assert.equal(s.exerciseFor(CONFIG, 'cross', 'yesno').id, 'gabor-cross-yesno');
});

test('the cross: two neighbors in line with the stripes and two side by side', () => {
  const o = crossOffsets(0, 2);
  assert.equal(o.length, 4);
  // Upright stripes: in line means above and below, side by side means left and right.
  near(o[0].xDeg, 0); near(Math.abs(o[0].yDeg), 2);
  near(Math.abs(o[2].xDeg), 2); near(o[2].yDeg, 0);
  const spec = { arrangement: 'cross', after: 'cross', sfCpd: 2, oriDeg: 45, targetContrast: 0.1, flankerDistanceWavelengths: 4, crowdCount: 8 };
  const shown = buildStimulus(CONFIG, spec);
  assert.equal(shown.length, 5);
  assert.equal(shown[0].contrast, 0.1);
  for (const el of shown.slice(1)) {
    near(Math.hypot(el.xDeg, el.yDeg), 2, 1e-9); // 4 stripe-widths at 2 cycles per degree
    assert.equal(el.contrast, CONFIG.flankers.contrast);
    assert.equal(el.oriDeg, 45);
  }
  assert.equal(buildStimulus(CONFIG, { ...spec, targetPresent: false }).length, 4);
  // Late: the four arrive after the target, and nothing sits on the target's place.
  const late = buildMask(CONFIG, spec);
  assert.equal(late.length, 4);
  assert.ok(late.every((el) => Math.hypot(el.xDeg, el.yDeg) > 1));
});

test('"which flash was stronger": a patch in both flashes, stronger in one', () => {
  const ped = CONFIG.training.stronger.pedestalContrast;
  const spec = { arrangement: 'alone', after: null, sfCpd: 2, oriDeg: 0, pedestalContrast: ped, targetContrast: 0.05 };
  const strong = buildStimulus(CONFIG, { ...spec, targetPresent: true });
  const weak = buildStimulus(CONFIG, { ...spec, targetPresent: false });
  assert.equal(strong.length, 1);
  assert.equal(weak.length, 1);
  near(strong[0].contrast, ped + 0.05);
  near(weak[0].contrast, ped);
  const e = s.exerciseFor(CONFIG, 'stronger', 'interval');
  assert.equal(s.levelUnit(e), 'logIncrement');
  const o = s.blockStaircaseOptions(CONFIG, e, 72.56);
  // The difference starts at 20% and can never lift the patch past 100%.
  near(o.startIndex * o.unit, Math.log10(0.2), 0.051);
  assert.ok(ped + 10 ** (o.maxIndex * o.unit) <= 1 + 1e-9);
  near(10 ** (o.minIndex * o.unit), 0.01, 1e-9);
  assert.ok(s.paramSignature(CONFIG, e, s.defaultPlan(CONFIG)).includes(`ped=${ped}`));
  // Both flashes are drawn: each is a stimulus phase.
  const phases = s.trialPhases(CONFIG, e, s.defaultPlan(CONFIG), 60, { interval: 2, waitMs: 500 });
  assert.deepEqual(phases.filter((x) => x.show === 'stimulus').map((x) => x.target), [false, true]);
});

test('the new kinds have the right timeline and a settings signature of their own', () => {
  const plan = s.defaultPlan(CONFIG);
  const trial = { present: true, waitMs: 500 };
  const late = s.trialPhases(CONFIG, s.exerciseFor(CONFIG, 'cross-then-cross', 'yesno'), plan, 60, trial);
  assert.deepEqual(late.map((x) => x.show), ['fixation', 'blank', 'stimulus', 'blank', 'mask']);
  const sigs = s.allPatchExercises(CONFIG, 25).map((e) => s.paramSignature(CONFIG, e, plan));
  assert.equal(new Set(sigs).size, sigs.length);
  assert.ok(s.paramSignature(CONFIG, s.exerciseFor(CONFIG, 'cross', 'yesno'), plan).includes('dist=4'));
  assert.ok(s.paramSignature(CONFIG, s.exerciseFor(CONFIG, 'then-cross', 'yesno'), plan).includes('delayMs=150'));
  assert.ok(s.paramSignature(CONFIG, s.exerciseFor(CONFIG, 'flanked-then-crowd', 'yesno'), plan).includes('crowd=8'));
  // 1.5 stripe-widths is on offer.
  assert.ok(s.planChoices(CONFIG).flankerDistanceWavelengths.includes(1.5));
});

test('the pace sets the length of the ring and nothing else', () => {
  const e = s.exerciseFor(CONFIG, 'alone', 'yesno');
  const plan = s.defaultPlan(CONFIG);
  const trial = { present: true, waitMs: 500 };
  const usual = s.trialPhases(CONFIG, e, plan, 60, trial);
  for (const step of P.pace.steps) {
    const paced = s.trialPhases(CONFIG, e, { ...plan, fixationMs: step.fixationMs }, 60, trial);
    assert.equal(paced[0].frames, msToFrames(step.fixationMs, 60));
    assert.deepEqual(paced.slice(1), usual.slice(1));
  }
  assert.equal(P.pace.steps.length, 5);
  assert.equal(p.paceStep(CONFIG, 'medium').fixationMs, CONFIG.training.fixationMs);
});

// --- the program ---------------------------------------------------------------------------

test('days are counted on the calendar, not in hours', () => {
  assert.equal(p.localDay(new Date(2027, 0, 5, 23, 59)), '2027-01-05');
  assert.equal(p.daysBetween('2027-01-05', '2027-01-06'), 1);
  assert.equal(p.daysBetween('2027-02-27', '2027-03-02'), 3);
  assert.equal(p.addDays('2027-12-30', 3), '2028-01-02');
});

test('five levels in the original order; sessions are answered one way, turn about', () => {
  assert.deepEqual(P.levels.map((l) => l.id), ['speed', 'sequential', 'crowding', 'contrast', 'consolidation']);
  assert.equal(p.levelAt(CONFIG, 1).level.id, 'speed');
  assert.equal(p.levelAt(CONFIG, 6).level.id, 'speed');
  assert.equal(p.levelAt(CONFIG, 7).level.id, 'sequential');
  assert.equal(p.levelAt(CONFIG, 7).sessionInLevel, 1);
  assert.equal(p.levelAt(CONFIG, 19).level.id, 'contrast');
  assert.equal(p.levelAt(CONFIG, 25).level.id, 'consolidation');
  assert.equal(p.levelAt(CONFIG, 64).level.id, 'consolidation');
  assert.equal(p.responseAt(CONFIG, 1), 'interval');
  assert.equal(p.responseAt(CONFIG, 2), 'yesno');
  assert.equal(p.responseAt(CONFIG, 3), 'interval');
});

test('a session has 8 rounds and 210 trials, all answered the same way', () => {
  for (const level of P.levels) {
    assert.equal(level.rounds.length, 8);
    for (const type of level.rounds) assert.ok(CONFIG.training.types[type], type);
    for (const response of P.responses) {
      const rounds = p.roundsFor(CONFIG, level, response);
      assert.equal(rounds.length, 8);
      assert.equal(s.totalTrials(rounds), 210);
      assert.ok(rounds.every((r) => r.response === response));
      assert.ok(rounds.every((r) => r.trials === 26 || r.trials === 27));
      // Every round can be turned into a timeline.
      for (const r of rounds) {
        const trial = response === 'yesno' ? { present: true, waitMs: 400 } : { interval: 1, waitMs: 400 };
        assert.ok(s.trialPhases(CONFIG, r, { ...P.start, fixationMs: 400 }, 60, trial).length >= 3);
      }
    }
  }
  // In a Yes/No session "which was stronger" gives way to the patch alone.
  const contrast = P.levels.find((l) => l.id === 'contrast');
  assert.ok(p.roundsFor(CONFIG, contrast, 'interval').some((r) => r.id === 'gabor-stronger'));
  assert.ok(!p.roundsFor(CONFIG, contrast, 'yesno').some((r) => r.task === 'stronger'));
});

test('the stripe direction changes every 2 sessions, and is then the only change', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => p.orientationAt(CONFIG, n)), [0, 0, 90, 90, 45, 45, 135, 135, 0]);
  const history = run(8, () => ({ contrast: 0.02 })); // always good enough to advance
  for (let i = 1; i < history.length; i++) {
    const a = history[i - 1].program.plan;
    const b = history[i].program.plan;
    const changed = p.PLAN_KEYS.filter((k) => a[k] !== b[k]);
    assert.ok(changed.length <= 1, `session ${i + 1} changed ${changed}`);
    if (a.oriDeg !== b.oriDeg) assert.equal(history[i].program.change.why, 'direction');
  }
  assert.deepEqual(history[0].program.plan, P.start);
  assert.equal(history[0].program.change, null);
});

test('a setting moves one step harder only after a good session, on the level\'s own ladder', () => {
  const good = run(6, () => ({ contrast: 0.02 }));
  // Session 2 keeps the direction, so the flash shortens; session 3 turns the stripes.
  assert.deepEqual(good[1].program.change, { key: 'targetMs', from: 116, to: 68, why: 'advance' });
  assert.equal(good[2].program.change.key, 'oriDeg');
  assert.deepEqual(good[3].program.change, { key: 'targetMs', from: 68, to: 34, why: 'advance' });
  // The ladder is at its end: nothing more to change in this level.
  assert.equal(good[5].program.change, null);
  assert.equal(good[5].program.plan.targetMs, 34);

  const middling = run(6, () => ({ contrast: 0.08 }));
  assert.ok(middling.every((x) => !x.program.change || x.program.change.why === 'direction'));
  assert.equal(middling[5].program.plan.targetMs, 116);
});

test('a setting moves one step back after sessions that were far off', () => {
  const history = run(1, () => ({ contrast: 0.02 }));
  history.push(fake(history, { contrast: 0.3 }));            // session 2: flash 68 ms, poor
  history.push(fake(history, { contrast: 0.3 }));            // session 3: poor
  history.push(fake(history, { contrast: 0.3 }));            // session 4: set from 2 and 3
  assert.deepEqual(history[3].program.change, { key: 'targetMs', from: 68, to: 116, why: 'ease' });
  // Nothing to step back to at the start of the ladder.
  const flat = run(2, () => ({ contrast: 0.3 }));
  assert.equal(flat[1].program.change, null);
});

test('a delay that cannot follow the flash is never chosen', () => {
  // A viewer who never advances in Speed keeps 116 ms; Sequence may then go to 116, not 83.
  const history = run(6, () => ({ contrast: 0.08 }));
  for (let i = 6; i < 12; i++) history.push(fake(history, { contrast: 0.02 }));
  const delays = history.slice(6).map((x) => x.program.plan.maskDelayMs);
  assert.ok(delays.every((d) => d >= 116), delays.join(','));
  assert.equal(delays[delays.length - 1], 116);
  for (const x of history) assert.ok(p.planIsValid(CONFIG, x.program.plan));
});

test('a whole program stays within what the app can show', () => {
  for (const contrast of [0.015, 0.04, 0.09, 0.2]) {
    const history = run(40, () => ({ contrast }));
    for (const x of history) {
      assert.ok(p.planIsValid(CONFIG, x.program.plan), JSON.stringify(x.program.plan));
      assert.equal(x.blocks.length, 8);
    }
    assert.deepEqual(history.map((x) => x.program.number), Array.from({ length: 40 }, (_, i) => i + 1));
  }
  // A strong viewer ends with the hardest of everything.
  const best = run(60, () => ({ contrast: 0.015 })).pop().program.plan;
  assert.equal(best.targetMs, 34);
  assert.equal(best.sfCpd, 8);
  assert.equal(best.crowdCount, 11);
  assert.equal(best.flankerDistanceWavelengths, 2);
  assert.equal(best.maskDelayMs, 68);
});

test('the session level is the geometric mean of the rounds\' contrasts', () => {
  const rec = { blocks: [
    { result: { unit: 'logContrast', value: Math.log10(0.01) } },
    { result: { unit: 'logContrast', value: null, lastValue: Math.log10(0.1) } },
    { result: { unit: 'logContrast', atCeiling: true, value: null } },
    { result: { unit: 'logIncrement', value: -1.5 } },   // another unit: left out
    { result: { unit: 'logMar', value: 0.3 } },
  ] };
  near(p.sessionMeasure(rec), (-2 - 1 + 0) / 3, 1e-4);
  assert.equal(p.sessionMeasure({ blocks: [] }), null);
});

test('one session a calendar day, unless the testing switch is on', () => {
  const history = [fake([], { day: new Date(2027, 0, 5, 9, 0).toISOString() })];
  assert.equal(p.canStartToday(history, new Date(2027, 0, 5, 22, 0)).allowed, false);
  assert.equal(p.canStartToday(history, new Date(2027, 0, 5, 22, 0)).reason, 'done-today');
  assert.equal(p.canStartToday(history, new Date(2027, 0, 6, 0, 5)).allowed, true);
  assert.equal(p.canStartToday(history, new Date(2027, 0, 5, 22, 0), { testing: true }).allowed, true);
  // A free practice session does not use up the day.
  const free = [{ complete: true, mode: undefined, startedAt: new Date(2027, 0, 5, 9, 0).toISOString() }];
  assert.equal(p.canStartToday(free, new Date(2027, 0, 5, 22, 0)).allowed, true);
});

test('the pace moves one step at a time between sessions', () => {
  assert.deepEqual(p.paceChoices(CONFIG, []).map((x) => x.id), ['slow', 'medium', 'fast']);
  const a = [fake([], { paceId: 'fast' })];
  assert.deepEqual(p.paceChoices(CONFIG, a).map((x) => x.id), ['medium', 'fast', 'faster']);
  a.push(fake(a, { paceId: 'faster' }));
  assert.deepEqual(p.paceChoices(CONFIG, a).map((x) => x.id), ['fast', 'faster']);
  // A pace two steps away is not taken; the last one is kept.
  assert.equal(p.nextSession(CONFIG, { sessions: a, paceId: 'slow' }).paceId, 'faster');
  assert.equal(p.nextSession(CONFIG, { sessions: a, paceId: 'fast' }).plan.fixationMs, 250);
});

test('points rise as the patch gets fainter; stars come from how far the level moved', () => {
  assert.equal(p.trialPoints(CONFIG, 1), 10);
  assert.equal(p.trialPoints(CONFIG, 0.3), 20);
  assert.equal(p.trialPoints(CONFIG, 0.03), 40);
  assert.equal(p.trialPoints(CONFIG, 0.01), 50);
  const block = (start, end, rights) => ({
    log: rights.map((correct, i) => ({ correct, contrast: i === 0 ? start : 0.1 })),
    result: { value: Math.log10(end), atCeiling: false },
  });
  const a = p.roundScore(CONFIG, block(0.3, 0.1, [true, false, true]));
  assert.equal(a.points, 20 + 0 + 30);
  assert.equal(a.stars, 3);                                   // moved 0.48 log units
  assert.equal(p.roundScore(CONFIG, block(0.1, 0.07, [true])).stars, 2);   // 0.15
  assert.equal(p.roundScore(CONFIG, block(0.1, 0.1, [true])).stars, 1);
  assert.equal(p.roundScore(CONFIG, block(0.1, 0.2, [true])).stars, 1);    // got easier
  assert.equal(p.roundScore(CONFIG, { log: [], result: { atCeiling: true, value: null } }).stars, 1);
});

test('a bonus of 10% for training within 2 days of the last session', () => {
  const history = [fake([], { day: new Date(2027, 0, 5, 19, 0).toISOString() })];
  assert.equal(p.bonusDue(CONFIG, [], new Date(2027, 0, 5)), false);
  assert.equal(p.bonusDue(CONFIG, history, new Date(2027, 0, 7, 8, 0)), true);
  assert.equal(p.bonusDue(CONFIG, history, new Date(2027, 0, 8, 8, 0)), false);
  const blocks = [{ log: [{ correct: true, contrast: 0.03 }, { correct: true, contrast: 0.03 }], result: { value: -1.5 } }];
  assert.deepEqual(p.sessionScore(CONFIG, blocks, { bonus: true }), { points: 80, bonus: 8, total: 88, stars: [1] });
  assert.equal(p.sessionScore(CONFIG, blocks).bonus, 0);
});

test('the program ends at the target score after at least 25 sessions, or at 65', () => {
  assert.equal(p.targetScore(CONFIG), 150000);
  const status = (history, extra = {}) => p.programStatus(CONFIG, { sessions: history, evaluations: [{ startedAt: '2026-12-31T00:00:00.000Z' }], now: new Date(2028, 0, 1), ...extra });
  assert.equal(status([]).state, 'not-started');
  assert.equal(status([]).next.number, 1);
  const rich = run(24, () => ({ total: 7000 }));             // 168,000 points in 24 sessions
  assert.equal(status(rich).state, 'running');                // not yet 25 sessions
  assert.equal(status(rich).next.levelName, 'Consolidation');  // session 25
  rich.push(fake(rich, { total: 7000 }));
  assert.equal(status(rich).state, 'complete');
  assert.equal(status(rich).completeWhy, 'target');
  const slow = run(30, () => ({ total: 3000 }));
  assert.equal(status(slow).state, 'running');
  assert.equal(status(slow).score, 90000);
  assert.equal(status(slow, { finished: { at: 'x', why: 'plateau' } }).completeWhy, 'plateau');
  assert.equal(status(run(65, () => ({ total: 100 }))).completeWhy, 'most-sessions');
});

test('results have leveled off when nothing moved harder and the level stopped improving', () => {
  const flat = run(26, () => ({ contrast: 0.08 }));
  assert.equal(p.plateauReached(CONFIG, flat), true);
  assert.equal(p.plateauReached(CONFIG, flat.slice(0, 24)), false);      // fewer than 25 sessions
  const improving = run(26, (i) => ({ contrast: 0.14 * 0.95 ** i }));    // getting better, above the criterion
  assert.equal(p.plateauReached(CONFIG, improving), false);
  const advancing = run(26, () => ({ contrast: 0.02 }));                 // settings still moving
  assert.equal(p.plateauReached(CONFIG, advancing), false);
});

test('an evaluation is suggested first of all, then after every 6 sessions', () => {
  const history = run(7);
  assert.equal(p.evaluationDue(CONFIG, [], []).kind, 'baseline');
  const before = [{ startedAt: '2026-12-01T00:00:00.000Z' }];
  assert.equal(p.evaluationDue(CONFIG, history.slice(0, 5), before).kind, null);
  assert.equal(p.evaluationDue(CONFIG, history.slice(0, 6), before).kind, 'due');
  const again = [...before, { startedAt: history[5].startedAt.replace('T', 'T') }];
  again[1] = { startedAt: new Date(new Date(history[5].startedAt).getTime() + 3600000).toISOString() };
  assert.equal(p.evaluationDue(CONFIG, history, again).kind, null);
  assert.equal(p.evaluationDue(CONFIG, history, again).sessionsSince, 1);
});

test('after the program: a short session, no sooner than two weeks after the last', () => {
  const history = run(25, () => ({ total: 6000 }));
  const lastDay = p.localDay(history[24].startedAt);
  const soon = p.programStatus(CONFIG, { sessions: history, now: new Date(new Date(history[24].startedAt).getTime() + 5 * 86400000) });
  assert.equal(soon.state, 'complete');
  assert.equal(soon.maintenance.due, false);
  assert.equal(soon.maintenance.fromDay, p.addDays(lastDay, 14));
  const later = p.programStatus(CONFIG, { sessions: history, now: new Date(new Date(history[24].startedAt).getTime() + 15 * 86400000) });
  assert.equal(later.maintenance.due, true);
  const def = p.maintenanceSession(CONFIG, { sessions: history });
  assert.equal(def.mode, 'maintenance');
  assert.equal(def.exercises.length, 4);
  assert.equal(s.totalTrials(def.exercises), 104);
  assert.ok(p.planIsValid(CONFIG, def.plan));
  assert.notEqual(def.plan.oriDeg, history[24].program.plan.oriDeg);
});

test('the change made for a session is put in plain words', () => {
  assert.equal(p.describeChange(null), null);
  assert.equal(p.describeChange({ key: 'targetMs', from: 116, to: 68, why: 'advance' }), 'One step harder this session: a flash of 68 ms.');
  assert.equal(p.describeChange({ key: 'oriDeg', from: 0, to: 90, why: 'direction' }), 'New this session: level stripes.');
  assert.ok(p.describeChange({ key: 'crowdCount', from: 6, to: 4, why: 'ease' }).startsWith('One step easier'));
});

test('a step is decided on both ways of answering, not on the last session alone', () => {
  // Session 1 (first or second) went very well, session 2 (yes or no, same settings but
  // one step on) went badly. Session 3 only turns the stripes. Session 4 is decided on
  // sessions 2 and 3 together, which share their settings.
  const history = [];
  history.push(fake(history, { contrast: 0.02 }));
  history.push(fake(history, { contrast: 0.30 }));
  assert.equal(history[1].program.change.why, 'advance');
  history.push(fake(history, { contrast: 0.02 }));
  assert.equal(history[2].program.change.why, 'direction');
  // Mean of log10(0.30) and log10(0.02) is about 7.7%: neither a step on nor a step back.
  near(p.recentMeasure(CONFIG, history), (Math.log10(0.30) + Math.log10(0.02)) / 2, 1e-3);
  assert.equal(p.nextPlan(CONFIG, history).change, null);
  // Had both gone well, the next step would follow.
  const good = [];
  good.push(fake(good, { contrast: 0.02 }));
  good.push(fake(good, { contrast: 0.03 }));
  good.push(fake(good, { contrast: 0.02 }));
  assert.equal(p.nextPlan(CONFIG, good).change.why, 'advance');
  // A session at other settings is left out of the average.
  near(p.recentMeasure(CONFIG, history.slice(0, 2)), Math.log10(0.30), 1e-3);
  assert.equal(p.recentMeasure(CONFIG, []), null);
});

test('a round of the program starts from the level last reached in the same kind of round', () => {
  const alone = s.exerciseFor(CONFIG, 'alone', 'interval', 26);
  const aloneYes = s.exerciseFor(CONFIG, 'alone', 'yesno', 26);
  const cross = s.exerciseFor(CONFIG, 'cross', 'interval', 26);
  const stronger = s.exerciseFor(CONFIG, 'stronger', 'interval', 26);
  const block = (e, value, extra = {}) => ({ id: e.id, type: e.type, result: { unit: s.levelUnit(e), value, lastValue: value, atCeiling: false, ...extra } });
  const sessions = [
    { complete: true, startedAt: '2027-01-02T19:00:00.000Z', blocks: [block(alone, -1.2), block(cross, -1.0)] },
    { complete: true, startedAt: '2027-01-04T19:00:00.000Z', blocks: [block(aloneYes, -1.4), block(stronger, -0.9)] },
    { complete: false, startedAt: '2027-01-06T19:00:00.000Z', blocks: [block(alone, -2)] },
  ];
  // The same way of answering comes first, even when it is older.
  assert.equal(s.findKindCarryOver(sessions, alone), -1.2);
  assert.equal(s.findKindCarryOver(sessions, aloneYes), -1.4);
  // Otherwise the same kind answered the other way.
  assert.equal(s.findKindCarryOver(sessions, s.exerciseFor(CONFIG, 'cross', 'yesno', 26)), -1.0);
  // A difference between two patches is never mixed up with a contrast level.
  assert.equal(s.findKindCarryOver(sessions, stronger), -0.9);
  assert.equal(s.findKindCarryOver(sessions.slice(0, 1), stronger), null);
  assert.equal(s.findKindCarryOver(sessions, s.exerciseFor(CONFIG, 'then-crowd', 'yesno', 26)), null);
  // A round that ended at the top gives nothing to start from.
  assert.equal(s.findKindCarryOver([{ complete: true, startedAt: '2027-01-02T19:00:00.000Z', blocks: [block(alone, null, { atCeiling: true, lastValue: 0 })] }], alone), null);
  // The round then starts a little easier than that level.
  const opts = s.blockStaircaseOptions(CONFIG, alone, 72.56, { previous: -1.2 + CONFIG.program.kindCarryOverEasierLog });
  near(opts.startIndex * opts.unit, -1.2 + 0.1 + CONFIG.training.carryOver.contrastEasierLog, 0.051);
});
