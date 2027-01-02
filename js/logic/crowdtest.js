// The flashed crowded-letter test: a block of 5 x 5 tumbling Es, flashed briefly; the
// answer is the direction of the middle one. Pure logic, no DOM access.
//
// Method as published for the original's own software on phones (Journal of Vision
// 2015, 15(8):23). All settings are in cfg.evaluation.crowded.
//
// Sizes move in whole device pixels, as in the study: a letter is 5 strokes wide and
// the stroke is 1, 2, 3 ... pixels.

import { strokePxToLogMar } from './units.js';

// The sizes on offer on this screen, smallest first: [{ strokePx, logMar }].
// The largest is the whole-pixel size nearest to the published upper limit.
export function letterSizes(cfg, ppd) {
  const c = cfg.evaluation.crowded;
  const sizes = [];
  for (let n = 1; n <= 200; n++) {
    const logMar = strokePxToLogMar(n, ppd);
    sizes.push({ strokePx: n, logMar });
    if (logMar >= c.maxLogMar) break;
  }
  // Keep whichever of the last two is nearer to the limit.
  if (sizes.length > 1) {
    const over = sizes[sizes.length - 1].logMar - c.maxLogMar;
    const under = c.maxLogMar - sizes[sizes.length - 2].logMar;
    if (under < over) sizes.pop();
  }
  return sizes;
}

// Where a block starts: the size nearest to the published starting size.
export function startIndex(cfg, sizes) {
  const want = cfg.evaluation.crowded.startLogMar;
  let best = 0;
  sizes.forEach((s, i) => {
    if (Math.abs(s.logMar - want) < Math.abs(sizes[best].logMar - want)) best = i;
  });
  return best;
}

// The blocks in the published order, with their gap in letter widths.
export function blockList(cfg) {
  const c = cfg.evaluation.crowded;
  return c.blocks.map((b) => ({ ...b, gapLetters: c.gaps[b.gap], warmUp: Boolean(b.warmUp) }));
}

// The state of one block.
//   index       place in `sizes` of the letter shown next
//   rightInRow  right answers since the last change of size or mistake
//   reversals   the size (as a place in `sizes`) at each turn
export function createBlock(cfg, sizes, { demo = false } = {}) {
  const c = cfg.evaluation.crowded;
  const rules = demo ? { ...c, ...c.demo } : c;
  return {
    sizes,
    index: startIndex(cfg, sizes),
    rightToShrink: c.rightInRowToShrink,
    reversalsToEnd: rules.reversalsToEnd,
    reversalsIgnored: rules.reversalsIgnored,
    floorRightInRow: c.floorRightInRow,
    maxTrials: rules.maxTrials,
    rightInRow: 0,
    rightAtFloor: 0,
    lastMove: 0,
    reversals: [],
    trials: [],
    done: false,
    stopReason: null,
  };
}

export function currentSize(block) {
  return block.sizes[block.index];
}

// Record one answer and move the size.
//   a mistake: one size larger, at once
//   two right answers in a row: one size smaller
// A change from growing to shrinking, or back, is a reversal. The block ends after the
// set number of reversals; or at the smallest size after a run of right answers; or at
// the largest size on a mistake; or, as a safety net, after a maximum number of letters.
export function recordAnswer(block, correct) {
  if (block.done) throw new Error('this block has ended');
  const at = block.index;
  const last = block.sizes.length - 1;
  block.trials.push({ index: at, correct });

  const move = (direction) => {
    if (block.lastMove !== 0 && direction !== block.lastMove) block.reversals.push(at);
    block.lastMove = direction;
    block.index = at + direction;
  };

  if (correct) {
    block.rightInRow += 1;
    block.rightAtFloor = at === 0 ? block.rightAtFloor + 1 : 0;
    if (at === 0 && block.rightAtFloor >= block.floorRightInRow) {
      block.done = true;
      block.stopReason = 'floor';
    } else if (block.rightInRow >= block.rightToShrink) {
      block.rightInRow = 0;
      if (at > 0) move(-1);
    }
  } else {
    block.rightInRow = 0;
    block.rightAtFloor = 0;
    if (at === last) {
      block.done = true;
      block.stopReason = 'ceiling';
    } else {
      move(1);
    }
  }

  if (!block.done && block.reversals.length >= block.reversalsToEnd) {
    block.done = true;
    block.stopReason = 'reversals';
  }
  if (!block.done && block.trials.length >= block.maxTrials) {
    block.done = true;
    block.stopReason = 'max-trials';
  }
  return block;
}

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

// The result of a finished block.
//   logMar   the geometric mean of the letter sizes at the counted reversals (the first
//            few are ignored), given as logMAR; the smallest size when the block ended
//            there; null when even the largest letter was missed
export function blockResult(block) {
  const correct = block.trials.filter((t) => t.correct).length;
  const base = {
    trials: block.trials.length,
    correct,
    reversals: block.reversals.length,
    stopReason: block.stopReason,
    atFloor: block.stopReason === 'floor',
    atCeiling: block.stopReason === 'ceiling',
    lowConfidence: false,
    logMar: null,
  };
  if (block.stopReason === 'ceiling') return base;
  if (block.stopReason === 'floor') return { ...base, logMar: block.sizes[0].logMar };
  const counted = block.reversals.slice(block.reversalsIgnored);
  if (block.stopReason === 'reversals' && counted.length > 0) {
    // The mean of log sizes is the log of their geometric mean.
    return { ...base, logMar: mean(counted.map((i) => block.sizes[i].logMar)) };
  }
  // Ended by the safety net: a rough figure from whatever turns there were.
  const any = counted.length ? counted : block.reversals;
  const logMar = any.length ? mean(any.map((i) => block.sizes[i].logMar)) : block.sizes[block.index].logMar;
  return { ...base, logMar, lowConfidence: true };
}

// The directions of the 25 letters, row by row. The middle one is the target; the rest
// are picked at random.
export function gridDirections(cfg, target, rand = Math.random) {
  const n = cfg.evaluation.crowded.gridLetters;
  const choices = cfg.optotype.directions;
  const total = n * n;
  const middle = (total - 1) / 2;
  return Array.from({ length: total }, (_, k) => (k === middle ? target : choices[Math.floor(rand() * choices.length)]));
}

// The size of the whole block of letters, in device pixels, for a stroke and a gap.
// The gap is measured from the edge of one letter to the edge of the next.
export function gridExtentPx(cfg, strokePx, gapLetters) {
  const n = cfg.evaluation.crowded.gridLetters;
  const letter = cfg.optotype.gridUnits * strokePx;
  return n * letter + (n - 1) * gapLetters * letter;
}

// Half the width of the largest block of letters the test can show, in device pixels.
export function largestHalfExtentPx(cfg, sizes) {
  const c = cfg.evaluation.crowded;
  const widest = Math.max(...Object.values(c.gaps));
  return gridExtentPx(cfg, sizes[sizes.length - 1].strokePx, widest) / 2;
}

// How far the answer arrows must stand from the middle to clear the largest block, in
// degrees; never nearer than their usual place.
export function arrowsEdgeDeg(cfg, sizes, ppd) {
  const c = cfg.evaluation.crowded;
  return Math.max(cfg.trial.answersAround.arrowsEdgeDeg, largestHalfExtentPx(cfg, sizes) / ppd + c.buttonClearanceDeg);
}

// For each flash length: the result with wide gaps, with tight gaps, and how much
// larger the letters had to be with tight gaps (tight minus wide, in logMAR).
export function crowdingTable(blocks) {
  const lengths = [...new Set(blocks.map((b) => b.ms))].sort((a, b) => b - a);
  return lengths.map((ms) => {
    const pick = (gap) => {
      const b = blocks.find((x) => x.ms === ms && x.gap === gap);
      return b ? b.result : null;
    };
    const wide = pick('wide');
    const tight = pick('tight');
    const both = wide && tight && wide.logMar !== null && tight.logMar !== null;
    return { ms, warmUp: blocks.some((b) => b.ms === ms && b.warmUp), wide, tight, difference: both ? tight.logMar - wide.logMar : null };
  });
}

// The first saved test, which later ones are compared with.
export function firstTest(tests) {
  if (!tests.length) return null;
  return [...tests].sort((a, b) => a.startedAt.localeCompare(b.startedAt))[0];
}
