// Every tunable value lives here. No DOM access.
//
// Status labels used in the comments:
//   PUBLISHED   stated in the 2012 or 2016 paper, or the product FAQ (see BUILD_BRIEF.md)
//   ASSUMPTION  a stand-in for something never published; the config key is given so it
//               can be found from STATUS.md and tuned later
//   ORIGINAL    a rule read from the original app's own program (see STATUS.md). Only
//               rules are known this way; its numbers came from a server that is gone
//   BENCH       only used by the display test bench, not by training

export const CONFIG = {
  viewing: {
    // PUBLISHED: all stimuli are specified in degrees of visual angle at 40 cm.
    distanceMm: 400,
  },

  calibration: {
    // ISO/IEC 7810 ID-1 bank card.
    cardWidthMm: 85.6,
    cardHeightMm: 53.98,
    cardCornerMm: 3.18,
    // Length of the ruler-check line shown after calibration.
    checkLineMm: 50,
    presets: [
      { id: 'ipad-11-264', label: 'iPad 11-inch (264 ppi)', ppi: 264 },
      { id: 'surface-book-3-15-260', label: 'Surface Book 3, 15-inch (260 ppi)', ppi: 260 },
    ],
  },

  display: {
    // ASSUMPTION (display.backgroundCode): exact linear mid-gray falls between two 8-bit
    // levels (187.5). Level 188 (50.3% linear) is used so the background is perfectly flat
    // and needs no dither noise. All contrast is computed relative to this level.
    backgroundCode: 188,
    // ASSUMPTION (display.dither): spatial white-noise dither, one fixed pattern per
    // stimulus, choosing between the two nearest gray levels so the mean is correct in
    // linear light. Temporal (per-frame) dither is not used.
    dither: true,
    // Refresh-rate measurement.
    expectedRefreshHz: 60,
    refreshToleranceHz: 1.5,
    refreshSampleFrames: 90,
    refreshSkipFrames: 10,
  },

  gabor: {
    // PUBLISHED range is 2 to 8 cycles per degree.
    // ASSUMPTION (gabor.spatialFrequenciesCpd): the individual steps.
    spatialFrequenciesCpd: [2, 3, 4, 6, 8],
    // PUBLISHED: four orientations.
    // ASSUMPTION (gabor.orientationsDeg): 0 means vertical bars; angles turn clockwise.
    orientationsDeg: [0, 45, 90, 135],
    // ORIGINAL: the original app drew exp(-(x^2 + y^2) / s^2) with s equal to one
    // wavelength. In this project's formula, exp(-r^2 / (2 sigma^2)), that is
    // sigma = wavelength / sqrt(2), about 0.71 wavelengths.
    sigmaWavelengths: Math.SQRT1_2,
    // ASSUMPTION (gabor.phaseDeg): cosine phase, bright bar at the center.
    phaseDeg: 0,
    // ORIGINAL: the patch ended 2 wavelengths from its middle (2 * sqrt(2) sigma), where
    // the envelope is down to 1.8%. ASSUMPTION (gabor.cutoffShape): a round edge; the
    // original's picture was square.
    cutoffSigmas: 2 * Math.SQRT2,
    // PUBLISHED: contrast floor of 1%.
    contrastFloor: 0.01,
    // BENCH: contrasts offered on the test bench.
    benchContrasts: [1, 0.6, 0.3, 0.1, 0.05, 0.03, 0.02, 0.015, 0.01],
  },

  flankers: {
    // PUBLISHED: two flankers, collinear with the target, 60% contrast.
    count: 2,
    contrast: 0.6,
    // 2012 lab values, and 1.5 from the 2014 laboratory study; the app's own distances
    // were never published (the 2014 paper gives 0 to 4 for its training).
    // ORIGINAL: a second layout, a cross of four neighbors: two in line with the
    // stripes and two side by side. ASSUMPTION (flankers.crossDistance): all four sit
    // at the same distance.
    distancesWavelengths: [1.5, 2, 3, 4],
  },

  crowding: {
    // PUBLISHED: 4 to 11 flankers of the same orientation as the target.
    minFlankers: 4,
    maxFlankers: 11,
    // ASSUMPTION (crowding.contrast): same contrast as the lateral-masking flankers.
    contrast: 0.6,
    // ASSUMPTION (crowding.spacingWavelengths): center-to-center grid spacing. At 3
    // wavelengths the patches merge into one large grating, so 4 is used.
    spacingWavelengths: 4,
    // ORIGINAL: a square grid of patches with the middle left empty (3 by 3 gives 8),
    // shown after the target and never with it. There is one picture after the target
    // and no more. In two of the original's three crowd kinds that picture also held
    // the pair of late neighbors, drawn over the crowd.
    // ASSUMPTION (crowding.pairClearanceWavelengths): the original took the pair's
    // place and the crowd's spacing from its server. Here the pair sits at the
    // session's neighbor distance, and a crowd patch whose middle would be closer
    // to one of the pair than this is left out, so that two patches never smear into
    // one. The pair is not shifted from trial to trial. At 2 the pair still ran into
    // the crowd patch behind it as one long streak; at 3 the two crowd places in line
    // with the stripes always give way to the pair.
    pairClearanceWavelengths: 3,
    // ASSUMPTION (crowding.arrangement): for other counts the grid is filled in this
    // order: the four nearest places, the four diagonals, then the next ring out along
    // the two axes. The grid is turned with the stripes.
    arrangement: 'grid',
    // ORIGINAL: each crowd patch is moved sideways by a random amount, fresh each trial.
    // ASSUMPTION (crowding.jitterWavelengths): up to a quarter of a wavelength each way.
    jitterWavelengths: 0.25,
  },

  mask: {
    // ORIGINAL: the backward mask is never drawn at the target's place. It is a pair of
    // patches where flankers would be, or the crowd, arriving after the target, with
    // the target's frequency and orientation.
    // ASSUMPTION (mask.contrast): "high contrast" taken as 60%, matching the flankers.
    // ASSUMPTION (mask.distance): the late pair sits at the flanker distance of the
    // session. The original took a separate distance from its server.
    contrast: 0.6,
  },

  timing: {
    // PUBLISHED: target and mask durations, and the delay of the mask, in milliseconds.
    // They are converted to whole frames at the measured refresh rate.
    targetMs: [34, 68, 116],
    maskDelayMs: [68, 83, 116, 150],
    // Where the delay is counted from.
    //   'target-start'  ORIGINAL: from the start of the target to the start of the mask.
    //                   The blank between them is the delay minus the target's length.
    //                   A delay shorter than the target cannot be shown and is refused.
    //   'target-end'    the delay is the blank itself, after the target has ended.
    // The papers call the delay "ISI" without saying which they mean, so they do not
    // settle it. The original app's program counts from the start; that reading is used.
    maskDelayFrom: 'target-start',
    // ASSUMPTION (timing.maskMs): the mask lasts as long as the target.
    maskMs: 'same-as-target',
  },

  optotype: {
    // Standard tumbling E on a 5 x 5 grid, four directions.
    gridUnits: 5,
    directions: ['right', 'down', 'left', 'up'],
    // Size steps of 0.05 logMAR; a stroke is never narrower than one device pixel.
    logMarStep: 0.05,
    minStrokePx: 1,
    // ASSUMPTION (optotype.polarity): dark letter on the mid-gray background.
    polarity: 'dark',
    // ASSUMPTION (optotype.contrastDefinition): Weber contrast, (background - letter) /
    // background. 100% is a black letter.
    contrastDefinition: 'weber',
    crowd: {
      // ASSUMPTION (optotype.crowd.count): four surrounding letters, one on each side.
      count: 4,
      // ASSUMPTION (optotype.crowd.gapLetters): edge-to-edge gap of one letter width.
      gapLetters: 1,
    },
    // BENCH: largest size and contrasts offered on the test bench.
    benchMaxLogMar: 1.0,
    benchContrasts: [1, 0.5, 0.25, 0.1, 0.05, 0.025],
  },

  bench: {
    // BENCH: how long the fixation ring is shown before a test flash.
    fixationMs: 500,
    interRunMs: 400,
    endBlankMs: 250,
  },

  // The adaptive rule, shared by the evaluation and (from Stage 3) the training.
  adaptive: {
    // ASSUMPTION (adaptive.downAfterCorrect): 3-down, 1-up. Harder after three right
    // answers in a row, easier after each mistake. Settles near 79% correct.
    downAfterCorrect: 3,
    // ASSUMPTION (adaptive.quickDescent): until the first mistake, move harder after
    // every single right answer, to reach the useful range in few trials.
    quickDescent: true,
    // ASSUMPTION (adaptive.bigStepUntilReversals): large steps until this many reversals.
    bigStepUntilReversals: 2,
    // ASSUMPTION (adaptive.stopAfterReversals, adaptive.thresholdFromLastReversals):
    // stop after 8 changes of direction; the result is the mean of the last 6.
    stopAfterReversals: 8,
    thresholdFromLastReversals: 6,
    // Safety limits.
    maxTrials: 60,
    floorStopBlockedMoves: 2,
    ceilingStopBlockedMoves: 3,
  },

  // One trial: fixation ring, letter, answer, feedback.
  trial: {
    // ASSUMPTION (trial.*): timings of the parts around the stimulus.
    fixationMs: 500,
    // ORIGINAL: a ring marks the middle and is gone before the flash; its diameter was
    // 0.26 inch, which is 0.95 degrees at 40 cm.
    // ASSUMPTION (trial.fixationRing.thicknessDeg, grayCode): a thin dark line.
    fixationRing: { diameterDeg: 0.95, thicknessDeg: 0.05, grayCode: 40 },
    feedbackMs: 300,
    gapAfterMs: 250,
    feedbackMarkDeg: 0.5,
    // Answer buttons placed around the stimulus, which stays in the middle of the
    // screen. The original app had the same idea (up at the top, down at the bottom,
    // left and right at the two sides), taken from its screen layout file.
    // ASSUMPTION (trial.answersAround.*): the distances. Each is from the middle of
    // the screen to the near edge of a button, and is chosen to clear the largest
    // stimulus: a crowded letter reaches about 2.1 degrees, a crowd of patches with
    // its corner marks and flash number about 4.5 degrees.
    answersAround: {
      arrowsEdgeDeg: 3,
      choiceEdgeDeg: 6,
      // If the screen is too small for this share of the distance, the buttons go
      // back to the bottom of the screen.
      minShare: 0.75,
    },
  },

  // Feedback tones. Plain sine tones, not copies of anything.
  feedback: {
    // ASSUMPTION (feedback.*): a short high tone for right, a longer low tone for wrong.
    // The low tone is 330 Hz, not lower, because small tablet speakers are weak below that.
    correctHz: 880,
    correctMs: 120,
    wrongHz: 330,
    wrongMs: 250,
    volume: 0.5,
    // ASSUMPTION (feedback.click*): a quiet tick at the start of each Gabor flash.
    clickHz: 1200,
    clickMs: 25,
    clickVolumeShare: 0.5,
  },

  // The vision evaluation. PUBLISHED in outline only: tumbling-E tests giving the
  // smallest readable size, reaction time and contrast sensitivity. Every detail below
  // is an ASSUMPTION.
  evaluation: {
    // ASSUMPTION (evaluation.practiceTrials): unscored warm-up letters before each test.
    practiceTrials: 4,

    acuity: {
      // ASSUMPTION (evaluation.acuity.*): single black E, on screen until answered.
      startLogMar: 0.8,
      maxLogMar: 1.0,
      bigStepLogMar: 0.1,
      smallStepLogMar: 0.05,
      contrast: 1,
      practiceLogMar: [1.0, 1.0, 0.9, 0.8],
    },

    reaction: {
      // ASSUMPTION (evaluation.reaction.*): time to answer an easy letter.
      trials: 24,
      // Letter size = smallest readable size + 0.3 logMAR (twice as big), fixed at the
      // baseline evaluation and reused in every later one.
      sizeAboveAcuityLogMar: 0.3,
      fallbackLogMar: 0.7,
      contrast: 1,
      // The wait before the letter varies so its arrival cannot be anticipated.
      foreperiodMs: [600, 1400],
      // Answers faster than this are anticipations; slower ones count as missed.
      minValidMs: 150,
      timeoutMs: 3000,
      minValidTrials: 8,
    },

    contrast: {
      // ASSUMPTION (evaluation.contrast.*): a large E that fades, on screen until answered.
      letterLogMar: 1.0,
      startContrast: 0.5,
      minContrast: 0.005,
      bigStepLog: 0.2,
      smallStepLog: 0.1,
      practiceContrast: [1, 1, 0.5, 0.5],
    },

    // The short demo run: same screens, far fewer letters, nothing saved.
    // The flashed crowded-letter test, beside the three tests above and never in place
    // of them. PUBLISHED unless marked: the method of the original's own letter test on
    // phones at 40 cm (Journal of Vision 2015, 15(8):23).
    crowded: {
      // A block of 5 x 5 Es; the answer is the direction of the middle one.
      gridLetters: 5,
      // Gap from the edge of one letter to the edge of the next, in letter widths. It
      // grows and shrinks with the letters.
      gaps: { wide: 1, tight: 0.4 },
      // The blocks in their published order. The first served as practice.
      blocks: [
        { ms: 238, gap: 'wide', warmUp: true },
        { ms: 116, gap: 'tight' },
        { ms: 116, gap: 'wide' },
        { ms: 68, gap: 'tight' },
        { ms: 68, gap: 'wide' },
        { ms: 34, gap: 'tight' },
        { ms: 34, gap: 'wide' },
      ],
      // A ring marks the middle until the user taps the screen; then this much plain
      // gray; then the flash.
      preBlankMs: 300,
      // How each flash is called up.
      //   'tap'   PUBLISHED: the ring waits until the user taps the screen.
      //   'auto'  the ring shows for autoRingMs after each answer, then the flash comes
      //           by itself. Frank found the tap before every flash cumbersome.
      // The user chooses on the test's first screen; this is the choice offered first.
      // ASSUMPTION (evaluation.crowded.autoRingMs): how long the ring shows in 'auto'.
      startDefault: 'auto',
      autoRingMs: 700,
      // One size larger after each mistake, one size smaller after this many right
      // answers in a row.
      rightInRowToShrink: 2,
      // A block ends after this many reversals; its result is the geometric mean of
      // the sizes at the later ones, the first few being ignored.
      reversalsToEnd: 8,
      reversalsIgnored: 2,
      // It also ends at the smallest size after this many right answers in a row, and
      // at the largest size on the first mistake.
      floorRightInRow: 6,
      // The largest size, in logMAR. Sizes are whole device pixels (a stroke of 1, 2,
      // 3 ... pixels), as in the study; the smallest is a stroke of one pixel.
      maxLogMar: 1.06,
      // Where a block starts. Worked out from the study: eight mistakes from the start
      // reach the largest size, which on its phones puts the start at logMAR 0.78.
      // The whole-pixel size nearest to it is used.
      startLogMar: 0.78,
      // ASSUMPTION (evaluation.crowded.contrast): black letters. The study says "black
      // on a gray background" and also gives the contrast as 29%; Frank chose black.
      contrast: 1,
      // ASSUMPTION (evaluation.crowded.maxTrials): a safety net, so that a block cannot
      // run on without end. Not in the study.
      maxTrials: 80,
      // ASSUMPTION (evaluation.crowded.buttonClearanceDeg): room between the largest
      // block of letters and the answer arrows around it.
      buttonClearanceDeg: 0.4,
      // A short run for trying the test out. Not saved.
      demo: { reversalsToEnd: 3, reversalsIgnored: 1, maxTrials: 14 },
    },

    demo: {
      practiceTrials: 2,
      reactionTrials: 6,
      adaptive: {
        bigStepUntilReversals: 1,
        stopAfterReversals: 3,
        thresholdFromLastReversals: 2,
        maxTrials: 14,
      },
    },
  },

  // The training session. PUBLISHED: about 210 trials in about 12 minutes; the stimuli
  // and timings in the sections above. Everything else here is an ASSUMPTION.
  training: {
    // ASSUMPTION (training.exercises): which exercises make up a session, their order,
    // how each is answered and how many trials each gets (210 in all). The four
    // conditions of the 2012 lab study are included: target alone, target with flankers,
    // target with backward mask, flankers with backward mask.
    //   kind         'letter' or 'gabor'
    //   adapts       what the staircase changes within the session: 'size' or 'contrast'
    //   response     'direction' (four arrows), 'yesno' or 'interval' (first or second)
    //   arrangement  gabor only: what is shown with the target: 'alone' or 'flanked'
    //   after        gabor only: what arrives after the target (the backward mask):
    //                null, 'flankers', 'cross', 'crowd' or 'crowd-pair'
    //   crowded      letter only: surrounded by four other letters
    // The three exercises with something after the target follow the original app.
    // They have new ids, so results from the earlier "cover" versions stay apart.
    exercises: [
      { id: 'e-size', kind: 'letter', adapts: 'size', response: 'direction', crowded: false, trials: 20 },
      { id: 'gabor-yesno', kind: 'gabor', adapts: 'contrast', response: 'yesno', arrangement: 'alone', after: null, trials: 25 },
      { id: 'gabor-interval', kind: 'gabor', adapts: 'contrast', response: 'interval', arrangement: 'alone', after: null, trials: 25 },
      { id: 'gabor-flanked', kind: 'gabor', adapts: 'contrast', response: 'interval', arrangement: 'flanked', after: null, trials: 25 },
      { id: 'e-contrast', kind: 'letter', adapts: 'contrast', response: 'direction', crowded: false, trials: 20 },
      { id: 'gabor-then-crowd', kind: 'gabor', adapts: 'contrast', response: 'yesno', arrangement: 'alone', after: 'crowd-pair', trials: 25 },
      { id: 'gabor-then-flankers', kind: 'gabor', adapts: 'contrast', response: 'interval', arrangement: 'alone', after: 'flankers', trials: 25 },
      { id: 'gabor-flanked-then-flankers', kind: 'gabor', adapts: 'contrast', response: 'interval', arrangement: 'flanked', after: 'flankers', trials: 25 },
      { id: 'e-crowded', kind: 'letter', adapts: 'size', response: 'direction', crowded: true, trials: 20 },
    ],
    // ORIGINAL: the kinds of patch exercise, set by what is shown with the target and
    // what arrives after it. Each can be answered Yes/No or First/Second, except
    // 'stronger', which needs two flashes.
    //   task 'stronger'  a patch shows in both flashes and is stronger in one; the
    //                    level is the difference the user can just tell
    //   after 'crowd-pair'  the crowd with the pair of late neighbors in the same picture
    // The three crowd kinds, as the original's program told them apart:
    //   then-crowd               target alone, then crowd and late pair
    //   flanked-then-crowd       target between neighbors, then crowd and late pair
    //   flanked-then-crowd-only  target between neighbors, then the crowd alone (the
    //                            eleventh kind, added in version 0.6.0)
    types: {
      alone: { arrangement: 'alone', after: null },
      stronger: { arrangement: 'alone', after: null, task: 'stronger', responses: ['interval'] },
      flanked: { arrangement: 'flanked', after: null },
      cross: { arrangement: 'cross', after: null },
      'then-flankers': { arrangement: 'alone', after: 'flankers' },
      'then-cross': { arrangement: 'alone', after: 'cross' },
      'flanked-then-flankers': { arrangement: 'flanked', after: 'flankers' },
      'cross-then-cross': { arrangement: 'cross', after: 'cross' },
      'then-crowd': { arrangement: 'alone', after: 'crowd-pair' },
      'flanked-then-crowd': { arrangement: 'flanked', after: 'crowd-pair' },
      'flanked-then-crowd-only': { arrangement: 'flanked', after: 'crowd' },
    },
    // How many trials one exercise gets when it is tried on its own.
    singleTrials: 25,
    // "Which flash was stronger".
    // ASSUMPTION (training.stronger.pedestalContrast): the strength of the patch shown
    // in both flashes. Not published.
    // ASSUMPTION (training.stronger.startIncrement): the difference the exercise starts at.
    stronger: {
      pedestalContrast: 0.2,
      startIncrement: 0.2,
    },

    // The short try-out: this many trials per exercise, nothing saved.
    tryOutTrials: 5,

    // ASSUMPTION (training.defaults): the settings that stay fixed within a session.
    // These are the easiest published values. Stage 4 will change them between sessions.
    defaults: {
      sfCpd: 2,
      oriDeg: 0,
      targetMs: 116,
      maskDelayMs: 150,
      flankerDistanceWavelengths: 4,
      crowdCount: 8,
      letterMs: 250,
    },
    // ASSUMPTION (training.letterDurationsMs): how long a letter is flashed. Not published.
    letterDurationsMs: [250, 116, 68, 34],

    // ORIGINAL: a ring, then a blank of a fixed length plus a random extra, then the
    // flash. ASSUMPTION (training.fixationMs): how long the ring shows.
    fixationMs: 400,
    // PUBLISHED: 300 ms of plain gray before the flash. Given for the original's own
    // letter test on phones (2015) and for the 2014 laboratory test.
    preStimulusBlankMs: 300,
    // The random extra added to that blank, drawn afresh for every trial.
    // PUBLISHED (2014 laboratory test, read through a summary): it averages about 500 ms.
    // ASSUMPTION (training.preStimulusWaitMs): its spread. Any length from the first
    // value to the second is equally likely.
    preStimulusWaitMs: [250, 750],
    // PUBLISHED (2014 laboratory test, read through a summary): 800 ms of plain gray
    // between the two flashes of a first-or-second trial. The 2012 study used 500 ms.
    intervalGapMs: 800,

    // ORIGINAL: in yes-or-no exercises the target is there on half the trials, and every
    // answer moves the staircase: a right "No" counts as a right answer, a wrong "Yes"
    // as a mistake.
    // ASSUMPTION (training.yesNoOrder): exactly half (the odd trial at random), in a
    // shuffled order with no more than this many alike in a row. The original drew each
    // trial at random.
    targetPresentShare: 0.5,
    yesNoMaxRun: 3,

    // Practice before an exercise that is new to the user. ORIGINAL in spirit only: the
    // original showed a tutorial the first time a task appeared.
    // ASSUMPTION (training.practice.*): a few easy trials that do not count. The first
    // ones are slow and strong, the rest run at the session's real speed. If fewer
    // than passCorrect are right, the card and the practice are shown once more.
    practice: {
      slowTrials: 2,
      fastTrials: 2,
      passCorrect: 3,
      maxRounds: 2,
      slow: { targetMs: 500, maskDelayMs: 750, letterMs: 1000 },
      slowContrast: 0.5,
      fastContrast: 0.3,
      letterLogMar: 0.8,
      letterContrast: 1,
    },

    // ASSUMPTION (training.contrast.*): the contrast staircase for Gabor exercises.
    // The floor is gabor.contrastFloor (PUBLISHED, 1%).
    contrast: {
      startContrast: 0.3,
      maxContrast: 1,
      bigStepLog: 0.2,
      smallStepLog: 0.1,
    },
    // ASSUMPTION (training.letters.*): the letter exercises.
    letters: {
      startLogMar: 0.8,
      maxLogMar: 1.0,
      bigStepLogMar: 0.1,
      smallStepLogMar: 0.05,
      contrast: 1,
      // The fading E: a large letter whose contrast adapts.
      fadingLogMar: 1.0,
      fadingStartContrast: 0.5,
      fadingMinContrast: 0.005,
    },
    // ASSUMPTION (training.carryOver.*): from the second session on, an exercise starts
    // this much easier than the level reached last time with the same settings.
    carryOver: {
      contrastEasierLog: 0.2,
      sizeEasierLogMar: 0.1,
    },

    // Marks shown during each flash of a Gabor exercise, so the moment is not missed:
    // four corners well outside the stimulus, and a click.
    marks: {
      marginDeg: 0.6,
      armDeg: 0.35,
      grayCode: 110,
    },
    // A level counts as "at the limit" when this many trials in a row sat there.
    limitRunTrials: 5,
  },

  // The program: which session comes next, and what it holds.
  // PUBLISHED (2016 paper, product FAQ): about 210 trials a session; at most one
  // session a calendar day, three a week advised; at least 25 sessions, ending when
  // results level off (25 to 65 in the study); stripe direction changes every 2
  // sessions; one setting changes at a time, from the last session's results; two short
  // sessions a month afterward.
  // ORIGINAL (the original app's program): up to 8 rounds a session; one way of
  // answering per session; five levels in this order; a pace setting of five steps
  // that changes only the pause before each trial, one step at a time; a pause after
  // 30 seconds without an answer; points for right answers, more at harder levels;
  // 1 to 3 stars a round from how far the level moved; a bonus of 10% for training
  // within 2 days of the last session; a score shown against a target score.
  // Everything else below is an ASSUMPTION: the original's numbers came from a server
  // that is gone.
  program: {
    trialsPerSession: 210,
    rounds: 8,
    minSessions: 25,
    maxSessions: 65,
    sessionsPerWeekAdvised: 3,

    // ASSUMPTION (program.responses): the way of answering alternates from session to
    // session, starting with First or Second.
    responses: ['interval', 'yesno'],
    // PUBLISHED: every 2 sessions. ASSUMPTION (program.orientationOrder): the order.
    orientationEverySessions: 2,
    orientationOrder: [0, 90, 45, 135],

    // ASSUMPTION (program.start): the settings of session 1, the easiest of each.
    start: { sfCpd: 2, oriDeg: 0, targetMs: 116, maskDelayMs: 150, flankerDistanceWavelengths: 4, crowdCount: 4 },

    // ASSUMPTION (program.levels): what each level holds. The names and their order
    // are the original's; the contents are not known.
    //   sessions  how many sessions the level lasts (null: until the program ends)
    //   rounds    the kinds of exercise of a session, in order (see training.types).
    //             In a Yes/No session 'stronger' is replaced by 'alone'.
    //   ladders   the settings this level makes harder, each with its steps in order
    levels: [
      {
        id: 'speed', name: 'Speed', sessions: 6,
        rounds: ['alone', 'flanked', 'alone', 'cross', 'alone', 'flanked', 'alone', 'cross'],
        ladders: [{ key: 'targetMs', steps: [116, 68, 34] }],
      },
      {
        id: 'sequential', name: 'Sequence', sessions: 6,
        rounds: ['alone', 'then-flankers', 'flanked', 'flanked-then-flankers', 'alone', 'then-cross', 'cross', 'cross-then-cross'],
        ladders: [{ key: 'maskDelayMs', steps: [150, 116, 83, 68] }],
      },
      {
        id: 'crowding', name: 'Crowding', sessions: 6,
        rounds: ['alone', 'then-crowd', 'flanked', 'flanked-then-crowd-only', 'alone', 'then-crowd', 'cross', 'flanked-then-crowd'],
        ladders: [
          { key: 'crowdCount', steps: [4, 6, 8, 11] },
          { key: 'flankerDistanceWavelengths', steps: [4, 3, 2] },
        ],
      },
      {
        id: 'contrast', name: 'Contrast', sessions: 6,
        rounds: ['alone', 'stronger', 'flanked', 'alone', 'stronger', 'cross', 'alone', 'flanked'],
        ladders: [{ key: 'sfCpd', steps: [2, 3, 4, 6, 8] }],
      },
      {
        id: 'consolidation', name: 'Consolidation', sessions: null,
        rounds: ['alone', 'flanked', 'then-flankers', 'flanked-then-crowd-only', 'cross', 'flanked-then-flankers', 'stronger', 'flanked-then-crowd'],
        ladders: [
          { key: 'sfCpd', steps: [2, 3, 4, 6, 8] },
          { key: 'targetMs', steps: [116, 68, 34] },
          { key: 'maskDelayMs', steps: [150, 116, 83, 68] },
          { key: 'crowdCount', steps: [4, 6, 8, 11] },
          { key: 'flankerDistanceWavelengths', steps: [4, 3, 2] },
        ],
      },
    ],

    // PUBLISHED: a setting advances after a contrast criterion is met.
    // ASSUMPTION (program.advanceAtContrast, program.easeAtContrast): the criterion.
    // A session's level is the geometric mean of the contrast levels of its rounds.
    // The step is judged on the sessions done at the present settings, at most the
    // last two, so that both ways of answering count (the stripe direction may differ).
    // At or below the first, one setting of the level moves one step harder; at or
    // above the second, one moves a step back. Never in a session whose stripe
    // direction changes: that is the one change.
    advanceAtContrast: 0.04,
    easeAtContrast: 0.15,

    // ORIGINAL: five steps, changing only the pause before each trial.
    // ASSUMPTION (program.pace.steps): how long the ring shows at each step.
    pace: {
      steps: [
        { id: 'slower', label: 'Slower', fixationMs: 1000 },
        { id: 'slow', label: 'Slow', fixationMs: 700 },
        { id: 'medium', label: 'Medium', fixationMs: 400 },
        { id: 'fast', label: 'Fast', fixationMs: 250 },
        { id: 'faster', label: 'Faster', fixationMs: 150 },
      ],
      start: 'medium',
    },
    // ORIGINAL: a session pauses by itself after 30 seconds without an answer.
    idlePauseMs: 30000,

    score: {
      // ASSUMPTION (program.score.basePoints, pointsPerStep): a right answer earns the
      // base, plus this much for every tenth of a log unit the patch is below 100%.
      // So 30% earns 20, 3% earns 40 and 1% earns 50.
      basePoints: 10,
      pointsPerStep: 2,
      // ASSUMPTION (program.score.stars): the level must move this many log units
      // harder during a round for 2 and for 3 stars.
      starsTwoLog: 0.1,
      starsThreeLog: 0.3,
      // ORIGINAL.
      bonusShare: 0.1,
      bonusWithinDays: 2,
      // ASSUMPTION (program.score.targetPerSession): the target score is this times
      // minSessions. A session at typical levels (patches seen at 3 to 5% contrast,
      // about four answers in five right) earns about this much, so the target is
      // reached near session 25 by a typical viewer and later by a weaker one.
      targetPerSession: 6000,
    },

    // ASSUMPTION (program.kindCarryOverEasierLog): in the program the settings change
    // from session to session, so a round seldom meets the very same settings twice. It
    // then starts this much easier (in log contrast, on top of training.carryOver) than
    // the level last reached in the same kind of round, instead of from the top.
    kindCarryOverEasierLog: 0.1,

    // ASSUMPTION (program.plateau): results have leveled off when, over this many
    // sessions, no setting moved harder and the session level of the later half is
    // less than minGainLog better than that of the earlier half.
    plateau: { sessions: 6, minGainLog: 0.05 },

    // ASSUMPTION (program.evaluationEverySessions): an evaluation is suggested after
    // this many sessions since the last one. The FAQ says "roughly every 2 to 3
    // weeks", which is about this many sessions at three a week.
    evaluationEverySessions: 6,

    // PUBLISHED: about two short sessions a month after the program.
    // ASSUMPTION (program.maintenance.*): half a session, no sooner than two weeks
    // after the last one, with the first four rounds of the last level.
    maintenance: { minDaysBetween: 14, rounds: 4, trials: 104 },
  },

  // The questions asked once, before the first session.
  // ORIGINAL: what the user wants to work on (four choices, any number), their glasses
  // (five choices), their year of birth, and whether a condition affects their sight.
  // The age chose where the first evaluation started.
  setup: {
    // ASSUMPTION (setup.goals): the four aims, in this project's own words. They are
    // kept with the user's records and change nothing in the program.
    goals: [
      { id: 'small-print', label: 'Read small print' },
      { id: 'speed', label: 'Read and spot things faster' },
      { id: 'keep-track', label: 'Keep track of my near vision over the years' },
      { id: 'comfort', label: 'Read with less strain' },
    ],
    // ASSUMPTION (setup.youngestAge, setup.oldestAge): the years of birth on offer.
    youngestAge: 12,
    oldestAge: 100,
    // ASSUMPTION (setup.firstSizeByAge): where the size test of the very first
    // evaluation starts. Below the first age it starts at the first size, and so on;
    // from the last age up, and when no year was given, it starts at
    // evaluation.acuity.startLogMar. The test finds the same result from any start;
    // a nearer start only saves a few letters.
    firstSizeByAge: [
      { underAge: 40, startLogMar: 0.5 },
      { underAge: 50, startLogMar: 0.7 },
    ],
  },

  // The figures of the Progress screen. ORIGINAL: five measures, each with its first and
  // latest value and the change in percent (processing speed from the training sessions;
  // comfortable reading size and smallest font size in points; a contrast sensitivity
  // index whose top is 100; reaction time), a reading bar from 0 to 120 in five bands,
  // and an age figure. The original's server worked them out; its formulas are lost.
  measures: {
    // PUBLISHED (the M notation of print sizes): 1 M is print with an x-height of
    // 1.454 mm, about the size of 8-point newsprint, and is the smallest print read at
    // 1 m by an eye of logMAR 0. So the smallest print read at a distance is
    //   points = pointsPerM x distance in meters x 10^logMAR.
    // At the smallest letter of the original's own test (logMAR -0.18 at 40 cm) this
    // gives 2.1 points, the very figure the original gave as the smallest a screen can
    // show. So this is very likely the conversion the original used.
    pointsPerM: 8,
    // ASSUMPTION (measures.comfortReserve): comfortable print is this many times the
    // smallest readable print. Reading research uses a reserve of about 2 to 1 for
    // fluent reading (Whittaker and Lovie-Kitchin, 1993).
    comfortReserve: 2,
    // ASSUMPTION (measures.contrastIndexTopLog): the index is 100 at this log contrast
    // sensitivity (2.0: a letter told at 1% contrast), 0 at none, and in proportion
    // between. Never above 100.
    contrastIndexTopLog: 2,
    // ASSUMPTION (measures.speed.*): processing speed is 1 / (the session's contrast
    // level x its flash length): how little of a flash was enough. The mean of the
    // first `sessions` sessions is called 100 and the mean of the latest `sessions` is
    // set against it. ORIGINAL: shown from the third session.
    speed: { sessions: 3 },
    // ORIGINAL: a bar from 0 to 120 in five bands with these upper limits.
    // ASSUMPTION (measures.reading.atLogMarZero, perLogMar): the score is
    //   atLogMarZero - perLogMar x logMAR of the smallest readable size,
    // kept within 0 and max. So logMAR 0.3 (8-point newsprint just readable with a
    // little in hand) scores 62, and logMAR 0.64 and worse falls in the lowest band.
    // ASSUMPTION (measures.reading.bands[].label): what each band means, in print
    // sizes, in this project's own words.
    reading: {
      max: 120,
      atLogMarZero: 100,
      perLogMar: 125,
      bands: [
        { upTo: 20, label: 'Large print only' },
        { upTo: 60, label: 'Newsprint at the limit' },
        { upTo: 82, label: 'Newsprint readable, not yet comfortable' },
        { upTo: 105, label: 'Newsprint comfortable' },
        { upTo: 120, label: 'Fine print comfortable' },
      ],
    },
    // PUBLISHED (Journal of Vision 2015, 15(8):23, by the research group behind the
    // original): in its letter test at 40 cm, about 0.02 logMAR, one chart letter, is
    // lost with each year of age from 30 on.
    // ASSUMPTION (measures.visionAge.anchorLogMar): the age figure needs a starting
    // point as well, which the paper's text does not give. logMAR 0.0, the standard
    // "normal" size, is taken for age 30. The figure is an estimate from an average
    // over many people, on a test that is not the paper's, and is labeled so.
    // ASSUMPTION (measures.visionAge.maxAge): the figure stops here.
    visionAge: { perYearLogMar: 0.02, anchorAge: 30, anchorLogMar: 0, maxAge: 80 },
    // ASSUMPTION (measures.weeksShown): how many weeks the sessions-per-week chart holds.
    // ASSUMPTION (measures.weekStartsOn): 0 = weeks run Sunday to Saturday.
    weeksShown: 12,
    weekStartsOn: 0,
  },

  // Reminders: a calendar file the user adds to their own calendar. Nothing is sent.
  reminders: {
    // ASSUMPTION (reminders.*): the days and time offered first, and the length of
    // the calendar entry.
    defaultDays: ['MO', 'WE', 'FR'],
    defaultTime: '19:00',
    durationMinutes: 15,
  },
};
