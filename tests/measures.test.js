import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../js/config.js';
import * as m from '../js/logic/measures.js';
import * as pr from '../js/logic/profile.js';
import { kindSeries, weekStart, weeklySessions, weekStreak, evaluationSeries } from '../js/logic/progress.js';
import { sizeStaircaseOptions } from '../js/logic/evaluation.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const NOW = new Date(2027, 0, 15, 10); // Friday, January 15, 2027

// --- set-up answers ------------------------------------------------------------------------

test('years of birth on offer, and age', () => {
  const years = pr.birthYearChoices(CONFIG, NOW);
  assert.equal(years[0], 2027 - CONFIG.setup.youngestAge);
  assert.equal(years[years.length - 1], 2027 - CONFIG.setup.oldestAge);
  assert.equal(pr.ageFrom(1970, NOW), 57);
  assert.equal(pr.ageFrom(null, NOW), null);
  assert.equal(pr.ageFrom('1970', NOW), null);
});

test('set-up answers: only what is on offer is kept', () => {
  const clean = pr.cleanSetup(CONFIG, { glasses: 'reading', birthYear: 1970, goals: ['comfort', 'nonsense', 'small-print'], condition: 'no', extra: 1 }, NOW);
  assert.deepEqual(clean, { glasses: 'reading', birthYear: 1970, goals: ['small-print', 'comfort'], condition: 'no' });
  assert.deepEqual(pr.cleanSetup(CONFIG, { glasses: 'none', birthYear: 1800, goals: 'x', condition: 'maybe' }, NOW),
    { glasses: 'none', birthYear: null, goals: [], condition: null });
  assert.deepEqual(pr.cleanSetup(CONFIG, null, NOW), { glasses: null, birthYear: null, goals: [], condition: null });
  // A set-up saved by version 0.5.0 held the glasses alone: it still reads.
  assert.equal(pr.cleanSetup(CONFIG, { glasses: 'both', savedAt: 'x' }, NOW).glasses, 'both');
  assert.equal(CONFIG.setup.goals.length, 4);
  assert.deepEqual(pr.goalLabels(CONFIG, { goals: ['speed'] }), ['Read and spot things faster']);
  assert.deepEqual(pr.goalLabels(CONFIG, null), []);
});

test('the first evaluation starts nearer for a younger user, and never outside the test', () => {
  const usual = CONFIG.evaluation.acuity.startLogMar;
  assert.equal(pr.firstSizeStart(CONFIG, null), usual);
  assert.equal(pr.firstSizeStart(CONFIG, 70), usual);
  assert.equal(pr.firstSizeStart(CONFIG, 50), usual);
  assert.equal(pr.firstSizeStart(CONFIG, 45), 0.7);
  assert.equal(pr.firstSizeStart(CONFIG, 25), 0.5);
  for (const step of CONFIG.setup.firstSizeByAge) assert.ok(step.startLogMar <= CONFIG.evaluation.acuity.maxLogMar);
  const ppd = 72.56;
  const byDefault = sizeStaircaseOptions(CONFIG, ppd);
  assert.equal(byDefault.startIndex, Math.round(usual / 0.05));
  assert.equal(sizeStaircaseOptions(CONFIG, ppd, { startLogMar: 0.5 }).startIndex, 10);
  assert.equal(sizeStaircaseOptions(CONFIG, ppd, { startLogMar: null }).startIndex, byDefault.startIndex);
  // A start outside the test is pulled back inside it.
  assert.equal(sizeStaircaseOptions(CONFIG, ppd, { startLogMar: 5 }).startIndex, byDefault.maxIndex);
  assert.equal(sizeStaircaseOptions(CONFIG, ppd, { startLogMar: -5 }).startIndex, byDefault.minIndex);
});

test('preferences saved under the earlier spellings still read', () => {
  const old = { practised: ['gabor-yesno'], answerLayout: 'centre', setup: { glasses: 'none' } };
  const now = pr.currentPrefs(old);
  assert.deepEqual(now.practiced, ['gabor-yesno']);
  assert.equal('practised' in now, false);
  assert.equal(now.answerLayout, 'center');
  assert.deepEqual(now.setup, { glasses: 'none' });
  assert.deepEqual(old.practised, ['gabor-yesno'], 'the saved object is not changed');
  assert.deepEqual(pr.currentPrefs(null), {});
  assert.deepEqual(pr.currentPrefs({ practiced: ['a'], practised: ['b'] }).practiced, ['a']);
  assert.equal(pr.answerLayoutValue('around'), 'around');
  assert.equal(pr.answerLayoutValue(undefined), undefined);
});

// --- print sizes, index, reading score, age ---------------------------------------------------

test('smallest font size in points: 8 points per M at 40 cm', () => {
  near(m.smallestPoints(CONFIG, 0), 3.2);
  near(m.smallestPoints(CONFIG, 0.3), 3.2 * 10 ** 0.3);
  // logMAR 0.4 at 40 cm is 1 M print: 8-point newsprint.
  near(m.smallestPoints(CONFIG, Math.log10(2.5)), 8);
  // The smallest letter of the original's own test gives its "2.1 point".
  assert.equal(m.smallestPoints(CONFIG, -0.18).toFixed(1), '2.1');
  near(m.comfortablePoints(CONFIG, 0.22), 2 * m.smallestPoints(CONFIG, 0.22));
  assert.equal(m.smallestPoints(CONFIG, null), null);
  assert.equal(m.comfortablePoints(CONFIG, undefined), null);
});

test('contrast sensitivity index: 0 to 100, 100 at 1% contrast', () => {
  near(m.contrastIndex(CONFIG, 2), 100);
  near(m.contrastIndex(CONFIG, 1), 50);
  near(m.contrastIndex(CONFIG, 0), 0);
  assert.equal(m.contrastIndex(CONFIG, 2.3), 100);
  assert.equal(m.contrastIndex(CONFIG, -0.2), 0);
  assert.equal(m.contrastIndex(CONFIG, null), null);
  // Frank's baseline: 3.2% contrast.
  assert.equal(Math.round(m.contrastIndex(CONFIG, Math.log10(1 / 0.032))), 75);
});

test('reading score and its five bands', () => {
  const r = CONFIG.measures.reading;
  assert.deepEqual(r.bands.map((b) => b.upTo), [20, 60, 82, 105, 120]); // the original's limits
  near(m.readingScore(CONFIG, 0), 100);
  near(m.readingScore(CONFIG, 0.22), 72.5);
  assert.equal(m.readingScore(CONFIG, 1.0), 0);
  assert.equal(m.readingScore(CONFIG, -0.5), 120);
  assert.equal(m.readingScore(CONFIG, null), null);
  const band = (score) => m.readingBand(CONFIG, score).index;
  assert.deepEqual([0, 20, 21, 60, 61, 82, 83, 105, 106, 120].map(band), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  assert.deepEqual(m.readingBand(CONFIG, 72.5), { index: 2, from: 61, upTo: 82, label: r.bands[2].label });
  assert.equal(band(20.4), 0);
  assert.equal(band(20.6), 1);
  assert.equal(m.readingBand(CONFIG, null), null);
  // A smaller letter never scores lower.
  let last = -1;
  for (let logMar = 1; logMar >= -0.3; logMar -= 0.05) {
    const score = m.readingScore(CONFIG, logMar);
    assert.ok(score >= last);
    last = score;
  }
  // The labels agree with the print sizes: comfortable newsprint starts in band 4.
  const comfortableAt = (score) => m.comfortablePoints(CONFIG, (r.atLogMarZero - score) / r.perLogMar);
  assert.ok(comfortableAt(83) > 8 && comfortableAt(83) < 9.5);
  assert.ok(comfortableAt(105) < 8);
  assert.ok(m.smallestPoints(CONFIG, (r.atLogMarZero - 61) / r.perLogMar) < 8);
  assert.ok(m.smallestPoints(CONFIG, (r.atLogMarZero - 20) / r.perLogMar) > 12);
});

test('vision age: one chart letter a year from 30, within its limits', () => {
  assert.deepEqual(m.visionAge(CONFIG, 0.22), { age: 41, atFloor: false, atCeiling: false });
  assert.deepEqual(m.visionAge(CONFIG, 0.5), { age: 55, atFloor: false, atCeiling: false });
  assert.deepEqual(m.visionAge(CONFIG, 0), { age: 30, atFloor: true, atCeiling: false });
  assert.deepEqual(m.visionAge(CONFIG, -0.1), { age: 30, atFloor: true, atCeiling: false });
  assert.deepEqual(m.visionAge(CONFIG, 1.0), { age: 80, atFloor: false, atCeiling: true });
  assert.equal(m.visionAge(CONFIG, null), null);
  near(m.visionAge(CONFIG, 0.32).age - m.visionAge(CONFIG, 0.22).age, 5);
});

// --- processing speed and the overview --------------------------------------------------------

const session = (n, day, { measure = -1.3, targetMs = 116, mode = 'program', blocks = [] } = {}) => ({
  complete: true, mode, startedAt: `${day}T18:00:00.000Z`, blocks,
  program: { number: n, measure, plan: { targetMs } },
});

test('processing speed: fainter or briefer is faster; first three sessions are 100', () => {
  const few = [session(1, '2027-01-04'), session(2, '2027-01-06')];
  assert.deepEqual(m.processingSpeed(CONFIG, few), { ready: false, sessions: 2, needed: 3, first: null, latest: null, series: [] });
  const same = [session(1, '2027-01-04'), session(2, '2027-01-06'), session(3, '2027-01-08')];
  const flat = m.processingSpeed(CONFIG, same);
  assert.equal(flat.ready, true);
  near(flat.latest, 100);
  // Later sessions at half the contrast: twice the speed.
  const half = Math.log10(10 ** -1.3 / 2);
  const better = [...same, session(4, '2027-01-11', { measure: half }), session(5, '2027-01-13', { measure: half }), session(6, '2027-01-15', { measure: half })];
  const up = m.processingSpeed(CONFIG, better);
  near(up.latest, 200, 1e-6);
  assert.equal(up.series.length, 6);
  near(up.series[0], 100);
  // The same contrast in a flash of half the length is also twice the speed.
  const brief = [...same, ...[4, 5, 6].map((n) => session(n, `2027-01-${10 + n}`, { targetMs: 58 }))];
  near(m.processingSpeed(CONFIG, brief).latest, 200, 1e-6);
  // Free practice never counts, and a session without a level is left out.
  const mixed = [...same, { complete: true, mode: 'standard', startedAt: '2027-01-09T10:00:00.000Z', blocks: [] }, session(4, '2027-01-12', { measure: null })];
  assert.equal(m.processingSpeed(CONFIG, mixed).sessions, 3);
  assert.equal(m.sessionLogSpeed(session(1, '2027-01-04', { targetMs: null })), null);
});

test('overview: five measures in order, first, latest and change', () => {
  const evaluations = evaluationSeries([
    { startedAt: '2027-01-02T10:00:00.000Z', acuity: { logMar: 0.3 }, reaction: { medianMs: 600 }, contrast: { logCS: 1.5, threshold: 0.0316 } },
    { startedAt: '2027-02-02T10:00:00.000Z', acuity: { logMar: 0.2 }, reaction: { medianMs: 540 }, contrast: { logCS: 1.6, threshold: 0.0251 } },
  ]);
  const rows = m.overview(CONFIG, { evaluations, sessions: [] });
  assert.deepEqual(rows.map((r) => r.id), ['speed', 'comfortable', 'smallest', 'contrast', 'reaction']);
  const by = Object.fromEntries(rows.map((r) => [r.id, r]));
  assert.equal(by.speed.first, null);
  assert.equal(by.speed.ready, false);
  near(by.smallest.first, 3.2 * 10 ** 0.3);
  near(by.smallest.latest, 3.2 * 10 ** 0.2);
  near(by.smallest.change, (10 ** -0.1 - 1) * 100); // about 21% smaller
  near(by.comfortable.change, by.smallest.change);
  near(by.contrast.first, 75);
  near(by.contrast.latest, 80);
  near(by.reaction.change, -10);
  assert.equal(by.reaction.lowerIsBetter, true);
  assert.equal(by.contrast.lowerIsBetter, false);
  // One evaluation: values, but nothing to compare yet.
  const one = m.overview(CONFIG, { evaluations: evaluations.slice(0, 1), sessions: [] });
  assert.equal(one[2].change, null);
  near(one[2].first, one[2].latest);
  // None at all.
  const none = m.overview(CONFIG, { evaluations: [], sessions: [] });
  assert.ok(none.slice(1).every((r) => r.first === null && r.change === null));
  assert.equal(m.percentChange(0, 5), null);
  assert.equal(m.percentChange(null, 5), null);
});

// --- each kind of round over time ------------------------------------------------------------

test('kind series: the level of each kind, session by session', () => {
  const block = (type, value, extra = {}) => ({ type, result: { unit: 'logContrast', value, ...extra } });
  const sessions = [
    session(1, '2027-01-04', { blocks: [block('alone', -1.2), block('flanked', -1.0), block('alone', -1.4)] }),
    session(2, '2027-01-06', { blocks: [block('alone', -1.5), block('stronger', -0.8, { unit: 'logIncrement' }), block('cross', null, { atCeiling: true })] }),
    session(1, '2027-03-01', { mode: 'maintenance', blocks: [block('alone', null, { lastValue: -1.6 }), { id: 'e-size', result: { unit: 'logMar', value: 0.2 } }] }),
    { complete: true, mode: 'standard', startedAt: '2027-01-05T10:00:00.000Z', blocks: [block('alone', -3)] },
  ];
  const kinds = kindSeries(sessions, Object.keys(CONFIG.training.types));
  assert.deepEqual(kinds.map((k) => k.type), ['alone', 'stronger', 'flanked', 'cross']);
  const alone = kinds[0];
  assert.deepEqual(alone.points.map((x) => x.label), ['Session 1', 'Session 2', 'Short 1']);
  near(alone.points[0].value, -1.3); // two rounds of the kind in one session: their average
  near(alone.points[2].value, -1.6);
  assert.equal(alone.unit, 'logContrast');
  assert.equal(kinds[1].unit, 'logIncrement');
  assert.equal(kinds[3].points[0].value, 0); // too hard at the easiest level counts as 100%
  assert.deepEqual(kindSeries([], ['alone']), []);
});

// --- how regularly ---------------------------------------------------------------------------

test('weeks run Sunday to Saturday', () => {
  assert.equal(weekStart('2027-01-15'), '2027-01-10'); // a Friday
  assert.equal(weekStart('2027-01-10'), '2027-01-10'); // a Sunday
  assert.equal(weekStart('2027-01-16'), '2027-01-10'); // a Saturday
  assert.equal(weekStart('2027-01-01'), '2026-12-27');
  assert.equal(weekStart('2027-01-15', 1), '2027-01-11'); // Monday weeks
  assert.equal(weekStart('2027-03-14'), '2027-03-14'); // the day the clocks change
  assert.equal(weekStart('2027-03-15'), '2027-03-14');
});

test('sessions each week, and weeks in a row at the advised number', () => {
  const at = (day) => session(1, day);
  const local = (day) => ({ ...at(day), startedAt: new Date(...day.split('-').map((x, i) => Number(x) - (i === 1 ? 1 : 0)), 18).toISOString() });
  const days = ['2026-12-28', '2026-12-30', '2027-01-01', '2027-01-04', '2027-01-06', '2027-01-08', '2027-01-11'];
  const weekly = weeklySessions(days.map(local), NOW, { weeks: 12 });
  assert.deepEqual(weekly, [
    { start: '2026-12-27', count: 3 },
    { start: '2027-01-03', count: 3 },
    { start: '2027-01-10', count: 1 },
  ]);
  // The present week is not over: it does not break the run.
  assert.deepEqual(weekStreak(weekly, 3), { current: 2, best: 2, thisWeek: 1 });
  // Once it reaches the advised number it adds to the run.
  const more = weeklySessions([...days, '2027-01-13', '2027-01-15'].map(local), NOW, { weeks: 12 });
  assert.deepEqual(weekStreak(more, 3), { current: 3, best: 3, thisWeek: 3 });
  // A missed week ends the run; the longest run is remembered.
  const gap = weeklySessions(['2026-12-14', '2026-12-15', '2026-12-17', '2027-01-04', '2027-01-06', '2027-01-08'].map(local), NOW, { weeks: 12 });
  assert.deepEqual(gap.map((w) => w.count), [3, 0, 0, 3, 0]);
  assert.deepEqual(weekStreak(gap, 3), { current: 1, best: 1, thisWeek: 0 });
  // Only the latest weeks are kept, and free practice is not counted.
  assert.equal(weeklySessions(days.map(local), NOW, { weeks: 2 }).length, 2);
  assert.deepEqual(weeklySessions([{ complete: true, mode: 'standard', startedAt: NOW.toISOString(), blocks: [] }], NOW), []);
  assert.deepEqual(weekStreak([], 3), { current: 0, best: 0, thisWeek: 0 });
});
