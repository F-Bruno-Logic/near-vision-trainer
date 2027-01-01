// Every tunable value lives here. No DOM access.
//
// Status labels used in the comments:
//   PUBLISHED   stated in the 2012 or 2016 paper, or the product FAQ (see BUILD_BRIEF.md)
//   ASSUMPTION  a stand-in for something never published; the config key is given so it
//               can be found from STATUS.md and tuned later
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
    // ASSUMPTION (display.backgroundCode): exact linear mid-grey falls between two 8-bit
    // levels (187.5). Level 188 (50.3% linear) is used so the background is perfectly flat
    // and needs no dither noise. All contrast is computed relative to this level.
    backgroundCode: 188,
    // ASSUMPTION (display.dither): spatial white-noise dither, one fixed pattern per
    // stimulus, choosing between the two nearest grey levels so the mean is correct in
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
    // ASSUMPTION (gabor.sigmaWavelengths): envelope sigma equals one wavelength.
    sigmaWavelengths: 1,
    // ASSUMPTION (gabor.phaseDeg): cosine phase, bright bar at the centre.
    phaseDeg: 0,
    // ASSUMPTION (gabor.cutoffSigmas): the patch is drawn out to 4 sigma. At 3 sigma a
    // 60% patch still has 0.7% contrast at its edge, which leaves a faint outline.
    cutoffSigmas: 4,
    // PUBLISHED: contrast floor of 1%.
    contrastFloor: 0.01,
    // BENCH: contrasts offered on the test bench.
    benchContrasts: [1, 0.6, 0.3, 0.1, 0.05, 0.03, 0.02, 0.015, 0.01],
  },

  flankers: {
    // PUBLISHED: two flankers, collinear with the target, 60% contrast.
    count: 2,
    contrast: 0.6,
    // 2012 lab values; the app's own distances were never published.
    distancesWavelengths: [2, 3, 4],
  },

  crowding: {
    // PUBLISHED: 4 to 11 flankers of the same orientation as the target.
    minFlankers: 4,
    maxFlankers: 11,
    // ASSUMPTION (crowding.contrast): same contrast as the lateral-masking flankers.
    contrast: 0.6,
    // ASSUMPTION (crowding.spacingWavelengths): centre-to-centre grid spacing. At 3
    // wavelengths the patches merge into one large grating, so 4 is used.
    spacingWavelengths: 4,
    // ASSUMPTION (crowding.arrangement): positions fill a grid aligned with the target
    // orientation: the four nearest neighbours first, then the four diagonals, then the
    // next ring out along the two axes. A draft for Frank to judge.
    arrangement: 'grid',
  },

  mask: {
    // ASSUMPTION (mask.content): a Gabor at the target position with the target's
    // frequency and orientation, plus the flankers when the condition has flankers.
    // ASSUMPTION (mask.contrast): "high contrast" taken as 60%, matching the flankers.
    contrast: 0.6,
  },

  timing: {
    // PUBLISHED: target and mask durations, and the gap before the mask, in milliseconds.
    // They are converted to whole frames at the measured refresh rate.
    targetMs: [34, 68, 116],
    gapMs: [68, 83, 116, 150],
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
    // ASSUMPTION (optotype.polarity): dark letter on the mid-grey background.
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
    // BENCH: fixation cross shown before a test flash.
    fixationMs: 500,
    fixationArmDeg: 0.15,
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

  // One trial: fixation cross, letter, answer, feedback.
  trial: {
    // ASSUMPTION (trial.*): timings of the parts around the stimulus.
    fixationMs: 500,
    fixationArmDeg: 0.15,
    feedbackMs: 300,
    gapAfterMs: 250,
    feedbackMarkDeg: 0.5,
    // Answer buttons placed around the stimulus, which stays in the middle of the
    // screen. The original app had the same idea (up at the top, down at the bottom,
    // left and right at the two sides), taken from its screen layout file.
    // ASSUMPTION (trial.answersAround.*): the distances. Each is from the middle of
    // the screen to the near edge of a button, and is chosen to clear the largest
    // stimulus: a crowded letter reaches about 2.1 degrees, a crowd of patches with
    // its corner marks and flash number about 5.4 degrees.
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
    //   arrangement  gabor only: 'alone', 'flanked' or 'crowded'
    //   mask         gabor only: followed by a backward mask
    //   crowded      letter only: surrounded by four other letters
    exercises: [
      { id: 'e-size', kind: 'letter', adapts: 'size', response: 'direction', crowded: false, trials: 20 },
      { id: 'gabor-yesno', kind: 'gabor', adapts: 'contrast', response: 'yesno', arrangement: 'alone', mask: false, trials: 25 },
      { id: 'gabor-interval', kind: 'gabor', adapts: 'contrast', response: 'interval', arrangement: 'alone', mask: false, trials: 25 },
      { id: 'gabor-flanked', kind: 'gabor', adapts: 'contrast', response: 'interval', arrangement: 'flanked', mask: false, trials: 25 },
      { id: 'e-contrast', kind: 'letter', adapts: 'contrast', response: 'direction', crowded: false, trials: 20 },
      { id: 'gabor-crowded', kind: 'gabor', adapts: 'contrast', response: 'yesno', arrangement: 'crowded', mask: false, trials: 25 },
      { id: 'gabor-masked', kind: 'gabor', adapts: 'contrast', response: 'interval', arrangement: 'alone', mask: true, trials: 25 },
      { id: 'gabor-flanked-masked', kind: 'gabor', adapts: 'contrast', response: 'interval', arrangement: 'flanked', mask: true, trials: 25 },
      { id: 'e-crowded', kind: 'letter', adapts: 'size', response: 'direction', crowded: true, trials: 20 },
    ],
    // The short try-out: this many trials per exercise, nothing saved.
    tryOutTrials: 5,

    // ASSUMPTION (training.defaults): the settings that stay fixed within a session.
    // These are the easiest published values. Stage 4 will change them between sessions.
    defaults: {
      sfCpd: 2,
      oriDeg: 0,
      targetMs: 116,
      gapMs: 150,
      flankerDistanceWavelengths: 4,
      crowdCount: 8,
      letterMs: 250,
    },
    // ASSUMPTION (training.letterDurationsMs): how long a letter is flashed. Not published.
    letterDurationsMs: [250, 116, 68, 34],

    // ASSUMPTION (training.fixationMs, preStimulusBlankMs): the cross, then a short blank
    // so the cross does not hide a faint target that follows it in the same place.
    fixationMs: 400,
    preStimulusBlankMs: 150,
    // ASSUMPTION (training.intervalGapMs): blank time between the two flashes of a
    // first-or-second trial.
    intervalGapMs: 600,

    // ASSUMPTION (training.catchRate): in yes-or-no exercises, the share of trials with
    // no target.
    catchRate: 0.2,
    // ASSUMPTION (training.falseAlarmCountsAsMistake): saying Yes to nothing moves the
    // staircase easier, like any mistake, so always answering Yes does not pay.
    falseAlarmCountsAsMistake: true,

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
      greyCode: 110,
    },
    // A level counts as "at the limit" when this many trials in a row sat there.
    limitRunTrials: 5,
  },
};
