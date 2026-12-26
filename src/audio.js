// Sintetizador de efectos y música ambiental (WebAudio, sin archivos externos).
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.noiseBuf = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
    this.nextNoteTime = 0;
    this.started = false;
    this._lastPickup = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.72;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 5;
      comp.attack.value = 0.003;
      comp.release.value = 0.18;
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.9;
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.34;
      this.sfxBus.connect(comp);
      this.musicBus.connect(comp);
      comp.connect(this.master);
      this.master.connect(this.ctx.destination);
      const len = Math.floor(this.ctx.sampleRate * 1.2);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.startMusic();
    } catch (err) {
      console.warn('Audio no disponible', err);
      this.ctx = null;
    }
  }

  resume() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (this.ctx && this.master) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, t, 0.03);
    }
  }

  // ---- primitivas ----
  tone({ freq, endFreq = freq, type = 'sine', dur = 0.12, vol = 0.12, delay = 0, attack = 0.004, bus = null, curve = 'exp' }) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (endFreq !== freq) {
      if (curve === 'exp') osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
      else osc.frequency.linearRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(bus || this.sfxBus);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  noise({ dur = 0.15, vol = 0.1, delay = 0, type = 'highpass', freq = 900, q = 0.8, bus = null, sweepTo = null }) {
    if (!this.ctx || !this.noiseBuf) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t0);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(Math.max(30, sweepTo), t0 + dur);
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(bus || this.sfxBus);
    src.start(t0);
    src.stop(t0 + dur + 0.03);
  }

  // ---- efectos ----
  ui() { this.tone({ freq: 720, endFreq: 980, type: 'triangle', dur: 0.06, vol: 0.055 }); }
  hover() { this.tone({ freq: 540, type: 'sine', dur: 0.035, vol: 0.025 }); }
  shoot() {
    this.tone({ freq: 920, endFreq: 170, type: 'sawtooth', dur: 0.085, vol: 0.11 });
    this.tone({ freq: 1700, endFreq: 520, type: 'square', dur: 0.045, vol: 0.04 });
    this.noise({ dur: 0.07, vol: 0.09, freq: 1400, type: 'highpass', sweepTo: 4200 });
  }
  empty() { this.tone({ freq: 190, endFreq: 140, type: 'square', dur: 0.045, vol: 0.055 }); }
  hit() { this.tone({ freq: 1350, endFreq: 760, type: 'triangle', dur: 0.05, vol: 0.075 }); }
  hitmarker() { this.tone({ freq: 2050, endFreq: 1680, type: 'sine', dur: 0.035, vol: 0.05 }); }
  kill() {
    this.tone({ freq: 560, endFreq: 64, type: 'sawtooth', dur: 0.34, vol: 0.12 });
    this.noise({ dur: 0.28, vol: 0.14, freq: 2200, sweepTo: 240, type: 'lowpass', q: 1.4 });
    this.tone({ freq: 120, endFreq: 45, type: 'sine', dur: 0.3, vol: 0.16, delay: 0.02 });
  }
  absorb() {
    this.tone({ freq: 240, endFreq: 1180, type: 'sawtooth', dur: 0.25, vol: 0.09 });
    this.tone({ freq: 900, endFreq: 1900, type: 'sine', dur: 0.22, vol: 0.07, delay: 0.05 });
  }
  enemyCharge() { this.tone({ freq: 160, endFreq: 640, type: 'sawtooth', dur: 0.46, vol: 0.035, attack: 0.08 }); }
  enemyShoot() {
    this.tone({ freq: 360, endFreq: 86, type: 'sawtooth', dur: 0.24, vol: 0.085 });
    this.noise({ dur: 0.1, vol: 0.045, freq: 1200, sweepTo: 300, type: 'bandpass', q: 2 });
  }
  pickup() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const step = now - this._lastPickup < 0.09 ? 0 : 1;
    this._lastPickup = now;
    this.tone({ freq: step ? 1180 : 990, endFreq: step ? 1560 : 1240, type: 'sine', dur: 0.055, vol: 0.04 });
  }
  core() {
    [440, 660, 880, 1320].forEach((f, i) => this.tone({ freq: f, endFreq: f * 1.02, type: 'triangle', dur: 0.26, vol: 0.085, delay: i * 0.065 }));
    this.tone({ freq: 110, endFreq: 330, type: 'sawtooth', dur: 0.45, vol: 0.08 });
  }
  powerUp() {
    this.tone({ freq: 180, endFreq: 760, type: 'sawtooth', dur: 0.42, vol: 0.085 });
    [523, 784, 1046, 1568].forEach((f, i) => this.tone({ freq: f, type: 'triangle', dur: 0.22, vol: 0.06, delay: 0.08 + i * 0.055 }));
  }
  powerEnd() {
    this.tone({ freq: 520, endFreq: 110, type: 'sawtooth', dur: 0.42, vol: 0.085 });
    this.tone({ freq: 300, endFreq: 120, type: 'triangle', dur: 0.35, vol: 0.05, delay: 0.05 });
  }
  hurt() {
    this.tone({ freq: 170, endFreq: 58, type: 'sawtooth', dur: 0.2, vol: 0.16 });
    this.noise({ dur: 0.16, vol: 0.1, freq: 700, type: 'lowpass', sweepTo: 160 });
    this.tone({ freq: 900, endFreq: 520, type: 'triangle', dur: 0.06, vol: 0.045 });
  }
  reloadStart() {
    this.noise({ dur: 0.05, vol: 0.08, freq: 1800, type: 'bandpass', q: 3 });
    this.tone({ freq: 260, endFreq: 180, type: 'square', dur: 0.05, vol: 0.035, delay: 0.03 });
  }
  reloadEnd() {
    this.tone({ freq: 320, endFreq: 500, type: 'square', dur: 0.045, vol: 0.05 });
    this.noise({ dur: 0.045, vol: 0.075, freq: 2400, type: 'bandpass', q: 4, delay: 0.08 });
    this.tone({ freq: 640, endFreq: 880, type: 'triangle', dur: 0.06, vol: 0.05, delay: 0.1 });
  }
  crate() {
    this.tone({ freq: 480, endFreq: 720, type: 'triangle', dur: 0.11, vol: 0.07 });
    this.tone({ freq: 720, endFreq: 1080, type: 'triangle', dur: 0.12, vol: 0.06, delay: 0.09 });
  }
  death() {
    [330, 247, 196, 131, 82].forEach((f, i) => this.tone({ freq: f, endFreq: f * 0.72, type: 'sawtooth', dur: 0.55, vol: 0.1, delay: i * 0.14 }));
    this.noise({ dur: 0.9, vol: 0.1, freq: 900, type: 'lowpass', sweepTo: 90, delay: 0.1 });
  }
  respawn() {
    [196, 294, 392, 587].forEach((f, i) => this.tone({ freq: f, endFreq: f * 1.01, type: 'triangle', dur: 0.35, vol: 0.075, delay: i * 0.075 }));
    this.noise({ dur: 0.45, vol: 0.05, freq: 500, sweepTo: 3600, type: 'bandpass', q: 1.5 });
  }
  portalOpen() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone({ freq: f, type: 'sine', dur: 0.5, vol: 0.075, delay: i * 0.07 }));
    this.tone({ freq: 130, endFreq: 260, type: 'sawtooth', dur: 0.7, vol: 0.06 });
  }
  levelClear() {
    [392, 523, 659, 784, 1046].forEach((f, i) => {
      this.tone({ freq: f, type: 'triangle', dur: 0.5, vol: 0.085, delay: i * 0.1 });
      this.tone({ freq: f / 2, type: 'sine', dur: 0.55, vol: 0.055, delay: i * 0.1 });
    });
    this.noise({ dur: 0.7, vol: 0.055, freq: 500, sweepTo: 5200, type: 'bandpass', q: 1 });
  }
  buy() {
    [880, 1174, 1568].forEach((f, i) => this.tone({ freq: f, type: 'triangle', dur: 0.16, vol: 0.08, delay: i * 0.055 }));
    this.tone({ freq: 220, endFreq: 330, type: 'sine', dur: 0.16, vol: 0.07 });
  }
  denied() {
    this.tone({ freq: 190, endFreq: 150, type: 'square', dur: 0.12, vol: 0.06 });
    this.tone({ freq: 150, endFreq: 110, type: 'square', dur: 0.14, vol: 0.055, delay: 0.12 });
  }
  alarm() {
    this.tone({ freq: 620, endFreq: 460, type: 'square', dur: 0.16, vol: 0.035, delay: 0.0 });
    this.tone({ freq: 620, endFreq: 460, type: 'square', dur: 0.16, vol: 0.035, delay: 0.22 });
  }

  // ---- música synthwave por pasos ----
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const bpm = 104;
    const stepDur = 60 / bpm / 4; // semicorchea
    const bass = [55, 55, 65.41, 55, 49, 49, 58.27, 49, 55, 55, 65.41, 82.41, 73.42, 65.41, 58.27, 49];
    const pad = [220, 220, 261.63, 196, 196, 174.61];
    this.nextNoteTime = this.ctx.currentTime + 0.08;
    this.musicTimer = setInterval(() => {
      if (!this.ctx) return;
      while (this.nextNoteTime < this.ctx.currentTime + 0.16) {
        const s = this.musicStep % 32;
        const t = this.nextNoteTime;
        const delay = Math.max(0, t - this.ctx.currentTime);
        if (s % 2 === 0) {
          const f = bass[(s / 2) % 16];
          this.tone({ freq: f, endFreq: f * 0.99, type: 'sawtooth', dur: 0.26, vol: 0.075, delay, bus: this.musicBus, attack: 0.02 });
          this.tone({ freq: f / 2, type: 'sine', dur: 0.3, vol: 0.11, delay, bus: this.musicBus, attack: 0.015 });
        }
        if (s % 8 === 0) {
          const f = pad[(Math.floor(s / 8) + Math.floor(this.musicStep / 32) * 2) % pad.length];
          this.tone({ freq: f, type: 'triangle', dur: 1.5, vol: 0.026, delay, bus: this.musicBus, attack: 0.4 });
          this.tone({ freq: f * 1.5, type: 'sine', dur: 1.4, vol: 0.015, delay, bus: this.musicBus, attack: 0.5 });
        }
        if (s % 4 === 2) this.noise({ dur: 0.035, vol: 0.028, freq: 6500, type: 'highpass', delay, bus: this.musicBus });
        if (s % 16 === 0) {
          this.tone({ freq: 110, endFreq: 42, type: 'sine', dur: 0.22, vol: 0.13, delay, bus: this.musicBus });
        }
        if (s % 16 === 8) this.noise({ dur: 0.11, vol: 0.055, freq: 1700, type: 'bandpass', q: 1.4, delay, bus: this.musicBus });
        this.musicStep++;
        this.nextNoteTime += stepDur;
      }
    }, 90);
  }
}
