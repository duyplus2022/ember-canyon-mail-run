// Ember Canyon Mail Run — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens: title, play, paused,
// leg complete and flight over. Events from the world drive the sound, the score popups and
// the screen-reader announcements.
//
// ?seed=N fixes the canyon. ?shot=start|play|land|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_FUEL, EVENT_HIT, EVENT_LAND, EVENT_LEGDONE, EVENT_MISS, EVENT_OVER,
  EVENT_PARCEL, EVENT_RING, PHASE_LANDED, PHASE_OVER, PHASE_TAKEOFF,
} from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_LEG, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.nextTarget(), world, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let warnedFuel = false;

  function announce(message) {
    status.textContent = message;
  }

  function startFlight() {
    world.reset();
    accumulator = 0;
    warnedFuel = false;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.click();
    announce('Taking off. Leg 1: thread the gold rings, then land on the strip.');
  }

  function endFlight() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    audio.over();
    announce(`Flight over. ${world.state.overReason} Score ${world.state.score}. Best ${best}.`);
  }

  function handleEvents(events) {
    const state = world.state;
    if (events & EVENT_RING) {
      audio.ring(state.combo);
      renderer.notify(`+${100 + 25 * (state.combo - 1)} RING`, '#ffd98a');
      announce(`Ring threaded. Combo ${state.combo}. Score ${state.score}.`);
    }
    if (events & EVENT_PARCEL) {
      audio.parcel();
      renderer.notify('+150 MAIL', '#ffe9a8');
      announce(`Mail parcel aboard. Parcels ${state.parcels}.`);
    }
    if (events & EVENT_FUEL) {
      audio.fuel();
      renderer.notify('FUEL +45', '#ffb454');
      warnedFuel = false;
    }
    if (events & EVENT_MISS) audio.miss();
    if (events & EVENT_HIT) {
      audio.hit();
      announce(`Hit. Hull ${Math.max(0, Math.round(state.plane.hull))}.`);
    }
    if (events & EVENT_LAND) {
      audio.land(state.landingGrade);
      announce(`${state.landingGrade} landing. Bonus ${state.landingBonus}.`);
    }
    if (events & EVENT_LEGDONE) {
      screen = SCREEN_LEG;
      if (state.score > best) {
        best = state.score;
        saveBest(best);
      }
      announce(`Leg ${state.leg} complete. Score ${state.score}. Press Enter for the next leg.`);
    }
    if (events & EVENT_OVER) endFlight();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) audio.unlock();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startFlight();
    else if (actions & ACTION_CONFIRM && screen === SCREEN_LEG) {
      world.nextLeg();
      warnedFuel = false;
      screen = SCREEN_PLAY;
      audio.click();
      announce(`Leg ${world.state.leg}. Taking off.`);
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { x: 0, y: 0, boost: false, brake: false }, true);
      return;
    }
    const events = world.step(STEP, input.read(), false);
    handleEvents(events);
    if (!warnedFuel && world.state.plane.fuel < 18 && world.state.phase !== PHASE_TAKEOFF) {
      warnedFuel = true;
      audio.warn();
      announce('Fuel low. Find a red fuel can.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    accumulator += dt;
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const state = world.state;
    const flying = screen === SCREEN_PLAY && state.phase !== PHASE_OVER && state.phase !== PHASE_LANDED;
    audio.update(state.plane.speed, input.read().boost, flying);
    renderer.draw(state, screen, best, world.nextTarget(), world, dt);
  }

  // Leaving the tab pauses a running flight rather than letting the canyon fly itself.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Canyon Mail Run. Press Enter or click to take off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
