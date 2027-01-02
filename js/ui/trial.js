// Full-screen stage for trials: a timeline of pictures, an answer, feedback.
//
// Every picture is built before its trial. Timing is counted in whole frames from
// requestAnimationFrame timestamps. Answers come from on-screen buttons (or the
// keyboard) and are timed from the event's own timestamp, which is on the same clock
// as the frame timestamps.
//
// Three sets of answer buttons:
//   'arrows'     four arrows (tumbling E)
//   'yesno'      Yes / No
//   'intervals'  First / Second

import { CONFIG } from '../config.js';
import { h } from './dom.js';
import { BG_CSS, dpr } from './render.js';
import { placeAround } from '../logic/buttons.js';
import { fixationPicture } from './flash.js';
import { sounds } from './audio.js';
import { msToFrames } from '../logic/timing.js';

export class TrialAborted extends Error {
  constructor() {
    super('stopped by the user');
    this.name = 'TrialAborted';
  }
}

const DIRECTION_LABELS = { up: 'Up', down: 'Down', left: 'Left', right: 'Right' };
const CHOICES = {
  yesno: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }],
  intervals: [{ value: 'first', label: 'First' }, { value: 'second', label: 'Second' }],
};
const KEYS = {
  arrows: { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' },
  yesno: { y: 'yes', Y: 'yes', n: 'no', N: 'no', ArrowLeft: 'yes', ArrowRight: 'no' },
  intervals: { 1: 'first', 2: 'second', ArrowLeft: 'first', ArrowRight: 'second' },
};
const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

// side: where the answer buttons sit: 'around' the stimulus, at the screen 'edges'
// (up top center, down bottom center, left and right in the bottom corners), or
// together at the bottom 'left', 'center' or 'right'.
// around: optional changes to CONFIG.trial.answersAround for this stage, for a test
// whose picture is larger than usual.
// pausable: show a Pause button beside Stop (training sessions).
export function createTrialStage({ side = 'around', periodMs, ppd, around = null, pausable = false }) {
  const hz = 1000 / periodMs;
  const canvas = document.createElement('canvas');
  const progress = h('span', { class: 'trial-progress' });
  const stopBtn = h('button', { type: 'button', class: 'trial-stop', 'aria-label': 'Stop' }, 'Stop');
  const pauseBtn = h('button', { type: 'button', class: 'trial-stop trial-pause', 'aria-label': 'Pause' }, 'Pause');
  pauseBtn.hidden = true;
  const card = h('div', { class: 'trial-card' });
  card.hidden = true;
  const dpad = h('div', { class: `dpad dpad-side-${side}` },
    ['up', 'left', 'right', 'down'].map((dir) => h('button', {
      type: 'button',
      class: `dpad-btn dpad-${dir}`,
      'data-value': dir,
      'aria-label': DIRECTION_LABELS[dir],
    }, h('span', { class: 'arrow' }))));
  const choice = h('div', { class: `choice choice-side-${side}` });
  choice.hidden = true;
  const overlay = h('div', { class: 'trial-overlay' },
    canvas, h('div', { class: 'trial-top' }, stopBtn, pauseBtn, progress), card, dpad, choice);
  overlay.style.background = BG_CSS;
  document.body.append(overlay);
  document.body.classList.add('no-scroll');

  const ctx = canvas.getContext('2d', { alpha: false });
  let w = 0;
  let hgt = 0;
  let shown = { picture: null, mark: null, deco: null };
  let mode = 'arrows';
  let cardUp = false;
  let aborted = false;
  let active = null;      // the trial in progress
  let rejectCard = null;  // set while an instruction card is waiting
  let wakeLock = null;
  let closed = false;
  let sideUsed = side;

  // Put the buttons where asked. 'around' needs room on every side of the stimulus;
  // on a screen too small for it the buttons go to the bottom center instead.
  function placeButtons(rect) {
    sideUsed = side;
    if (side === 'around') {
      const place = placeAround({ ...CONFIG.trial.answersAround, ...(around || {}) }, {
        widthPx: rect.width, heightPx: rect.height, cssPixelsPerDegree: ppd / dpr(),
      });
      if (!place.fits) sideUsed = 'center';
      overlay.style.setProperty('--arrow-edge', `${place.arrowEdgePx}px`);
      overlay.style.setProperty('--choice-edge', `${place.choiceEdgePx}px`);
    }
    dpad.className = `dpad dpad-side-${sideUsed}`;
    choice.className = `choice choice-side-${sideUsed}`;
  }

  const fixation = fixationPicture(ppd);

  function layout() {
    const ratio = dpr();
    const rect = overlay.getBoundingClientRect();
    placeButtons(rect);
    w = Math.round(rect.width * ratio);
    hgt = Math.round(rect.height * ratio);
    canvas.width = w;
    canvas.height = hgt;
    canvas.style.width = `${w / ratio}px`;
    canvas.style.height = `${hgt / ratio}px`;
    ctx.imageSmoothingEnabled = false;
    draw(shown.picture, shown.mark, shown.deco);
  }

  // deco: null, or { boxHalfPx, label } for the corner marks around a flash.
  function draw(picture, mark = null, deco = null) {
    shown = { picture, mark, deco };
    ctx.fillStyle = BG_CSS;
    ctx.fillRect(0, 0, w, hgt);
    if (picture) {
      // Whole-pixel position, no scaling: the picture's pixels land on screen pixels.
      ctx.drawImage(picture, Math.round((w - picture.width) / 2), Math.round((hgt - picture.height) / 2));
    }
    if (deco) drawCorners(deco);
    if (mark) drawMark(mark);
  }

  // Four corners well outside the stimulus, and the flash number above them.
  function drawCorners({ boxHalfPx, label }) {
    const m = CONFIG.training.marks;
    const arm = Math.round(m.armDeg * ppd);
    const thick = Math.max(2, Math.round(ppd * 0.04));
    const cx = Math.round(w / 2);
    const cy = Math.round(hgt / 2);
    const half = Math.round(Math.min(boxHalfPx, w / 2 - thick - 2, hgt / 2 - thick - 2));
    ctx.fillStyle = `rgb(${m.grayCode}, ${m.grayCode}, ${m.grayCode})`;
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const x = cx + sx * half;
        const y = cy + sy * half;
        ctx.fillRect(sx < 0 ? x : x - arm, sy < 0 ? y : y - thick, arm, thick);
        ctx.fillRect(sx < 0 ? x : x - thick, sy < 0 ? y : y - arm, thick, arm);
      }
    }
    if (label) {
      const size = Math.round(ppd * 0.6);
      ctx.font = `600 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(label, cx, Math.max(size + 2, cy - half - Math.round(ppd * 0.15)));
    }
  }

  // A check mark for right, an X for wrong, drawn where the stimulus was.
  function drawMark(kind) {
    const size = CONFIG.trial.feedbackMarkDeg * ppd;
    const cx = w / 2;
    const cy = hgt / 2;
    ctx.save();
    ctx.strokeStyle = 'rgb(20, 20, 20)';
    ctx.lineWidth = Math.max(2, size * 0.14);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (kind === 'right') {
      ctx.moveTo(cx - size * 0.5, cy);
      ctx.lineTo(cx - size * 0.15, cy + size * 0.38);
      ctx.lineTo(cx + size * 0.55, cy - size * 0.42);
    } else {
      ctx.moveTo(cx - size * 0.4, cy - size * 0.4);
      ctx.lineTo(cx + size * 0.4, cy + size * 0.4);
      ctx.moveTo(cx + size * 0.4, cy - size * 0.4);
      ctx.lineTo(cx - size * 0.4, cy + size * 0.4);
    }
    ctx.stroke();
    ctx.restore();
  }

  function showButtons() {
    pauseBtn.hidden = cardUp || !pausable;
    dpad.hidden = cardUp || mode !== 'arrows';
    choice.hidden = cardUp || mode === 'arrows';
  }

  function setButtons(next) {
    if (next === mode) return;
    mode = next;
    if (mode !== 'arrows') {
      choice.replaceChildren(...CHOICES[mode].map((c) => h('button', {
        type: 'button', class: 'choice-btn', 'data-value': c.value,
      }, c.label)));
    }
    showButtons();
  }

  function respond(value, timeStamp) {
    if (!active || !active.accepting || active.response) return;
    const now = performance.now();
    const onClock = timeStamp > 0 && timeStamp <= now + 5 && now - timeStamp < 1000;
    active.response = { value, t: onClock ? timeStamp : now };
    if (value === active.spec.answer) sounds.correct();
    else sounds.wrong();
  }

  // --- input -------------------------------------------------------------------------
  const onPress = (e) => {
    const btn = e.target.closest('[data-value]');
    if (!btn) return;
    e.preventDefault();
    respond(btn.dataset.value, e.timeStamp);
    btn.classList.add('pressed');
    setTimeout(() => btn.classList.remove('pressed'), 120);
  };
  dpad.addEventListener('pointerdown', onPress);
  choice.addEventListener('pointerdown', onPress);
  // A tap anywhere (but on Stop) starts a trial that is waiting for one.
  const onTap = (e) => {
    if (!active || !active.waitingForTap || e.target.closest('.trial-stop')) return;
    active.tapped = true;
  };
  overlay.addEventListener('pointerdown', onTap);
  const onKey = (e) => {
    if (active && active.waitingForTap && (e.key === ' ' || e.key === 'Enter')) {
      e.preventDefault();
      if (!e.repeat) active.tapped = true;
      return;
    }
    const value = KEYS[mode][e.key];
    if (!value) return;
    e.preventDefault();
    if (!e.repeat) respond(value, e.timeStamp);
  };
  window.addEventListener('keydown', onKey);
  overlay.addEventListener('touchmove', (e) => {
    if (!e.target.closest('.trial-card')) e.preventDefault();
  }, { passive: false });
  overlay.addEventListener('contextmenu', (e) => e.preventDefault());
  stopBtn.addEventListener('click', () => abort());
  // Pause ends the trial in hand without an answer; the caller shows it again.
  pauseBtn.addEventListener('click', () => {
    if (active && !active.response) active.pause = 'button';
  });
  const onResize = () => layout();
  window.addEventListener('resize', onResize);

  // --- keep the screen awake -----------------------------------------------------------
  async function acquireWake() {
    try {
      if ('wakeLock' in navigator && !closed) wakeLock = await navigator.wakeLock.request('screen');
    } catch {
      // Not available or refused (for example in Low Power Mode). Carry on without it.
    }
  }
  const onVisibility = () => {
    if (document.visibilityState === 'visible') acquireWake();
    // Leaving the app spoils a trial, except one still waiting for the tap that starts it.
    else if (active && !active.waitingForTap) active.interrupted = true;
  };
  document.addEventListener('visibilitychange', onVisibility);
  acquireWake();

  layout();

  // --- public ----------------------------------------------------------------------------
  function setProgress(text) {
    progress.textContent = text;
  }

  // Show an instruction card and wait for its button.
  //   pictures: optional example canvases, each { canvas, caption }
  function showCard({ title, lines = [], button = 'Begin', pictures = [] }) {
    if (aborted) return Promise.reject(new TrialAborted());
    draw(null);
    cardUp = true;
    showButtons();
    card.hidden = false;
    return new Promise((resolve, reject) => {
      rejectCard = reject;
      const go = h('button', { type: 'button', class: 'btn primary big' }, button);
      go.addEventListener('click', () => {
        rejectCard = null;
        card.hidden = true;
        card.replaceChildren();
        cardUp = false;
        showButtons();
        resolve();
      });
      const examples = pictures.length ? h('div', { class: 'card-examples' },
        pictures.map((p) => h('figure', { class: 'card-example' }, p.canvas, p.caption ? h('figcaption', null, p.caption) : null))) : null;
      card.replaceChildren(h('h2', null, title), ...lines.map((l) => h('p', null, l)), examples || '', go);
      card.scrollTop = 0;
    });
  }

  // Run one trial.
  //
  // General form:
  //   spec.phases      [{ name, picture, frames, marks, label, click, accepts, rtOrigin, critical, waitForTap }]
  //                    picture: a ready-made canvas, 'fixation', or null for blank
  //                    frames:  whole frames, or null to hold until the answer
  //                    waitForTap: hold this phase until the user taps the screen
  //   spec.answer      the right answer ('up', 'yes', 'first', ...)
  //   spec.buttons     'arrows', 'yesno' or 'intervals'
  //   spec.boxHalfPx   half the side of the corner-mark square
  //   spec.timeoutMs   give up waiting this long after the rtOrigin phase began; null = wait
  //   spec.idleMs      with no answer this long after the rtOrigin phase began, end the
  //                    trial as paused (resolves with paused: 'idle')
  //   spec.debug       anything; shown to test scripts on localhost only
  //
  // Short form for a single letter (used by the evaluation):
  //   spec.picture, spec.direction, spec.fixationFrames, spec.durationFrames, spec.timeoutMs
  //
  // Resolves to { answer, response, correct, rtMs, timedOut, interrupted, paused, phases, ... }.
  // paused is null, 'button' or 'idle'; a paused trial has no answer and is to be shown again.
  function runTrial(input) {
    if (aborted) return Promise.reject(new TrialAborted());
    const spec = input.phases ? input : {
      phases: [
        { name: 'fixation', picture: 'fixation', frames: input.fixationFrames ?? msToFrames(CONFIG.trial.fixationMs, hz) },
        { name: 'stimulus', picture: input.picture, frames: input.durationFrames ?? null, accepts: true, rtOrigin: true },
      ],
      answer: input.direction,
      buttons: 'arrows',
      timeoutMs: input.timeoutMs,
    };
    const phases = spec.phases;
    const feedbackFrames = msToFrames(CONFIG.trial.feedbackMs, hz);
    const gapFrames = msToFrames(CONFIG.trial.gapAfterMs, hz);
    setButtons(spec.buttons || 'arrows');

    return new Promise((resolve, reject) => {
      const trial = {
        spec, stage: 'sequence', index: 0, response: null, accepting: false, interrupted: false,
        phaseStart: null, onset: null, last: null, timedOut: false, actual: [], longFrames: 0,
        waitingForTap: false, tapped: false, pause: null,
      };
      active = trial;

      function enter(k, t) {
        const ph = phases[k];
        trial.index = k;
        trial.phaseStart = t;
        const picture = ph.picture === 'fixation' ? fixation : ph.picture;
        draw(picture, null, ph.marks ? { boxHalfPx: spec.boxHalfPx, label: ph.label } : null);
        if (ph.click) sounds.click();
        trial.waitingForTap = Boolean(ph.waitForTap);
        trial.tapped = false;
        if (LOCAL) {
          if (ph.waitForTap) overlay.dataset.waiting = 'tap';
          else delete overlay.dataset.waiting;
        }
        if (ph.rtOrigin) trial.onset = t;
        if (ph.accepts) {
          trial.accepting = true;
          if (LOCAL) {
            overlay.dataset.answer = spec.answer;
            overlay.dataset.debug = JSON.stringify(spec.debug ?? null);
          }
        }
      }

      function finish() {
        active = null;
        if (LOCAL) {
          delete overlay.dataset.answer;
          delete overlay.dataset.debug;
          delete overlay.dataset.waiting;
        }
        const r = trial.response;
        const timing = phases.map((ph, k) => ({
          name: ph.name, requested: ph.frames, actual: trial.actual[k] ?? null, critical: Boolean(ph.critical),
        }));
        // Only the flashes themselves are judged; if none is marked, every timed phase is.
        const judged = timing.some((p) => p.critical) ? timing.filter((p) => p.critical) : timing;
        resolve({
          answer: spec.answer,
          direction: spec.answer,
          response: r ? r.value : null,
          correct: Boolean(r && r.value === spec.answer),
          rtMs: r && r.t !== null && trial.onset !== null ? r.t - trial.onset : null,
          timedOut: trial.timedOut,
          interrupted: trial.interrupted,
          paused: trial.pause,
          phases: timing,
          timingOk: judged.every((p) => p.requested === null || p.actual === p.requested),
          fixationFramesRequested: phases[0].frames,
          fixationFramesActual: trial.actual[0] ?? null,
          longFrames: trial.longFrames,
        });
      }

      // The first picture goes up now; its time is counted from the first frame callback.
      enter(0, null);

      function tick(t) {
        if (aborted) {
          active = null;
          reject(new TrialAborted());
          return;
        }
        if (trial.last !== null) {
          const gap = t - trial.last;
          if (gap > periodMs * 1.5) trial.longFrames += 1;
          // A long stall means the app was in the background: the trial cannot be trusted.
          // Not so while a trial waits for the tap that starts it: nothing has been shown yet.
          const idle = trial.stage === 'sequence' && phases[trial.index].waitForTap;
          if (gap > 250 && !idle && (trial.stage === 'sequence' || trial.stage === 'waiting')) trial.interrupted = true;
        }
        trial.last = t;
        if (trial.phaseStart === null) {
          trial.phaseStart = t;
          if (phases[0].rtOrigin) trial.onset = t;
        }
        const frames = Math.round((t - trial.phaseStart) / periodMs);

        if (trial.stage === 'sequence') {
          const ph = phases[trial.index];
          if (ph.waitForTap ? trial.tapped : (ph.frames !== null && frames >= ph.frames)) {
            trial.actual[trial.index] = frames;
            if (trial.index + 1 < phases.length) {
              enter(trial.index + 1, t);
            } else {
              draw(null);
              trial.stage = 'waiting';
              trial.phaseStart = t;
            }
          }
        }

        if (trial.stage === 'sequence' || trial.stage === 'waiting') {
          if (!trial.response && trial.accepting && spec.timeoutMs && trial.onset !== null && t - trial.onset > spec.timeoutMs) {
            trial.response = { value: null, t: null };
            trial.timedOut = true;
            sounds.wrong();
          }
          if (!trial.response && trial.accepting && spec.idleMs && trial.onset !== null && t - trial.onset > spec.idleMs) {
            trial.pause = 'idle';
          }
          if (trial.pause && !trial.response) {
            draw(null);
            finish();
            return;
          }
          // Feedback waits for the timeline to finish, unless the last picture is held.
          const held = trial.stage === 'sequence' && phases[trial.index].frames === null && !phases[trial.index].waitForTap;
          if (trial.response && (trial.stage === 'waiting' || held)) {
            if (held) trial.actual[trial.index] = frames;
            draw(null, trial.response.value === spec.answer ? 'right' : 'wrong');
            trial.stage = 'feedback';
            trial.phaseStart = t;
          }
        } else if (trial.stage === 'feedback') {
          if (frames >= feedbackFrames) {
            draw(null);
            trial.stage = 'gap';
            trial.phaseStart = t;
          }
        } else if (frames >= gapFrames) {
          finish();
          return;
        }
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }

  function abort() {
    aborted = true;
    if (rejectCard) {
      const reject = rejectCard;
      rejectCard = null;
      reject(new TrialAborted());
    }
  }

  function close() {
    if (closed) return;
    closed = true;
    aborted = true;
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onVisibility);
    if (wakeLock) {
      try { wakeLock.release(); } catch { /* already released */ }
      wakeLock = null;
    }
    overlay.remove();
    document.body.classList.remove('no-scroll');
  }

  return {
    runTrial, showCard, setProgress, abort, close,
    // Where the buttons actually are, after any fallback for a small screen.
    answerLayout: () => sideUsed,
    get width() { return w; },
    get height() { return hgt; },
  };
}
