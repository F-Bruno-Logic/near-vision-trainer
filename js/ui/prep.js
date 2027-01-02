// The screen shown before an evaluation or a training session: the checklist, the sound
// test and the choice of where the answer buttons sit.

import { h, button, selectField, fmt } from './dom.js';
import { CONFIG } from '../config.js';
import { display } from '../display.js';
import * as store from '../store.js';
import { unlockAudio, audioState, sounds } from './audio.js';
import { currentPrefs, answerLayoutValue } from '../logic/profile.js';

const PREFS_KEY = 'preferences';

export { answerLayoutValue };

export async function loadPrefs() {
  return currentPrefs(await store.get(PREFS_KEY));
}

// Merge a change into the saved preferences.
export async function savePrefs(patch) {
  const next = { ...(await loadPrefs()), ...patch };
  await store.set(PREFS_KEY, next);
  return next;
}

// Shown in place of the whole screen when the display has not been calibrated.
export function calibrationNeeded() {
  if (display.calibrated) return null;
  return [
    h('p', { class: 'warn' }, 'Calibrate the screen first. Without it the sizes on screen would be wrong.'),
    h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#/calibrate' }, 'Calibrate screen')),
  ];
}

export function refreshWarning() {
  if (!display.refresh || display.refreshOk) return null;
  return h('p', { class: 'warn' },
    `The screen is refreshing at ${fmt(display.refresh.hz, 1)} Hz, not ${CONFIG.display.expectedRefreshHz}. On an iPad, turn off Low Power Mode before you start.`);
}

// What to do about glasses, from the answer given at set-up. ORIGINAL in substance:
// reading glasses off, distance glasses on, no bifocals or multifocals.
export const GLASSES = [
  { value: 'none', label: 'No glasses', line: 'No glasses needed. If you ever use reading glasses, leave them off.' },
  { value: 'reading', label: 'Reading glasses only', line: 'Take off your reading glasses.' },
  { value: 'distance', label: 'Distance glasses only', line: 'Keep your distance glasses on.' },
  { value: 'both', label: 'Two pairs: distance and reading', line: 'Wear your distance glasses, not your reading glasses.' },
  { value: 'multifocal', label: 'Bifocals or multifocals', line: 'Bifocals or multifocals: look through the distance part, or wear a distance-only pair if you have one.' },
];

export function glassesLine(value) {
  const found = GLASSES.find((g) => g.value === value);
  return found ? found.line : 'Take off reading glasses. Distance glasses, if you wear them, stay on.';
}

export function checklist(glasses = null) {
  return [
    h('h2', null, 'Before you start'),
    h('ul', { class: 'checks' },
      h('li', null, glassesLine(glasses)),
      h('li', null, 'Hold the screen 40 cm (16 inches) from your eyes. A string or ruler of that length helps. Keep that distance throughout.'),
      h('li', null, 'Dim the room, and avoid reflections on the screen.'),
      h('li', null, 'True Tone, Night Shift, Low Power Mode and auto-brightness off.'),
      h('li', null, 'Brightness at the level you always use for this app.'),
      h('li', null, 'Volume up, if you want to hear whether each answer was right.'),
    ),
  ];
}

// Where the answer buttons sit. 'around' is the default; the three bottom places stay
// on offer for anyone who finds a hand over the picture gets in the way.
export const DEFAULT_ANSWER_LAYOUT = 'around';
export const ANSWER_LAYOUTS = [
  { value: 'around', label: 'Around the picture' },
  // Up at the top center, down at the bottom center, left and right (and the two word
  // buttons) in the bottom corners: where the original app put them.
  { value: 'edges', label: 'Screen edges and corners' },
  { value: 'left', label: 'Bottom left' },
  { value: 'center', label: 'Bottom center' },
  { value: 'right', label: 'Bottom right' },
];

export function answerLayoutFrom(prefs) {
  const wanted = prefs && prefs.answerLayout;
  return ANSWER_LAYOUTS.some((o) => o.value === wanted) ? wanted : DEFAULT_ANSWER_LAYOUT;
}

export function answerLayoutLabel(value) {
  const found = ANSWER_LAYOUTS.find((o) => o.value === answerLayoutValue(value));
  return found ? found.label.toLowerCase() : 'bottom center';
}

export function answerSideField(side, onChange) {
  return selectField('Answer buttons', ANSWER_LAYOUTS, side, (v) => {
    onChange(v);
    savePrefs({ answerLayout: v });
  });
}

// A button that plays the two feedback tones, and a line saying what should have happened.
export function soundTest() {
  const note = h('p', { class: 'note' }, 'Tap Test sound to check that you can hear the tones.');
  const test = () => {
    const available = unlockAudio();
    sounds.correct();
    setTimeout(() => sounds.wrong(), 450);
    setTimeout(() => {
      const state = audioState();
      note.textContent = !available || state === 'none'
        ? 'This browser cannot play the tones. The check mark and the X still show.'
        : state === 'running'
          ? 'You should have heard a high tone, then a low tone. If not, turn the volume up. The check mark and the X show either way.'
          : `The browser has not started sound yet (${state}). Tap Test sound again.`;
    }, 800);
  };
  return [h('div', { class: 'row' }, button('Test sound', test)), note];
}
