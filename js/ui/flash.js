// Full-screen stage for briefly flashed stimuli.
//
// Every picture is built before the run starts. During the run the only work per frame
// is to decide which phase is due and, when the phase changes, to copy one ready-made
// picture to the screen. Timing is counted in whole frames from requestAnimationFrame
// timestamps; no timers are involved.

import { BG_CSS, dpr } from './render.js';
import { frameNumberAt, phaseIndexAtFrame } from '../logic/timing.js';

export function createFlashStage() {
  const overlay = document.createElement('div');
  overlay.className = 'flash-overlay';
  overlay.style.background = BG_CSS;
  const canvas = document.createElement('canvas');
  overlay.append(canvas);
  document.body.append(overlay);
  document.body.classList.add('no-scroll');

  const stop = (e) => e.preventDefault();
  overlay.addEventListener('touchmove', stop, { passive: false });
  overlay.addEventListener('touchstart', stop, { passive: false });
  overlay.addEventListener('contextmenu', stop);

  const ratio = dpr();
  const rect = overlay.getBoundingClientRect();
  const w = Math.round(rect.width * ratio);
  const hgt = Math.round(rect.height * ratio);
  canvas.width = w;
  canvas.height = hgt;
  canvas.style.width = `${w / ratio}px`;
  canvas.style.height = `${hgt / ratio}px`;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = false;

  function draw(picture) {
    ctx.fillStyle = BG_CSS;
    ctx.fillRect(0, 0, w, hgt);
    if (picture) {
      // Whole-pixel position, no scaling: the picture's pixels land on screen pixels.
      ctx.drawImage(picture, Math.round((w - picture.width) / 2), Math.round((hgt - picture.height) / 2));
    }
  }
  draw(null);

  // schedule: from buildSchedule(); pictures[i] is the canvas for phase i (or null for blank).
  // Resolves with the timestamp at which each phase was first drawn, and every frame timestamp.
  function run(schedule, pictures, periodMs) {
    return new Promise((resolve) => {
      let startMs = null;
      let current = -1;
      const marks = [];
      const stamps = [];
      function tick(t) {
        stamps.push(t);
        if (startMs === null) startMs = t;
        let index = phaseIndexAtFrame(schedule, frameNumberAt(t, startMs, periodMs));
        if (index > current + 1) index = current + 1; // never skip a phase outright
        if (index !== current) {
          current = index;
          draw(index < schedule.length ? pictures[index] : null);
          marks.push({ index, t });
        }
        if (current >= schedule.length) resolve({ marks, stamps });
        else requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }

  function close() {
    overlay.remove();
    document.body.classList.remove('no-scroll');
  }

  return { run, close, width: w, height: hgt };
}

// A small dark cross to look at before the flash.
export function fixationPicture(armPx) {
  const arm = Math.max(3, Math.round(armPx));
  const thick = Math.max(2, Math.round(arm / 4));
  const size = 2 * arm + thick;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = BG_CSS;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = 'rgb(0, 0, 0)';
  ctx.fillRect(arm, 0, thick, size);
  ctx.fillRect(0, arm, size, thick);
  return c;
}
