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
      'Four corner marks flash with a click. Inside them, in the middle, there may be a faint striped patch. On some trials there is nothing.',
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
  'gabor-crowded': {
    title: 'Patch in a crowd',
    lines: [
      'A group of bright patches flashes. In the middle of the group there may be a faint patch. On some trials the middle is empty.',
      'Tap Yes if you saw the middle patch. Tap No if you did not.',
      'Keep looking at the middle. The middle patch gets fainter. Say Yes only when you saw it.',
    ],
    example: 'The middle patch, shown much stronger than in the exercise.',
  },
  'gabor-masked': {
    title: 'Patch then cover',
    lines: [
      'There are two flashes, numbered 1 and 2. Each one ends with a bright patch in the middle (the cover). In one of the two, a faint patch comes just before the cover.',
      'Tap First or Second to say which flash held the faint patch.',
      'The faint patch gets fainter. When you cannot tell, guess.',
    ],
    example: 'The faint patch that comes before the cover, shown much stronger.',
  },
  'gabor-flanked-masked': {
    title: 'Neighbours then cover',
    lines: [
      'There are two flashes, numbered 1 and 2. Each shows two bright patches and ends with a bright cover. In one of the two, a faint patch sits between the neighbours just before the cover.',
      'Tap First or Second to say which flash held the faint middle patch.',
      'Keep looking at the middle. When you cannot tell, guess.',
    ],
    example: 'The faint middle patch between its neighbours, shown much stronger.',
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

export function exerciseTitle(id) {
  return EXERCISE_TEXT[id] ? EXERCISE_TEXT[id].title : id;
}

const ORIENTATION_LABELS = { 0: 'upright stripes', 45: 'stripes tilted 45°', 90: 'level stripes', 135: 'stripes tilted 135°' };

// One line describing the settings a session used.
export function describePlan(plan) {
  return [
    `${plan.sfCpd} cycles per degree`,
    ORIENTATION_LABELS[plan.oriDeg] || `${plan.oriDeg}°`,
    `patch flash ${plan.targetMs} ms`,
    `cover delay ${plan.gapMs} ms`,
    `neighbours ${plan.flankerDistanceWavelengths} stripe-widths away`,
    `crowd of ${plan.crowdCount}`,
    `letter flash ${plan.letterMs} ms`,
  ].join(', ');
}

export function orientationLabel(oriDeg) {
  return ORIENTATION_LABELS[oriDeg] || `${oriDeg}°`;
}
