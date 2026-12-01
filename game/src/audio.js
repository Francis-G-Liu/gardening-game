// Synthesised sound for Sunpatch Hollow: soft WebAudio effects for planting,
// watering, harvesting and selling, plus a gentle pentatonic music loop.
// Everything is generated in code — the game ships no audio files.

const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

export class GardenAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicTimer = 0;
    this.step = 0;
  }

  /** Create the context on the first user gesture, as browsers require. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  tone(freq, dur, { type = 'sine', vol = 0.2, slide = 0, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, { vol = 0.15, freq = 1200, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.7;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  play(name) {
    if (!this.ctx || this.muted) return;
    if (name === 'plant') {
      this.tone(180, 0.12, { type: 'triangle', vol: 0.25, slide: -60 });
      this.tone(SCALE[2], 0.18, { vol: 0.12, delay: 0.05 });
    } else if (name === 'water') {
      this.noise(0.55, { vol: 0.16, freq: 900 });
      this.noise(0.4, { vol: 0.08, freq: 2100, delay: 0.08 });
      this.tone(520, 0.3, { vol: 0.05, slide: -220, delay: 0.05 });
    } else if (name === 'harvest') {
      [0, 2, 4, 5].forEach((n, i) => this.tone(SCALE[n], 0.22, { vol: 0.14, delay: i * 0.06 }));
    } else if (name === 'coin') {
      this.tone(988, 0.1, { type: 'square', vol: 0.06 });
      this.tone(1319, 0.22, { type: 'square', vol: 0.06, delay: 0.07 });
    } else if (name === 'clear') {
      this.noise(0.18, { vol: 0.12, freq: 500 });
    } else if (name === 'denied') {
      this.tone(160, 0.16, { type: 'sawtooth', vol: 0.07, slide: -40 });
    } else if (name === 'click') {
      this.tone(660, 0.06, { vol: 0.08 });
    } else if (name === 'buy') {
      this.tone(SCALE[4], 0.12, { vol: 0.12 });
      this.tone(SCALE[5], 0.2, { vol: 0.12, delay: 0.07 });
    } else if (name === 'day') {
      [4, 5, 7].forEach((n, i) => this.tone(SCALE[n], 0.3, { vol: 0.1, delay: i * 0.1 }));
    } else if (name === 'season') {
      [0, 2, 4, 7, 5, 4].forEach((n, i) => this.tone(SCALE[n], 0.34, { vol: 0.11, delay: i * 0.11 }));
    } else if (name === 'win') {
      [0, 2, 4, 5, 7, 5, 7].forEach((n, i) => this.tone(SCALE[n], 0.4, { vol: 0.12, delay: i * 0.13 }));
    }
  }

  /** Advance the gentle music loop; call once per frame with the frame dt. */
  updateMusic(dt, playing) {
    if (!this.ctx || this.muted || !playing) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.46;
    const melody = [0, -1, 2, 4, -1, 2, 5, 4, 2, -1, 1, 2, 0, -1, -1, -1];
    const note = melody[this.step % melody.length];
    if (note >= 0) this.tone(SCALE[note] * 2, 0.5, { vol: 0.045 });
    if (this.step % 8 === 0) this.tone(SCALE[0] / 2, 1.6, { type: 'triangle', vol: 0.05 });
    if (this.step % 8 === 4) this.tone(SCALE[3] / 2, 1.6, { type: 'triangle', vol: 0.04 });
    this.step += 1;
  }
}
