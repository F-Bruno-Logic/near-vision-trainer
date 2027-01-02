// Help: how to use the app, what each part does and what the figures mean, in plain
// words. Everything here is this project's own wording.

import { h } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { TYPE_LABELS } from './train-text.js';

// One line on each kind of round, in the order the kinds are listed.
const KIND_LINES = {
  alone: 'A faint striped patch flashes in the middle, by itself.',
  stronger: 'A patch shows in both flashes and is a little stronger in one.',
  flanked: 'The faint patch sits between two bright patches in line with its stripes.',
  cross: 'The faint patch sits in the middle of four bright patches.',
  'then-flankers': 'The faint patch flashes, and two bright patches follow it a moment later.',
  'then-cross': 'The faint patch flashes, and four bright patches follow it.',
  'flanked-then-flankers': 'The faint patch between two bright ones, then the two bright ones again.',
  'cross-then-cross': 'The faint patch among four bright ones, then the four again.',
  'then-crowd': 'The faint patch flashes, and a crowd of bright patches follows it.',
  'flanked-then-crowd': 'The faint patch between two bright ones, then the two again inside a crowd.',
  'flanked-then-crowd-only': 'The faint patch between two bright ones, then a crowd without the two.',
};

const section = (id, title, ...body) => h('section', { id: `help-${id}` }, h('h2', null, title), body);
const list = (...items) => h('ul', { class: 'checks' }, items.map((x) => h('li', null, x)));

export function helpView() {
  const p = CONFIG.program;
  const m = CONFIG.measures;
  const go = (id) => () => {
    const el = document.getElementById(`help-${id}`);
    if (el) el.scrollIntoView({ block: 'start' });
  };
  const jump = (id, label) => h('button', { type: 'button', class: 'btn small', onclick: go(id) }, label);

  const node = h('div', { class: 'help' },
    h('p', null, 'Near Vision Trainer is a personal practice program for near vision, with tests that show your own trend over time. It is not an eye exam and not a treatment, and it makes no promise about your eyesight.'),
    h('div', { class: 'toc' },
      jump('start', 'Getting started'),
      jump('habits', 'Good habits'),
      jump('session', 'A session'),
      jump('kinds', 'Kinds of round'),
      jump('evaluation', 'Evaluations'),
      jump('figures', 'The figures'),
      jump('after', 'After the program'),
      jump('data', 'Your data'),
    ),

    section('start', 'Getting started',
      h('ol', null,
        h('li', null, 'Add the app to the Home Screen and open it from there. The Home Screen app keeps its own data.'),
        h('li', null, 'Calibrate the screen with a bank card, so that every size on screen is right.'),
        h('li', null, 'Answer the four questions of the program set-up.'),
        h('li', null, 'Start the first session. It begins with a vision evaluation, which becomes your baseline.'),
      ),
      h('div', { class: 'row' },
        h('a', { class: 'btn', href: '#/calibrate' }, 'Calibrate screen'),
        h('a', { class: 'btn', href: '#/setup' }, 'Program set-up'),
        h('a', { class: 'btn', href: '#/train' }, 'Today\'s session'),
      ),
    ),

    section('habits', 'Good habits',
      list(
        `One session a day at most. ${p.sessionsPerWeekAdvised} a week is the advice, ideally every other day.`,
        'Hold the screen 40 cm (16 inches) from your eyes every time. A string or ruler of that length helps.',
        'Use the same place, the same dim lighting and the same screen brightness every time, so that sessions can be compared.',
        'True Tone, Night Shift, Low Power Mode and auto-brightness off.',
        'Reading glasses off. Distance glasses, if you wear them, stay on. The set-up shows the line that fits you before each session.',
        'Keep both eyes open and look at the middle of the screen.',
        'When you cannot tell, guess. The rounds are meant to reach the edge of what you can see, so mistakes are part of it.',
        'Try to do a session in one go. Pause is there for when you need it.',
      ),
    ),

    section('session', 'A session',
      h('p', null, `A session has up to ${p.rounds} rounds and about ${p.trialsPerSession} trials, and takes about 12 minutes. In every trial something flashes briefly and you answer with a tap.`),
      list(
        'Yes or No: was the faint patch there? It is there on about half the trials. Say Yes only when you saw it.',
        'First or Second: two flashes, numbered 1 and 2. Which one held the faint patch?',
        'A whole session is answered one way. The two ways take turns from session to session.',
        'Each right answer in a row makes the patch fainter; a mistake makes it stronger again. The level you reach is the round\'s result.',
        'A high tone and a check mark mean right. A low tone and an X mean wrong.',
        'Stars: 1 to 3 for each round, by how far the level moved. Points: more for right answers at fainter levels, and 10% more for a session within 2 days of the last one.',
        'Pace: how long the ring shows before each trial. It changes nothing else, and can move one step between sessions.',
        `A session pauses by itself after ${Math.round(p.idlePauseMs / 1000)} seconds without an answer. Stop ends it for now; what is done is kept after each round and you can continue later.`,
        'A kind of round you have not met before starts with four easy practice trials that do not count.',
      ),
      h('p', null, `The program has five levels: ${p.levels.map((l) => l.name).join(', ')}. From session to session one thing changes at a time: the direction of the stripes every ${p.orientationEverySessions} sessions, and between those one setting of the level, a step harder when your results allow it and a step back when they do not.`),
      h('p', null, `It runs for at least ${p.minSessions} sessions and ends when your score reaches the target or your results level off, at ${p.maxSessions} sessions at the latest.`),
    ),

    section('kinds', 'Kinds of round',
      h('p', null, 'Every kind asks about the same faint patch in the middle. They differ in what is shown with it and what follows it. Each round starts with a card that shows its pictures.'),
      h('dl', null, Object.keys(CONFIG.training.types).map((type) => [
        h('dt', null, TYPE_LABELS[type] || type),
        h('dd', null, KIND_LINES[type] || ''),
      ])),
      h('p', { class: 'note' }, 'Free practice lets you try any kind on its own, with settings chosen by hand. Nothing there counts toward the program.'),
      h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/practice' }, 'Free practice')),
    ),

    section('evaluation', 'Vision evaluations',
      h('p', null, 'Three short tests with the letter E, about 6 to 8 minutes: the smallest size you can read, how fast you answer an easy letter, and how faint a letter you can still tell.'),
      list(
        'The first evaluation is your baseline. Every later one is compared with it.',
        `After every ${p.evaluationEverySessions} sessions, the next session starts with an evaluation. You can skip it for the day.`,
        'You can also start one at any time from the home screen.',
        'The flashed letter test is a further, longer test. Its results are kept apart.',
      ),
      h('div', { class: 'row' },
        h('a', { class: 'btn', href: '#/evaluate' }, 'Vision evaluation'),
        h('a', { class: 'btn', href: '#/crowded' }, 'Flashed letter test'),
      ),
    ),

    section('figures', 'The figures on the Progress screen',
      h('dl', null,
        h('dt', null, 'Processing speed'),
        h('dd', null, `From your sessions: how brief and how faint a flash was enough. The average of your first ${m.speed.sessions} sessions is called 100.`),
        h('dt', null, 'Smallest font size and comfortable reading'),
        h('dd', null, `In points, worked out from the smallest letter you read at 40 cm. Comfortable is ${m.comfortReserve} times the smallest. Newsprint is about 8 point.`),
        h('dt', null, 'Contrast sensitivity'),
        h('dd', null, 'An index from 0 to 100. 100 stands for a letter told at 1% contrast.'),
        h('dt', null, 'Reaction time'),
        h('dd', null, 'The time to answer an easy letter, in thousandths of a second.'),
        h('dt', null, 'Reading'),
        h('dd', null, `A bar from 0 to ${m.reading.max} in five bands, from the smallest letter you read. Each band is described in print sizes.`),
        h('dt', null, 'Vision age'),
        h('dd', null, `An estimate: the age at which the average eye reads the smallest size you read, from one published average (about one chart letter lost a year from the age of ${m.visionAge.anchorAge}).`),
        h('dt', null, 'Sessions each week'),
        h('dd', null, `How many sessions you did in each week, against the advised ${p.sessionsPerWeekAdvised}, and how many weeks in a row you reached it.`),
        h('dt', null, 'Each kind of round over time'),
        h('dd', null, 'The level you reached in each kind of round, session by session.'),
      ),
      h('p', { class: 'note' }, 'All of these show a personal trend on this screen, at 40 cm, in your lighting. Results move a little from day to day. They are not a clinical eye exam.'),
      h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/progress' }, 'Progress')),
    ),

    section('after', 'After the program',
      h('p', null, `When the program is finished, a short session of about 6 minutes is offered about twice a month, no sooner than ${p.maintenance.minDaysBetween} days after the last one.`),
    ),

    section('data', 'Your data',
      list(
        'Everything is kept on this device only. Nothing is sent anywhere, and the app works offline.',
        'Backup: on the Progress screen, save a backup file from time to time, for example to Files. The same screen puts a backup back.',
        'Reminders: the Progress screen makes a calendar file for your session days. Your own calendar then reminds you.',
        'Updates: the home screen has a Check for update button.',
        'If you delete the app from the Home Screen, its data goes with it. Save a backup first.',
      ),
      h('p', { class: 'note' }, 'If your sight changes suddenly, or you have an eye condition, see an eye doctor.'),
    ),
  );
  return { node };
}
