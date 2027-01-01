// Feedback sounds (Web Audio). Browsers only allow sound after a tap, so unlockAudio()
// must be called from a button press before the first trial.

import { CONFIG } from '../config.js';

let ctx = null;

// iPad and iPhone treat a web page's sounds like ringtones: Silent Mode (the bell in
// Control Centre) mutes them even with the volume up. Asking for the "playback" kind of
// sound, where the browser offers the choice, makes them play like music or video does.
function preferPlayback() {
  try {
    if (navigator.audioSession && navigator.audioSession.type !== 'playback') {
      navigator.audioSession.type = 'playback';
    }
  } catch {
    // Not offered by this browser. Nothing to do.
  }
}

// Start (or restart) the sound engine. It can be "suspended" before the first tap and,
// on an iPad, "interrupted" after the app has been in the background.
function wake() {
  if (!ctx || ctx.state === 'running') return;
  try {
    const p = ctx.resume();
    if (p && p.catch) p.catch(() => {});
  } catch {
    // Still blocked; the next tap tries again.
  }
}

export function unlockAudio() {
  try {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    preferPlayback();
    if (!ctx) ctx = new AudioCtor();
    wake();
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

// 'none' (no sound engine), 'running', 'suspended', 'interrupted' or 'closed'.
export function audioState() {
  return ctx ? ctx.state : 'none';
}

export function audioReady() {
  return audioState() === 'running';
}

function tone(hz, ms, volume = CONFIG.feedback.volume) {
  if (!ctx) return;
  try {
    wake();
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
  // A short tick that marks the moment of a flash.
  click() { tone(CONFIG.feedback.clickHz, CONFIG.feedback.clickMs, CONFIG.feedback.volume * CONFIG.feedback.clickVolumeShare); },
  finished() {
    tone(660, 120);
    setTimeout(() => tone(880, 180), 140);
  },
};
