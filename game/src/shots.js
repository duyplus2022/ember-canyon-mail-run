// Deterministic Staged Shot Director (?shot=cover|cockpit|action|landing&seed=N)
// Positions the live 3D game engine into 4 representative, repeatable flight scenes
// so every screenshot in screenshots/ is a real render of the game's own code.

import { ENTITY_KINDS, CANYON } from './config.js';
import {
  createFlightState, addCallout, canyonCenterX, idealGlideAltitude, computePapiLamps,
} from './physics.js';

export function shotFromQuery(search) {
  const params = new URLSearchParams(search || '');
  const raw = (params.get('shot') || '').trim().toLowerCase();
  return ['cover', 'cockpit', 'action', 'landing'].includes(raw) ? raw : null;
}

export function prepareStagedShot(shotName, seed) {
  if (shotName === 'cover') {
    // Hero Golden Hour Chase View: biplane banking cleanly into a brass ring inside a stone arch!
    const state = createFlightState(0, seed || 7, 4850, false);
    state.phase = 'fly';
    state.cameraMode = 'chase';
    state.onGround = false;
    state.gearDown = true;

    const arch = state.entities.find((e) => e.kind === ENTITY_KINDS.ARCH);
    const archRing = state.entities.find((e) => e.kind === ENTITY_KINDS.RING && Math.abs(e.s - arch.s) < 60);
    const focusS = archRing ? archRing.s - 102 : 690;
    const targetX = archRing ? archRing.x : canyonCenterX(focusS, state.mission.length, state.seed);

    state.s = focusS;
    state.x = targetX - 9.5;
    state.y = (archRing ? archRing.y : 31) + 2.5;
    state.speed = 61; // ~119 kt
    state.throttle = 0.84;
    state.pitch = 0.03;
    state.roll = 0.28; // photogenic golden-hour bank toward ring!
    state.yaw = 0.06;
    state.headingDeg = 94;
    state.hull = 100;
    state.fuel = 86;
    state.score = 1850;
    state.combo = 4;
    state.maxCombo = 4;
    state.ringsCollected = 4;
    state.parcelsCollected = 2;
    state.time = 14.5;
    return state;
  }

  if (shotName === 'cockpit') {
    // Illuminated 3D Cockpit View on Final PAPI Approach to Mesa Strip 09!
    const state = createFlightState(0, seed || 7, 4850, false);
    const len = state.mission.length;
    state.phase = 'approach';
    state.cameraMode = 'cockpit';
    state.onGround = false;
    state.gearDown = true;
    state.flapIndex = 2; // Landing flaps 35°

    state.s = len - 332;
    state.x = 0.2;
    state.y = idealGlideAltitude(state.s, len);
    state.speed = 43.5; // ~85 kt stable approach speed
    state.vy = -1.95;   // -384 fpm smooth glideslope descent
    state.throttle = 0.48;
    state.pitch = -0.072; // gentle nose-down glideslope attitude framing ring + runway + PAPI!
    state.roll = 0.01;
    state.yaw = 0.0;
    state.headingDeg = 90;
    state.glideDev = 0.04;
    state.papiLamps = computePapiLamps(state.y, state.s, len);
    state.hull = 96;
    state.fuel = 68;
    state.score = 4120;
    state.combo = 6;
    state.maxCombo = 6;
    state.ringsCollected = 13;
    state.parcelsCollected = 4;
    state.time = 74.2;
    return state;
  }

  if (shotName === 'action') {
    // Leg 3 Stormfront Dusk Express: high-bank slalom with overboost, rain streaks & ring streak!
    const state = createFlightState(2, seed || 11, 5420, false);
    state.phase = 'fly';
    state.cameraMode = 'chase';
    state.onGround = false;
    state.gearDown = true;
    state.boosting = true;
    state.overboost = true;
    state.engineHeat = 0.42;

    const midRing = state.entities.find((e) => e.kind === ENTITY_KINDS.RING && e.s > 1350);
    const focusS = midRing ? midRing.s - 82 : 1420;
    const tx = midRing ? midRing.x : canyonCenterX(focusS, state.mission.length, state.seed);

    state.s = focusS;
    state.x = tx + 5.0;
    state.y = (midRing ? midRing.y : 34) + 1.8;
    state.speed = 79.5; // ~155 kt overboost sprint!
    state.throttle = 1.0;
    state.pitch = -0.03;
    state.roll = -0.42;
    state.yaw = -0.10;
    state.headingDeg = 82;
    state.hull = 88;
    state.fuel = 61;
    state.score = 3290;
    state.combo = 5;
    state.maxCombo = 5;
    state.ringsCollected = 7;
    state.parcelsCollected = 3;
    state.time = 36.8;
    addCallout(state, '+310 RING STREAK x5 · STORMFRONT EXPRESS', '#ffd27a', 2.2);
    return state;
  }

  // 'landing': Golden Hour Touchdown & Rank S Flight Debrief on Mesa Strip 09!
  const state = createFlightState(0, seed || 7, 5680, false);
  const len = state.mission.length;
  state.phase = 'landed';
  state.cameraMode = 'chase';
  state.onGround = true;
  state.gearDown = true;
  state.flapIndex = 2;

  state.s = len + 108;
  state.x = -1.2;
  state.y = CANYON.runwayElevation + 1.45;
  state.speed = 12;
  state.vy = 0;
  state.throttle = 0.12;
  state.pitch = 0.02;
  state.roll = 0;
  state.yaw = 0;
  state.headingDeg = 90;
  state.hull = 98;
  state.fuel = 66;
  state.ringsCollected = state.totalRings;
  state.parcelsCollected = 5;
  state.archesThreaded = 3;
  state.maxCombo = 8;
  state.touchdownFpm = -114;
  state.touchdownOffsetM = 1.1;
  state.landingGrade = 'PERFECT';
  state.rank = 'S';
  state.score = 5680;
  state.bestScore = 5680;
  state.papiLamps = [true, true, false, false];
  state.time = 88.4;
  return state;
}
