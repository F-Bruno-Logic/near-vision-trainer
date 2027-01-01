// Full-screen stage for one-letter trials: fixation cross, letter, answer, feedback.
//
// Every picture is built before its trial. Timing is counted in whole frames from
// requestAnimationFrame timestamps. Answers come from four arrow buttons (or the
// keyboard's arrow keys) and are timed from the event's own timestamp, which is on the
// same clock as the frame timestamps.

import { CONFIG } from '../config.js';
import { h } from './dom.js';
import { BG_CSS, dpr } from './render.js';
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
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

// side: where the answer buttons sit ('left', 'centre' or 'right').
export function createTrialStage({ side = 'centre', periodMs, ppd }) {
  const hz = 1000 / periodMs;
  const canvas = document.createElement('canvas');
  const progress = h('span', { class: 'trial-progress' });
  const stopBtn = h('button', { type: 'button', class: 'trial-stop', 'aria-label': 'Stop' }, 'Stop');
  const card = h('div', { class: 'trial-card' });
  card.hidden = true;
  const dpad = h('div', { class: `dpad dpad-side-${side}` },
    ['up', 'left', 'right', 'down'].map((dir) => h('button', {
      type: 'button',
      class: `dpad-btn dpad-${dir}`,
      'data-dir': dir,
      'aria-label': DIRECTION_LABELS[dir],
    }, h('span', { class: 'arrow' }))));
  const overlay = h('div', { class: 'trial-overlay' }, canvas, h('div', { class: 'trial-top' }, stopBtn, progress), card, dpad);
  overlay.style.background = BG_CSS;
  document.body.append(overlay);
  document.body.classList.add('no-scroll');

  const ctx = canvas.getContext('2d', { alpha: false });
  let w = 0;
  let hgt = 0;
  let shown = { picture: null, mark: null };
  let aborted = false;
  let active = null;      // the trial in progress
  let rejectCard = null;  // set while an instruction card is waiting
  let wakeLock = null;
  let closed = false;

  const fixation = fixationPicture(CONFIG.trial.fixationArmDeg * ppd);

  function layout() {
    const ratio = dpr();
    const rect = overlay.getBoundingClientRect();
    w = Math.round(rect.width * ratio);
    hgt = Math.round(rect.height * ratio);
    canvas.width = w;
    canvas.height = hgt;
    canvas.style.width = `${w / ratio}px`;
    canvas.style.height = `${hgt / ratio}px`;
    ctx.imageSmoothingEnabled = false;
    draw(shown.picture, shown.mark);
  }

  function draw(picture, mark = null) {
    shown = { picture, mark };
    ctx.fillStyle = BG_CSS;
    ctx.fillRect(0, 0, w, hgt);
    if (picture) {
      // Whole-pixel position, no scaling: the picture's pixels land on screen pixels.
      ctx.drawImage(picture, Math.round((w - picture.width) / 2), Math.round((hgt - picture.height) / 2));
    }
    if (mark) drawMark(mark);
  }

  // A tick for right, a cross for wrong, drawn where the letter was.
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

  function respond(dir, timeStamp) {
    if (!active || active.phase !== 'stimulus' || active.response) return;
    const now = performance.now();
    const onClock = timeStamp > 0 && timeStamp <= now + 5 && now - timeStamp < 1000;
    active.response = { dir, t: onClock ? timeStamp : now };
    if (dir === active.spec.direction) sounds.correct();
    else sounds.wrong();
  }

  // --- input -------------------------------------------------------------------------
  dpad.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest('[data-dir]');
    if (!btn) return;
    e.preventDefault();
    respond(btn.dataset.dir, e.timeStamp);
    btn.classList.add('pressed');
    setTimeout(() => btn.classList.remove('pressed'), 120);
  });
  const onKey = (e) => {
    const dir = KEYS[e.key];
    if (!dir) return;
    e.preventDefault();
    if (!e.repeat) respond(dir, e.timeStamp);
  };
  window.addEventListener('keydown', onKey);
  overlay.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  overlay.addEventListener('contextmenu', (e) => e.preventDefault());
  stopBtn.addEventListener('click', () => abort());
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
    else if (active) active.interrupted = true;
  };
  document.addEventListener('visibilitychange', onVisibility);
  acquireWake();

  layout();

  // --- public ----------------------------------------------------------------------------
  function setProgress(text) {
    progress.textContent = text;
  }

  // Show an instruction card and wait for its button.
  function showCard({ title, lines = [], button = 'Begin' }) {
    if (aborted) return Promise.reject(new TrialAborted());
    draw(null);
    dpad.hidden = true;
    card.hidden = false;
    return new Promise((resolve, reject) => {
      rejectCard = reject;
      const go = h('button', { type: 'button', class: 'btn primary big' }, button);
      go.addEventListener('click', () => {
        rejectCard = null;
        card.hidden = true;
        card.replaceChildren();
        dpad.hidden = false;
        resolve();
      });
      card.replaceChildren(h('h2', null, title), ...lines.map((l) => h('p', null, l)), go);
    });
  }

  // Run one trial.
  //   spec.picture          ready-made canvas of the letter
  //   spec.direction        the right answer
  //   spec.fixationFrames   how long the cross shows first (default from config)
  //   spec.durationFrames   how long the letter stays; null = until answered
  //   spec.timeoutMs        give up waiting after this long; null = wait
  // Resolves to { direction, response, correct, rtMs, timedOut, interrupted, ... }.
  function runTrial(spec) {
    if (aborted) return Promise.reject(new TrialAborted());
    const fixationFrames = spec.fixationFrames ?? msToFrames(CONFIG.trial.fixationMs, hz);
    const feedbackFrames = msToFrames(CONFIG.trial.feedbackMs, hz);
    const gapFrames = msToFrames(CONFIG.trial.gapAfterMs, hz);
    return new Promise((resolve, reject) => {
      const trial = {
        spec, phase: 'fixation', response: null, interrupted: false,
        phaseStart: null, onset: null, last: null, cleared: false, timedOut: false,
        fixationActual: null, longFrames: 0,
      };
      active = trial;
      draw(fixation);

      function finish() {
        active = null;
        if (LOCAL) delete overlay.dataset.answer;
        const r = trial.response;
        resolve({
          direction: spec.direction,
          response: r ? r.dir : null,
          correct: Boolean(r && r.dir === spec.direction),
          rtMs: r && r.t !== null ? r.t - trial.onset : null,
          timedOut: trial.timedOut,
          interrupted: trial.interrupted,
          fixationFramesRequested: fixationFrames,
          fixationFramesActual: trial.fixationActual,
          longFrames: trial.longFrames,
        });
      }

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
          if (gap > 250 && trial.phase !== 'feedback' && trial.phase !== 'gap') trial.interrupted = true;
        }
        trial.last = t;
        if (trial.phaseStart === null) trial.phaseStart = t;
        const frames = Math.round((t - trial.phaseStart) / periodMs);

        if (trial.phase === 'fixation') {
          if (frames >= fixationFrames) {
            draw(spec.picture);
            trial.fixationActual = frames;
            trial.phase = 'stimulus';
            trial.phaseStart = t;
            trial.onset = t;
            if (LOCAL) overlay.dataset.answer = spec.direction;
          }
        } else if (trial.phase === 'stimulus') {
          if (!trial.response && spec.timeoutMs && t - trial.onset > spec.timeoutMs) {
            trial.response = { dir: null, t: null };
            trial.timedOut = true;
            sounds.wrong();
          }
          if (trial.response) {
            draw(null, trial.response.dir === spec.direction ? 'right' : 'wrong');
            trial.phase = 'feedback';
            trial.phaseStart = t;
          } else if (spec.durationFrames && !trial.cleared && frames >= spec.durationFrames) {
            draw(null);
            trial.cleared = true;
          }
        } else if (trial.phase === 'feedback') {
          if (frames >= feedbackFrames) {
            draw(null);
            trial.phase = 'gap';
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

  return { runTrial, showCard, setProgress, abort, close };
}
