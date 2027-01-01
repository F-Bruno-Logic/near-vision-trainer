// The adaptive rule: an N-down, 1-up staircase. No DOM access.
//
// The thing being adapted (letter size in logMAR, or log contrast) lives on a grid:
// value = index * unit. A LOWER index is HARDER. After `downAfterCorrect` right answers
// in a row the staircase moves harder; after every wrong answer it moves easier.
// A "reversal" is a change of direction. Steps are large until the first few reversals
// and small after. The result is the mean of the later reversals.
//
// With quickDescent on, the staircase first moves harder after every single right
// answer, until the first mistake. That reaches the interesting range in few trials.

const DEFAULTS = {
  unit: 0.05,
  startIndex: 0,
  minIndex: -Infinity,
  maxIndex: Infinity,
  bigSteps: 2,
  smallSteps: 1,
  downAfterCorrect: 3,
  quickDescent: true,
  bigStepUntilReversals: 2,
  stopAfterReversals: 8,
  thresholdFromLastReversals: 6,
  maxTrials: 60,
  floorStopBlockedMoves: 2,
  ceilingStopBlockedMoves: 3,
};

function toValue(index, unit) {
  return Number((index * unit).toFixed(6));
}

export function createStaircase(options) {
  const o = { ...DEFAULTS, ...options };
  const clampIndex = (i) => Math.min(o.maxIndex, Math.max(o.minIndex, i));
  return {
    options: o,
    index: clampIndex(o.startIndex),
    phase: o.quickDescent ? 'descent' : 'main',
    streak: 0,
    lastMove: null,
    reversals: [],
    trials: [],
    blockedDown: 0,
    blockedUp: 0,
    done: false,
    stopReason: null,
  };
}

export function currentValue(s) {
  return toValue(s.index, s.options.unit);
}

// Record one answer and move the staircase. Returns the same (mutated) state.
export function recordResponse(s, correct) {
  if (s.done) throw new Error('staircase is finished');
  const o = s.options;
  s.trials.push({ index: s.index, value: currentValue(s), correct: Boolean(correct) });

  let move = null; // 'down' = harder, 'up' = easier
  if (correct) {
    if (s.phase === 'descent') {
      move = 'down';
    } else {
      s.streak += 1;
      if (s.streak >= o.downAfterCorrect) {
        move = 'down';
        s.streak = 0;
      }
    }
  } else {
    s.phase = 'main';
    s.streak = 0;
    move = 'up';
  }

  if (move) {
    if (s.lastMove && move !== s.lastMove) {
      s.reversals.push({ index: s.index, value: currentValue(s), trial: s.trials.length });
    }
    const step = s.reversals.length < o.bigStepUntilReversals ? o.bigSteps : o.smallSteps;
    const target = s.index + (move === 'down' ? -step : step);
    const next = Math.min(o.maxIndex, Math.max(o.minIndex, target));
    const blocked = next === s.index;
    if (move === 'down') {
      // Reaching the floor during the quick descent just ends the quick descent.
      if (s.phase === 'descent') {
        if (next === o.minIndex) s.phase = 'main';
      } else if (blocked) {
        s.blockedDown += 1;
      }
      s.blockedUp = 0;
    } else {
      s.blockedUp = blocked ? s.blockedUp + 1 : 0;
      s.blockedDown = 0;
    }
    s.index = next;
    s.lastMove = move;
  }

  if (s.reversals.length >= o.stopAfterReversals) finish(s, 'reversals');
  else if (s.blockedDown >= o.floorStopBlockedMoves) finish(s, 'floor');
  else if (s.blockedUp >= o.ceilingStopBlockedMoves) finish(s, 'ceiling');
  else if (s.trials.length >= o.maxTrials) finish(s, 'max-trials');
  return s;
}

function finish(s, reason) {
  s.done = true;
  s.stopReason = reason;
}

// The outcome of a finished (or abandoned) staircase.
//   value          threshold estimate, or null if there is none
//   atFloor        the hardest level was still answered correctly: true value is at or beyond it
//   atCeiling      the easiest level could not be answered
//   lowConfidence  fewer reversals than intended went into the estimate
export function staircaseResult(s) {
  const o = s.options;
  const base = {
    value: null,
    atFloor: false,
    atCeiling: false,
    lowConfidence: false,
    stopReason: s.stopReason,
    trials: s.trials.length,
    reversals: s.reversals.map((r) => r.value),
    reversalsUsed: 0,
  };
  if (s.stopReason === 'floor') {
    return { ...base, value: toValue(o.minIndex, o.unit), atFloor: true };
  }
  if (s.stopReason === 'ceiling') {
    return { ...base, atCeiling: true };
  }
  const wanted = o.thresholdFromLastReversals;
  const used = (s.reversals.length >= o.stopAfterReversals
    ? s.reversals
    : s.reversals.slice(o.bigStepUntilReversals)).slice(-wanted);
  if (used.length < 2) {
    return { ...base, value: s.trials.length ? currentValue(s) : null, lowConfidence: true };
  }
  const mean = used.reduce((t, r) => t + r.value, 0) / used.length;
  return {
    ...base,
    value: Number(mean.toFixed(4)),
    lowConfidence: used.length < wanted,
    reversalsUsed: used.length,
  };
}

// The percentage of right answers an N-down, 1-up staircase settles at.
export function convergencePoint(downAfterCorrect) {
  return 0.5 ** (1 / downAfterCorrect);
}
