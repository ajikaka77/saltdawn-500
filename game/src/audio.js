// All audio is synthesized with the Web Audio API — no asset files, no <audio> tags.
export function createAudio() {
  let ctx = null;
  let master = null;
  let engine = null;
  let muted = false;

  function ensure() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.7;
    master.connect(ctx.destination);

    const o1 = ctx.createOscillator();
    o1.type = 'sawtooth';
    const o2 = ctx.createOscillator();
    o2.type = 'square';
    o2.detune.value = 8;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const g = ctx.createGain();
    g.gain.value = 0;
    o1.connect(filter);
    o2.connect(filter);
    filter.connect(g);
    g.connect(master);
    o1.start();
    o2.start();
    engine = { o1, o2, filter, g };
  }

  function tone(freq, dur, opts = {}) {
    const { type = 'sine', vol = 0.25, when = 0 } = opts;
    ensure();
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  function noiseBurst(dur = 0.35, vol = 0.25) {
    ensure();
    if (!ctx || muted) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start();
  }

  return {
    resume() {
      ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    setMuted(m) {
      muted = !!m;
      if (master) master.gain.value = muted ? 0 : 0.7;
    },
    update(speedFrac, boosting) {
      ensure();
      if (!ctx || !engine) return;
      const t = ctx.currentTime;
      const f = 55 + speedFrac * 160;
      engine.o1.frequency.setTargetAtTime(f, t, 0.05);
      engine.o2.frequency.setTargetAtTime(f * 0.5, t, 0.05);
      engine.filter.frequency.setTargetAtTime(280 + speedFrac * 1100, t, 0.05);
      engine.g.gain.setTargetAtTime((boosting ? 0.14 : 0.05) + speedFrac * 0.05, t, 0.05);
    },
    countdown() {
      tone(440, 0.18, { type: 'square', vol: 0.2 });
    },
    go() {
      tone(880, 0.5, { type: 'square', vol: 0.28 });
    },
    collect() {
      tone(660, 0.12, { type: 'triangle', vol: 0.25 });
      tone(990, 0.16, { type: 'triangle', vol: 0.22, when: 0.09 });
    },
    boostOn() {
      noiseBurst(0.4, 0.3);
    },
    lap() {
      tone(523, 0.12, { type: 'triangle', vol: 0.22 });
      tone(784, 0.2, { type: 'triangle', vol: 0.22, when: 0.12 });
    },
    finish() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, { type: 'triangle', vol: 0.24, when: i * 0.14 }));
    },
  };
}
