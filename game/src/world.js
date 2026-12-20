// Ember Canyon Mail Run — the flight model and the leg rules, with no drawing and no browser
// in it. A biplane courier flies a winding river canyon: thread the delivery rings, collect
// mail parcels and fuel, dodge rock pillars and dust devils, then line up on the runway strip
// at the end of each leg and put her down gently. step() advances one fixed step and returns
// what happened as bit flags, so the caller can react without the world knowing about screens
// or sound. Nothing here allocates after createWorld returns.

import { DAMAGE, ENTITY, KIND_DUST, KIND_FUEL, KIND_PARCEL, KIND_PILLAR, KIND_RING, LEG, PLANE, SCORE } from './config.js';

export const EVENT_RING = 1;
export const EVENT_PARCEL = 2;
export const EVENT_FUEL = 4;
export const EVENT_HIT = 8;
export const EVENT_MISS = 16;
export const EVENT_LAND = 32;
export const EVENT_LEGDONE = 64;
export const EVENT_OVER = 128;

export const PHASE_TAKEOFF = 'takeoff';
export const PHASE_FLY = 'fly';
export const PHASE_APPROACH = 'approach';
export const PHASE_LANDED = 'landed';
export const PHASE_OVER = 'over';

export const GRADE_PERFECT = 'Perfect';
export const GRADE_GOOD = 'Good';
export const GRADE_ROUGH = 'Rough';

/** The canyon centreline's lateral offset at distance z: two lazy sines, a river's meander. */
export function canyonCenter(z) {
  return 64 * Math.sin(z * 0.00085) + 38 * Math.sin(z * 0.0021 + 1.7);
}

/** Half the canyon's width at z, metres from centreline to either wall foot. */
export function canyonHalfWidth(z) {
  return 152 + 42 * Math.sin(z * 0.0011 + 0.5);
}

/** Wall height at z: flying above it is safe from scrapes, below it the walls bite. */
export function wallHeight(z) {
  return 118 + 26 * Math.sin(z * 0.0016 + 2.2);
}

function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function createWorld(random) {
  const plane = {
    x: 0, y: 0, z: 0, vx: 0, vy: 0, speed: 0,
    bank: 0, pitch: 0, heading: 0,
    hull: PLANE.hull, fuel: PLANE.fuel, invulnerable: 0,
  };
  const items = [];
  for (let index = 0; index < ENTITY.poolSize; index += 1) {
    items.push({ active: false, kind: KIND_RING, x: 0, y: 0, z: 0, height: 0, phase: 0, done: false });
  }
  const state = {
    plane, items,
    phase: PHASE_TAKEOFF,
    score: 0, combo: 0, bestCombo: 0,
    rings: 0, ringsSeen: 0, parcels: 0,
    leg: 1, legZ: 0, legRings: 0, legParcels: 0,
    time: 0, spawnZ: 0, wind: 0,
    landingGrade: '', landingBonus: 0, overReason: '',
    message: '', messageTime: 0,
  };

  function runwayZ() {
    return (state.leg - 1) * LEG.length + LEG.length;
  }

  function runwayX() {
    return canyonCenter(runwayZ());
  }

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) if (!items[index].active) return items[index];
    return null;
  }

  function spawnOne(z) {
    const item = freeItem();
    if (item === null) return;
    const roll = random();
    const centre = canyonCenter(z);
    const half = canyonHalfWidth(z);
    item.active = true;
    item.done = false;
    item.z = z;
    item.phase = random() * Math.PI * 2;
    if (roll < 0.5) {
      item.kind = KIND_RING;
      item.x = centre + (random() * 2 - 1) * (half - 62);
      item.y = 26 + random() * 82;
      item.height = 0;
    } else if (roll < 0.71) {
      item.kind = KIND_PILLAR;
      item.x = centre + (random() * 2 - 1) * (half - 30);
      item.height = 30 + random() * 66;
      item.y = item.height;
    } else if (roll < 0.83) {
      item.kind = KIND_PARCEL;
      item.x = centre + (random() * 2 - 1) * (half - 55);
      item.y = 22 + random() * 76;
      item.height = 0;
    } else if (roll < 0.89) {
      item.kind = KIND_FUEL;
      item.x = centre + (random() * 2 - 1) * (half - 55);
      item.y = 24 + random() * 64;
      item.height = 0;
    } else {
      item.kind = KIND_DUST;
      item.x = centre + (random() * 2 - 1) * (half - 45);
      item.y = 40;
      item.height = 90;
    }
  }

  function fillAhead() {
    const horizon = plane.z + ENTITY.spawnAhead;
    const stop = Math.min(horizon, runwayZ() - 700);
    while (state.spawnZ < stop) {
      spawnOne(state.spawnZ);
      const density = 1 - Math.min(0.35, (state.leg - 1) * 0.06);
      state.spawnZ += (ENTITY.spawnGapMin + random() * (ENTITY.spawnGapMax - ENTITY.spawnGapMin)) * density;
    }
    for (const item of items) {
      if (item.active && item.z < plane.z - 80) item.active = false;
    }
  }

  function say(text) {
    state.message = text;
    state.messageTime = 2.2;
  }

  function resetLeg(keepScore) {
    plane.x = canyonCenter(plane.z);
    plane.y = 0;
    plane.vx = 0;
    plane.vy = 0;
    plane.speed = 0;
    plane.bank = 0;
    plane.pitch = 0;
    plane.invulnerable = 0;
    state.phase = PHASE_TAKEOFF;
    state.legZ = 0;
    state.legRings = 0;
    state.legParcels = 0;
    state.combo = 0;
    state.landingGrade = '';
    state.landingBonus = 0;
    state.spawnZ = plane.z + 520;
    state.wind = state.leg >= 2 ? (state.leg % 2 === 0 ? 4.5 : -4.5) : 0;
    for (const item of items) item.active = false;
    if (!keepScore) {
      state.score = 0;
      state.rings = 0;
      state.ringsSeen = 0;
      state.parcels = 0;
      state.bestCombo = 0;
      state.leg = 1;
      plane.z = 0;
      plane.hull = PLANE.hull;
      plane.fuel = PLANE.fuel;
      state.spawnZ = 520;
      state.wind = 0;
    }
    fillAhead();
  }

  function nextLeg() {
    state.leg += 1;
    plane.hull = Math.min(PLANE.hull, plane.hull + LEG.repairOnLanding);
    plane.fuel = PLANE.fuel;
    resetLeg(true);
  }

  function gameOver(reason) {
    state.phase = PHASE_OVER;
    state.overReason = reason;
    return EVENT_OVER;
  }

  function touchDown() {
    const dx = Math.abs(plane.x - runwayX());
    const sink = Math.max(0, -plane.vy);
    if (dx > LEG.runwayHalfWidth) return gameOver('You came down beside the strip, in the river shallows.');
    if (sink > 9.5) return gameOver('Too hard. The undercarriage folded on touchdown.');
    let bonus = SCORE.landingRough;
    state.landingGrade = GRADE_ROUGH;
    if (sink <= 3.4 && dx <= 8) {
      bonus = SCORE.landingPerfect;
      state.landingGrade = GRADE_PERFECT;
    } else if (sink <= 6.2) {
      bonus = SCORE.landingGood;
      state.landingGrade = GRADE_GOOD;
    } else {
      plane.hull -= DAMAGE.roughLanding;
    }
    state.landingBonus = bonus;
    state.score += bonus;
    state.phase = PHASE_LANDED;
    plane.y = 0;
    plane.vy = 0;
    say(`${state.landingGrade} landing! +${bonus}`);
    return EVENT_LAND;
  }

  /**
   * One fixed step. `input` is {x, y, boost, brake} with x and y in [-1, 1]: x banks the
   * plane sideways, y climbs (positive) or dives. With `harmless` set (the title screen's
   * backdrop) the plane flies itself down the canyon and nothing can hurt or score.
   */
  function step(dt, input, harmless) {
    let events = 0;
    state.time += dt;
    if (state.messageTime > 0) state.messageTime -= dt;
    if (state.phase === PHASE_OVER) return 0;

    if (state.phase === PHASE_LANDED) {
      plane.speed = Math.max(0, plane.speed - 16 * dt);
      plane.z += plane.speed * dt;
      plane.x += (runwayX() - plane.x) * Math.min(1, dt * 2);
      if (plane.speed === 0) events |= EVENT_LEGDONE;
      return events;
    }

    const targetSpeed = input.brake ? PLANE.brakeSpeed : input.boost ? PLANE.boostSpeed : PLANE.cruiseSpeed;
    if (state.phase === PHASE_TAKEOFF) {
      plane.speed = Math.min(PLANE.cruiseSpeed, plane.speed + 26 * dt);
      plane.z += plane.speed * dt;
      state.legZ += plane.speed * dt;
      plane.x = canyonCenter(plane.z);
      if (plane.speed >= PLANE.cruiseSpeed - 1) {
        state.phase = PHASE_FLY;
        plane.y = 6;
        plane.vy = 7;
        if (!harmless) say(`Leg ${state.leg} — thread the rings, mind the pillars!`);
      }
      fillAhead();
      return events;
    }

    const steerX = harmless ? clamp((canyonCenter(plane.z + 300) - plane.x) / 60, -1, 1) : clamp(input.x, -1, 1);
    const steerY = harmless ? clamp((62 - plane.y) / 40, -1, 1) : clamp(input.y, -1, 1);

    plane.speed += clamp(targetSpeed - plane.speed, -PLANE.accel * dt, PLANE.accel * dt);
    plane.bank += (steerX - plane.bank) * Math.min(1, dt * 5);
    plane.pitch += (steerY - plane.pitch) * Math.min(1, dt * 4);
    plane.vx = plane.bank * PLANE.maxLateral + state.wind;
    plane.vy = plane.pitch * PLANE.maxClimb;
    if (plane.speed < PLANE.stallSpeed) plane.vy -= 9;

    const prevZ = plane.z;
    plane.x += plane.vx * dt;
    plane.y = clamp(plane.y + plane.vy * dt, 0, PLANE.ceiling);
    plane.z += plane.speed * dt;
    state.legZ += plane.speed * dt;
    plane.heading = ((Math.atan2(plane.vx, plane.speed) * 180) / Math.PI + 360) % 360;
    if (plane.invulnerable > 0) plane.invulnerable = Math.max(0, plane.invulnerable - dt);

    if (!harmless) {
      plane.fuel -= (input.boost ? PLANE.fuelBurnBoost : PLANE.fuelBurn) * dt;
      if (plane.fuel <= 0) {
        plane.fuel = 0;
        plane.vy -= 6 * dt * 10; // the engine coughs out: she glides, badly, and settles
        if (plane.y <= 0.5) return gameOver('Out of fuel. The canyon keeps the mail this time.');
      } else if (plane.fuel < 18 && plane.fuel + (input.boost ? PLANE.fuelBurnBoost : PLANE.fuelBurn) * dt >= 18) {
        say('Fuel low — find a red can.');
      }
    }

    if (state.phase === PHASE_FLY && state.legZ >= LEG.length - LEG.approachFrom) {
      state.phase = PHASE_APPROACH;
      if (!harmless) say('Runway ahead — line up and ease her down.');
    }

    fillAhead();

    for (const item of items) {
      if (!item.active || item.done) continue;
      if (item.kind === KIND_DUST) item.x += Math.sin(state.time * 0.9 + item.phase) * 9 * dt;
      if (prevZ >= item.z || plane.z < item.z) continue;
      item.done = true;
      if (harmless) continue;
      const dx = plane.x - item.x;
      const dy = plane.y - item.y;
      if (item.kind === KIND_RING) {
        state.ringsSeen += 1;
        if (Math.hypot(dx, dy) <= ENTITY.ringRadius) {
          state.combo += 1;
          state.bestCombo = Math.max(state.bestCombo, state.combo);
          state.rings += 1;
          state.legRings += 1;
          state.score += SCORE.ring + SCORE.ringComboStep * (state.combo - 1);
          events |= EVENT_RING;
          say(`Ring threaded! Combo x${state.combo}`);
        } else {
          state.combo = 0;
          events |= EVENT_MISS;
          say('Ring missed — combo lost.');
        }
      } else if (item.kind === KIND_PARCEL) {
        if (Math.hypot(dx, dy) <= ENTITY.collectRadius + 4) {
          state.parcels += 1;
          state.legParcels += 1;
          state.score += SCORE.parcel;
          events |= EVENT_PARCEL;
          say(`Mail parcel aboard! +${SCORE.parcel}`);
        }
      } else if (item.kind === KIND_FUEL) {
        if (Math.hypot(dx, dy) <= ENTITY.collectRadius + 4) {
          plane.fuel = Math.min(PLANE.fuel, plane.fuel + 45);
          state.score += SCORE.fuel;
          events |= EVENT_FUEL;
          say('Fuel topped up.');
        }
      } else if (item.kind === KIND_PILLAR) {
        if (Math.abs(dx) <= 8 && plane.y < item.height && plane.invulnerable === 0) {
          plane.hull -= DAMAGE.pillar;
          plane.invulnerable = PLANE.invulnerable;
          state.combo = 0;
          events |= EVENT_HIT;
          say('Rock pillar! Hull damaged.');
        }
      } else if (item.kind === KIND_DUST) {
        if (Math.abs(dx) <= 15 && plane.y < item.height && plane.invulnerable === 0) {
          plane.hull -= DAMAGE.dust;
          plane.vx += dx >= 0 ? 16 : -16;
          plane.invulnerable = PLANE.invulnerable;
          events |= EVENT_HIT;
          say('Dust devil! She bucks sideways.');
        }
      }
    }

    if (!harmless && plane.hull <= 0) return gameOver('The hull gave out over the canyon.');

    const centre = canyonCenter(plane.z);
    const half = canyonHalfWidth(plane.z);
    if (!harmless && Math.abs(plane.x - centre) > half - 4 && plane.y < wallHeight(plane.z)) {
      plane.hull -= DAMAGE.wallScrapePerSecond * dt;
      plane.x = centre + Math.sign(plane.x - centre) * (half - 4);
      if (plane.invulnerable === 0) {
        events |= EVENT_HIT;
        plane.invulnerable = 0.5;
        say('Scraping the canyon wall!');
      }
      if (plane.hull <= 0) return gameOver('The canyon wall won that argument.');
    }

    if (plane.y <= 0.5 && plane.vy <= 1.5) {
      if (harmless) {
        plane.y = 30;
      } else if (state.phase === PHASE_APPROACH && plane.z >= runwayZ() - 60 && plane.z <= runwayZ() + LEG.runwayLength) {
        return touchDown();
      } else if (state.phase === PHASE_APPROACH) {
        return gameOver('Down short of the strip, among the boulders.');
      } else {
        return gameOver('You flew her into the river.');
      }
    }
    if (!harmless && state.phase === PHASE_APPROACH && plane.z > runwayZ() + LEG.runwayLength) {
      return gameOver('You overshot the strip and met the far wall.');
    }
    return events;
  }

  /** The next thing worth steering at: the nearest ring still ahead, else the runway. */
  function nextTarget() {
    if (state.phase === PHASE_APPROACH) return { kind: 'runway', x: runwayX(), y: 0, z: runwayZ() + 140 };
    let best = null;
    for (const item of items) {
      if (!item.active || item.done || item.kind !== KIND_RING || item.z <= plane.z) continue;
      if (best === null || item.z < best.z) best = item;
    }
    if (best !== null) return { kind: 'ring', x: best.x, y: best.y, z: best.z };
    return { kind: 'runway', x: runwayX(), y: 0, z: runwayZ() + 140 };
  }

  /** Distance to the runway threshold, for the approach readouts; negative once past it. */
  function runwayDistance() {
    return runwayZ() - plane.z;
  }

  resetLeg(false);
  return { state, step, nextTarget, nextLeg, runwayDistance, reset: () => resetLeg(false), runwayZ, runwayX };
}
