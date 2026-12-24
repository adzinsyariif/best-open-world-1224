// Procedural WebAudio for Saffron Vale: wind over the meadow, a puttering
// buggy engine, footsteps, and lantern chimes. No audio files, starts on the
// first user gesture, N mutes.
export class ValeAudio {
  constructor() { this.ctx = null; this.muted = false; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(ctx.destination);
    // wind: filtered noise, slowly breathing
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource(); wind.buffer = buf; wind.loop = true;
    const windFilter = ctx.createBiquadFilter(); windFilter.type = 'lowpass'; windFilter.frequency.value = 420;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0.045;
    wind.connect(windFilter).connect(this.windGain).connect(this.master); wind.start();
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain).connect(this.windGain.gain); lfo.start();
    // engine: two detuned saws through a lowpass, gain follows throttle
    this.engineOsc = ctx.createOscillator(); this.engineOsc.type = 'sawtooth'; this.engineOsc.frequency.value = 55;
    this.engineOsc2 = ctx.createOscillator(); this.engineOsc2.type = 'square'; this.engineOsc2.frequency.value = 28;
    const engFilter = ctx.createBiquadFilter(); engFilter.type = 'lowpass'; engFilter.frequency.value = 520;
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0;
    this.engineOsc.connect(engFilter); this.engineOsc2.connect(engFilter);
    engFilter.connect(this.engineGain).connect(this.master);
    this.engineOsc.start(); this.engineOsc2.start();
  }
  setEngine(speedRatio, driving) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.engineGain.gain.setTargetAtTime(driving ? 0.05 + Math.abs(speedRatio) * 0.09 : 0, t, 0.12);
    this.engineOsc.frequency.setTargetAtTime(52 + Math.abs(speedRatio) * 105, t, 0.1);
    this.engineOsc2.frequency.setTargetAtTime(26 + Math.abs(speedRatio) * 53, t, 0.1);
    this.windGain.gain.setTargetAtTime(0.04 + Math.abs(speedRatio) * 0.05, t, 0.3);
  }
  tone(freq, dur = 0.35, gain = 0.16, type = 'sine', when = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master); osc.start(t); osc.stop(t + dur + 0.05);
  }
  chime(big = false) {
    const notes = big ? [523, 659, 784, 1047] : [784, 1047];
    notes.forEach((n, i) => this.tone(n, 0.7, 0.14, 'sine', i * 0.11));
  }
  bell() { this.tone(392, 1.6, 0.2, 'sine'); this.tone(587, 1.2, 0.08, 'sine', 0.02); this.tone(784, 0.9, 0.05, 'triangle', 0.04); }
  step() { this.tone(90 + Math.random() * 30, 0.07, 0.035, 'triangle'); }
  splash() { this.tone(300 + Math.random() * 120, 0.14, 0.05, 'sine'); }
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
