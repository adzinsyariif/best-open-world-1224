// Saffron Vale — audio.js
// Procedural WebAudio: wind that follows the weather, marsh frogs, village
// birds, and small composed chimes for shards, pulses and beacon lightings.
// Starts on the first key or click; N mutes.
'use strict';
var SV = window.SV;

SV.Audio = function () {
  this.ctx = null;
  this.muted = false;
  this.windGain = null;
  this.birdTimer = 3;
};

SV.Audio.prototype.ensure = function () {
  if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  var ctx = this.ctx = new AC();
  this.master = ctx.createGain();
  this.master.gain.value = 0.55;
  this.master.connect(ctx.destination);
  // Looping filtered noise = wind and distant water.
  var len = ctx.sampleRate * 3;
  var buf = ctx.createBuffer(1, len, ctx.sampleRate);
  var data = buf.getChannelData(0);
  var last = 0;
  for (var i = 0; i < len; i++) {
    var white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2;
  }
  var src = ctx.createBufferSource();
  src.buffer = buf; src.loop = true;
  var filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 480;
  this.windGain = ctx.createGain();
  this.windGain.gain.value = 0.05;
  src.connect(filter); filter.connect(this.windGain); this.windGain.connect(this.master);
  src.start();
};

SV.Audio.prototype.tone = function (freq, dur, type, gain, slideTo, delay) {
  if (!this.ctx || this.muted) return;
  var ctx = this.ctx, t0 = ctx.currentTime + (delay || 0);
  var osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain || 0.12, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(this.master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
};

SV.Audio.prototype.shard = function () {
  this.tone(1318, 0.35, 'sine', 0.1);
  this.tone(1975, 0.5, 'sine', 0.07, null, 0.07);
};
SV.Audio.prototype.pulse = function () {
  this.tone(320, 0.55, 'sine', 0.16, 1180);
  this.tone(640, 0.5, 'triangle', 0.08, 1560, 0.04);
};
SV.Audio.prototype.beacon = function () {
  var notes = [523, 659, 784, 1046];
  for (var i = 0; i < notes.length; i++) {
    this.tone(notes[i], 1.6, 'triangle', 0.13, null, i * 0.16);
    this.tone(notes[i] * 2, 1.1, 'sine', 0.04, null, i * 0.16);
  }
};
SV.Audio.prototype.click = function () { this.tone(880, 0.09, 'triangle', 0.06); };
SV.Audio.prototype.thud = function () { this.tone(96, 0.22, 'sine', 0.16, 55); };
SV.Audio.prototype.splash = function () { this.tone(420, 0.3, 'sine', 0.05, 180); };

SV.Audio.prototype.update = function (dt, weights, speed) {
  if (!this.ctx || this.muted) return;
  var marsh = weights.marsh || 0, coast = weights.coast || 0, peak = weights.peak || 0;
  var target = 0.035 + marsh * 0.075 + coast * 0.05 + peak * 0.09 + Math.min(speed, 30) * 0.0012;
  this.windGain.gain.value += (target - this.windGain.gain.value) * Math.min(1, dt * 2);
  this.birdTimer -= dt;
  if (this.birdTimer <= 0) {
    this.birdTimer = 2.5 + Math.random() * 5;
    if (marsh > 0.45) {
      this.tone(180 + Math.random() * 60, 0.16, 'square', 0.018, 130);      // frog
      this.tone(165, 0.14, 'square', 0.014, 120, 0.22);
    } else if (peak < 0.4) {
      var base = 2100 + Math.random() * 900;                                // bird
      this.tone(base, 0.12, 'sine', 0.022, base * 1.35);
      this.tone(base * 1.1, 0.1, 'sine', 0.018, base * 0.85, 0.16);
    }
  }
};

SV.Audio.prototype.toggleMute = function () {
  this.muted = !this.muted;
  if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
  return this.muted;
};
