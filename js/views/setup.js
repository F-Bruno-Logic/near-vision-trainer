// Setting the program up: what glasses the user wears, in our own words. The answer
// stays on this device and is used for one thing only: the reminder about glasses
// shown before each session.

import { h, fill, button } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { loadPrefs, savePrefs, GLASSES, glassesLine } from '../ui/prep.js';

export function setupView() {
  const box = h('div', { class: 'setup' }, h('p', null, 'Loading…'));

  async function show(saved) {
    const prefs = await loadPrefs();
    let glasses = prefs.setup ? prefs.setup.glasses : null;
    const hint = h('p', { class: 'note' }, glasses ? `Before each session: ${glassesLine(glasses)}` : 'Choose the line that fits you best.');
    const save = button(prefs.setup ? 'Save' : 'Save and continue', async () => {
      if (!glasses) {
        hint.textContent = 'Choose one of the lines above first.';
        hint.className = 'warn';
        return;
      }
      await savePrefs({ setup: { glasses, savedAt: new Date().toISOString() } });
      if (prefs.setup) show(true);
      else window.location.hash = '#/train';
    }, 'primary big');

    const p = CONFIG.program;
    fill(box,
      saved ? h('p', { class: 'good-text' }, 'Saved.') : null,
      h('h2', null, 'Your glasses'),
      h('p', null, 'Which of these do you use?'),
      h('div', { class: 'choices' }, GLASSES.map((g) => {
        const input = h('input', { type: 'radio', name: 'glasses', value: g.value, onchange: () => {
          glasses = g.value;
          hint.textContent = `Before each session: ${glassesLine(glasses)}`;
          hint.className = 'note';
        } });
        input.checked = g.value === glasses;
        return h('label', { class: 'field field-check' }, input, h('span', null, g.label));
      })),
      hint,

      h('h2', null, 'How the program runs'),
      h('ul', { class: 'checks' },
        h('li', null, `One session a day at most, about 12 minutes. ${p.sessionsPerWeekAdvised} a week is the advice, ideally every other day.`),
        h('li', null, `At least ${p.minSessions} sessions, in five levels. It ends when your score reaches the target or your results level off.`),
        h('li', null, 'The same place, screen brightness and 40 cm distance every time, so that sessions can be compared.'),
        h('li', null, 'A vision evaluation before the first session, and again every few weeks, shows the trend against your baseline.'),
      ),
      h('p', { class: 'note' }, 'If you have an eye condition, or your sight changes suddenly, see an eye doctor. This app is not an eye exam and not a treatment.'),
      h('p', { class: 'note' }, 'Your answer is kept on this device only.'),
      h('div', { class: 'row' }, save, prefs.setup ? h('a', { class: 'btn', href: '#/home' }, 'Home') : null),
    );
  }

  show(false).catch((err) => fill(box, h('p', { class: 'warn' }, `Could not open the set-up: ${err.message}`)));
  return { node: box };
}
