// Setting the program up: a few questions, asked once and open to change at any time.
// The answers stay on this device. They are used for the reminder about glasses before
// each session, for where the very first evaluation starts, and for showing the user's
// own age beside the age estimate on the Progress screen. Nothing else depends on them.

import { h, fill, button, selectField } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { loadPrefs, savePrefs, GLASSES, glassesLine } from '../ui/prep.js';
import { birthYearChoices, cleanSetup } from '../logic/profile.js';

const CONDITION = [
  { value: 'no', label: 'No' },
  { value: 'yes', label: 'Yes' },
  { value: 'unsure', label: 'Not sure' },
];

function radios(name, options, current, onPick) {
  return h('div', { class: 'choices' }, options.map((o) => {
    const input = h('input', { type: 'radio', name, value: o.value, onchange: () => onPick(o.value) });
    input.checked = o.value === current;
    return h('label', { class: 'field field-check' }, input, h('span', null, o.label));
  }));
}

export function setupView() {
  const box = h('div', { class: 'setup' }, h('p', null, 'Loading…'));

  async function show(saved) {
    const prefs = await loadPrefs();
    const first = !prefs.setup;
    const answers = cleanSetup(CONFIG, prefs.setup || {}, new Date());

    const hint = h('p', { class: 'note' }, answers.glasses ? `Before each session: ${glassesLine(answers.glasses)}` : 'Choose the line that fits you best.');
    const conditionNote = h('p', { class: 'warn' });
    const showCondition = () => {
      conditionNote.textContent = answers.condition === 'yes' || answers.condition === 'unsure'
        ? 'Please check with your eye doctor before you start, and keep up your regular visits. This app is not an eye exam and not a treatment.'
        : '';
      conditionNote.hidden = !conditionNote.textContent;
    };
    showCondition();

    const save = button(first ? 'Save and continue' : 'Save', async () => {
      if (!answers.glasses) {
        hint.textContent = 'Choose one of the lines about glasses first.';
        hint.className = 'warn';
        hint.scrollIntoView({ block: 'center' });
        return;
      }
      await savePrefs({ setup: { ...cleanSetup(CONFIG, answers, new Date()), savedAt: new Date().toISOString() } });
      if (first) window.location.hash = '#/train';
      else show(true);
    }, 'primary big');

    const years = birthYearChoices(CONFIG, new Date());
    const p = CONFIG.program;
    fill(box,
      saved ? h('p', { class: 'good-text' }, 'Saved.') : null,
      first ? h('p', null, 'Four short questions set the program up. You can change the answers here at any time.') : null,

      h('h2', null, 'Your glasses'),
      h('p', null, 'Which of these do you use?'),
      radios('glasses', GLASSES, answers.glasses, (v) => {
        answers.glasses = v;
        hint.textContent = `Before each session: ${glassesLine(v)}`;
        hint.className = 'note';
      }),
      hint,

      h('h2', null, 'Your year of birth'),
      h('div', { class: 'controls' },
        selectField('Year of birth',
          [{ value: '', label: 'Rather not say' }, ...years.map((y) => ({ value: String(y), label: String(y) }))],
          answers.birthYear ? String(answers.birthYear) : '',
          (v) => { answers.birthYear = v ? Number(v) : null; }),
      ),
      h('p', { class: 'note' }, 'Used for two things: where the letters start in your very first evaluation, and showing your own age beside the age estimate on the Progress screen.'),

      h('h2', null, 'What you would like to work on'),
      h('p', null, 'Choose any that apply.'),
      h('div', { class: 'choices' }, CONFIG.setup.goals.map((g) => {
        const input = h('input', { type: 'checkbox', value: g.id, onchange: (e) => {
          const on = new Set(answers.goals);
          if (e.currentTarget.checked) on.add(g.id); else on.delete(g.id);
          answers.goals = CONFIG.setup.goals.map((x) => x.id).filter((id) => on.has(id));
        } });
        input.checked = answers.goals.includes(g.id);
        return h('label', { class: 'field field-check' }, input, h('span', null, g.label));
      })),
      h('p', { class: 'note' }, 'These are your own aims, kept with your records. The app shows your results as they are; it does not promise any change.'),

      h('h2', null, 'Your eyes'),
      h('p', null, 'Do you have an eye condition, or a health condition that affects your sight?'),
      radios('condition', CONDITION, answers.condition, (v) => {
        answers.condition = v;
        showCondition();
      }),
      conditionNote,

      h('h2', null, 'How the program runs'),
      h('ul', { class: 'checks' },
        h('li', null, `One session a day at most, about 12 minutes. ${p.sessionsPerWeekAdvised} a week is the advice, ideally every other day.`),
        h('li', null, `At least ${p.minSessions} sessions, in five levels. It ends when your score reaches the target or your results level off.`),
        h('li', null, 'The same place, screen brightness and 40 cm (16 inch) distance every time, so that sessions can be compared.'),
        h('li', null, 'A vision evaluation comes before the first session, and again every few weeks at the start of a session. It shows the trend against your baseline.'),
      ),
      h('p', { class: 'note' }, 'If your sight changes suddenly, see an eye doctor. This app is not an eye exam and not a treatment.'),
      h('p', { class: 'note' }, 'Your answers are kept on this device only.'),
      h('div', { class: 'row' }, save,
        first ? null : h('a', { class: 'btn', href: '#/home' }, 'Home'),
        h('a', { class: 'btn', href: '#/help' }, 'Help'),
      ),
    );
    if (saved) window.scrollTo(0, 0);
  }

  show(false).catch((err) => fill(box, h('p', { class: 'warn' }, `Could not open the set-up: ${err.message}`)));
  return { node: box };
}
