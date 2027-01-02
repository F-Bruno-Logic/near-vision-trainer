// The words shown for each training exercise: its name and how to do it.

export const EXERCISE_TEXT = {
  'e-size': {
    title: 'Shrinking E',
    lines: [
      'A letter E flashes briefly in the middle of the screen.',
      'Tap the arrow that points the same way as the open side of the E.',
      'The letters get smaller. When you cannot tell, guess.',
    ],
    example: 'The letter, shown here without the flash.',
  },
  'gabor-yesno': {
    title: 'Striped patch: yes or no',
    lines: [
      'Four corner marks flash with a click. Inside them, in the middle, there may be a faint striped patch. On about half the trials there is nothing.',
      'Tap Yes if you saw the patch. Tap No if you did not.',
      'The patch gets fainter. Say Yes only when you saw it.',
    ],
    example: 'The patch, shown much stronger than in the exercise.',
  },
  'gabor-interval': {
    title: 'Striped patch: first or second',
    lines: [
      'The corner marks flash twice, numbered 1 and 2. The faint striped patch is in one of the two flashes.',
      'Tap First or Second to say which flash held the patch.',
      'The patch gets fainter. When you cannot tell, guess.',
    ],
    example: 'The patch, shown much stronger than in the exercise.',
  },
  'gabor-flanked': {
    title: 'Patch between neighbors',
    lines: [
      'Two bright patches flash twice, numbered 1 and 2. In one of the two flashes a faint patch sits between them.',
      'Tap First or Second to say which flash held the middle patch.',
      'Keep looking at the middle. The middle patch gets fainter. When you cannot tell, guess.',
    ],
    example: 'The middle patch, shown much stronger than in the exercise.',
  },
  'e-contrast': {
    title: 'Fading E',
    lines: [
      'A large letter E flashes briefly in the middle of the screen.',
      'Tap the arrow that points the same way as the open side of the E.',
      'The letters get fainter. When you cannot tell, guess.',
    ],
    example: 'The letter, shown here at half strength.',
  },
  'gabor-then-crowd': {
    title: 'Patch, then a crowd',
    lines: [
      'A faint patch may flash in the middle. Then a crowd of bright patches flashes around the middle, every time.',
      'Was the faint patch there before the crowd: Yes or No?',
    ],
    example: 'First: the faint patch, on about half the trials (much stronger here).',
    exampleThen: 'Then: the crowd, every time.',
  },
  'gabor-then-flankers': {
    title: 'Patch, then neighbors',
    lines: [
      'Two flashes, 1 and 2. Each ends with two bright patches, one each side of the middle.',
      'In one flash a faint patch shows in the middle first. Which one: First or Second?',
    ],
    example: 'First, in one flash only: the faint patch (much stronger here).',
    exampleThen: 'Then, in both flashes: the two neighbors.',
  },
  'gabor-flanked-then-flankers': {
    title: 'Neighbors twice',
    lines: [
      'Two flashes, 1 and 2. In each, two bright patches show twice in quick succession.',
      'In one flash a faint patch sits between them the first time. Which one: First or Second?',
    ],
    example: 'The first time, in one flash only: a faint patch in the middle (much stronger here).',
    exampleThen: 'The second time, in both flashes: the neighbors alone.',
  },
  'e-crowded': {
    title: 'Crowded E',
    lines: [
      'A letter E flashes with four other Es around it.',
      'Answer for the middle E only: tap the arrow that points the same way as its open side.',
      'The letters get smaller. When you cannot tell, guess.',
    ],
    example: 'Answer for the E in the middle.',
  },
};

// The other patch exercises: each kind answered the other way, and the kinds added
// later. Same plain style as above.
const STRONG = '(much stronger here)';
const GUESS = 'When you cannot tell, guess.';
const ONLY_IF_SEEN = 'Say Yes only when you saw it.';
Object.assign(EXERCISE_TEXT, {
  'gabor-stronger': {
    title: 'Which flash was stronger',
    lines: [
      'Two flashes, 1 and 2. A striped patch shows in the middle in both.',
      'In one flash the patch is a little stronger. Which one: First or Second?',
      `The difference gets smaller. ${GUESS}`,
    ],
    example: 'In one flash: the patch.',
    exampleThen: 'In the other: the same patch, stronger. The difference is far smaller in the exercise.',
  },
  'gabor-flanked-yesno': {
    title: 'Patch between neighbors: yes or no',
    lines: [
      'Two bright patches flash. On about half the trials a faint patch sits between them.',
      'Was the faint patch there: Yes or No?',
      `Keep looking at the middle. ${ONLY_IF_SEEN}`,
    ],
    example: `On about half the trials: the faint patch in the middle ${STRONG}.`,
  },
  'gabor-cross-interval': {
    title: 'Patch among four neighbors',
    lines: [
      'Four bright patches flash twice, numbered 1 and 2. In one flash a faint patch sits in the middle of them.',
      'Which flash held the middle patch: First or Second?',
      `Keep looking at the middle. ${GUESS}`,
    ],
    example: `The middle patch, in one flash only ${STRONG}.`,
  },
  'gabor-cross-yesno': {
    title: 'Patch among four neighbors: yes or no',
    lines: [
      'Four bright patches flash. On about half the trials a faint patch sits in the middle of them.',
      'Was the faint patch there: Yes or No?',
      `Keep looking at the middle. ${ONLY_IF_SEEN}`,
    ],
    example: `On about half the trials: the faint patch in the middle ${STRONG}.`,
  },
  'gabor-then-flankers-yesno': {
    title: 'Patch, then neighbors: yes or no',
    lines: [
      'A faint patch may flash in the middle. Then two bright patches flash, one each side of the middle, every time.',
      'Was the faint patch there before them: Yes or No?',
    ],
    example: `First: the faint patch, on about half the trials ${STRONG}.`,
    exampleThen: 'Then: the two neighbors, every time.',
  },
  'gabor-then-cross-interval': {
    title: 'Patch, then four neighbors',
    lines: [
      'Two flashes, 1 and 2. Each ends with four bright patches around the middle.',
      'In one flash a faint patch shows in the middle first. Which one: First or Second?',
    ],
    example: `First, in one flash only: the faint patch ${STRONG}.`,
    exampleThen: 'Then, in both flashes: the four neighbors.',
  },
  'gabor-then-cross-yesno': {
    title: 'Patch, then four neighbors: yes or no',
    lines: [
      'A faint patch may flash in the middle. Then four bright patches flash around the middle, every time.',
      'Was the faint patch there before them: Yes or No?',
    ],
    example: `First: the faint patch, on about half the trials ${STRONG}.`,
    exampleThen: 'Then: the four neighbors, every time.',
  },
  'gabor-flanked-then-flankers-yesno': {
    title: 'Neighbors twice: yes or no',
    lines: [
      'Two bright patches show twice in quick succession.',
      'On about half the trials a faint patch sits between them the first time. Was it there: Yes or No?',
    ],
    example: `The first time, on about half the trials: a faint patch in the middle ${STRONG}.`,
    exampleThen: 'The second time, every time: the neighbors alone.',
  },
  'gabor-cross-then-cross-interval': {
    title: 'Four neighbors twice',
    lines: [
      'Two flashes, 1 and 2. In each, four bright patches show twice in quick succession.',
      'In one flash a faint patch sits in the middle the first time. Which one: First or Second?',
    ],
    example: `The first time, in one flash only: a faint patch in the middle ${STRONG}.`,
    exampleThen: 'The second time, in both flashes: the four neighbors alone.',
  },
  'gabor-cross-then-cross-yesno': {
    title: 'Four neighbors twice: yes or no',
    lines: [
      'Four bright patches show twice in quick succession.',
      'On about half the trials a faint patch sits in the middle the first time. Was it there: Yes or No?',
    ],
    example: `The first time, on about half the trials: a faint patch in the middle ${STRONG}.`,
    exampleThen: 'The second time, every time: the four neighbors alone.',
  },
  'gabor-then-crowd-interval': {
    title: 'Patch, then a crowd: first or second',
    lines: [
      'Two flashes, 1 and 2. Each ends with a crowd of bright patches around the middle.',
      'In one flash a faint patch shows in the middle first. Which one: First or Second?',
    ],
    example: `First, in one flash only: the faint patch ${STRONG}.`,
    exampleThen: 'Then, in both flashes: the crowd.',
  },
  'gabor-flanked-then-crowd-interval': {
    title: 'Neighbors, then neighbors in a crowd',
    lines: [
      'Two flashes, 1 and 2. In each, two bright patches show, then show again inside a crowd of bright patches.',
      'In one flash a faint patch sits between the two the first time. Which one: First or Second?',
    ],
    example: `First, in one flash only: a faint patch between the two ${STRONG}.`,
    exampleThen: 'Then, in both flashes: the two again, inside the crowd.',
  },
  'gabor-flanked-then-crowd-yesno': {
    title: 'Neighbors, then neighbors in a crowd: yes or no',
    lines: [
      'Two bright patches flash, then flash again inside a crowd of bright patches.',
      'On about half the trials a faint patch sits between the two the first time. Was it there: Yes or No?',
    ],
    example: `First, on about half the trials: a faint patch between the two ${STRONG}.`,
    exampleThen: 'Then, every time: the two again, inside the crowd.',
  },
  'gabor-flanked-then-crowd-only-interval': {
    title: 'Neighbors, then the crowd alone',
    lines: [
      'Two flashes, 1 and 2. In each, two bright patches show, then a crowd of bright patches takes their place.',
      'In one flash a faint patch sits between the two. Which one: First or Second?',
    ],
    example: `First, in one flash only: a faint patch between the two ${STRONG}.`,
    exampleThen: 'Then, in both flashes: the crowd, without the two.',
  },
  'gabor-flanked-then-crowd-only-yesno': {
    title: 'Neighbors, then the crowd alone: yes or no',
    lines: [
      'Two bright patches flash, then a crowd of bright patches takes their place.',
      'On about half the trials a faint patch sits between the two. Was it there: Yes or No?',
    ],
    example: `First, on about half the trials: a faint patch between the two ${STRONG}.`,
    exampleThen: 'Then, every time: the crowd, without the two.',
  },
});

// Exercises of earlier versions, kept so that old results still show their names.
const EARLIER_TITLES = {
  'gabor-crowded': 'Patch in a crowd',
  'gabor-masked': 'Patch then cover',
  'gabor-flanked-masked': 'Neighbors then cover',
};

export function exerciseTitle(id) {
  if (EXERCISE_TEXT[id]) return EXERCISE_TEXT[id].title;
  return EARLIER_TITLES[id] || id;
}

const ORIENTATION_LABELS = { 0: 'upright stripes', 45: 'stripes tilted 45°', 90: 'level stripes', 135: 'stripes tilted 135°' };

// One line describing the settings a session used.
export function describePlan(plan) {
  return [
    `${plan.sfCpd} cycles per degree`,
    ORIENTATION_LABELS[plan.oriDeg] || `${plan.oriDeg}°`,
    `patch flash ${plan.targetMs} ms`,
    // Sessions saved before version 0.3.3 had a cover on the target after a blank.
    plan.maskDelayMs !== undefined
      ? `what follows the patch starts ${plan.maskDelayMs} ms after it`
      : `cover after a ${plan.gapMs} ms blank`,
    `neighbors ${plan.flankerDistanceWavelengths} stripe-widths away`,
    `crowd of ${plan.crowdCount}`,
    plan.letterMs !== undefined ? `letter flash ${plan.letterMs} ms` : null,
  ].filter(Boolean).join(', ');
}

// The words for an exercise that has none of its own: never blank, never a crash.
export function exerciseText(id) {
  return EXERCISE_TEXT[id] || {
    title: exerciseTitle(id),
    lines: ['Watch the middle of the screen and answer with the buttons.'],
    example: '',
  };
}

// The name of each kind of patch exercise, for a list to choose from.
export const TYPE_LABELS = {
  alone: 'Striped patch alone',
  stronger: 'Which flash was stronger',
  flanked: 'Patch between two neighbors',
  cross: 'Patch among four neighbors',
  'then-flankers': 'Patch, then two neighbors',
  'then-cross': 'Patch, then four neighbors',
  'flanked-then-flankers': 'Two neighbors twice',
  'cross-then-cross': 'Four neighbors twice',
  'then-crowd': 'Patch, then a crowd',
  'flanked-then-crowd': 'Neighbors, then neighbors in a crowd',
  'flanked-then-crowd-only': 'Neighbors, then the crowd alone',
};

export const RESPONSE_LABELS = { interval: 'First or Second', yesno: 'Yes or No' };

export function orientationLabel(oriDeg) {
  return ORIENTATION_LABELS[oriDeg] || `${oriDeg}°`;
}
