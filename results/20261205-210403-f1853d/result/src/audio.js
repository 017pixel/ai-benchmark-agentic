// Winzige prozedurale Soundeffekte über WebAudio, keine Dateien nötig.
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.noiseBuffer = null;
    this.lastMine = 0;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const len = this.ctx.sampleRate * 0.5;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
  }

  get ready() {
    return this.ctx && !this.muted;
  }

  tone(freq, dur, type = 'square', volume = 0.05, slide = 0) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(dur, volume = 0.06, filterFreq = 1200, type = 'lowpass') {
    if (!this.ready || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  play(name) {
    if (!this.ready) return;
    switch (name) {
      case 'jump':
        this.tone(320, 0.12, 'square', 0.03, 160);
        break;
      case 'land':
        this.noise(0.08, 0.04, 500);
        break;
      case 'mine':
        if (performance.now() - this.lastMine < 110) return;
        this.lastMine = performance.now();
        this.noise(0.05, 0.03, 2200, 'bandpass');
        break;
      case 'break':
        this.noise(0.16, 0.08, 900);
        this.tone(160, 0.1, 'square', 0.025, -60);
        break;
      case 'place':
        this.tone(220, 0.06, 'square', 0.035, 40);
        this.noise(0.05, 0.02, 1600);
        break;
      case 'swing':
        this.noise(0.12, 0.04, 900, 'highpass');
        break;
      case 'hit':
        this.noise(0.12, 0.09, 700);
        this.tone(120, 0.1, 'sawtooth', 0.04, -50);
        break;
      case 'hurt':
        this.tone(220, 0.25, 'sawtooth', 0.06, -140);
        this.noise(0.15, 0.05, 500);
        break;
      case 'pickup':
        this.tone(660, 0.06, 'square', 0.03, 120);
        break;
      case 'levelup':
        [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.18, 'triangle', 0.05), i * 90));
        break;
      case 'npc':
        this.tone(420 + Math.random() * 80, 0.05, 'square', 0.02);
        break;
      case 'boss':
        this.tone(60, 0.9, 'sawtooth', 0.09, -20);
        this.noise(0.9, 0.05, 300);
        break;
      case 'bossHit':
        this.noise(0.2, 0.1, 500);
        this.tone(90, 0.2, 'square', 0.05, -30);
        break;
      case 'bossDown':
        this.tone(70, 1.4, 'sawtooth', 0.09, -40);
        this.noise(1.2, 0.08, 400);
        break;
      case 'summon':
        [220, 330, 440, 660].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'triangle', 0.05), i * 120));
        break;
      case 'click':
        this.tone(500, 0.04, 'square', 0.02, 60);
        break;
      case 'craft':
        this.tone(520, 0.1, 'triangle', 0.04, 200);
        this.tone(780, 0.14, 'triangle', 0.035, 100);
        break;
      case 'death':
        this.tone(200, 0.8, 'sawtooth', 0.07, -150);
        break;
      case 'pvp':
        this.tone(300, 0.2, 'square', 0.05, 200);
        this.tone(450, 0.25, 'square', 0.04, 150);
        break;
      default:
        break;
    }
  }
}
