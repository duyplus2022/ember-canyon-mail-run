// Ember Canyon Mail Run — 100% offline Web Audio API procedural soundscape:
// radial piston engine rumble, slipstream wind rush, ascending combo brass chimes,
// parcel scoop, fuel refill, thermal updraft swell, stall horn, tire touchdown chirp & fanfare.

import { clamp } from './random.js';

export function createFlightAudio() {
  let ctx = null;
  let master = null;
  let engineOscA = null;
  let engineOscB = null;
  let engineGain = null;
  let windGain = null;
  let windFilter = null;
  let muted = false;
  let started = false;

  function unlock() {
    if (started) {
      if (ctx && ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.42;
    master.connect(ctx.destination);

    // Vintage radial piston engine (warm sawtooth + sub-harmonic triangle through lowpass)
    const engFilter = ctx.createBiquadFilter();
    engFilter.type = 'lowpass';
    engFilter.frequency.value = 340;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0.08;
    engFilter.connect(engineGain);
    engineGain.connect(master);

    engineOscA = ctx.createOscillator();
    engineOscA.type = 'sawtooth';
    engineOscA.frequency.value = 62;
    engineOscA.connect(engFilter);

    engineOscB = ctx.createOscillator();
    engineOscB.type = 'triangle';
    engineOscB.frequency.value = 31;
    engineOscB.connect(engFilter);

    engineOscA.start();
    engineOscB.start();

    // Dynamic slipstream wind rush (bandpass noise buffer)
    const noiseLen = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) data[i] = Math.random() * 2 - 1;

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = buffer;
    noiseSrc.loop = true;

    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 520;
    windFilter.Q.value = 1.2;

    windGain = ctx.createGain();
    windGain.gain.value = 0.02;

    noiseSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    noiseSrc.start();

    started = true;
  }

  function tone(freq, duration, type = 'sine', volume = 0.18, delay = 0, slideTo = null) {
    if (!ctx || !master || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + duration);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(volume, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function update(state) {
    if (!started || !ctx || muted) return;
    const now = ctx.currentTime;
    const rpmNorm = clamp(state.throttle * 0.8 + (state.boosting ? 0.35 : 0) + state.speed / 160, 0.15, 1.45);
    const active = state.phase === 'takeoff' || state.phase === 'fly' || state.phase === 'approach' || state.phase === 'rollout';

    engineOscA.frequency.setTargetAtTime(52 + rpmNorm * 68, now, 0.06);
    engineOscB.frequency.setTargetAtTime(26 + rpmNorm * 34, now, 0.06);
    engineGain.gain.setTargetAtTime(active ? (0.06 + rpmNorm * 0.07) : 0.015, now, 0.08);

    const windNorm = clamp(state.speed / 85, 0, 1.2);
    windFilter.frequency.setTargetAtTime(340 + windNorm * 900 + Math.abs(state.roll) * 260, now, 0.08);
    windGain.gain.setTargetAtTime(active ? (0.015 + windNorm * 0.08) : 0.01, now, 0.08);

    // Handle discrete flight events cleanly
    for (const ev of state.events) {
      if (ev.type === 'ring') {
        const semi = Math.min(12, (ev.combo - 1) * 2);
        const root = 440 * Math.pow(2, semi / 12);
        tone(root, 0.16, 'triangle', 0.22, 0);
        tone(root * 1.25, 0.24, 'sine', 0.18, 0.06);
      } else if (ev.type === 'arch') {
        tone(523.25, 0.18, 'triangle', 0.2, 0);
        tone(659.25, 0.22, 'triangle', 0.2, 0.07);
        tone(783.99, 0.30, 'sine', 0.22, 0.14);
      } else if (ev.type === 'parcel') {
        tone(330, 0.11, 'sine', 0.22, 0, 520);
        tone(660, 0.18, 'triangle', 0.16, 0.07);
      } else if (ev.type === 'fuel') {
        tone(280, 0.10, 'sine', 0.20, 0, 420);
        tone(420, 0.14, 'sine', 0.20, 0.08, 620);
      } else if (ev.type === 'thermal') {
        tone(392, 0.35, 'sine', 0.14, 0, 587);
      } else if (ev.type === 'stall_beep') {
        tone(880, 0.09, 'square', 0.10, 0);
      } else if (ev.type === 'approach') {
        tone(587.3, 0.18, 'sine', 0.16, 0);
        tone(880.0, 0.24, 'sine', 0.16, 0.14);
      } else if (ev.type === 'touchdown') {
        tone(180, 0.12, 'sawtooth', 0.18, 0, 72);
        tone(520, 0.10, 'triangle', 0.12, 0.02, 260);
      } else if (ev.type === 'hit') {
        tone(140, 0.24, 'sawtooth', 0.28, 0, 48);
      } else if (ev.type === 'crash') {
        tone(110, 0.45, 'sawtooth', 0.32, 0, 32);
        tone(74, 0.55, 'square', 0.22, 0.05, 24);
      } else if (ev.type === 'mission_complete') {
        tone(523.25, 0.18, 'triangle', 0.22, 0);
        tone(659.25, 0.18, 'triangle', 0.22, 0.12);
        tone(783.99, 0.20, 'triangle', 0.22, 0.24);
        tone(1046.5, 0.48, 'sine', 0.25, 0.36);
      }
    }
  }

  function toggleMute() {
    muted = !muted;
    if (master && ctx) {
      master.gain.setTargetAtTime(muted ? 0 : 0.42, ctx.currentTime, 0.04);
    }
    return muted;
  }

  return {
    unlock,
    update,
    toggleMute,
    isMuted: () => muted,
  };
}
