// Ember Canyon Mail Run — synthesized sound, no audio assets. A low sawtooth engine with a
// filtered noise slipstream that follows the throttle, plus short chimes and thuds for the
// game's events. The context is created lazily on the first user gesture, as browsers require;
// every call is a no-op until then, and in screenshot mode nothing ever sounds. The noise
// buffer is the one place Math.random appears in the game: it shapes hiss, never gameplay,
// so the seeded simulation stays deterministic.

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let muted = false;

  function ensure() {
    if (ctx !== null) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);

    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 58;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 320;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(master);
    engineOsc.start();

    const noiseLength = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, noiseLength, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseLength; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 700;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(windFilter).connect(windGain).connect(master);
    noise.start();
    return true;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain || 0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    /** Call from a user gesture (click or key) so the browser lets sound start. */
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    /** Engine and wind follow the flight: speed in m/s, boost raises the note. */
    update(speed, boost, flying) {
      if (ctx === null) return;
      const t = ctx.currentTime;
      const target = flying ? 0.05 + Math.min(0.05, speed / 1600) : 0;
      engineGain.gain.setTargetAtTime(target, t, 0.12);
      engineOsc.frequency.setTargetAtTime(46 + speed * 0.75 + (boost ? 14 : 0), t, 0.12);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.1, speed / 900) : 0, t, 0.2);
    },
    ring(combo) {
      tone(660 + Math.min(8, combo) * 40, 0.22, 'sine', 0.18);
      tone(990 + Math.min(8, combo) * 40, 0.3, 'sine', 0.1);
    },
    parcel() {
      tone(520, 0.14, 'triangle', 0.16, 780);
    },
    fuel() {
      tone(392, 0.16, 'triangle', 0.15, 587);
    },
    hit() {
      tone(120, 0.28, 'sawtooth', 0.2, 55);
    },
    miss() {
      tone(300, 0.18, 'sine', 0.1, 210);
    },
    warn() {
      tone(880, 0.1, 'square', 0.06);
      tone(880, 0.1, 'square', 0.06);
    },
    land(grade) {
      tone(grade === 'Perfect' ? 784 : 523, 0.35, 'triangle', 0.18);
      tone(grade === 'Perfect' ? 1046 : 659, 0.45, 'triangle', 0.12);
    },
    over() {
      tone(220, 0.7, 'sawtooth', 0.16, 70);
    },
    click() {
      tone(700, 0.07, 'sine', 0.1);
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() {
      return muted;
    },
  };
}
