// Thistledown Acres — soft synthesized sound, no audio files.
//
// Each verb gets a tiny WebAudio figure: a pluck for planting, a descending
// pour for watering, a bright arpeggio for harvesting and selling, a low
// thud for refusals, and a dawn chime when a new day begins. The context is
// created on the first user gesture (browsers require it), every note is
// scheduled from oscillators, and M mutes the garden. Nothing here loads
// or fetches; the whole score is arithmetic.

let ctx = null;
let muted = false;

/** Create the audio context lazily, on the first gesture that needs it. */
export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

/** Toggle the garden's sound; returns the new muted state. */
export function toggleMute() {
  muted = !muted;
  return muted;
}

/** Whether sound is currently muted. */
export function isMuted() {
  return muted;
}

/** One soft note: oscillator through a gain envelope, optionally bent. */
function note(freq, { type = 'sine', at = 0, dur = 0.18, gain = 0.12, bendTo = null } = {}) {
  if (muted || !ensureAudio()) return;
  const t0 = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (bendTo) osc.frequency.exponentialRampToValueAtTime(bendTo, t0 + dur);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** The sound of each verb, keyed by name for the action layer. */
export function playSound(name) {
  if (muted) return;
  switch (name) {
    case 'plant': note(330, { type: 'triangle', dur: 0.12 }); note(494, { at: 0.05, dur: 0.14 }); break;
    case 'water': note(880, { bendTo: 440, dur: 0.35, gain: 0.07 }); note(660, { at: 0.08, bendTo: 330, dur: 0.3, gain: 0.05 }); break;
    case 'harvest': [523, 659, 784].forEach((f, i) => note(f, { at: i * 0.06, type: 'triangle', dur: 0.16 })); break;
    case 'sell': [784, 988, 1175, 1568].forEach((f, i) => note(f, { at: i * 0.05, dur: 0.14, gain: 0.09 })); break;
    case 'buy': note(659, { dur: 0.1 }); note(988, { at: 0.05, dur: 0.12 }); break;
    case 'spray': note(1200, { type: 'sawtooth', bendTo: 500, dur: 0.2, gain: 0.04 }); break;
    case 'feed': note(262, { type: 'triangle', dur: 0.14 }); note(392, { at: 0.06, dur: 0.16 }); break;
    case 'deny': note(196, { type: 'square', dur: 0.14, gain: 0.05 }); break;
    case 'dawn': [392, 523, 659].forEach((f, i) => note(f, { at: i * 0.09, dur: 0.3, gain: 0.08 })); break;
    case 'order': [587, 740, 880].forEach((f, i) => note(f, { at: i * 0.07, type: 'triangle', dur: 0.2 })); break;
    case 'season': [440, 554, 659, 880].forEach((f, i) => note(f, { at: i * 0.1, dur: 0.35, gain: 0.08 })); break;
    default: break;
  }
}
