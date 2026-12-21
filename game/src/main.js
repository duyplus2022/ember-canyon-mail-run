// Ember Canyon Mail Run (3D WebGL Edition) — Application Bootstrapper & Main Frame Loop.
// Connects Three.js renderer, canyon world, 3D biplane & cockpit rig, deterministic physics,
// keyboard/mouse yoke input, aviation HUD, Web Audio soundscape, and staged screenshot director.

import { STEP, BEST_KEY, CAMERA_MODES, FLAP_SETTINGS, MISSIONS } from './config.js';
import { seedFromQuery } from './random.js';
import { createFlightState, startSortie, stepFlight, addCallout } from './physics.js';
import { buildCanyonWorld } from './canyon.js';
import { buildAircraftRig } from './aircraft.js';
import { createFlightHud } from './hud.js';
import { createFlightAudio } from './audio.js';
import { createInputController } from './input.js';
import { shotFromQuery, prepareStagedShot } from './shots.js';

const THREE = window.THREE;
const webglCanvas = document.getElementById('webgl-canvas');
const hudCanvas = document.getElementById('hud-canvas');
const statusEl = document.getElementById('status');

function loadBestScore() {
  try {
    return Math.max(0, Number.parseInt(window.localStorage.getItem(BEST_KEY) || '0', 10) || 0);
  } catch {
    return 0;
  }
}

function saveBestScore(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(Math.max(0, Math.round(score))));
  } catch {
    // Storage unavailable in restricted browser context
  }
}

const renderer = new THREE.WebGLRenderer({
  canvas: webglCanvas,
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.25, 3200);

function resize() {
  const w = window.innerWidth || 1280;
  const h = window.innerHeight || 720;
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const baseSeed = seedFromQuery(window.location.search);
const stagedShot = shotFromQuery(window.location.search);
let bestScore = loadBestScore();
let paused = false;

let state = stagedShot
  ? prepareStagedShot(stagedShot, baseSeed)
  : createFlightState(0, baseSeed, bestScore, false);

let world = buildCanyonWorld(THREE, scene, state);
const aircraft = buildAircraftRig(THREE, scene);
const hud = createFlightHud(hudCanvas);
const audio = createFlightAudio();

function rebuildMission(missionIdx, startImmediately) {
  world.dispose();
  state = createFlightState(missionIdx, baseSeed, bestScore, state.freeFlight);
  if (startImmediately) startSortie(state);
  world = buildCanyonWorld(THREE, scene, state);
  aircraft.resetTrails(state.x, state.y, -state.s);
  paused = false;
  announce(`${state.mission.code} ${state.mission.name} ready.`);
}

function announce(msg) {
  if (statusEl) statusEl.textContent = msg;
}

const input = createInputController(hudCanvas, {
  onCycleCamera() {
    const idx = (CAMERA_MODES.indexOf(state.cameraMode) + 1) % CAMERA_MODES.length;
    state.cameraMode = CAMERA_MODES[idx];
    addCallout(state, `CAMERA: ${state.cameraMode.toUpperCase()}`, '#9dd8ff', 1.4);
  },
  onCycleFlaps() {
    state.flapIndex = (state.flapIndex + 1) % FLAP_SETTINGS.length;
    addCallout(state, `FLAPS SET: ${FLAP_SETTINGS[state.flapIndex].label}`, '#ffd27a', 1.4);
  },
  onToggleMute() {
    const muted = audio.toggleMute();
    addCallout(state, muted ? 'AUDIO MUTED' : 'AUDIO ACTIVE', '#d4c3a3', 1.2);
  },
  onToggleMouseYoke(enabled) {
    addCallout(state, enabled ? 'MOUSE YOKE: ON' : 'MOUSE YOKE: OFF', '#9dd8ff', 1.4);
  },
  onTogglePause() {
    if (state.phase === 'fly' || state.phase === 'approach' || state.phase === 'takeoff') {
      paused = !paused;
    }
  },
  onRestart() {
    audio.unlock();
    rebuildMission(state.missionIndex, true);
  },
  onConfirm() {
    audio.unlock();
    if (state.phase === 'title') {
      startSortie(state);
      aircraft.resetTrails(state.x, state.y, -state.s);
    } else if (state.phase === 'landed') {
      const nextIdx = (state.missionIndex + 1) % MISSIONS.length;
      rebuildMission(nextIdx, true);
    } else if (state.phase === 'over') {
      rebuildMission(state.missionIndex, true);
    }
  },
  onSelectMission(idx) {
    audio.unlock();
    rebuildMission(idx, state.phase !== 'title');
  },
  onToggleFreeFlight() {
    state.freeFlight = !state.freeFlight;
    addCallout(state, state.freeFlight ? 'MODE: FREE FLIGHT' : 'MODE: MAIL CAMPAIGN', '#ffd27a', 1.6);
  },
  onPointerClick(clientX, clientY) {
    audio.unlock();
    const hit = hud.hitTest(clientX, clientY);
    if (!hit) return;
    if (hit.action === 'mission') {
      rebuildMission(hit.value, false);
    } else if (hit.action === 'start') {
      startSortie(state);
      aircraft.resetTrails(state.x, state.y, -state.s);
    } else if (hit.action === 'next') {
      const nextIdx = (state.missionIndex + 1) % MISSIONS.length;
      rebuildMission(nextIdx, true);
    } else if (hit.action === 'restart') {
      rebuildMission(state.missionIndex, true);
    }
  },
});

if (stagedShot) {
  // Warm up trails, tire smoke & camera placement deterministically for clean screenshot capture
  aircraft.resetTrails(state.x, state.y, -state.s, state.roll, state.pitch, state.yaw);
  if (stagedShot === 'landing') {
    aircraft.emitTireSmoke(state.x, state.y, -state.s);
    aircraft.emitTireSmoke(state.x, state.y, -state.s + 3.5);
  }
  for (let i = 0; i < 16; i++) {
    world.update(state, STEP);
    aircraft.update(state, STEP, camera);
  }
  function renderShotFrame() {
    if (stagedShot === 'landing') {
      camera.position.set(state.x - 12.5, state.y + 4.9, -state.s + 17.5);
      camera.lookAt(state.x + 11.5, state.y + 1.8, -state.s - 22);
    }
    renderer.render(scene, camera);
    hud.render(state, camera, { mouseYoke: false }, false, false);
    window.requestAnimationFrame(renderShotFrame);
  }
  renderShotFrame();
} else {
  // Interactive 60Hz fixed-timestep simulation loop
  let accumulator = 0;
  let lastTs = performance.now();

  // Place title flyby directly into the scenic canyon corridor
  state.s = 360;
  state.y = 42;
  state.onGround = false;
  aircraft.resetTrails(state.x, state.y, -state.s);

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
    lastTs = now;
    const sampledInput = input.sample();

    if (!paused) {
      accumulator += dt;
      while (accumulator >= STEP) {
        stepFlight(state, sampledInput, STEP);
        if (state.bestScore > bestScore) {
          bestScore = state.bestScore;
          saveBestScore(bestScore);
        }
        accumulator -= STEP;
      }
      world.update(state, dt);
      aircraft.update(state, dt, camera);
      audio.update(state);
    }

    renderer.render(scene, camera);
    hud.render(state, camera, sampledInput, paused, audio.isMuted());
    window.requestAnimationFrame(frame);
  }

  window.requestAnimationFrame(frame);
}
