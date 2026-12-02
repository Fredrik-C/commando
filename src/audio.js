// Procedural WebAudio sound effects — no assets required.
export class AudioSys {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuf = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.42;
    this.master.connect(this.ctx.destination);

    // noise buffer for explosions / hits
    const len = this.ctx.sampleRate * 0.6;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }

  _noise(dur, filterFreq, gain, type = 'lowpass') {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filt).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + dur);
  }

  _tone(freq, dur, gain, type = 'square', slideTo = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur);
  }

  shoot() {
    this._noise(0.09, 2600, 0.5, 'highpass');
    this._tone(210, 0.09, 0.32, 'square', 60);
  }
  enemyShoot() {
    this._tone(160, 0.12, 0.2, 'sawtooth', 50);
  }
  hit() {
    this._noise(0.07, 1800, 0.3);
    this._tone(330, 0.06, 0.2, 'triangle', 140);
  }
  die() {
    this._noise(0.4, 900, 0.5);
    this._tone(190, 0.35, 0.34, 'sawtooth', 40);
  }
  hurt() {
    this._tone(140, 0.18, 0.36, 'sawtooth', 55);
    this._noise(0.12, 700, 0.28);
  }
  reload() {
    this._tone(520, 0.05, 0.16, 'square');
    setTimeout(() => this._tone(760, 0.06, 0.2, 'square'), 130);
  }
  pickup() {
    this._tone(540, 0.08, 0.2, 'triangle', 880);
    setTimeout(() => this._tone(880, 0.12, 0.22, 'triangle', 1320), 90);
  }
  win() {
    [523, 659, 784, 1047].forEach((f, i) =>
      setTimeout(() => this._tone(f, 0.3, 0.24, 'triangle'), i * 110));
  }
  waveClear() {
    [440, 554, 659, 880].forEach((f, i) =>
      setTimeout(() => this._tone(f, 0.22, 0.24, 'triangle'), i * 90));
  }
  gameOver() {
    [330, 262, 196, 131].forEach((f, i) =>
      setTimeout(() => this._tone(f, 0.4, 0.28, 'sawtooth'), i * 200));
  }
  grenade() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(950, t);
    osc.frequency.exponentialRampToValueAtTime(250, t + 0.85);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
    osc.connect(g).connect(this.master);
    osc.start(t); osc.stop(t + 0.9);
  }
  explosion() {
    this._noise(0.75, 220, 0.85, 'lowpass');
    this._tone(55, 0.5, 0.5, 'sine', 30);
    setTimeout(() => this._noise(0.35, 400, 0.35, 'lowpass'), 60);
  }
  spawn() {
    this._tone(90, 0.25, 0.18, 'sine', 220);
  }
  alert() {
    this._tone(880, 0.09, 0.2, 'square');
    setTimeout(() => this._tone(660, 0.1, 0.16, 'square'), 95);
  }

  // ---- generative military track: kick/snare/hats, bass, pad, arp, sparse lead ----
  startMusic() {
    if (this.musicTimer || !this.ctx) return;
    this.musicPlaying = true;
    this.musicBpm = 100;
    this.music16th = 60 / this.musicBpm / 4;
    this.musicGainNode = this.ctx.createGain();
    this.musicGainNode.gain.value = 0.2;
    this.musicGainNode.connect(this.master);
    this.musicStep = 0;
    this.musicNextTime = this.ctx.currentTime + 0.06;
    this.musicStepsScheduled = 0;
    const windLen = this.ctx.sampleRate * 2;
    const windBuf = this.ctx.createBuffer(1, windLen, this.ctx.sampleRate);
    const wd = windBuf.getChannelData(0);
    for (let i = 0; i < windLen; i++) wd[i] = Math.random() * 2 - 1;
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = windBuf;
    windSrc.loop = true;
    const windFilt = this.ctx.createBiquadFilter();
    windFilt.type = 'lowpass';
    windFilt.frequency.value = 420;
    const windGain = this.ctx.createGain();
    windGain.gain.value = 0.05;
    windSrc.connect(windFilt).connect(windGain).connect(this.master);
    windSrc.start();
    this.windSrc = windSrc;
    this.windGain = windGain;
    this.musicTimer = setInterval(() => this._scheduleMusic(), 30);
  }

  stopMusic() {
    if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; }
    if (this.musicGainNode) { try { this.musicGainNode.disconnect(); } catch (e) {} this.musicGainNode = null; }
    if (this.windSrc) { try { this.windSrc.stop(); } catch (e) {} this.windSrc = null; }
    if (this.windGain) { this.windGain.disconnect(); this.windGain = null; }
    this.musicPlaying = false;
  }

  toggleMusic() {
    if (this.musicPlaying) this.stopMusic();
    else this.startMusic();
  }

  setMusicVolume(v) {
    if (!this.musicGainNode || !this.ctx) return;
    this.musicGainNode.gain.setTargetAtTime(v, this.ctx.currentTime, 0.15);
  }

  _mVoice(type, freq, time, dur, peak, opts = {}) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.slideTo), time + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), time + (opts.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(g);
    let tail = g;
    if (opts.filter) {
      const filt = ctx.createBiquadFilter();
      filt.type = opts.filter;
      filt.frequency.value = opts.filterFreq || 800;
      tail.connect(filt);
      tail = filt;
    }
    tail.connect(this.musicGainNode);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  _mNoise(time, dur, peak, opts = {}) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = ctx.createBiquadFilter();
    filt.type = opts.type || 'highpass';
    filt.frequency.value = opts.freq || 1800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), time + (opts.attack || 0.004));
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    src.connect(filt).connect(g).connect(this.musicGainNode);
    src.start(time);
    src.stop(time + dur + 0.02);
  }

  _scheduleMusic() {
    if (!this.musicPlaying || !this.ctx) return;
    const ahead = this.ctx.currentTime + 0.18;
    if (this.musicNextTime < this.ctx.currentTime - 0.25) this.musicNextTime = this.ctx.currentTime + 0.02;
    while (this.musicNextTime < ahead) {
      this._scheduleStep(this.musicStep, this.musicNextTime);
      this.musicStep++;
      this.musicStepsScheduled++;
      this.musicNextTime += this.music16th;
    }
  }

  _scheduleStep(step, time) {
    const CHORDS = [
      { bass: 65.41, low: 130.81, triad: [130.81, 155.56, 196.00], arp: [261.63, 311.13, 392.00] }, // Cm
      { bass: 51.91, low: 103.83, triad: [103.83, 130.81, 155.56], arp: [207.65, 261.63, 311.13] }, // Ab
      { bass: 87.31, low: 174.61, triad: [174.61, 207.65, 261.63], arp: [349.23, 415.30, 523.25] }, // Fm
      { bass: 49.00, low: 98.00,  triad: [98.00, 123.47, 146.83],  arp: [196.00, 246.94, 293.66] }, // G
    ];
    const bar = Math.floor(step / 16) % CHORDS.length;
    const s = step % 16;
    const chord = CHORDS[bar];

    if (s === 0 || s === 4 || s === 8 || s === 12) this._mVoice('sine', 140, time, 0.14, 0.5, { slideTo: 38 });
    if (s === 14) this._mVoice('sine', 120, time, 0.08, 0.15, { slideTo: 40 });
    if (s === 4 || s === 12) {
      this._mNoise(time, 0.11, 0.11, { freq: 1400 });
      this._mVoice('triangle', 190, time, 0.06, 0.08);
    }
    if (s % 4 === 2) this._mNoise(time, 0.035, 0.05, { freq: 7500 });

    if (s % 2 === 0) {
      const oct = (s === 6 || s === 14) ? 2 : 1;
      this._mVoice('sawtooth', chord.low * oct, time, 0.17, 0.2, { filter: 'lowpass', filterFreq: 520 });
    }

    if (s === 0) for (const f of chord.triad) this._mVoice('triangle', f, time, 2.3, 0.035);

    if (s % 2 === 0) {
      const note = chord.arp[(s * 2 + bar) % 3];
      this._mVoice('square', note, time, 0.1, 0.026, { filter: 'lowpass', filterFreq: 3000 });
    }

    if (bar % 2 === 0 && (s === 0 || s === 6 || s === 10 || s === 14)) {
      const note = chord.arp[(s + bar) % 3];
      this._mVoice('sine', note, time, 0.75, 0.075, { attack: 0.02 });
    }
  }
}
