// Ember Canyon Mail Run — Crisp Aviation-Grade Translucent 2D HUD Canvas:
// Compass heading tape, airspeed/altitude vertical tapes, collimated pitch ladder,
// 3D-projected target ring/runway guidance reticle, Chase-view backlit mini attitude pod,
// PAPI glide-slope diamond, wind vector indicator, and non-blocking mission/debrief cards.

import {
  MS_TO_KNOTS, M_TO_FEET, MS_TO_FPM, FLAP_SETTINGS, CANYON, ENTITY_KINDS, MISSIONS,
} from './config.js';
import { clamp } from './random.js';

export function createFlightHud(canvas) {
  const ctx = canvas.getContext('2d');
  const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  let hitRegions = [];

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function panelBox(x, y, w, h, pal, radius = 8) {
    roundRect(x, y, w, h, radius);
    ctx.fillStyle = pal.hudGlass;
    ctx.fill();
    ctx.strokeStyle = pal.hudBorder;
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }

  function projectToScreen(wx, wy, wz, camera, w, h) {
    const v = new window.THREE.Vector3(wx, wy, wz);
    v.project(camera);
    if (v.z > 1) return null;
    return {
      x: (v.x * 0.5 + 0.5) * w,
      y: (-v.y * 0.5 + 0.5) * h,
    };
  }

  function render(state, camera, inputState, paused, muted) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 1280;
    const h = canvas.clientHeight || 720;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    hitRegions = [];

    const pal = state.mission.palette;
    const knots = Math.round(state.speed * MS_TO_KNOTS);
    const altFt = Math.max(0, Math.round(state.y * M_TO_FEET));
    const vsiFpm = Math.round(state.vy * MS_TO_FPM);
    const hdgDeg = ((Math.round(state.headingDeg) % 360) + 360) % 360;
    const isCockpit = state.cameraMode === 'cockpit';

    // Subtle impact / ring-pass edge vignette flash
    if (state.flashTimer > 0) {
      ctx.save();
      ctx.globalAlpha = clamp(state.flashTimer * 0.65, 0, 0.25);
      ctx.strokeStyle = state.flashColor;
      ctx.lineWidth = 28;
      ctx.strokeRect(0, 0, w, h);
      ctx.restore();
    }

    // 1. TOP-CENTER: Heading Compass Tape (HDG)
    drawCompassTape(w, h, hdgDeg, state, pal);

    // 2. LEFT & RIGHT VERTICAL TAPES: Airspeed (SPD KT) & Altitude (ALT FT + VSI)
    const tapeTop = isCockpit ? 96 : 112;
    const tapeHeight = isCockpit ? 204 : 256;
    const showLeftTape = state.phase !== 'title';
    const showRightTape = state.phase !== 'landed' && state.phase !== 'over';
    if (showLeftTape) {
      drawAirspeedTape(18, tapeTop, 88, tapeHeight, knots, state, pal);
    }
    if (showRightTape) {
      drawAltitudeTape(w - 106, tapeTop, 88, tapeHeight, altFt, vsiFpm, state, pal);
    }

    // 3. TOP-LEFT: Mission Sortie Pill, Score, Combo & Objectives
    drawTopLeftScore(18, 16, state, pal);

    // 4. TOP-RIGHT: Hull, Fuel & Live Wind Vector
    drawTopRightStatus(w - 236, 16, 218, state, pal, muted);

    // 5. CENTER COLLIMATED FLIGHT HUD: Pitch Ladder, Guidance Marker & Active Callouts
    if (state.phase === 'takeoff' || state.phase === 'fly' || state.phase === 'approach' || state.phase === 'rollout') {
      drawPitchLadder(w, h, state, isCockpit);
      drawTargetGuidance(w, h, state, camera, pal);
      drawCallouts(w, h, state, isCockpit);
      if (inputState?.mouseYoke) {
        drawMouseYokeReticle(w, h, inputState.pointerX, inputState.pointerY, pal);
      }
    }

    // 6. BOTTOM-LEFT (Chase / Cinema View): Backlit Miniature Lit Attitude Instrument Pod
    if (!isCockpit && state.phase !== 'title') {
      drawMiniInstrumentPod(20, h - 126, state, pal);
    }

    // 7. BOTTOM-RIGHT COMPACT CONTROL BAR (unobtrusive, never covers dials!)
    if (!isCockpit && state.phase !== 'landed' && state.phase !== 'over') {
      drawCompactControlStrip(w, h, state, pal, inputState?.mouseYoke);
    }

    // 8. STATE-SPECIFIC NON-BLOCKING OVERLAYS
    if (state.phase === 'title') {
      drawTitleManifest(w, h, state, pal);
    } else if (state.phase === 'landed') {
      drawLandingDebrief(w, h, state, pal);
    } else if (state.phase === 'over') {
      drawCrashDebrief(w, h, state, pal);
    } else if (paused) {
      drawPauseBadge(w, h, pal);
    }
  }

  function drawCompassTape(w, h, hdgDeg, state, pal) {
    const bw = 310;
    const bh = 42;
    const bx = (w - bw) / 2;
    const by = 14;
    panelBox(bx, by, bw, bh, pal, 8);

    ctx.save();
    ctx.beginPath();
    ctx.rect(bx + 6, by + 2, bw - 12, bh - 4);
    ctx.clip();

    const pxPerDeg = 3.2;
    const centerX = bx + bw / 2;
    const cardinals = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };

    for (let d = -50; d <= 50; d++) {
      const deg = ((hdgDeg + d) % 360 + 360) % 360;
      if (deg % 5 !== 0) continue;
      const tx = centerX + d * pxPerDeg;
      const major = deg % 15 === 0;
      ctx.strokeStyle = major ? '#ffe6b8' : 'rgba(245, 224, 184, 0.45)';
      ctx.lineWidth = major ? 1.8 : 1;
      ctx.beginPath();
      ctx.moveTo(tx, by + bh - 4);
      ctx.lineTo(tx, by + bh - (major ? 14 : 9));
      ctx.stroke();

      if (cardinals[deg] || deg % 30 === 0) {
        ctx.fillStyle = cardinals[deg] ? pal.hudAccent : '#f5ebd6';
        ctx.font = `bold ${cardinals[deg] ? 13 : 11}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(cardinals[deg] || String(deg).padStart(3, '0'), tx, by + 7);
      }
    }
    ctx.restore();

    // Glowing center lubber triangle & digital HDG pill below tape
    ctx.fillStyle = pal.hudAccent;
    ctx.beginPath();
    ctx.moveTo(centerX, by + 2);
    ctx.lineTo(centerX - 6, by + 11);
    ctx.lineTo(centerX + 6, by + 11);
    ctx.closePath();
    ctx.fill();

    const pillW = 84;
    panelBox(centerX - pillW / 2, by + bh + 4, pillW, 24, pal, 6);
    ctx.fillStyle = '#fff0c8';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`HDG ${String(hdgDeg).padStart(3, '0')}°`, centerX, by + bh + 16);
  }

  function drawAirspeedTape(x, y, w, h, knots, state, pal) {
    panelBox(x, y, w, h, pal, 8);
    ctx.fillStyle = pal.hudAccent;
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('SPD (KT)', x + w / 2, y + 14);

    const midY = y + h * 0.46;
    const flap = FLAP_SETTINGS[state.flapIndex] || FLAP_SETTINGS[0];

    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 4, y + 30, w - 8, h - 94);
    ctx.clip();

    const pxPerKt = 2.1;
    for (let k = Math.max(0, Math.floor((knots - 55) / 10) * 10); k <= knots + 55; k += 10) {
      const ty = midY - (k - knots) * pxPerKt;
      const major = k % 20 === 0;
      ctx.strokeStyle = k <= flap.stallKnots ? '#ff5f52' : '#f0dfbe';
      ctx.lineWidth = major ? 1.8 : 1;
      ctx.beginPath();
      ctx.moveTo(x + w - 8, ty);
      ctx.lineTo(x + w - (major ? 22 : 15), ty);
      ctx.stroke();
      if (major) {
        ctx.fillStyle = k <= flap.stallKnots ? '#ff7d70' : '#f5ebd6';
        ctx.font = `bold 11px ${FONT}`;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(k), x + w - 26, ty);
      }
    }
    ctx.restore();

    // Digital readout pill
    roundRect(x + 8, midY - 14, w - 16, 28, 5);
    ctx.fillStyle = state.stalling ? '#781d1d' : '#111521';
    ctx.fill();
    ctx.strokeStyle = state.stalling ? '#ff5a4d' : pal.hudAccent;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#fff5dc';
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(knots), x + w / 2, midY);

    // Throttle & Flaps footer inside Airspeed pod
    const fy = y + h - 46;
    ctx.fillStyle = '#d4c3a3';
    ctx.font = `bold 10px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`THR ${Math.round(state.throttle * 100)}%`, x + 8, fy);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x + 8, fy + 7, w - 16, 7);
    ctx.fillStyle = state.boosting ? '#ff7d3a' : '#6de38b';
    ctx.fillRect(x + 8, fy + 7, (w - 16) * clamp(state.throttle, 0, 1), 7);

    ctx.fillStyle = state.flapIndex > 0 ? '#ffd166' : '#c9b896';
    ctx.font = `bold 10px ${FONT}`;
    ctx.fillText(`FLAPS ${flap.label}`, x + 8, fy + 26);
    if (state.braking) {
      ctx.fillStyle = '#ff7b5c';
      ctx.fillText('BRAKE', x + 8, fy + 38);
    } else if (state.boosting) {
      ctx.fillStyle = '#ff9842';
      ctx.fillText(`BOOST ${Math.round((1 - state.engineHeat) * 100)}%`, x + 8, fy + 38);
    }
  }

  function drawAltitudeTape(x, y, w, h, altFt, vsiFpm, state, pal) {
    panelBox(x, y, w, h, pal, 8);
    ctx.fillStyle = pal.hudAccent;
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('ALT (FT)', x + w / 2, y + 14);

    const midY = y + h * 0.46;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 4, y + 30, w - 8, h - 94);
    ctx.clip();

    const pxPerFt = 0.46;
    const base = Math.max(0, Math.floor((altFt - 220) / 50) * 50);
    for (let a = base; a <= altFt + 220; a += 50) {
      const ty = midY - (a - altFt) * pxPerFt;
      const major = a % 100 === 0;
      ctx.strokeStyle = '#f0dfbe';
      ctx.lineWidth = major ? 1.8 : 1;
      ctx.beginPath();
      ctx.moveTo(x + 8, ty);
      ctx.lineTo(x + (major ? 22 : 15), ty);
      ctx.stroke();
      if (major) {
        ctx.fillStyle = '#f5ebd6';
        ctx.font = `bold 11px ${FONT}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(a), x + 26, ty);
      }
    }
    ctx.restore();

    // Digital Altitude Readout
    roundRect(x + 8, midY - 14, w - 16, 28, 5);
    ctx.fillStyle = '#111521';
    ctx.fill();
    ctx.strokeStyle = pal.hudAccent;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#fff5dc';
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(altFt), x + w / 2, midY);

    // VSI & Glidepath footer
    const fy = y + h - 44;
    ctx.fillStyle = vsiFpm < -460 ? '#ff6d5c' : '#d4c3a3';
    ctx.font = `bold 10px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`VSI ${vsiFpm >= 0 ? '+' : ''}${vsiFpm}`, x + w / 2, fy + 4);

    if (state.phase === 'approach') {
      const dev = state.glideDev;
      const glideLabel = Math.abs(dev) < 0.35 ? 'ON GLIDE' : dev > 0 ? 'GLIDE HIGH' : 'GLIDE LOW';
      ctx.fillStyle = Math.abs(dev) < 0.35 ? '#78eb96' : '#ffad54';
      ctx.font = `bold 10px ${FONT}`;
      ctx.fillText(glideLabel, x + w / 2, fy + 20);
      const distM = Math.max(0, Math.round(state.mission.length - state.s));
      ctx.fillStyle = '#fff0c8';
      ctx.fillText(`RWY ${distM}m`, x + w / 2, fy + 34);
    } else {
      const distM = Math.max(0, Math.round(state.mission.length - state.s));
      ctx.fillStyle = '#cbb896';
      ctx.fillText(`STRIP ${distM}m`, x + w / 2, fy + 22);
    }
  }

  function drawTopLeftScore(x, y, state, pal) {
    panelBox(x, y, 250, 74, pal, 8);
    ctx.fillStyle = pal.hudAccent;
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${state.mission.code} · ${state.mission.name.toUpperCase()}`, x + 12, y + 18);

    ctx.fillStyle = '#fff6e0';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText(`SCORE ${state.score.toLocaleString('en-US')}`, x + 12, y + 43);

    ctx.fillStyle = '#d9c8a6';
    ctx.font = `600 12px ${FONT}`;
    const comboText = state.combo > 1 ? ` · COMBO x${state.combo}` : '';
    ctx.fillText(`RINGS ${state.ringsCollected}/${state.totalRings} · MAIL ${state.parcelsCollected}${comboText}`, x + 12, y + 62);
  }

  function drawTopRightStatus(x, y, w, state, pal, muted) {
    panelBox(x, y, w, 74, pal, 8);

    // HULL bar
    ctx.fillStyle = '#d9c8a6';
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`HULL ${Math.round(state.hull)}%`, x + 12, y + 19);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x + 82, y + 10, w - 94, 11);
    ctx.fillStyle = state.hull > 45 ? '#6ee38b' : state.hull > 22 ? '#ffbe4d' : '#ff5a4d';
    ctx.fillRect(x + 82, y + 10, (w - 94) * clamp(state.hull / 100, 0, 1), 11);

    // FUEL bar
    ctx.fillStyle = state.fuel < 22 ? '#ff7062' : '#d9c8a6';
    ctx.fillText(`FUEL ${Math.round(state.fuel)}%`, x + 12, y + 41);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x + 82, y + 32, w - 94, 11);
    ctx.fillStyle = state.fuel < 22 ? '#ff5a4d' : '#ffbe4d';
    ctx.fillRect(x + 82, y + 32, (w - 94) * clamp(state.fuel / 100, 0, 1), 11);

    // Wind vector & Audio/View status
    const windKt = Math.round(Math.abs(state.windX * MS_TO_KNOTS));
    const arrow = windKt < 2 ? 'CALM' : state.windX > 0 ? `${windKt} KT →` : `← ${windKt} KT`;
    ctx.fillStyle = '#9dd8ff';
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillText(`WIND ${arrow}`, x + 12, y + 62);

    ctx.fillStyle = '#e5d4b3';
    ctx.textAlign = 'right';
    ctx.fillText(`${state.cameraMode.toUpperCase()} [C]${muted ? ' · MUTE' : ''}`, x + w - 12, y + 62);
  }

  function drawPitchLadder(w, h, state, isCockpit) {
    const cx = w / 2;
    const cy = isCockpit ? h * 0.34 : h * 0.45;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-state.roll);
    const pitchPx = state.pitch * 185;
    ctx.strokeStyle = 'rgba(255, 224, 160, 0.38)';
    ctx.lineWidth = 1.4;

    // Subtle artificial horizon line with open center gap
    ctx.beginPath();
    ctx.moveTo(-78, pitchPx);
    ctx.lineTo(-22, pitchPx);
    ctx.moveTo(22, pitchPx);
    ctx.lineTo(78, pitchPx);
    ctx.stroke();

    for (const deg of [-10, 10]) {
      const py = pitchPx - (deg / 10) * 34;
      ctx.beginPath();
      ctx.moveTo(-36, py);
      ctx.lineTo(-18, py);
      ctx.moveTo(18, py);
      ctx.lineTo(36, py);
      ctx.stroke();
    }
    ctx.restore();

    // Fixed amber boresight chevron
    ctx.strokeStyle = 'rgba(255, 198, 92, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy);
    ctx.lineTo(cx - 6, cy);
    ctx.lineTo(cx, cy + 5);
    ctx.lineTo(cx + 6, cy);
    ctx.lineTo(cx + 16, cy);
    ctx.stroke();
  }

  function drawTargetGuidance(w, h, state, camera, pal) {
    // Highlight next brass delivery ring OR Runway 09 threshold cleanly in 3D space
    const nextRing = state.entities.find(
      (e) => e.kind === ENTITY_KINDS.RING && !e.collected && !e.missed && e.s > state.s + 14
    );
    let target = null;
    if (nextRing && (nextRing.s - state.s < 820 || state.phase !== 'approach')) {
      target = {
        wx: nextRing.x,
        wy: nextRing.y,
        wz: -nextRing.s,
        label: nextRing.isApproachRing ? `APPROACH RING · ${Math.round(nextRing.s - state.s)}m` : `RING ${nextRing.index}/${state.totalRings} · ${Math.round(nextRing.s - state.s)}m`,
        color: pal.hudAccent,
      };
    } else if (state.phase === 'approach') {
      const dist = Math.max(0, Math.round(state.mission.length - state.s));
      target = {
        wx: 0,
        wy: CANYON.runwayElevation + 3,
        wz: -state.mission.length,
        label: `MESA STRIP 09 · ${dist}m`,
        color: '#7ee898',
      };
    }
    if (!target) return;

    const pt = projectToScreen(target.wx, target.wy, target.wz, camera, w, h);
    if (!pt) return;
    const sx = clamp(pt.x, 128, w - 128);
    const sy = clamp(pt.y, 92, h - 140);

    // Subtle diamond sighting bracket
    ctx.save();
    ctx.strokeStyle = target.color;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 11);
    ctx.lineTo(sx + 11, sy);
    ctx.lineTo(sx, sy + 11);
    ctx.lineTo(sx - 11, sy);
    ctx.closePath();
    ctx.stroke();

    // Compact label pill above diamond
    ctx.font = `bold 11px ${FONT}`;
    const tw = ctx.measureText(target.label).width + 14;
    roundRect(sx - tw / 2, sy - 33, tw, 18, 4);
    ctx.fillStyle = 'rgba(16, 18, 28, 0.72)';
    ctx.fill();
    ctx.fillStyle = target.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(target.label, sx, sy - 24);
    ctx.restore();
  }

  function drawCallouts(w, h, state, isCockpit) {
    let cy = isCockpit ? 98 : 106;
    for (const c of state.callouts) {
      const alpha = clamp(c.life / 0.4, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `bold 14px ${FONT}`;
      const tw = ctx.measureText(c.text).width + 26;
      roundRect((w - tw) / 2, cy, tw, 28, 6);
      ctx.fillStyle = 'rgba(16, 18, 28, 0.78)';
      ctx.fill();
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = c.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.text, w / 2, cy + 14);
      ctx.restore();
      cy += 34;
    }

    if (state.stalling) {
      ctx.save();
      ctx.font = `bold 18px ${FONT}`;
      const txt = 'STALL · NOSE DOWN / ADD THROTTLE';
      const tw = ctx.measureText(txt).width + 28;
      roundRect((w - tw) / 2, cy + 6, tw, 34, 6);
      ctx.fillStyle = 'rgba(145, 22, 22, 0.88)';
      ctx.fill();
      ctx.strokeStyle = '#ff6b5c';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fff2ee';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, w / 2, cy + 23);
      ctx.restore();
    }
  }

  /**
   * Compact backlit analog Attitude & RPM instrument pod in Chase View (bottom-left),
   * ensuring illuminated flight instruments are live and legible even outside Cockpit View.
   */
  function drawMiniInstrumentPod(x, y, state, pal) {
    const r = 46;
    const cx = x + r + 8;
    const cy = y + r + 8;

    // Brass outer ring
    ctx.beginPath();
    ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
    ctx.fillStyle = '#9c6e32';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, r + 1.5, 0, Math.PI * 2);
    ctx.fillStyle = '#121722';
    ctx.fill();

    // Clipped artificial horizon ball
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(cx, cy);
    ctx.rotate(-state.roll);
    const pShift = clamp(state.pitch * 75, -36, 36);
    ctx.fillStyle = '#2a6aa0';
    ctx.fillRect(-60, -70 + pShift, 120, 70);
    ctx.fillStyle = '#8a4427';
    ctx.fillRect(-60, pShift, 120, 70);
    ctx.strokeStyle = '#ffe4a8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-54, pShift);
    ctx.lineTo(54, pShift);
    ctx.stroke();
    ctx.restore();

    // Fixed glowing wing bars
    ctx.strokeStyle = '#ffba49';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 20, cy);
    ctx.lineTo(cx - 7, cy);
    ctx.lineTo(cx - 7, cy + 4);
    ctx.moveTo(cx + 20, cy);
    ctx.lineTo(cx + 7, cy);
    ctx.lineTo(cx + 7, cy + 4);
    ctx.stroke();

    // Backlit caption pill beneath dial
    roundRect(x + 6, cy + r + 4, 96, 18, 4);
    ctx.fillStyle = pal.hudGlass;
    ctx.fill();
    ctx.fillStyle = '#ffe5b0';
    ctx.font = `bold 10px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const bankDeg = Math.round((state.roll * 180) / Math.PI);
    ctx.fillText(`ATT ${bankDeg >= 0 ? '+' : ''}${bankDeg}°`, cx, cy + r + 13);
  }

  function drawCompactControlStrip(w, h, state, pal, mouseYoke) {
    const text = `WASD/Arrows Steer · Shift Boost · Space Brake · F Flaps · C View (${state.cameraMode}) · Y Mouse Yoke ${mouseYoke ? 'ON' : 'OFF'} · 1-4 Legs`;
    ctx.font = `600 11px ${FONT}`;
    const tw = ctx.measureText(text).width + 24;
    const x = w - tw - 18;
    const y = h - 34;
    panelBox(x, y, tw, 24, pal, 6);
    ctx.fillStyle = '#dfd0b4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + tw / 2, y + 12);
  }

  function drawMouseYokeReticle(w, h, px, py, pal) {
    const cx = w / 2;
    const cy = h / 2;
    const tx = cx + px * (w * 0.28);
    const ty = cy + py * (h * 0.28);
    ctx.save();
    ctx.strokeStyle = pal.hudAccent;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(tx, ty, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Left-aligned translucent Flight Manifest card on Title screen — leaves the live 3D canyon
   * flyby and crimson biplane wide open and breathtaking on the right!
   */
  function drawTitleManifest(w, h, state, pal) {
    const cw = 392;
    const ch = 430;
    const cx = 28;
    const cy = Math.max(96, (h - ch) * 0.52);
    panelBox(cx, cy, cw, ch, pal, 12);

    ctx.fillStyle = pal.hudAccent;
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('EMBER CANYON AIR MAIL SERVICE', cx + 22, cy + 30);

    ctx.fillStyle = '#fff6e3';
    ctx.font = `800 28px ${FONT}`;
    ctx.fillText('EMBER CANYON', cx + 22, cy + 62);
    ctx.fillStyle = '#ffca6b';
    ctx.fillText('MAIL RUN', cx + 22, cy + 94);

    ctx.fillStyle = '#dfd0b4';
    ctx.font = `500 13px ${FONT}`;
    ctx.fillText('Pilot the Ember Express Mk.II through 3D red-rock canyons.', cx + 22, cy + 120);
    ctx.fillText('Switch Chase & Illuminated Cockpit views [C] anytime.', cx + 22, cy + 138);

    // 4 Mission Leg Selector buttons
    let my = cy + 158;
    for (let i = 0; i < MISSIONS.length; i++) {
      const m = MISSIONS[i];
      const selected = state.missionIndex === i;
      const bw = cw - 44;
      const bh = 38;
      roundRect(cx + 22, my, bw, bh, 7);
      ctx.fillStyle = selected ? 'rgba(255, 184, 77, 0.22)' : 'rgba(255, 255, 255, 0.05)';
      ctx.fill();
      ctx.strokeStyle = selected ? pal.hudAccent : 'rgba(255, 220, 160, 0.22)';
      ctx.lineWidth = selected ? 1.8 : 1;
      ctx.stroke();

      ctx.fillStyle = selected ? '#fff5dc' : '#d6c6a8';
      ctx.font = `bold 12px ${FONT}`;
      ctx.fillText(`[${i + 1}] ${m.code} · ${m.name}`, cx + 34, my + 16);
      ctx.fillStyle = '#b9a88a';
      ctx.font = `500 10.5px ${FONT}`;
      ctx.fillText(`${m.palette.name} · Wind ${Math.round(Math.abs(m.windX * MS_TO_KNOTS))} kt · ${(m.length / 1000).toFixed(1)} km`, cx + 34, my + 31);

      hitRegions.push({ x: cx + 22, y: my, w: bw, h: bh, action: 'mission', value: i });
      my += 44;
    }

    // Best Score + Take Off primary button
    ctx.fillStyle = '#cbb896';
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText(`Best Score: ${state.bestScore.toLocaleString('en-US')}   ·   Mode: ${state.freeFlight ? 'FREE FLIGHT [V]' : 'CAMPAIGN [V]'}`, cx + 22, cy + 346);

    const btnX = cx + 22;
    const btnY = cy + 362;
    const btnW = cw - 44;
    const btnH = 44;
    roundRect(btnX, btnY, btnW, btnH, 8);
    ctx.fillStyle = pal.hudAccent;
    ctx.fill();
    ctx.fillStyle = '#181214';
    ctx.font = `800 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TAKE OFF  [ENTER / CLICK]', btnX + btnW / 2, btnY + btnH / 2);
    hitRegions.push({ x: btnX, y: btnY, w: btnW, h: btnH, action: 'start' });
  }

  /**
   * Right-aligned translucent Mission Debrief card — leaves the landed biplane, tire smoke,
   * runway 09, hangar, windsock, and golden canyon completely unobstructed!
   */
  function drawLandingDebrief(w, h, state, pal) {
    const cw = 360;
    const ch = 368;
    const cx = w - cw - 24;
    const cy = Math.max(100, (h - ch) * 0.54);
    panelBox(cx, cy, cw, ch, pal, 12);

    ctx.fillStyle = '#7ee898';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${state.mission.code} COMPLETE · MESA STRIP 09`, cx + 22, cy + 28);

    ctx.fillStyle = '#fff5dc';
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText(`${state.landingGrade} LANDING`, cx + 22, cy + 58);

    // Big Golden Rank Badge
    roundRect(cx + cw - 86, cy + 20, 62, 62, 10);
    ctx.fillStyle = 'rgba(255, 202, 87, 0.18)';
    ctx.fill();
    ctx.strokeStyle = pal.hudAccent;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = '#ffd26b';
    ctx.font = `900 38px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.rank || 'A', cx + cw - 55, cy + 52);

    const alignPct = Math.round(clamp(1 - state.touchdownOffsetM / CANYON.runwayHalfWidth, 0, 1) * 100);
    const rows = [
      ['Touchdown Sink Rate', `${state.touchdownFpm} fpm`],
      ['Centerline Alignment', `${alignPct}%`],
      ['Brass Rings Threaded', `${state.ringsCollected} / ${state.totalRings}`],
      ['Mail Pouches & Arches', `${state.parcelsCollected} mail · ${state.archesThreaded} arches`],
      ['Max Ring Streak', `x${Math.max(1, state.maxCombo)}`],
      ['Fuel & Hull Reserve', `${Math.round(state.fuel)}% fuel · ${Math.round(state.hull)}% hull`],
      ['Sortie Score', state.score.toLocaleString('en-US')],
    ];

    let ry = cy + 104;
    for (const [k, v] of rows) {
      ctx.fillStyle = '#cbb896';
      ctx.font = `600 12.5px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(k, cx + 22, ry);

      ctx.fillStyle = k === 'Sortie Score' ? '#ffd26b' : '#fff4dd';
      ctx.font = `bold ${k === 'Sortie Score' ? 15 : 13}px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText(v, cx + cw - 22, ry);
      ry += 28;
    }

    const btnX = cx + 22;
    const btnY = cy + ch - 56;
    const btnW = cw - 44;
    const btnH = 40;
    roundRect(btnX, btnY, btnW, btnH, 8);
    ctx.fillStyle = pal.hudAccent;
    ctx.fill();
    ctx.fillStyle = '#181214';
    ctx.font = `800 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const nextLabel = state.missionIndex < MISSIONS.length - 1 ? 'NEXT LEG [ENTER]' : 'FLY CAMPAIGN AGAIN [ENTER]';
    ctx.fillText(nextLabel, btnX + btnW / 2, btnY + btnH / 2);
    hitRegions.push({ x: btnX, y: btnY, w: btnW, h: btnH, action: 'next' });
  }

  function drawCrashDebrief(w, h, state, pal) {
    const cw = 360;
    const ch = 228;
    const cx = w - cw - 24;
    const cy = Math.max(110, (h - ch) * 0.48);
    panelBox(cx, cy, cw, ch, pal, 12);

    ctx.fillStyle = '#ff6d5c';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('SORTIE INTERRUPTED', cx + 22, cy + 28);

    ctx.fillStyle = '#fff4dd';
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText('FLIGHT OVER', cx + 22, cy + 56);

    ctx.fillStyle = '#f2c8b8';
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText(state.endReason || 'Airframe lost in Ember Canyon.', cx + 22, cy + 88);

    ctx.fillStyle = '#cbb896';
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText(`Score: ${state.score.toLocaleString('en-US')}  ·  Rings: ${state.ringsCollected}/${state.totalRings}  ·  Best: ${state.bestScore.toLocaleString('en-US')}`, cx + 22, cy + 124);

    const btnX = cx + 22;
    const btnY = cy + ch - 56;
    const btnW = cw - 44;
    const btnH = 40;
    roundRect(btnX, btnY, btnW, btnH, 8);
    ctx.fillStyle = pal.hudAccent;
    ctx.fill();
    ctx.fillStyle = '#181214';
    ctx.font = `800 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RETRY SORTIE [ENTER / R]', btnX + btnW / 2, btnY + btnH / 2);
    hitRegions.push({ x: btnX, y: btnY, w: btnW, h: btnH, action: 'restart' });
  }

  function drawPauseBadge(w, h, pal) {
    const pw = 240;
    const ph = 72;
    const px = (w - pw) / 2;
    const py = (h - ph) / 2;
    panelBox(px, py, pw, ph, pal, 10);
    ctx.fillStyle = '#fff5dc';
    ctx.font = `800 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', w / 2, py + 26);
    ctx.fillStyle = '#cbb896';
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('Press P to resume flight', w / 2, py + 50);
  }

  function hitTest(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    for (const r of hitRegions) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        return r;
      }
    }
    return null;
  }

  return { render, hitTest };
}
