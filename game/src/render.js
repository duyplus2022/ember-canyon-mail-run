// Ember Canyon Mail Run — drawing only: the world's state and the current screen in, pixels
// out. A chase view behind a vintage biplane: a winding river canyon in perspective strips,
// stratified rock walls, glowing delivery rings, and a lit instrument panel with round
// gauges for airspeed, altitude and the artificial horizon. The 1280x720 playfield is scaled
// to fit the window and centred. Everything is drawn with Canvas 2D paths; there are no
// image assets, and every shape that must not flicker is seeded from a stable hash.

import { ENTITY, FIELD, FONT, KIND_DUST, KIND_FUEL, KIND_PARCEL, KIND_PILLAR, KIND_RING, LEG, M_TO_FEET, MS_TO_KNOTS, PALETTES } from './config.js';
import { canyonCenter, canyonHalfWidth, PHASE_APPROACH, PHASE_LANDED, PHASE_OVER, PHASE_TAKEOFF, wallHeight } from './world.js';
import { hash01 } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_LEG = 'leg';
export const SCREEN_OVER = 'over';

const FOCAL = 760;
const HORIZON_BASE = 306;
const PANEL = { width: 680, line: 32 };

function paletteFor(state) {
  return PALETTES[(state.leg - 1) % PALETTES.length];
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const popups = [];
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function font(size, weight) {
    const key = `${weight || 600} ${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || 600} ${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, weight) {
    context.font = font(size, weight);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'middle';
    context.fillText(value, x, y);
  }

  function notify(label, color) {
    popups.push({ label, color, life: 1.4, x: FIELD.width / 2, y: 210 });
    if (popups.length > 5) popups.shift();
  }

  function project(state, x, y, z) {
    const dz = z - state.plane.z;
    if (dz < 4) return null;
    const s = FOCAL / dz;
    const horizon = HORIZON_BASE + state.plane.pitch * 38;
    return {
      x: FIELD.width / 2 + (x - state.plane.x) * s,
      y: horizon - (y - state.plane.y) * s,
      s,
      dz,
    };
  }

  function quad(a, b, c, d, fill) {
    context.fillStyle = fill;
    context.beginPath();
    context.moveTo(a.x, a.y);
    context.lineTo(b.x, b.y);
    context.lineTo(c.x, c.y);
    context.lineTo(d.x, d.y);
    context.closePath();
    context.fill();
  }

  function drawSky(state, pal) {
    const horizon = HORIZON_BASE + state.plane.pitch * 38;
    const grad = context.createLinearGradient(0, 0, 0, horizon + 60);
    grad.addColorStop(0, pal.skyTop);
    grad.addColorStop(0.55, pal.skyMid);
    grad.addColorStop(1, pal.skyLow);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    // The sun sits low ahead, drifting a little against the heading.
    const sunX = FIELD.width / 2 - state.plane.bank * 60;
    const sunY = horizon - 120;
    const glow = context.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
    glow.addColorStop(0, pal.sun);
    glow.addColorStop(0.25, 'rgba(255,205,130,0.55)');
    glow.addColorStop(1, 'rgba(255,205,130,0)');
    context.fillStyle = glow;
    context.fillRect(sunX - 200, sunY - 200, 400, 400);
    context.fillStyle = pal.sun;
    context.beginPath();
    context.arc(sunX, sunY, 26, 0, Math.PI * 2);
    context.fill();

    // Distant mesas: flat-topped silhouettes sliding slowly with parallax.
    context.fillStyle = pal.mesa;
    for (let i = 0; i < 7; i += 1) {
      const span = 340;
      const base = ((i * span - (state.plane.z * 0.12 + state.plane.x * 0.6) % (span * 7)) + span * 7) % (span * 7) - span;
      const w = 150 + hash01(i * 31 + 7) * 170;
      const h = 34 + hash01(i * 17 + 3) * 44;
      context.beginPath();
      context.moveTo(base, horizon + 4);
      context.lineTo(base + w * 0.18, horizon - h);
      context.lineTo(base + w * 0.82, horizon - h);
      context.lineTo(base + w, horizon + 4);
      context.closePath();
      context.fill();
    }

    // Clouds: seeded puffs drifting past at altitude.
    context.fillStyle = pal.cloud;
    const cloudSpan = 640;
    for (let i = 0; i < 9; i += 1) {
      const cz = Math.floor(state.plane.z / cloudSpan) * cloudSpan + i * cloudSpan;
      const p = project(state, canyonCenter(cz) + (hash01(i * 13 + Math.floor(cz / cloudSpan)) - 0.5) * 700, 150 + hash01(i * 7) * 70, cz + 300);
      if (p === null || p.y < -80 || p.y > horizon) continue;
      const w = 90 * p.s * 0.14 + 26;
      context.beginPath();
      context.ellipse(p.x, p.y, w, w * 0.3, 0, 0, Math.PI * 2);
      context.ellipse(p.x + w * 0.5, p.y + 4, w * 0.6, w * 0.22, 0, 0, Math.PI * 2);
      context.fill();
    }
    // Birds: two distant specks working the thermals, seeded so they never flicker.
    context.strokeStyle = 'rgba(40,32,44,0.75)';
    context.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const bz = Math.floor(state.plane.z / 1800) * 1800 + i * 1800 + 700;
      const p = project(state, canyonCenter(bz) + (hash01(i * 41 + Math.floor(bz / 1800)) - 0.5) * 320, 120 + hash01(i * 3) * 40, bz);
      if (!p || p.y < 30 || p.y > horizon) continue;
      const flap = Math.sin(state.time * 6 + i * 2) * 3;
      context.beginPath();
      context.moveTo(p.x - 8, p.y + flap);
      context.quadraticCurveTo(p.x, p.y - 3, p.x + 8, p.y + flap);
      context.stroke();
    }
  }

  function drawCanyon(state, pal) {
    const steps = [];
    for (let d = 2500; d > 26; d *= 0.8) steps.push(d);
    steps.push(14);
    for (let i = 0; i < steps.length - 1; i += 1) {
      const zFar = state.plane.z + steps[i];
      const zNear = state.plane.z + steps[i + 1];
      const seg = Math.floor(zFar / 90);
      const shade = hash01(seg * 3 + 1);
      const cF = canyonCenter(zFar);
      const cN = canyonCenter(zNear);
      const hF = canyonHalfWidth(zFar);
      const hN = canyonHalfWidth(zNear);
      const wF = wallHeight(zFar);
      const wN = wallHeight(zNear);
      const rF = 24 + 7 * Math.sin(zFar * 0.011);
      const rN = 24 + 7 * Math.sin(zNear * 0.011);

      const lf0 = project(state, cF - hF, 0, zFar);
      const ln0 = project(state, cN - hN, 0, zNear);
      const rf0 = project(state, cF + hF, 0, zFar);
      const rn0 = project(state, cN + hN, 0, zNear);
      const lf1 = project(state, cF - hF - 60, wF, zFar);
      const ln1 = project(state, cN - hN - 60, wN, zNear);
      const rf1 = project(state, cF + hF + 60, wF, zFar);
      const rn1 = project(state, cN + hN + 60, wN, zNear);
      const lfM = project(state, cF - hF - 30, wF * 0.52, zFar);
      const lnM = project(state, cN - hN - 30, wN * 0.52, zNear);
      const rfM = project(state, cF + hF + 30, wF * 0.52, zFar);
      const rnM = project(state, cN + hN + 30, wN * 0.52, zNear);
      if (!lf0 || !ln0 || !rf0 || !rn0 || !lf1 || !ln1 || !rf1 || !rn1) continue;

      // Beyond the wall tops: high plateau running off to each side, so the canyon
      // never shows sky at the edges but the sky stays open above the far rim.
      const lf1o = project(state, cF - hF - 1600, wF, zFar);
      const ln1o = project(state, cN - hN - 1600, wN, zNear);
      const rf1o = project(state, cF + hF + 1600, wF, zFar);
      const rn1o = project(state, cN + hN + 1600, wN, zNear);
      if (lf1o && ln1o) quad(lf1o, lf1, ln1, ln1o, pal.wallFar);
      if (rf1o && rn1o) quad(rf1, rf1o, rn1o, rn1, pal.wallFar);
      // Stratified walls, two bands, the upper band catching the light.
      quad(lfM, lf1, ln1, lnM, shade > 0.5 ? pal.strata : pal.wallNear);
      quad(rf1, rfM, rnM, rn1, shade > 0.5 ? pal.wallNear : pal.strata);
      quad(lf0, lfM, lnM, ln0, pal.wallNear);
      quad(rfM, rf0, rn0, rnM, pal.wallFar);
      // Banks, then the river with a moving glint.
      const blF = project(state, cF - rF, 0, zFar);
      const blN = project(state, cN - rN, 0, zNear);
      const brF = project(state, cF + rF, 0, zFar);
      const brN = project(state, cN + rN, 0, zNear);
      quad(lf0, blF, blN, ln0, pal.bank);
      quad(brF, rf0, rn0, brN, pal.bank);
      const glint = (seg + Math.floor(state.time * 2)) % 5 === 0;
      quad(blF, brF, brN, blN, glint ? pal.riverLight : pal.river);
    }
  }

  function drawRunway(state, pal, world) {
    const z0 = world.runwayZ();
    const z1 = z0 + LEG.runwayLength;
    if (z1 < state.plane.z + 6 || z0 > state.plane.z + 2600) return;
    const x = world.runwayX();
    const hw = LEG.runwayHalfWidth + 3;
    const a = project(state, x - hw, 0.4, z0);
    const b = project(state, x + hw, 0.4, z0);
    const c = project(state, x + hw, 0.4, z1);
    const d = project(state, x - hw, 0.4, z1);
    if (!a || !b || !c || !d) return;
    quad(a, b, c, d, '#33383f');
    // Threshold bars and centreline dashes.
    context.fillStyle = '#e8e4d8';
    for (let i = -2; i <= 2; i += 1) {
      const p1 = project(state, x + i * 6 - 1.6, 0.5, z0 + 8);
      const p2 = project(state, x + i * 6 + 1.6, 0.5, z0 + 30);
      if (p1 && p2) context.fillRect(p1.x, p1.y, Math.max(2, p2.x - p1.x), Math.max(2, p2.y - p1.y));
    }
    for (let z = z0 + 60; z < z1 - 30; z += 55) {
      const p1 = project(state, x - 0.9, 0.5, z);
      const p2 = project(state, x + 0.9, 0.5, z + 26);
      if (p1 && p2) context.fillRect(p1.x, p1.y, Math.max(2, p2.x - p1.x), Math.max(2, p2.y - p1.y));
    }
    // Edge lights, lit amber.
    for (let z = z0; z <= z1; z += 70) {
      for (const side of [-1, 1]) {
        const p = project(state, x + side * (hw + 1.5), 1.2, z);
        if (!p) continue;
        context.fillStyle = pal.accent;
        context.beginPath();
        context.arc(p.x, p.y, Math.max(1.6, 0.5 * p.s), 0, Math.PI * 2);
        context.fill();
      }
    }
    // PAPI-style glide lights left of the threshold: two white, two red when on the slope.
    const slope = state.plane.y - Math.max(0, (z0 - state.plane.z)) * 0.055;
    for (let i = 0; i < 4; i += 1) {
      const p = project(state, x - hw - 6 - i * 2.4, 1.6, z0 + 20);
      if (!p) continue;
      context.fillStyle = slope > (i - 1.5) * 4 ? '#f2f2f2' : '#e5534b';
      context.beginPath();
      context.arc(p.x, p.y, Math.max(2, 0.7 * p.s), 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawRing(state, pal, item, isTarget) {
    const p = project(state, item.x, item.y, item.z);
    if (!p || p.dz < 26) return; // passing through it: no giant arc across the frame
    const fade = Math.min(1, (p.dz - 26) / 70);
    const r = Math.min(430, ENTITY.ringRadius * p.s);
    const pulse = isTarget ? 1 + 0.08 * Math.sin(state.time * 5) : 1;
    context.globalAlpha = fade;
    context.strokeStyle = isTarget ? pal.accent : 'rgba(255,200,110,0.75)';
    context.lineWidth = Math.max(2, 1.6 * p.s);
    context.beginPath();
    context.ellipse(p.x, p.y, r * pulse, r * 0.92 * pulse, 0, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = 'rgba(255,240,200,0.5)';
    context.lineWidth = Math.max(1, 0.7 * p.s);
    context.beginPath();
    context.ellipse(p.x, p.y, r * 0.82 * pulse, r * 0.75 * pulse, 0, 0, Math.PI * 2);
    context.stroke();
    if (isTarget && r > 14) {
      context.fillStyle = pal.accent;
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const cxp = p.x + dx * r * 1.18;
        const cyp = p.y + dy * r * 1.1;
        context.beginPath();
        context.moveTo(cxp + dx * 7, cyp + dy * 7);
        context.lineTo(cxp - dy * 5 - dx * 3, cyp - dx * 5 - dy * 3);
        context.lineTo(cxp + dy * 5 - dx * 3, cyp + dx * 5 - dy * 3);
        context.closePath();
        context.fill();
      }
    }
    context.globalAlpha = 1;
  }

  function drawPillar(state, pal, item) {
    const base = project(state, item.x, 0, item.z);
    const top = project(state, item.x, item.height, item.z);
    if (!base || !top) return;
    const w = 7 * base.s;
    context.fillStyle = pal.wallFar;
    context.beginPath();
    context.moveTo(base.x - w, base.y);
    context.lineTo(top.x - w * 0.34, top.y);
    context.lineTo(top.x + w * 0.34, top.y);
    context.lineTo(base.x + w, base.y);
    context.closePath();
    context.fill();
    context.fillStyle = pal.strata;
    const midY = base.y + (top.y - base.y) * 0.55;
    context.fillRect(base.x - w * 0.66, midY, w * 1.32, Math.max(2, 0.8 * base.s));
    context.fillStyle = 'rgba(0,0,0,0.18)';
    context.beginPath();
    context.ellipse(base.x + w * 0.7, base.y + 2, w * 1.1, Math.max(2, 1.2 * base.s), 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawParcel(state, pal, item) {
    const bob = Math.sin(state.time * 2.2 + item.phase) * 1.6;
    const p = project(state, item.x, item.y + bob, item.z);
    if (!p) return;
    const s = Math.max(3, 2.6 * p.s);
    // A mail sack under a tiny canopy, drifting down to be scooped up.
    context.strokeStyle = 'rgba(240,230,210,0.9)';
    context.lineWidth = Math.max(1, 0.3 * p.s);
    context.beginPath();
    context.arc(p.x, p.y - s * 1.15, s * 1.25, Math.PI, 0);
    context.stroke();
    context.fillStyle = '#d9b77c';
    context.fillRect(p.x - s * 0.62, p.y - s * 0.5, s * 1.24, s * 1.05);
    context.fillStyle = '#b0483e';
    context.fillRect(p.x - s * 0.62, p.y - s * 0.08, s * 1.24, s * 0.22);
    context.fillStyle = pal.text;
    if (s > 9) text('MAIL', p.x, p.y + s * 0.32, Math.min(13, s * 0.5), '#5a4326', 'center', 700);
  }

  function drawFuel(state, pal, item) {
    const p = project(state, item.x, item.y, item.z);
    if (!p) return;
    const s = Math.max(3, 2.4 * p.s);
    context.fillStyle = '#c0392b';
    context.fillRect(p.x - s * 0.55, p.y - s * 0.7, s * 1.1, s * 1.4);
    context.fillStyle = '#f2e8d8';
    context.fillRect(p.x - s * 0.34, p.y - s * 0.12, s * 0.68, s * 0.24);
    context.fillRect(p.x - s * 0.12, p.y - s * 0.34, s * 0.24, s * 0.68);
    context.strokeStyle = pal.accent;
    context.lineWidth = Math.max(1, 0.3 * p.s);
    context.strokeRect(p.x - s * 0.55, p.y - s * 0.7, s * 1.1, s * 1.4);
  }

  function drawDust(state, pal, item) {
    const base = project(state, item.x, 0, item.z);
    const top = project(state, item.x, item.height, item.z);
    if (!base || !top) return;
    context.strokeStyle = 'rgba(230,205,170,0.55)';
    for (let i = 0; i < 5; i += 1) {
      const f = i / 5;
      const y = base.y + (top.y - base.y) * f;
      const w = (3 + f * 9) * base.s * 0.5;
      const sway = Math.sin(state.time * 3.4 + item.phase + f * 4) * w * 0.3;
      context.lineWidth = Math.max(1.4, 0.7 * base.s);
      context.beginPath();
      context.ellipse(base.x + sway, y, w, w * 0.24, 0, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawEntities(state, pal, target) {
    const visible = state.items.filter((item) => item.active && !item.done && item.z > state.plane.z + 4);
    visible.sort((a, b) => b.z - a.z);
    for (const item of visible) {
      if (item.kind === KIND_RING) drawRing(state, pal, item, target !== null && target.kind === 'ring' && item.z === target.z);
      else if (item.kind === KIND_PILLAR) drawPillar(state, pal, item);
      else if (item.kind === KIND_PARCEL) drawParcel(state, pal, item);
      else if (item.kind === KIND_FUEL) drawFuel(state, pal, item);
      else if (item.kind === KIND_DUST) drawDust(state, pal, item);
    }
  }

  function drawPlane(state, pal) {
    const plane = state.plane;
    // Ground shadow first: it sells the altitude.
    const shadow = project(state, plane.x + 6, 0, plane.z + 26);
    if (shadow) {
      context.fillStyle = 'rgba(30,20,16,0.35)';
      context.beginPath();
      context.ellipse(shadow.x, shadow.y, 46 * shadow.s * 0.16 + 10, 8, 0, 0, Math.PI * 2);
      context.fill();
    }
    const cx = FIELD.width / 2 + plane.bank * 30;
    const cy = 548 - plane.pitch * 22;
    context.save();
    context.translate(cx, cy);
    context.scale(1.3, 1.3);
    context.rotate(plane.bank * 0.42);
    const blink = plane.invulnerable > 0 && Math.floor(state.time * 12) % 2 === 0;
    context.globalAlpha = blink ? 0.55 : 1;

    // Exhaust puffs trailing from the cowling.
    for (let i = 0; i < 5; i += 1) {
      const f = (state.time * 2.6 + i / 5) % 1;
      context.fillStyle = `rgba(235,228,218,${0.32 * (1 - f)})`;
      context.beginPath();
      context.arc(-14 + f * 6, 26 + f * 46, 4 + f * 13, 0, Math.PI * 2);
      context.fill();
    }

    // Tail surfaces (nearest the camera).
    context.fillStyle = '#a63d34';
    context.beginPath();
    context.moveTo(-58, 44);
    context.lineTo(58, 44);
    context.lineTo(44, 58);
    context.lineTo(-44, 58);
    context.closePath();
    context.fill();
    context.fillRect(-4, 18, 8, 30);
    // Fuselage tapering away.
    context.fillStyle = '#b0483e';
    context.beginPath();
    context.moveTo(-13, 52);
    context.quadraticCurveTo(-17, 6, -11, -34);
    context.lineTo(11, -34);
    context.quadraticCurveTo(17, 6, 13, 52);
    context.closePath();
    context.fill();
    context.fillStyle = '#8f352d';
    context.fillRect(-13, 30, 26, 7);
    // Lower and upper wings with cream dope and crimson tips.
    for (const [wy, half] of [[16, 118], [-26, 126]]) {
      context.fillStyle = '#efe3c2';
      context.beginPath();
      context.moveTo(-half, wy + 7);
      context.lineTo(-half + 14, wy - 5);
      context.lineTo(half - 14, wy - 5);
      context.lineTo(half, wy + 7);
      context.lineTo(half - 10, wy + 12);
      context.lineTo(-half + 10, wy + 12);
      context.closePath();
      context.fill();
      context.fillStyle = '#b0483e';
      context.fillRect(-half, wy - 2, 20, 10);
      context.fillRect(half - 20, wy - 2, 20, 10);
    }
    // Wing struts.
    context.strokeStyle = '#6e4a2f';
    context.lineWidth = 3;
    for (const sx of [-74, -30, 30, 74]) {
      context.beginPath();
      context.moveTo(sx, 18);
      context.lineTo(sx * 1.04, -22);
      context.stroke();
    }
    // Pilot, goggles and a scarf streaming in the slipstream.
    context.fillStyle = '#5a4326';
    context.beginPath();
    context.arc(0, -6, 9, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#e8c39a';
    context.beginPath();
    context.arc(0, -4, 6.4, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = pal.accent;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(4, 2);
    context.quadraticCurveTo(16 + Math.sin(state.time * 9) * 5, 12, 24 + Math.sin(state.time * 7) * 7, 24);
    context.stroke();
    // Cowling and the spinning propeller disc.
    context.fillStyle = '#7c2d26';
    context.beginPath();
    context.ellipse(0, -38, 13, 9, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(240,235,220,0.20)';
    context.beginPath();
    context.ellipse(0, -40, 34, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(60,44,30,0.85)';
    context.lineWidth = 4;
    const ang = state.time * 46;
    context.beginPath();
    context.moveTo(Math.cos(ang) * 32, -40 + Math.sin(ang) * 6);
    context.lineTo(-Math.cos(ang) * 32, -40 - Math.sin(ang) * 6);
    context.stroke();
    context.fillStyle = '#d9b77c';
    context.beginPath();
    context.arc(0, -40, 4, 0, Math.PI * 2);
    context.fill();
    context.restore();
    context.globalAlpha = 1;
  }

  function gauge(cx, cy, r, fraction, label, valueText, pal) {
    context.fillStyle = '#12182a';
    context.beginPath();
    context.arc(cx, cy, r, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = pal.accent;
    context.lineWidth = 2;
    context.stroke();
    for (let i = 0; i <= 10; i += 1) {
      const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      context.strokeStyle = 'rgba(240,230,200,0.7)';
      context.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
      context.beginPath();
      context.moveTo(cx + Math.cos(a) * (r - 9), cy + Math.sin(a) * (r - 9));
      context.lineTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
      context.stroke();
    }
    const needle = Math.PI * 0.75 + Math.min(1, Math.max(0, fraction)) * Math.PI * 1.5;
    context.strokeStyle = '#ffd98a';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(cx, cy);
    context.lineTo(cx + Math.cos(needle) * (r - 12), cy + Math.sin(needle) * (r - 12));
    context.stroke();
    context.fillStyle = '#ffd98a';
    context.beginPath();
    context.arc(cx, cy, 3.4, 0, Math.PI * 2);
    context.fill();
    text(label, cx, cy + r * 0.52, 11, pal.muted, 'center', 700);
    text(valueText, cx, cy + r + 13, 15, pal.text, 'center', 700);
  }

  function horizonBall(cx, cy, r, state, pal) {
    context.save();
    context.beginPath();
    context.arc(cx, cy, r, 0, Math.PI * 2);
    context.clip();
    context.translate(cx, cy);
    context.rotate(-state.plane.bank * 0.5);
    const pitchPx = state.plane.pitch * r * 0.5;
    context.fillStyle = '#4a7fb8';
    context.fillRect(-r * 1.4, -r * 1.4 + pitchPx, r * 2.8, r * 1.4);
    context.fillStyle = '#8a5a34';
    context.fillRect(-r * 1.4, pitchPx, r * 2.8, r * 1.4);
    context.fillStyle = '#f2ead2';
    context.fillRect(-r * 1.4, pitchPx - 1, r * 2.8, 2);
    context.restore();
    context.strokeStyle = pal.accent;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(cx, cy, r, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = '#ffd98a';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(cx - 16, cy);
    context.lineTo(cx - 5, cy);
    context.moveTo(cx + 5, cy);
    context.lineTo(cx + 16, cy);
    context.stroke();
    text('HORIZON', cx, cy + r * 0.62, 10, pal.muted, 'center', 700);
  }

  function drawHud(state, pal, target, world) {
    const plane = state.plane;
    // Score block, top left.
    text(`SCORE ${state.score}`, 22, 26, 25, pal.text, 'left', 800);
    text(`Leg ${state.leg} · ${pal.name}`, 22, 54, 16, pal.muted, 'left', 600);
    text(`Rings ${state.rings}/${state.ringsSeen} · Parcels ${state.parcels}`, 22, 78, 16, pal.muted, 'left', 600);
    if (state.combo >= 2) text(`COMBO x${state.combo}`, 22, 104, 19, pal.accent, 'left', 800);

    // Compass tape, top centre.
    const tapeW = 340;
    const tapeX = FIELD.width / 2 - tapeW / 2;
    context.fillStyle = 'rgba(16,20,34,0.72)';
    context.fillRect(tapeX, 12, tapeW, 40);
    context.strokeStyle = pal.accent;
    context.lineWidth = 1.6;
    context.strokeRect(tapeX, 12, tapeW, 40);
    const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    for (let d = -60; d <= 60; d += 15) {
      const heading = ((Math.round(plane.heading / 15) * 15 + d) % 360 + 360) % 360;
      const x = FIELD.width / 2 + (d - (plane.heading % 15)) * (tapeW / 130);
      if (x < tapeX + 6 || x > tapeX + tapeW - 6) continue;
      context.strokeStyle = 'rgba(240,230,200,0.8)';
      context.beginPath();
      context.moveTo(x, 38);
      context.lineTo(x, 46);
      context.stroke();
      if (names[heading]) text(names[heading], x, 26, 14, pal.text, 'center', 700);
    }
    context.fillStyle = pal.accent;
    context.beginPath();
    context.moveTo(FIELD.width / 2 - 6, 12);
    context.lineTo(FIELD.width / 2 + 6, 12);
    context.lineTo(FIELD.width / 2, 20);
    context.closePath();
    context.fill();
    text(`${String(((Math.round(plane.heading) % 360) + 360) % 360).padStart(3, '0')}°`, FIELD.width / 2, 66, 16, pal.text, 'center', 700);

    // Hull and fuel, top right.
    const barX = FIELD.width - 232;
    text('HULL', barX, 26, 14, pal.muted, 'left', 700);
    context.fillStyle = 'rgba(16,20,34,0.72)';
    context.fillRect(barX + 52, 18, 158, 15);
    context.fillStyle = plane.hull > 35 ? pal.good : pal.bad;
    context.fillRect(barX + 52, 18, 158 * Math.max(0, plane.hull) / 100, 15);
    text('FUEL', barX, 56, 14, pal.muted, 'left', 700);
    context.fillStyle = 'rgba(16,20,34,0.72)';
    context.fillRect(barX + 52, 48, 158, 15);
    context.fillStyle = plane.fuel > 22 ? pal.accent : pal.bad;
    context.fillRect(barX + 52, 48, 158 * Math.max(0, plane.fuel) / 100, 15);
    if (state.wind !== 0) text(state.wind > 0 ? 'Wind →' : '← Wind', barX + 52, 82, 14, pal.muted, 'left', 600);

    // Message line.
    if (state.messageTime > 0) {
      context.globalAlpha = Math.min(1, state.messageTime);
      text(state.message, FIELD.width / 2, 96, 20, pal.text, 'center', 700);
      context.globalAlpha = 1;
    }

    // Guidance to the next target (not once the flight is over: the panel owns the frame).
    if (target !== null && state.phase !== PHASE_TAKEOFF && state.phase !== PHASE_OVER) {
      const p = project(state, target.x, target.y, target.z);
      const dist = Math.max(0, Math.round(target.z - plane.z));
      if (p !== null) {
        const gx = Math.min(FIELD.width - 40, Math.max(40, p.x));
        const gy = Math.min(560, Math.max(120, p.y));
        context.strokeStyle = pal.accent;
        context.lineWidth = 2.4;
        context.beginPath();
        context.arc(gx, gy, 13, 0, Math.PI * 2);
        context.stroke();
        text(target.kind === 'runway' ? `RWY ${dist}m` : `${dist}m`, gx, gy - 24, 14, pal.accent, 'center', 700);
      }
    }

    // Approach aids: alignment and glidepath readouts.
    if (state.phase === PHASE_APPROACH) {
      const dx = plane.x - world.runwayX();
      const dist = world.runwayDistance();
      const ideal = Math.max(0, dist) * 0.055;
      const glide = plane.y - ideal;
      const label = glide > 9 ? 'TOO HIGH — descend' : glide < -9 ? 'TOO LOW — climb' : 'ON GLIDE';
      text(label, FIELD.width / 2, 128, 19, glide > 9 || glide < -9 ? pal.bad : pal.good, 'center', 800);
      const alignX = FIELD.width / 2 + Math.max(-150, Math.min(150, dx * 2.2));
      context.fillStyle = 'rgba(16,20,34,0.72)';
      context.fillRect(FIELD.width / 2 - 160, 140, 320, 12);
      context.fillStyle = Math.abs(dx) <= LEG.runwayHalfWidth ? pal.good : pal.accent;
      context.fillRect(alignX - 4, 138, 8, 16);
      text('ALIGN', FIELD.width / 2, 166, 12, pal.muted, 'center', 700);
    }

    // Instrument panel across the bottom: lit round gauges plus digital readouts.
    const panelY = FIELD.height - 128;
    context.fillStyle = 'rgba(14,17,28,0.92)';
    context.fillRect(0, panelY, FIELD.width, 128);
    context.fillStyle = pal.accent;
    context.fillRect(0, panelY, FIELD.width, 2);
    const knots = plane.speed * MS_TO_KNOTS;
    const feet = plane.y * M_TO_FEET;
    gauge(120, panelY + 52, 40, knots / 175, 'AIRSPEED', `${Math.round(knots)} kt`, pal);
    gauge(250, panelY + 52, 40, feet / 650, 'ALTIMETER', `${Math.round(feet)} ft`, pal);
    horizonBall(380, panelY + 52, 40, state, pal);
    text(`ALT ${Math.round(feet)} ft`, 520, panelY + 30, 20, pal.text, 'left', 800);
    text(`SPD ${Math.round(knots)} kt`, 520, panelY + 60, 20, pal.text, 'left', 800);
    text(`HDG ${String(((Math.round(plane.heading) % 360) + 360) % 360).padStart(3, '0')}°`, 520, panelY + 90, 20, pal.text, 'left', 800);
    text(`VSI ${plane.vy >= 0 ? '+' : ''}${plane.vy.toFixed(1)} m/s`, 700, panelY + 30, 18, pal.muted, 'left', 700);
    const legLeft = Math.max(0, Math.round(LEG.length - state.legZ));
    text(state.phase === PHASE_APPROACH ? `RUNWAY ${Math.max(0, Math.round(world.runwayDistance()))} m` : `LEG ${legLeft} m to strip`, 700, panelY + 60, 18, pal.muted, 'left', 700);
    text(`Phase: ${state.phase}`, 700, panelY + 90, 18, pal.muted, 'left', 700);
    text('Arrows/WASD or mouse steer · Shift boost · Space brake · P pause', FIELD.width - 22, panelY + 112, 13, pal.muted, 'right', 600);
  }

  function drawPanel(pal, title, lines, prompt) {
    const height = 120 + lines.length * PANEL.line + 64;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2 - 30;
    context.fillStyle = 'rgba(18,22,36,0.93)';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = pal.accent;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    text(title, FIELD.width / 2, y + 52, 40, pal.text, 'center', 800);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 104 + i * PANEL.line, 19, pal.muted, 'center', 600);
    }
    text(prompt, FIELD.width / 2, y + height - 30, 20, pal.accent, 'center', 800);
  }

  function drawPopups(dt) {
    for (let i = popups.length - 1; i >= 0; i -= 1) {
      const p = popups[i];
      p.life -= dt;
      p.y -= 26 * dt;
      if (p.life <= 0) {
        popups.splice(i, 1);
        continue;
      }
      context.globalAlpha = Math.min(1, p.life);
      text(p.label, p.x, p.y, 24, p.color, 'center', 800);
      context.globalAlpha = 1;
    }
  }

  /** Paint one frame: sky, canyon, runway, entities, the plane, then HUD or a panel. */
  function draw(state, screen, best, target, world, dt) {
    const pal = paletteFor(state);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#0d1018';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state, pal);
    drawCanyon(state, pal);
    drawRunway(state, pal, world);
    drawEntities(state, pal, target);
    drawPlane(state, pal);
    // Boost speed-lines at the frame edges: cheap, and they read instantly.
    if (state.plane.speed > 68 && screen === SCREEN_PLAY) {
      context.strokeStyle = 'rgba(255,240,210,0.35)';
      context.lineWidth = 2;
      for (let i = 0; i < 10; i += 1) {
        const edge = i % 2 === 0 ? 26 + hash01(i * 7) * 90 : FIELD.width - 26 - hash01(i * 11) * 90;
        const y = 120 + ((hash01(i * 13) * 480 + state.time * 620) % 480);
        context.beginPath();
        context.moveTo(edge, y);
        context.lineTo(edge, y + 34);
        context.stroke();
      }
    }
    if (screen === SCREEN_TITLE) {
      drawPanel(pal, 'EMBER CANYON MAIL RUN', [
        'Fly the mail through a river canyon at golden hour.',
        'Thread the gold rings, scoop parcels and fuel, dodge the pillars.',
        'At each leg\'s end, line up on the strip and land her gently.',
        'Steer: arrows / WASD / mouse · Boost: Shift · Brake: Space',
        `Best score: ${best}`,
      ], 'Press Enter or click to take off');
      return;
    }
    drawHud(state, pal, target, world);
    drawPopups(dt || 0);
    if (screen === SCREEN_PAUSED) {
      drawPanel(pal, 'Paused', ['The canyon waits. The mail, less patiently.'], 'Press P to resume');
    } else if (screen === SCREEN_LEG) {
      drawPanel(pal, `Leg ${state.leg} complete`, [
        `${state.landingGrade} landing: +${state.landingBonus}`,
        `Rings threaded: ${state.legRings} · Parcels: ${state.legParcels}`,
        `Score: ${state.score} · Best: ${best}`,
        'The ground crew patches the hull and fills the tank.',
      ], 'Press Enter for the next leg');
    } else if (screen === SCREEN_OVER) {
      drawPanel(pal, 'Flight over', [
        state.overReason,
        `Score: ${state.score} · Rings: ${state.rings} · Parcels: ${state.parcels}`,
        `Best: ${best}`,
      ], 'Press Enter or click to fly again');
    }
    if (state.phase === PHASE_LANDED && screen === SCREEN_PLAY) {
      text('Rolling out…', FIELD.width / 2, 180, 20, pal.text, 'center', 700);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, notify };
}
