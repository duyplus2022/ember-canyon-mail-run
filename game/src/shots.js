// Ember Canyon Mail Run — the screenshot scenes behind ?shot=start|play|land|end. Each one
// plays the real rules forward from a fresh world, steered by a simple autopilot that aims at
// the next ring (or the runway), climbs over pillars in its path, and rides the glide slope
// on approach — so every frame is what a short flight really looks like, and the same seed
// always gives the same frame. The end scene flies with no hands on the stick, into the river.

import { KIND_PILLAR, LEG, STEP } from './config.js';
import { canyonCenter, EVENT_OVER, PHASE_APPROACH, PHASE_LANDED, PHASE_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_LIMIT_SECONDS = 240;
const END_LIMIT_SECONDS = 300;

function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

/** Steer toward a point, proportionally, easing off as the plane lines up. */
function steerToward(state, targetX, targetY) {
  return {
    x: clamp((targetX - state.plane.x) / 34, -1, 1),
    y: clamp((targetY - state.plane.y) / 22, -1, 1),
    boost: false,
    brake: false,
  };
}

/** The autopilot: next ring first, pillars climbed over, the runway on approach. It is a
 *  proportional controller with a pillar override — good enough to thread most rings and
 *  land most legs, which is all a screenshot needs. */
function autopilot(world) {
  const state = world.state;
  const plane = state.plane;
  const target = world.nextTarget();
  let wantedY = target.y;
  if (target.kind === 'runway') {
    const dist = Math.max(0, world.runwayDistance());
    wantedY = dist * 0.055;
  }
  const input = steerToward(state, target.x, wantedY);
  if (target.kind === 'runway' && world.runwayDistance() < 420) input.brake = true;
  for (const item of state.items) {
    if (!item.active || item.done || item.kind !== KIND_PILLAR) continue;
    const dz = item.z - plane.z;
    if (dz > 0 && dz < 200 && Math.abs(item.x - plane.x) < 22 && plane.y < item.height + 12) {
      input.y = 1;
      input.x = plane.x <= item.x ? -0.7 : 0.7;
    }
  }
  // Stay off the walls whatever the target says.
  const centre = canyonCenter(plane.z + 160);
  if (plane.x < centre - 96) input.x = Math.max(input.x, 0.65);
  if (plane.x > centre + 96) input.x = Math.min(input.x, -0.65);
  return input;
}

function fly(world, seconds, pilot) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, pilot(world), false);
    if (events & EVENT_OVER) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene (start, play, land or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'play') {
    // Fly until a ring hangs framed ahead of the nose, mid-leg, hull intact. The framing
    // window is wide on purpose: the seeded stream guarantees a ring inside it, and the
    // loop cap keeps a pathological seed from staging forever. A few rings are banked
    // first so the HUD shows a living score and combo, not a fresh zero.
    for (let i = 0; i < PLAY_LIMIT_SECONDS / STEP; i += 1) {
      if (world.step(STEP, autopilot(world), false) & EVENT_OVER) break;
      const target = world.nextTarget();
      const dz = target.z - state.plane.z;
      if (state.rings >= 3 && target.kind === 'ring' && dz > 95 && dz < 185 && state.phase !== PHASE_APPROACH) break;
    }
    return { screen: state.phase === PHASE_OVER ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
  }
  if (name === 'land') {
    // Fly the leg out and stop on final: runway in frame, glidepath aids lit.
    for (let i = 0; i < PLAY_LIMIT_SECONDS / STEP; i += 1) {
      if (world.step(STEP, autopilot(world), false) & EVENT_OVER) break;
      if (state.phase === PHASE_APPROACH && world.runwayDistance() < 470 && world.runwayDistance() > 300) break;
      if (state.phase === PHASE_LANDED) break;
    }
    return { screen: SCREEN_PLAY, best: state.score };
  }
  if (name === 'end') {
    // A real flight first — rings banked, score on the board — then no hands: hold a
    // dive until the canyon settles the argument.
    fly(world, END_LIMIT_SECONDS, (w) => {
      if (w.state.rings < 3 && w.state.time < 60) return autopilot(w);
      return { x: 0.35, y: -1, boost: true, brake: false };
    });
    return { screen: SCREEN_OVER, best: state.score };
  }
  for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { x: 0, y: 0, boost: false, brake: false }, true);
  return { screen: SCREEN_TITLE, best: 0 };
}
