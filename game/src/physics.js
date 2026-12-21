// Ember Canyon Mail Run — deterministic 6-DOF-inspired aerodynamic simulation, canyon spline,
// mission entity generator (rings, arches, bridges, pillars, parcels, fuel, thermals, dust devils,
// camp drop zones), PAPI glideslope grading, and landing/crash diagnostics.
// Zero DOM or Three.js dependencies so this module can be unit-tested directly in Node.js.

import {
  STEP, AERO, CANYON, SCORE, DAMAGE, FLAP_SETTINGS, ENTITY_KINDS, MISSIONS,
  MS_TO_KNOTS, MS_TO_FPM,
} from './config.js';
import { createRng, range, clamp, lerp, smoothstep } from './random.js';

/**
 * Deterministic canyon centerline X offset at forward distance s (metres from takeoff).
 * Smoothly straightens near both the departure strip (s < 320) and destination Mesa Strip 09.
 */
export function canyonCenterX(s, missionLen, seed) {
  const phaseA = (seed % 97) * 0.13 + 0.4;
  const phaseB = (seed % 53) * 0.21 + 1.2;
  const raw = Math.sin(s * 0.00145 + phaseA) * 86 + Math.sin(s * 0.0031 + phaseB) * 34;
  const departBlend = smoothstep(80, 460, s);
  const approachBlend = 1 - smoothstep(missionLen - 1400, missionLen - 780, s);
  return raw * departBlend * approachBlend;
}

/**
 * Derivative dx/ds of canyon centerline (tangent angle of the gorge).
 */
export function canyonTangent(s, missionLen, seed) {
  const ds = 8;
  return (canyonCenterX(s + ds, missionLen, seed) - canyonCenterX(s - ds, missionLen, seed)) / (2 * ds);
}

/**
 * Half-width of the flyable canyon corridor at forward distance s.
 * Opens up into a broad mesa basin near the takeoff and landing airstrips.
 */
export function canyonHalfWidth(s, missionLen, seed) {
  const pulse = Math.sin(s * 0.0023 + seed * 0.19) * 14;
  const departOpen = (1 - smoothstep(0, 480, s)) * 46;
  const landingOpen = smoothstep(missionLen - 760, missionLen - 120, s) * 62;
  return CANYON.baseHalfWidth + pulse + departOpen + landingOpen;
}

/**
 * River centerline X offset — hugs the canyon floor, then sweeps neatly to the LEFT (-x)
 * around the elevated Mesa Airstrip plateau so the runway is 100% solid rock & tarmac.
 */
export function riverCenterX(s, missionLen, seed) {
  const cx = canyonCenterX(s, missionLen, seed);
  const departBypass = (1 - smoothstep(0, 460, s)) * -44;
  const landingBypass = smoothstep(missionLen - 420, missionLen - 60, s) * -52;
  const meander = Math.sin(s * 0.0042 + seed * 0.31) * 9;
  return cx + meander + departBypass + landingBypass;
}

/**
 * Terrain surface elevation Y (metres above waterLevel=0) at world (x, s).
 * Includes flat departure & destination mesa runways at y = CANYON.runwayElevation,
 * sculpted canyon terraces, and river channel.
 */
export function terrainElevation(x, s, missionLen, seed) {
  const cx = canyonCenterX(s, missionLen, seed);
  const halfW = canyonHalfWidth(s, missionLen, seed);
  const dx = x - cx;
  const absDx = Math.abs(dx);

  // Flat elevated Mesa Plateau for departure (s in [-120..260]) and landing (s in [missionLen-90..missionLen+runwayLength+120])
  const inDepartMesa = s <= 260;
  const inLandingMesa = s >= missionLen - 120 && s <= missionLen + CANYON.runwayLength + 180;

  let mesaMask = 0;
  if (inDepartMesa) {
    const zFade = 1 - smoothstep(140, 260, s);
    const xFade = 1 - smoothstep(26, 46, Math.abs(x));
    mesaMask = Math.max(mesaMask, zFade * xFade);
  }
  if (inLandingMesa) {
    const zLead = smoothstep(missionLen - 120, missionLen - 22, s);
    const zTail = 1 - smoothstep(missionLen + CANYON.runwayLength + 30, missionLen + CANYON.runwayLength + 160, s);
    const xFade = 1 - smoothstep(26, 48, Math.abs(x));
    mesaMask = Math.max(mesaMask, zLead * zTail * xFade);
  }

  // Natural terraced canyon cross-section
  const rdx = Math.abs(x - riverCenterX(s, missionLen, seed));
  let naturalY = 0;
  if (rdx < CANYON.riverHalfWidth) {
    naturalY = -1.6 * (1 - rdx / CANYON.riverHalfWidth);
  } else {
    const bankT = smoothstep(CANYON.riverHalfWidth, halfW * 0.84, absDx);
    const cliffT = smoothstep(halfW * 0.78, halfW * 1.48, absDx);
    const step1 = smoothstep(halfW * 0.92, halfW * 1.12, absDx) * 44;
    const step2 = smoothstep(halfW * 1.18, halfW * 1.44, absDx) * 68;
    const ridgeNoise =
      Math.sin(s * 0.011 + x * 0.025 + seed) * 11 +
      Math.cos(s * 0.024 - x * 0.018) * 6;
    naturalY = bankT * 18 + cliffT * 46 + step1 + step2 + ridgeNoise * cliffT;
    naturalY = Math.max(1.2, naturalY);
  }

  if (mesaMask > 0.001) {
    return lerp(naturalY, CANYON.runwayElevation, mesaMask);
  }
  return naturalY;
}

/**
 * Compute ideal PAPI glideslope altitude at distance s before runway threshold.
 */
export function idealGlideAltitude(s, missionLen) {
  const aimPointS = missionLen + CANYON.papiDistFromThreshold;
  const distToAim = Math.max(0, aimPointS - s);
  const slopeRad = (CANYON.glideslopeDeg * Math.PI) / 180;
  return CANYON.runwayElevation + distToAim * Math.tan(slopeRad);
}

/**
 * Returns 4 booleans (true = WHITE / above, false = RED / below) for real 4-lamp PAPI box.
 */
export function computePapiLamps(planeY, planeS, missionLen) {
  const aimS = missionLen + CANYON.papiDistFromThreshold;
  const dist = Math.max(12, aimS - planeS);
  const angleDeg = (Math.atan2(Math.max(0, planeY - CANYON.runwayElevation), dist) * 180) / Math.PI;
  const target = CANYON.glideslopeDeg;
  // Standard PAPI thresholds around nominal glideslope
  const thresholds = [target - 1.0, target - 0.35, target + 0.35, target + 1.0];
  return thresholds.map((th) => angleDeg >= th);
}

/**
 * Generate seeded entities and dramatic 3D landmarks for a mission sortie.
 */
export function generateMissionEntities(mission, seed) {
  const rng = createRng((seed * 7919 + mission.seedOffset * 131) >>> 0);
  const entities = [];
  let idCounter = 1;
  const len = mission.length;

  // Hand-placed scenic natural sandstone arches & timber trestle bridges along the gorge
  const archPositions = [
    Math.round(len * 0.16),
    Math.round(len * 0.44),
    Math.round(len * 0.71),
  ];
  for (const s of archPositions) {
    const cx = canyonCenterX(s, len, seed);
    entities.push({
      id: idCounter++,
      kind: ENTITY_KINDS.ARCH,
      x: cx,
      y: 0,
      s,
      span: 66 + rng() * 14,
      height: 54 + rng() * 14,
      passed: false,
      active: true,
    });
  }

  const bridgePositions = [
    Math.round(len * 0.29),
    Math.round(len * 0.58),
  ];
  for (const s of bridgePositions) {
    const cx = canyonCenterX(s, len, seed);
    entities.push({
      id: idCounter++,
      kind: ENTITY_KINDS.BRIDGE,
      x: cx,
      y: 26 + rng() * 8,
      s,
      span: 132,
      active: true,
    });
  }

  // Delivery rings spaced cleanly along the canyon, plus one final approach guide ring!
  let s = 380;
  let ringNum = 0;
  while (s < len - 420) {
    const cx = canyonCenterX(s, len, seed);
    const hw = canyonHalfWidth(s, len, seed);
    // Align ring neatly inside any nearby sandstone arch!
    const nearArch = entities.find((e) => e.kind === ENTITY_KINDS.ARCH && Math.abs(e.s - s) < 120);
    const ringX = nearArch ? nearArch.x : cx + range(rng, -hw * 0.36, hw * 0.36);
    const ringY = nearArch ? 28 + rng() * 6 : range(rng, 24, 54);
    ringNum++;
    entities.push({
      id: idCounter++,
      kind: ENTITY_KINDS.RING,
      x: ringX,
      y: ringY,
      s: nearArch ? nearArch.s - 10 : s,
      radius: 15.5,
      index: ringNum,
      collected: false,
      missed: false,
      active: true,
    });

    // Place risk/reward mail parcel or fuel drum between rings
    const midS = s + range(rng, 105, 165);
    if (midS < len - 520) {
      const mcx = canyonCenterX(midS, len, seed);
      const mhw = canyonHalfWidth(midS, len, seed);
      const rollPick = rng();
      if (rollPick < 0.42) {
        // Low-river mail parcel (risk/reward swoop!)
        entities.push({
          id: idCounter++,
          kind: ENTITY_KINDS.PARCEL,
          x: riverCenterX(midS, len, seed) + range(rng, -10, 10),
          y: range(rng, 13, 21),
          s: midS,
          radius: 11.5,
          collected: false,
          active: true,
        });
      } else if (rollPick < 0.72) {
        // Reserve fuel drum (off-center tactical choice)
        const side = rng() > 0.5 ? 1 : -1;
        entities.push({
          id: idCounter++,
          kind: ENTITY_KINDS.FUEL,
          x: mcx + side * range(rng, 16, mhw * 0.46),
          y: range(rng, 22, 42),
          s: midS,
          radius: 11.5,
          collected: false,
          active: true,
        });
      } else if (mission.hasThermals) {
        // Rising thermal updraft column (free altitude & energy!)
        entities.push({
          id: idCounter++,
          kind: ENTITY_KINDS.THERMAL,
          x: mcx + range(rng, -mhw * 0.35, mhw * 0.35),
          y: 26,
          s: midS,
          radius: 20,
          active: true,
          used: false,
        });
      }
    }

    // Hoodoo rock pillars & dust devils (never blocking an arch or ring!)
    const hazS = s + range(rng, 130, 210);
    if (hazS < len - 680) {
      const hcx = canyonCenterX(hazS, len, seed);
      const hhw = canyonHalfWidth(hazS, len, seed);
      const nearLandmark = entities.some((e) => Math.abs(e.s - hazS) < 90);
      if (!nearLandmark && rng() < 0.72 * mission.hazardScale) {
        const side = rng() > 0.5 ? 1 : -1;
        const px = hcx + side * range(rng, 18, hhw * 0.54);
        if (rng() < 0.68) {
          entities.push({
            id: idCounter++,
            kind: ENTITY_KINDS.PILLAR,
            x: px,
            y: 0,
            s: hazS,
            radius: 7.5 + rng() * 3.5,
            height: 44 + rng() * 36,
            hit: false,
            active: true,
          });
        } else {
          entities.push({
            id: idCounter++,
            kind: ENTITY_KINDS.DUST,
            x: hcx + range(rng, -hhw * 0.35, hhw * 0.35),
            y: 0,
            s: hazS,
            radius: 14,
            height: 62,
            spinPhase: rng() * Math.PI * 2,
            hit: false,
            active: true,
          });
        }
      }
    }

    // Emergency Canyon Camp drop zone on Leg 3 & 4
    if (mission.hasCamps && ringNum % 3 === 0 && s < len - 750) {
      const campS = s + 120;
      const ccx = canyonCenterX(campS, len, seed);
      entities.push({
        id: idCounter++,
        kind: ENTITY_KINDS.CAMP,
        x: ccx + 24,
        y: 6,
        s: campS,
        radius: 26,
        delivered: false,
        active: true,
      });
    }

    s += range(rng, 285, 345);
  }

  // Final Approach Alignment Ring framed cleanly before Mesa Strip 09!
  const appRingS = len - 235;
  ringNum++;
  entities.push({
    id: idCounter++,
    kind: ENTITY_KINDS.RING,
    x: 0,
    y: idealGlideAltitude(appRingS, len),
    s: appRingS,
    radius: 16.5,
    index: ringNum,
    isApproachRing: true,
    collected: false,
    missed: false,
    active: true,
  });

  entities.sort((a, b) => a.s - b.s);
  return { entities, totalRings: ringNum };
}

/**
 * Create initial mission flight state positioned cleanly on Departure Mesa Strip.
 */
export function createFlightState(missionIndex = 0, seed = 7, bestScore = 0, freeFlight = false) {
  const idx = clamp(missionIndex, 0, MISSIONS.length - 1);
  const mission = MISSIONS[idx];
  const { entities, totalRings } = generateMissionEntities(mission, seed);

  return {
    missionIndex: idx,
    mission,
    seed,
    freeFlight,
    phase: 'title', // 'title' | 'takeoff' | 'fly' | 'approach' | 'rollout' | 'landed' | 'over'
    time: 0,
    x: 0,
    y: CANYON.runwayElevation + 1.5,
    s: 28,
    vx: 0,
    vy: 0,
    speed: 36,
    throttle: 0.72,
    overboost: false,
    boosting: false,
    braking: false,
    engineHeat: 0,
    overheated: false,
    pitch: 0.04,
    roll: 0,
    yaw: 0,
    headingDeg: 90,
    flapIndex: 0,
    gearDown: true,
    onGround: true,
    stalling: false,
    invulnTimer: 0,
    hull: AERO.hullMax,
    fuel: AERO.fuelMax,
    windX: mission.windX,
    score: 0,
    bestScore,
    combo: 0,
    maxCombo: 0,
    ringsCollected: 0,
    totalRings,
    parcelsCollected: 0,
    campsDelivered: 0,
    archesThreaded: 0,
    glideDev: 0,
    papiLamps: [true, true, false, false],
    touchdownFpm: 0,
    touchdownOffsetM: 0,
    landingGrade: '',
    rank: '',
    endReason: '',
    cameraMode: 'chase',
    shake: 0,
    flashTimer: 0,
    flashColor: '#ffb84d',
    callouts: [],
    events: [],
    entities,
  };
}

export function addCallout(state, text, color = '#ffd27a', duration = 1.8) {
  state.callouts.push({ text, color, life: duration, maxLife: duration });
  if (state.callouts.length > 4) state.callouts.shift();
}

export function startSortie(state) {
  state.phase = 'takeoff';
  state.time = 0;
  state.x = 0;
  state.y = CANYON.runwayElevation + 1.45;
  state.s = 24;
  state.vx = 0;
  state.vy = 0;
  state.speed = 24;
  state.throttle = 0.82;
  state.pitch = 0.02;
  state.roll = 0;
  state.yaw = 0;
  state.flapIndex = 1; // Takeoff flaps 15°
  state.gearDown = true;
  state.onGround = true;
  state.hull = AERO.hullMax;
  state.fuel = AERO.fuelMax;
  state.engineHeat = 0;
  state.overheated = false;
  state.score = 0;
  state.combo = 0;
  state.maxCombo = 0;
  state.ringsCollected = 0;
  state.parcelsCollected = 0;
  state.campsDelivered = 0;
  state.archesThreaded = 0;
  state.endReason = '';
  state.landingGrade = '';
  state.rank = '';
  state.callouts = [];
  addCallout(state, `${state.mission.code} · ${state.mission.name.toUpperCase()}`, '#ffd27a', 2.6);
}

/**
 * Pure autopilot control generator for smooth title canyon flyby and deterministic verification flights.
 */
export function computeAutopilotInput(state) {
  const len = state.mission.length;
  const cx = canyonCenterX(state.s + 180, len, state.seed);
  const nextRing = state.entities.find(
    (e) => e.kind === ENTITY_KINDS.RING && !e.collected && !e.missed && e.s > state.s - 10
  );

  let targetX = cx;
  let targetY = 36;
  let throttleDelta = 0;
  let brake = false;

  if (state.phase === 'takeoff') {
    targetX = 0;
    targetY = 34;
    throttleDelta = 1;
  } else if (state.phase === 'approach' || state.s > len - 950) {
    targetX = state.s > len - 820 ? 0 : canyonCenterX(state.s + 120, len, state.seed);
    targetY = state.s >= len - 60
      ? CANYON.runwayElevation + 0.2
      : Math.max(CANYON.runwayElevation + 0.8, idealGlideAltitude(state.s + 24, len) - 1.4);
    if (state.speed > 43) brake = true;
    throttleDelta = state.speed > 41 ? -0.6 : 0.2;
  } else if (state.phase === 'rollout') {
    targetX = 0;
    targetY = CANYON.runwayElevation + 1.4;
    brake = true;
    throttleDelta = -1;
  } else if (nextRing && nextRing.s - state.s < 460) {
    targetX = nextRing.x;
    targetY = nextRing.y;
  }

  const errX = targetX - state.x;
  const desiredBank = clamp(errX * 0.022, -0.65, 0.65);
  const rollCmd = clamp((desiredBank - state.roll) * 2.6, -1, 1);

  const errY = targetY - state.y;
  const desiredPitch = clamp(errY * 0.016, -0.32, 0.32);
  const pitchCmd = clamp((desiredPitch - state.pitch) * 3.0, -1, 1);

  return {
    pitch: pitchCmd,
    roll: rollCmd,
    yaw: clamp(errX * 0.015, -0.5, 0.5),
    throttleDelta,
    overboost: false,
    brake,
  };
}

/**
 * Advance the flight simulation by exactly one fixed step (dt = STEP = 1/60s).
 * Returns event list (for Audio / Particles) cleanly decoupled from rendering.
 */
export function stepFlight(state, input, dt = STEP) {
  state.events = [];
  if (state.phase === 'landed' || state.phase === 'over') {
    state.time += dt;
    state.shake = Math.max(0, state.shake - dt * 2.5);
    return state.events;
  }

  state.time += dt;
  state.invulnTimer = Math.max(0, state.invulnTimer - dt);
  state.shake = Math.max(0, state.shake - dt * 2.8);
  state.flashTimer = Math.max(0, state.flashTimer - dt);

  for (let i = state.callouts.length - 1; i >= 0; i--) {
    state.callouts[i].life -= dt;
    if (state.callouts[i].life <= 0) state.callouts.splice(i, 1);
  }

  // Title background flyby uses smooth scenic autopilot
  const ctrl = state.phase === 'title' ? computeAutopilotInput(state) : input;
  const mission = state.mission;
  const len = mission.length;

  // Dynamic crosswind with smooth canyon gust waves
  state.windX = mission.windX + Math.sin(state.time * 0.45 + state.s * 0.004) * mission.windGust;

  // Throttle & Overboost heat management
  if (ctrl.throttleDelta) {
    state.throttle = clamp(state.throttle + ctrl.throttleDelta * 0.55 * dt, 0, 1);
  }
  const wantsBoost = Boolean(ctrl.overboost) && !state.overheated && state.fuel > 0 && !state.onGround;
  state.boosting = wantsBoost;
  if (wantsBoost) {
    state.engineHeat = clamp(state.engineHeat + AERO.heatBuildRate * dt, 0, 1);
    if (state.engineHeat >= 0.99) {
      state.overheated = true;
      addCallout(state, 'ENGINE OVERHEAT · COOLING', '#ff7a59', 1.8);
    }
  } else {
    state.engineHeat = clamp(state.engineHeat - AERO.heatCoolRate * dt, 0, 1);
    if (state.overheated && state.engineHeat < 0.45) state.overheated = false;
  }
  state.braking = Boolean(ctrl.brake);

  // Fuel consumption (free flight keeps reserve fuel >= 15)
  if (state.phase !== 'title' && state.phase !== 'rollout') {
    const burnRate = state.boosting
      ? AERO.fuelBurnBoost
      : lerp(AERO.fuelBurnIdle, AERO.fuelBurnCruise, state.throttle);
    state.fuel = Math.max(state.freeFlight ? 15 : 0, state.fuel - burnRate * dt);
  }
  const hasPower = state.fuel > 0.01;
  const flap = FLAP_SETTINGS[state.flapIndex] || FLAP_SETTINGS[0];

  // Control response & aerodynamic authority
  const speedFactor = clamp(state.speed / 44, 0.35, 1.15);
  if (state.onGround) {
    state.roll = lerp(state.roll, 0, 10 * dt);
    state.yaw = clamp(state.yaw + (ctrl.yaw || ctrl.roll || 0) * 0.65 * dt, -0.35, 0.35);
    const targetPitch = state.phase === 'takeoff' && state.speed >= AERO.rotationSpeed
      ? clamp(ctrl.pitch * 0.32 + 0.14, 0, 0.32)
      : 0.02;
    state.pitch = lerp(state.pitch, targetPitch, 6 * dt);
  } else {
    const targetRoll = clamp(state.roll + (ctrl.roll || 0) * AERO.rollRate * speedFactor * dt, -AERO.maxBank, AERO.maxBank);
    // Gentle self-leveling when pilot releases roll input
    state.roll = Math.abs(ctrl.roll || 0) < 0.04 ? lerp(state.roll, 0, 1.35 * dt) : targetRoll;

    const targetPitch = clamp(state.pitch + (ctrl.pitch || 0) * AERO.pitchRate * speedFactor * dt, -AERO.maxPitch, AERO.maxPitch);
    state.pitch = Math.abs(ctrl.pitch || 0) < 0.04 ? lerp(state.pitch, 0, 0.9 * dt) : targetPitch;

    const yawTarget = clamp((ctrl.yaw || 0) * 0.42 + state.roll * 0.28, -0.58, 0.58);
    state.yaw = lerp(state.yaw, yawTarget, 4.5 * dt);
  }

  // Thrust, drag, gravity energy exchange & braking
  const targetAirspeed = hasPower
    ? (state.boosting ? AERO.overboostSpeed : lerp(AERO.minSpeed + 8, AERO.maxThrottleSpeed, state.throttle)) * (1 - flap.dragAdd)
    : AERO.minSpeed * 0.9;

  const accel = state.boosting ? AERO.overboostAccel : AERO.thrustAccel;
  if (state.speed < targetAirspeed) {
    state.speed += Math.min(targetAirspeed - state.speed, accel * dt);
  } else {
    state.speed -= Math.min(state.speed - targetAirspeed, (accel * 0.55) * dt);
  }

  // Gravity exchange: climbing trades speed, diving accelerates
  if (!state.onGround) {
    state.speed -= Math.sin(state.pitch) * AERO.gravityEnergy * dt;
  }
  if (state.braking) {
    const decel = state.onGround ? AERO.wheelBrakeDecel : AERO.brakeDecel;
    state.speed -= decel * dt;
  }
  state.speed = clamp(state.speed, state.onGround ? 0 : 14, AERO.overboostSpeed + 8);

  // Stall aerodynamics
  const knots = state.speed * MS_TO_KNOTS;
  state.stalling = !state.onGround && knots < flap.stallKnots && state.phase !== 'title';
  if (state.stalling) {
    state.pitch = lerp(state.pitch, -0.26, 2.2 * dt);
    state.shake = Math.max(state.shake, 0.28);
    if (Math.floor(state.time * 4) !== Math.floor((state.time - dt) * 4)) {
      state.events.push({ type: 'stall_beep' });
    }
  }

  // 3D velocity integration (forward s, lateral x, altitude y)
  const liftFactor = clamp((knots / Math.max(28, flap.stallKnots)) + flap.liftBonus, 0.4, 1.35);
  const lateralFromBank = Math.sin(state.roll) * AERO.maxLateralSpeed * (state.speed / AERO.cruiseSpeed);
  const lateralFromRudder = (ctrl.yaw || 0) * 11.5;
  const windPush = state.onGround ? state.windX * 0.08 : state.windX * 0.42;

  state.vx = state.onGround
    ? clamp((ctrl.roll || ctrl.yaw || 0) * 12, -14, 14)
    : clamp(lateralFromBank + lateralFromRudder + windPush, -44, 44);

  const forwardSpeed = Math.max(state.onGround ? 0 : 12, state.speed * Math.cos(state.pitch));
  let verticalVel = state.onGround ? 0 : Math.sin(state.pitch) * state.speed * clamp(liftFactor, 0.65, 1.25);
  if (state.stalling) verticalVel -= 5.8;
  if (!hasPower && !state.onGround) verticalVel -= 3.2;

  // Liftoff transition during takeoff roll
  if (state.phase === 'takeoff' && state.onGround) {
    if (state.speed >= AERO.rotationSpeed && (ctrl.pitch > 0.12 || state.s > 165)) {
      state.onGround = false;
      state.pitch = 0.16;
      verticalVel = 7.5;
      state.phase = 'fly';
      state.gearDown = true;
      state.events.push({ type: 'liftoff' });
      addCallout(state, 'AIRBORNE · FOLLOW THE BRASS RINGS', '#7ee898', 2.0);
    }
  }

  state.vy = verticalVel;
  state.s += forwardSpeed * dt;
  state.x += state.vx * dt;
  state.y = clamp(state.y + state.vy * dt, -4, AERO.ceiling);

  // Heading in aviation degrees (090 = straight East along runway 09)
  const trackAngleDeg = (Math.atan2(state.vx, Math.max(10, forwardSpeed)) * 180) / Math.PI;
  state.headingDeg = (90 + trackAngleDeg + 360) % 360;

  // Title loop wraps smoothly around scenic gorge segment
  if (state.phase === 'title') {
    state.onGround = false;
    state.y = Math.max(24, state.y);
    if (state.s > len - 900) state.s = 320;
    return state.events;
  }

  // Approach transition & PAPI glidepath update
  if (state.phase === 'fly' && !state.freeFlight && state.s >= len - CANYON.approachStartDist) {
    state.phase = 'approach';
    state.gearDown = true;
    state.events.push({ type: 'approach' });
    addCallout(state, 'FINAL APPROACH · MESA STRIP 09 · DEPLOY FLAPS [F]', '#7ee898', 3.0);
  }
  if (state.phase === 'approach') {
    const idealY = idealGlideAltitude(state.s, len);
    state.glideDev = clamp((state.y - idealY) / 18, -1.5, 1.5);
    state.papiLamps = computePapiLamps(state.y, state.s, len);
  }

  // Free flight loops back smoothly when past destination
  if (state.freeFlight && state.s > len + 360) {
    state.s = 280;
    state.x = canyonCenterX(state.s, len, state.seed);
    state.y = 48;
  }

  // Entity interactions (rings, parcels, fuel, thermals, dust devils, pillars, arches, camps)
  for (const e of state.entities) {
    if (!e.active) continue;
    const ds = Math.abs(e.s - state.s);
    if (ds > 48) {
      // Mark missed rings cleanly to reset combo
      if (e.kind === ENTITY_KINDS.RING && !e.collected && !e.missed && state.s > e.s + 26) {
        e.missed = true;
        if (state.combo > 0) {
          state.combo = 0;
          addCallout(state, 'RING MISSED · COMBO RESET', '#ffaa78', 1.2);
        }
      }
      continue;
    }

    if (e.kind === ENTITY_KINDS.RING && !e.collected && ds < 16) {
      const dist2D = Math.hypot(state.x - e.x, state.y - e.y);
      if (dist2D <= e.radius + 3.2) {
        e.collected = true;
        state.ringsCollected++;
        state.combo++;
        state.maxCombo = Math.max(state.maxCombo, state.combo);
        const pts = SCORE.ringBase + (state.combo - 1) * SCORE.ringComboStep;
        state.score += pts;
        state.flashTimer = 0.22;
        state.flashColor = '#ffd27a';
        state.events.push({ type: 'ring', combo: state.combo, x: e.x, y: e.y, s: e.s });
        addCallout(state, `+${pts} RING STREAK x${state.combo}`, '#ffd27a', 1.6);
      }
    } else if (e.kind === ENTITY_KINDS.PARCEL && !e.collected && ds < 15) {
      if (Math.hypot(state.x - e.x, state.y - e.y) <= e.radius + 3.5) {
        e.collected = true;
        state.parcelsCollected++;
        state.score += SCORE.parcel;
        state.events.push({ type: 'parcel', x: e.x, y: e.y, s: e.s });
        addCallout(state, `+${SCORE.parcel} MAIL POUCH SCOOPED`, '#ffcf87', 1.6);
      }
    } else if (e.kind === ENTITY_KINDS.FUEL && !e.collected && ds < 15) {
      if (Math.hypot(state.x - e.x, state.y - e.y) <= e.radius + 3.5) {
        e.collected = true;
        state.fuel = Math.min(AERO.fuelMax, state.fuel + 38);
        state.score += SCORE.fuelPickup;
        state.events.push({ type: 'fuel', x: e.x, y: e.y, s: e.s });
        addCallout(state, '+38% RESERVE FUEL', '#86f29c', 1.6);
      }
    } else if (e.kind === ENTITY_KINDS.THERMAL && ds < e.radius) {
      if (Math.abs(state.x - e.x) < e.radius && state.y < 115) {
        state.y = Math.min(AERO.ceiling, state.y + 15.5 * dt);
        state.speed = Math.min(AERO.overboostSpeed, state.speed + 4.5 * dt);
        if (!e.used) {
          e.used = true;
          state.score += SCORE.thermalRide;
          state.events.push({ type: 'thermal' });
          addCallout(state, `+${SCORE.thermalRide} THERMAL UPDRAFT LIFT`, '#90e8ff', 1.6);
        }
      }
    } else if (e.kind === ENTITY_KINDS.ARCH && !e.passed && ds < 12) {
      const dx = Math.abs(state.x - e.x);
      if (dx < e.span * 0.38 && state.y < e.height - 6 && state.y > 4) {
        e.passed = true;
        state.archesThreaded++;
        state.score += SCORE.archBonus;
        state.events.push({ type: 'arch' });
        addCallout(state, `+${SCORE.archBonus} STONE ARCH THREADED`, '#ffe184', 1.8);
      } else if (dx < e.span * 0.56 && Math.abs(state.y - e.height) < 8 && state.invulnTimer <= 0) {
        e.passed = true;
        applyDamage(state, DAMAGE.archClip, 'Clipped Sandstone Arch');
      }
    } else if (e.kind === ENTITY_KINDS.CAMP && !e.delivered && ds < e.radius) {
      if (Math.abs(state.x - e.x) < e.radius + 10 && state.y < 42) {
        e.delivered = true;
        state.campsDelivered++;
        state.score += SCORE.dropZone;
        state.events.push({ type: 'parcel', x: e.x, y: e.y, s: e.s });
        addCallout(state, `+${SCORE.dropZone} CAMP AIRDROP DELIVERED`, '#ffb366', 1.8);
      }
    } else if (e.kind === ENTITY_KINDS.PILLAR && !e.hit && ds < e.radius + 4) {
      if (Math.abs(state.x - e.x) < e.radius + 3.8 && state.y < e.height + 2) {
        e.hit = true;
        if (state.invulnTimer <= 0) {
          applyDamage(state, DAMAGE.pillar, 'Struck Sandstone Pillar');
        }
      }
    } else if (e.kind === ENTITY_KINDS.DUST && ds < e.radius + 3) {
      if (Math.abs(state.x - e.x) < e.radius + 4 && state.y < e.height) {
        const pushDir = state.x >= e.x ? 1 : -1;
        state.x += pushDir * 24 * dt;
        state.roll = clamp(state.roll + pushDir * 0.9 * dt, -AERO.maxBank, AERO.maxBank);
        state.shake = Math.max(state.shake, 0.45);
        if (!e.hit && state.invulnTimer <= 0) {
          e.hit = true;
          applyDamage(state, DAMAGE.dustDevil, 'Buffeted by Dust Devil');
        }
      }
    }
  }

  // Canyon wall proximity scrape & terrain / runway collision
  const cx = canyonCenterX(state.s, len, state.seed);
  const hw = canyonHalfWidth(state.s, len, state.seed);
  const wallLimit = hw * 0.88;
  if (Math.abs(state.x - cx) > wallLimit && state.y < 140) {
    state.x = cx + Math.sign(state.x - cx) * wallLimit;
    state.hull = Math.max(0, state.hull - DAMAGE.wallScrapePerSec * dt);
    state.shake = Math.max(state.shake, 0.4);
    if (state.hull <= 0) {
      triggerCrash(state, 'Scraped into Ember Canyon sandstone wall');
      return state.events;
    }
  }

  // Runway touchdown & rollout logic on Destination Mesa Strip 09
  const onRunwayZ = state.s >= len - 8 && state.s <= len + CANYON.runwayLength + 12;
  const onRunwayX = Math.abs(state.x) <= CANYON.runwayHalfWidth + 1.5;

  if (state.phase === 'rollout') {
    state.y = CANYON.runwayElevation + 1.45;
    state.onGround = true;
    state.vy = 0;
    state.speed = Math.max(0, state.speed - (AERO.wheelBrakeDecel + 6) * dt);
    if (state.speed <= 2.5 || state.s >= len + CANYON.runwayLength - 18) {
      finalizeLanding(state);
    }
    return state.events;
  }

  if (onRunwayZ && onRunwayX && !state.onGround && state.y <= CANYON.runwayElevation + 2.4 && state.phase !== 'takeoff') {
    const fpm = Math.round(state.vy * MS_TO_FPM);
    const absFpm = Math.abs(fpm);
    const bankDeg = Math.abs((state.roll * 180) / Math.PI);
    state.touchdownFpm = fpm;
    state.touchdownOffsetM = Math.abs(state.x);

    if (absFpm > 680 || bankDeg > 28) {
      triggerCrash(state, `Hard touchdown (${fpm} fpm, ${Math.round(bankDeg)}° bank) on Strip 09`);
      return state.events;
    }

    state.onGround = true;
    state.y = CANYON.runwayElevation + 1.45;
    state.vy = 0;
    state.roll = 0;
    state.pitch = 0.02;
    state.phase = 'rollout';
    state.events.push({ type: 'touchdown', fpm });

    if (absFpm <= 240 && state.touchdownOffsetM <= 6.0) {
      state.landingGrade = 'PERFECT';
      state.score += SCORE.landingPerfect;
      addCallout(state, `PERFECT TOUCHDOWN (${fpm} FPM) +${SCORE.landingPerfect}`, '#7ee898', 2.8);
    } else if (absFpm <= 440 && state.touchdownOffsetM <= 11.5) {
      state.landingGrade = 'GOOD';
      state.score += SCORE.landingGood;
      addCallout(state, `GOOD TOUCHDOWN (${fpm} FPM) +${SCORE.landingGood}`, '#ffd27a', 2.6);
    } else {
      state.landingGrade = 'ROUGH';
      state.score += SCORE.landingRough;
      state.hull = Math.max(1, state.hull - DAMAGE.roughLanding);
      state.shake = 0.55;
      addCallout(state, `ROUGH TOUCHDOWN (${fpm} FPM) -${DAMAGE.roughLanding} HULL`, '#ff9466', 2.6);
    }
    return state.events;
  }

  // Overshot the destination runway completely
  if (!state.freeFlight && state.s > len + CANYON.runwayLength + 95) {
    triggerCrash(state, 'Overshot Mesa Strip 09 into the eastern gorge');
    return state.events;
  }

  // River / ground impact check when airborne
  if (!state.onGround) {
    const groundY = terrainElevation(state.x, state.s, len, state.seed);
    if (state.y <= Math.max(CANYON.waterLevel + 1.2, groundY + 1.3)) {
      const reason = groundY <= 0.5
        ? 'Splashdown in the Ember Canyon river'
        : 'Terrain impact along the canyon rim';
      triggerCrash(state, reason);
      return state.events;
    }
  }

  // Out of fuel glider failure when hitting low speed near ground
  if (!state.freeFlight && state.fuel <= 0 && state.speed < 20 && state.y < 14) {
    triggerCrash(state, 'Fuel exhausted before reaching Mesa Strip 09');
  }

  return state.events;
}

function applyDamage(state, amount, label) {
  state.hull = Math.max(0, state.hull - amount);
  state.invulnTimer = AERO.invulnerableSec;
  state.shake = 0.72;
  state.flashTimer = 0.35;
  state.flashColor = '#ff5a4d';
  state.combo = 0;
  state.events.push({ type: 'hit', amount });
  addCallout(state, `${label.toUpperCase()} (-${amount} HULL)`, '#ff6c5c', 1.9);
  if (state.hull <= 0) {
    triggerCrash(state, `${label} — airframe lost`);
  }
}

function triggerCrash(state, reason) {
  state.phase = 'over';
  state.endReason = reason;
  state.shake = 0.9;
  state.flashTimer = 0.45;
  state.flashColor = '#ff4840';
  state.bestScore = Math.max(state.bestScore, state.score);
  state.events.push({ type: 'crash' });
}

function finalizeLanding(state) {
  state.phase = 'landed';
  const fuelBonus = Math.round(state.fuel * SCORE.fuelRemainingMult);
  const hullBonus = Math.round(state.hull * SCORE.hullRemainingMult);
  state.score += fuelBonus + hullBonus;
  state.bestScore = Math.max(state.bestScore, state.score);

  const ringRatio = state.totalRings > 0 ? state.ringsCollected / state.totalRings : 1;
  if (state.landingGrade === 'PERFECT' && ringRatio >= 0.75 && state.hull >= 75) {
    state.rank = 'S';
  } else if (state.landingGrade !== 'ROUGH' && ringRatio >= 0.5) {
    state.rank = 'A';
  } else if (ringRatio >= 0.25) {
    state.rank = 'B';
  } else {
    state.rank = 'C';
  }
  state.events.push({ type: 'mission_complete', rank: state.rank });
}
