// Frame timing: refresh-rate estimation and whole-frame schedules. No DOM access.

export function msToFrames(ms, hz) {
  return Math.max(1, Math.round((ms * hz) / 1000));
}

// Whether a delay can be shown with a target of this length.
//   from 'target-start': the delay runs from the start of the target, so it cannot be
//                        shorter than the target
//   from 'target-end':   the delay is the blank after the target; any delay will do
export function maskDelayAllowed(targetMs, delayMs, from) {
  if (from === 'target-end') return delayMs >= 0;
  if (from === 'target-start') return delayMs >= targetMs;
  throw new RangeError(`unknown mask delay origin: ${from}`);
}

// Blank frames between the end of the target and the start of what follows it.
// Zero means the mask follows at once. A delay that cannot be shown is an error: it is
// never quietly turned into some other delay.
export function maskGapFrames(targetMs, delayMs, hz, from = 'target-start') {
  if (!maskDelayAllowed(targetMs, delayMs, from)) {
    throw new RangeError(`a mask delay of ${delayMs} ms from the target's start is shorter than the ${targetMs} ms target`);
  }
  if (from === 'target-end') return Math.round((delayMs * hz) / 1000);
  return msToFrames(delayMs, hz) - msToFrames(targetMs, hz);
}

export function framesToMs(frames, hz) {
  return (frames * 1000) / hz;
}

// Estimate the refresh rate from a run of requestAnimationFrame timestamps (ms).
// Works when timestamps are rounded to whole milliseconds (as Safari does): the
// period is the mean of the ordinary gaps, not the median, so rounding averages out.
export function estimateRefresh(timestamps) {
  if (!timestamps || timestamps.length < 6) return null;
  const deltas = [];
  for (let i = 1; i < timestamps.length; i++) deltas.push(timestamps[i] - timestamps[i - 1]);
  const sorted = [...deltas].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const ordinary = deltas.filter((d) => d > median * 0.7 && d < median * 1.3);
  if (ordinary.length === 0) return null;
  const periodMs = ordinary.reduce((s, d) => s + d, 0) / ordinary.length;
  const variance = ordinary.reduce((s, d) => s + (d - periodMs) ** 2, 0) / ordinary.length;
  return {
    hz: 1000 / periodMs,
    periodMs,
    jitterMs: Math.sqrt(variance),
    longFrames: deltas.filter((d) => d > median * 1.5).length,
    samples: deltas.length,
  };
}

const COMMON_RATES = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 240];

// The nearest standard refresh rate, or null if none is within the tolerance.
export function snapRefresh(hz, tolerance = 0.03) {
  let best = null;
  for (const r of COMMON_RATES) {
    const err = Math.abs(hz - r) / r;
    if (err <= tolerance && (best === null || err < Math.abs(hz - best) / best)) best = r;
  }
  return best;
}

// phases: [{ name, frames }] -> the same with start and end frame numbers (end exclusive).
export function buildSchedule(phases) {
  let at = 0;
  return phases.map((p) => {
    const start = at;
    at += p.frames;
    return { ...p, start, end: at };
  });
}

export function totalFrames(schedule) {
  return schedule.length ? schedule[schedule.length - 1].end : 0;
}

// Index of the phase that should be on screen during `frame`; schedule.length once finished.
export function phaseIndexAtFrame(schedule, frame) {
  for (let i = 0; i < schedule.length; i++) {
    if (frame < schedule[i].end) return i;
  }
  return schedule.length;
}

// Which frame we are in, from the time since the first frame. Rounding makes this
// robust to timestamp jitter of up to half a frame.
export function frameNumberAt(timeMs, startMs, periodMs) {
  return Math.max(0, Math.round((timeMs - startMs) / periodMs));
}

// marks: [{ index, t }], the timestamp at which each phase was first drawn, ending with
// a mark whose index is schedule.length. Returns requested and actual frames per phase.
// "Actual" is inferred from the time between frame callbacks; a browser cannot report
// when light left the screen.
export function analyseRun(schedule, marks, periodMs) {
  const timeOf = new Map(marks.map((m) => [m.index, m.t]));
  return schedule.map((p, i) => {
    const t0 = timeOf.get(i);
    let t1;
    for (let j = i + 1; j <= schedule.length && t1 === undefined; j++) t1 = timeOf.get(j);
    const shown = t0 !== undefined && t1 !== undefined;
    const actualMs = shown ? t1 - t0 : 0;
    const actualFrames = shown ? Math.round(actualMs / periodMs) : 0;
    return {
      name: p.name,
      requestedFrames: p.frames,
      requestedMs: p.frames * periodMs,
      actualFrames,
      actualMs,
      ok: actualFrames === p.frames,
    };
  });
}

// Count gaps between callbacks that are clearly longer than one frame.
export function countLongFrames(timestamps, periodMs, factor = 1.5) {
  let n = 0;
  for (let i = 1; i < timestamps.length; i++) {
    if (timestamps[i] - timestamps[i - 1] > periodMs * factor) n++;
  }
  return n;
}
