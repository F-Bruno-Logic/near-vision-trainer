// Feedback sounds (Web Audio). Browsers only allow sound after a tap, so unlockAudio()
// must be called from a button press before the first trial.

import { CONFIG } from '../config.js';

let ctx = null;

export function unlockAudio() {
  try {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    if (!ctx) ctx = new AudioCtor();
    if (ctx.state === 'suspended') ctx.resume();
    // A silent blip inside the tap handler is what actually unlocks sound on iPad.
    const source = ctx.createBufferSource();
    source.buffer = ctx.createBuffer(1, 1, 22050);
    source.connect(ctx.destination);
    source.start(0);
    return true;
  } catch {
    return false;
  }
}

export function audioReady() {
  return Boolean(ctx && ctx.state === 'running');
}

function tone(hz, ms, volume = CONFIG.feedback.volume) {
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') ctx.resume();
    const start = ctx.currentTime;
    const end = start + ms / 1000;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = hz;
    // Short fades in and out avoid clicks.
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.008);
    gain.gain.setValueAtTime(volume, Math.max(start + 0.008, end - 0.03));
    gain.gain.linearRampToValueAtTime(0, end);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(end + 0.02);
  } catch {
    // Sound is a nicety; never let it break a trial.
  }
}

export const sounds = {
  correct() { tone(CONFIG.feedback.correctHz, CONFIG.feedback.correctMs); },
  wrong() { tone(CONFIG.feedback.wrongHz, CONFIG.feedback.wrongMs); },
  finished() {
    tone(660, 120);
    setTimeout(() => tone(880, 180), 140);
  },
};
