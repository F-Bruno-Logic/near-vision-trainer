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
    title: 'Patch between neighbours',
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
    title: 'Patch, then neighbours',
    lines: [
      'Two flashes, 1 and 2. Each ends with two bright patches, one each side of the middle.',
      'In one flash a faint patch shows in the middle first. Which one: First or Second?',
    ],
    example: 'First, in one flash only: the faint patch (much stronger here).',
    exampleThen: 'Then, in both flashes: the two neighbours.',
  },
  'gabor-flanked-then-flankers': {
    title: 'Neighbours twice',
    lines: [
      'Two flashes, 1 and 2. In each, two bright patches show twice in quick succession.',
      'In one flash a faint patch sits between them the first time. Which one: First or Second?',
    ],
    example: 'The first time, in one flash only: a faint patch in the middle (much stronger here).',
    exampleThen: 'The second time, in both flashes: the neighbours alone.',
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

// Exercises of earlier versions, kept so that old results still show their names.
const EARLIER_TITLES = {
  'gabor-crowded': 'Patch in a crowd',
  'gabor-masked': 'Patch then cover',
  'gabor-flanked-masked': 'Neighbours then cover',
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
    `neighbours ${plan.flankerDistanceWavelengths} stripe-widths away`,
    `crowd of ${plan.crowdCount}`,
    `letter flash ${plan.letterMs} ms`,
  ].join(', ');
}

export function orientationLabel(oriDeg) {
  return ORIENTATION_LABELS[oriDeg] || `${oriDeg}°`;
}
