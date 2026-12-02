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

  // ---- generative drone + rhythm (military ambience) ----
  startMusic() {
    if (this.musicTimer || !this.ctx) return;
    this.musicPlaying = true;
    this.musicStep = 0;
    this.musicStepMs = 150;
    this.musicGainNode = this.ctx.createGain();
    this.musicGainNode.gain.value = 0.16;
    this.musicGainNode.connect(this.master);
    // wind: looped noise through lowpass, very quiet
    const windSrc = this.ctx.createBufferSource();
    const windLen = this.ctx.sampleRate * 2;
    const windBuf = this.ctx.createBuffer(1, windLen, this.ctx.sampleRate);
    const wd = windBuf.getChannelData(0);
    for (let i = 0; i < windLen; i++) wd[i] = Math.random() * 2 - 1;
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
    this.musicTimer = setInterval(() => this._scheduleMusicStep(), this.musicStepMs);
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

  _musicTone(freq, dur, gain, type = 'triangle', dest) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(dest || this.musicGainNode);
    osc.start(t);
    osc.stop(t + dur);
  }

  _musicNoise(dur, freq, gain, type = 'highpass', dest) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filt).connect(g).connect(dest || this.musicGainNode);
    src.start(t);
    src.stop(t + dur);
  }

  _scheduleMusicStep() {
    if (!this.musicPlaying) return;
    const CHORDS = [
      { root: 130.81, arp: [261.63, 311.13, 392.00] },  // Cm
      { root: 103.83, arp: [207.65, 261.63, 311.13] },  // Ab
      { root: 174.61, arp: [349.23, 415.30, 523.25] },  // Fm
      { root:  98.00, arp: [196.00, 246.94, 293.66] },  // G
    ];
    const step = this.musicStep % 8;       // 8 steps per chord-ish
    const chord = CHORDS[Math.floor(this.musicStep / 8) % CHORDS.length];
    if (step === 0) this._musicTone(chord.root, this.musicStepMs / 1000 * 4.2, 0.9, 'sine');
    if (step === 2 || step === 6) this._musicNoise(0.09, 1800, 0.05);   // soft snare
    if (step === 4) this._musicNoise(0.05, 2600, 0.035);
    const arpIdx = step % 3;
    if (step % 2 === 1) this._musicTone(chord.arp[arpIdx], 0.14, 0.09, 'triangle');
    this.musicStep++;
  }
}
