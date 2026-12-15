// audio.js — cheerful WebAudio chimes, synthesized live; no sound files, no network.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, at, dur, type = 'sine', gain = 0.12) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(0.0001, ac.currentTime + at);
  amp.gain.exponentialRampToValueAtTime(gain, ac.currentTime + at + 0.02);
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + at + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(ac.currentTime + at);
  osc.stop(ac.currentTime + at + dur + 0.05);
}

/** A find blooms: a rising major arpeggio that climbs with the combo. */
export function playBloom(combo = 0) {
  const base = 523 * Math.pow(2, Math.min(combo, 8) / 12);
  tone(base, 0, 0.22, 'triangle');
  tone(base * 1.25, 0.07, 0.22, 'triangle');
  tone(base * 1.5, 0.14, 0.34, 'sine');
}
export function playWrong() { tone(196, 0, 0.18, 'square', 0.05); tone(147, 0.09, 0.22, 'square', 0.05); }
export function playHint() { tone(880, 0, 0.16, 'sine', 0.08); tone(1318, 0.1, 0.24, 'sine', 0.08); }
export function playWin() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.11, 0.4, 'triangle')); }
export function playLose() { [392, 330, 262].forEach((f, i) => tone(f, i * 0.16, 0.35, 'sine', 0.09)); }
export function playClick() { tone(740, 0, 0.07, 'triangle', 0.05); }
