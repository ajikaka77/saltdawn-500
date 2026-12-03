// WebAudio only engine hum, boost whoosh, countdown beeps, finish fanfare
// Created on first user gesture

import * as THREE from 'three';

const AUDIO = {
  ctx: null,
  engineNode: null,
  engineGain: null,
  boostNode: null,
  boostGain: null,
  boostOsc: null,
  boostFilter: null,
  boostStarted: false,
  countdownOscs: [],
  fanfareOscs: [],
  fanfareGain: null,
  fanfareStarted: false,
  resume() {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
  },
  create() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineGain.connect(this.ctx.destination);
    this.engineNode = this.ctx.createOscillator();
    this.engineNode.type = 'sawtooth';
    this.engineNode.frequency.value = 60;
    this.engineNode.connect(this.engineGain);
    this.engineNode.start();
    this.boostGain = this.ctx.createGain();
    this.boostGain.gain.value = 0;
    this.boostGain.connect(this.ctx.destination);
    this.boostOsc = this.ctx.createOscillator();
    this.boostOsc.type = 'sawtooth';
    this.boostOsc.frequency.value = 200;
    this.boostFilter = this.ctx.createBiquadFilter();
    this.boostFilter.type = 'lowpass';
    this.boostFilter.frequency.value = 800;
    this.boostOsc.connect(this.boostFilter);
    this.boostFilter.connect(this.boostGain);
    this.boostOsc.start();
    this.fanfareGain = this.ctx.createGain();
    this.fanfareGain.gain.value = 0;
    this.fanfareGain.connect(this.ctx.destination);
    this.fanfareOscs = [];
  },
  update(speedRatio, boost) {
    if (!this.ctx) return;
    const normalizedSpeed = Math.max(0, Math.min(1, speedRatio));
    const baseFreq = 60 + normalizedSpeed * 180;
    const mod = Math.sin(Date.now() / 50) * 10;
    this.engineNode.frequency.setTargetAtTime(baseFreq + mod, this.ctx.currentTime, 0.1);
    this.engineGain.gain.setTargetAtTime(normalizedSpeed * 0.15, this.ctx.currentTime, 0.1);
    if (boost) {
      const boostFreq = 200 + normalizedSpeed * 400;
      this.boostOsc.frequency.setTargetAtTime(boostFreq, this.ctx.currentTime, 0.05);
      this.boostFilter.frequency.setTargetAtTime(800 + normalizedSpeed * 1200, this.ctx.currentTime, 0.05);
      this.boostGain.gain.setTargetAtTime(0.2, this.ctx.currentTime, 0.05);
    } else {
      this.boostGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
    }
  },
  boostOn() {
    if (!this.ctx) return;
    if (this.boostStarted) return;
    this.boostStarted = true;
    this.boostGain.gain.setTargetAtTime(0.3, this.ctx.currentTime, 0.1);
    this.boostOsc.frequency.setTargetAtTime(500, this.ctx.currentTime, 0.1);
    this.boostFilter.frequency.setTargetAtTime(1500, this.ctx.currentTime, 0.1);
    setTimeout(() => {
      this.boostGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
    }, 300);
  },
  countdown() {
    if (!this.ctx) return;
    this.create();
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.frequency.value = 880;
    osc.type = 'sine';
    gain.gain.value = 0.3;
    osc.start();
    gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
    osc.stop(this.ctx.currentTime + 0.15);
  },
  go() {
    if (!this.ctx) return;
    this.create();
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.frequency.value = 440;
    osc.type = 'triangle';
    gain.gain.value = 0.4;
    osc.start();
    gain.gain.setTargetAtTime(0, this.ctx.currentTime + 0.3, 0.3);
    osc.stop(this.ctx.currentTime + 0.3);
  },
  lap() {
    if (!this.ctx) return;
    this.create();
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.frequency.value = 523;
    osc.type = 'sine';
    gain.gain.value = 0.25;
    osc.start();
    gain.gain.setTargetAtTime(0, this.ctx.currentTime + 0.2, 0.2);
    osc.stop(this.ctx.currentTime + 0.2);
  },
  collect() {
    if (!this.ctx) return;
    this.create();
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.frequency.value = 1100;
    osc.type = 'sine';
    gain.gain.value = 0.2;
    osc.start();
    gain.gain.setTargetAtTime(0, this.ctx.currentTime + 0.1, 0.1);
    osc.stop(this.ctx.currentTime + 0.1);
  },
  finish() {
    if (!this.ctx) return;
    this.create();
    const now = this.ctx.currentTime;
    const notes = [523, 659, 784, 1047];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.frequency.value = freq;
      osc.type = 'sine';
      gain.gain.value = 0.2;
      osc.start(now + i * 0.12);
      gain.gain.setTargetAtTime(0, now + i * 0.12 + 0.4, 0.4);
      osc.stop(now + i * 0.12 + 0.4);
    });
  }
};

export function createAudio() {
  AUDIO.create();
  return AUDIO;
}

export default AUDIO;
