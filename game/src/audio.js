// audio.js — procedural WebAudio sound for Ember Archive.
// Every effect is synthesized (oscillators and filtered noise), so the game
// ships no audio files. The context starts on the first user gesture, as
// browsers require; `muted` silences everything (the M key and top-bar button).

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  /** Create the context lazily inside a user gesture. */
  ensureContext() {
    if (!this.ctx) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioCtor) this.ctx = new AudioCtor();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = muted;
  }

  /** One oscillator note with a short decay envelope. */
  tone(freq, { type = 'sine', dur = 0.15, gain = 0.16, slide = 0, delay = 0 } = {}) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), start + dur);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  /** A burst of filtered noise: card swishes, hits, paper rustle. */
  noise({ dur = 0.12, gain = 0.12, freq = 1200, delay = 0 } = {}) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Deterministic pseudo-noise (a tiny LCG): no unseeded randomness anywhere.
    let lcg = 0x2545f491;
    for (let i = 0; i < length; i++) {
      lcg = (Math.imul(lcg, 1664525) + 1013904223) | 0;
      data[i] = ((lcg >>> 8) / 8388608) - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.8;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.001, start + dur);
    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start(start);
  }

  click() { this.tone(660, { type: 'triangle', dur: 0.06, gain: 0.08 }); }
  cardPlay() { this.noise({ dur: 0.14, freq: 1800, gain: 0.1 }); this.tone(520, { type: 'triangle', dur: 0.09, gain: 0.07, slide: 160 }); }
  draw() { this.noise({ dur: 0.08, freq: 2400, gain: 0.05 }); }
  hit() { this.noise({ dur: 0.16, freq: 500, gain: 0.2 }); this.tone(140, { type: 'sawtooth', dur: 0.16, gain: 0.14, slide: -70 }); }
  bigHit() { this.hit(); this.tone(90, { type: 'square', dur: 0.24, gain: 0.16, slide: -40 }); }
  block() { this.tone(340, { type: 'square', dur: 0.1, gain: 0.08 }); this.tone(510, { type: 'square', dur: 0.12, gain: 0.06, delay: 0.04 }); }
  hurt() { this.tone(220, { type: 'sawtooth', dur: 0.2, gain: 0.13, slide: -110 }); }
  scorch() { this.noise({ dur: 0.25, freq: 900, gain: 0.12 }); }
  coin() { this.tone(988, { type: 'square', dur: 0.08, gain: 0.07 }); this.tone(1319, { type: 'square', dur: 0.14, gain: 0.07, delay: 0.07 }); }
  heal() { this.tone(523, { dur: 0.16, gain: 0.09 }); this.tone(784, { dur: 0.2, gain: 0.09, delay: 0.09 }); }
  power() { this.tone(392, { type: 'triangle', dur: 0.2, gain: 0.1 }); this.tone(587, { type: 'triangle', dur: 0.24, gain: 0.1, delay: 0.08 }); }
  victory() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, { type: 'triangle', dur: 0.22, gain: 0.11, delay: i * 0.11 })); }
  defeat() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, { type: 'sawtooth', dur: 0.26, gain: 0.09, delay: i * 0.14 })); }
  turn() { this.tone(440, { type: 'triangle', dur: 0.08, gain: 0.06 }); }
}
