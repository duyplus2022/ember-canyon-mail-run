// Procedural CanvasTexture generators for stratified canyon sandstone, rippling water,
// weathered mesa airstrip 09/27, vintage biplane canvas wings, and the live backlit 3D cockpit dash.

import { createRng, clamp } from './random.js';
import { MS_TO_KNOTS, M_TO_FEET, MS_TO_FPM, FLAP_SETTINGS } from './config.js';

export function createSandstoneTexture(THREE, palette, seed = 7) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const rng = createRng(seed * 31 + 17);

  ctx.fillStyle = palette.sandstoneA;
  ctx.fillRect(0, 0, 512, 512);

  // Horizontal sedimentary rock strata bands with slight waviness
  const bands = [
    palette.sandstoneA,
    palette.sandstoneB,
    palette.sandstoneC,
    palette.sandstoneBand,
    palette.sandstoneA,
    palette.sandstoneC,
  ];
  let y = 0;
  while (y < 512) {
    const h = 10 + Math.floor(rng() * 34);
    ctx.fillStyle = bands[Math.floor(rng() * bands.length)];
    ctx.globalAlpha = 0.55 + rng() * 0.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) {
      const wave = Math.sin((x / 512) * Math.PI * 2 + y * 0.08) * 3.5;
      ctx.lineTo(x, y + wave);
    }
    for (let x = 512; x >= 0; x -= 32) {
      const wave = Math.sin((x / 512) * Math.PI * 2 + (y + h) * 0.08) * 3.5;
      ctx.lineTo(x, y + h + wave);
    }
    ctx.closePath();
    ctx.fill();
    y += h;
  }

  // Subtle vertical canyon erosion fissures & warm dust speckles
  ctx.globalAlpha = 0.16;
  for (let i = 0; i < 65; i++) {
    const fx = rng() * 512;
    const fw = 2 + rng() * 8;
    ctx.fillStyle = rng() > 0.5 ? '#2b120e' : '#f7d2a8';
    ctx.fillRect(fx, 0, fw, 512);
  }
  ctx.globalAlpha = 0.18;
  for (let i = 0; i < 1200; i++) {
    const sx = rng() * 512;
    const sy = rng() * 512;
    const r = 1 + rng() * 2.5;
    ctx.fillStyle = rng() > 0.5 ? '#fff0d6' : '#3a1812';
    ctx.fillRect(sx, sy, r, r);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

export function createRiverTexture(THREE, palette) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const rng = createRng(909);

  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0.0, palette.riverShallow);
  grad.addColorStop(0.22, palette.riverDeep);
  grad.addColorStop(0.5, palette.riverShallow);
  grad.addColorStop(0.78, palette.riverDeep);
  grad.addColorStop(1.0, palette.riverShallow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Flowing water streaks & bright sunlight glints
  for (let i = 0; i < 160; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const len = 28 + rng() * 86;
    const w = 1.5 + rng() * 4;
    ctx.fillStyle = rng() > 0.35 ? 'rgba(255, 240, 210, 0.22)' : 'rgba(12, 34, 52, 0.25)';
    ctx.fillRect(x, y, w, len);
  }
  // White rapid foam edges
  ctx.fillStyle = 'rgba(245, 242, 232, 0.28)';
  for (let i = 0; i < 40; i++) {
    const side = rng() > 0.5 ? 6 + rng() * 24 : 482 + rng() * 22;
    ctx.fillRect(side, rng() * 512, 4 + rng() * 6, 14 + rng() * 34);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 24);
  return tex;
}

export function createRunwayTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const rng = createRng(404);

  // Sun-baked tarmac with red canyon dust shoulders
  ctx.fillStyle = '#333036';
  ctx.fillRect(0, 0, 512, 1024);

  // Dusty gravel shoulders
  const leftEdge = ctx.createLinearGradient(0, 0, 52, 0);
  leftEdge.addColorStop(0, '#8d5336');
  leftEdge.addColorStop(1, 'rgba(51,48,54,0)');
  ctx.fillStyle = leftEdge;
  ctx.fillRect(0, 0, 52, 1024);

  const rightEdge = ctx.createLinearGradient(460, 0, 512, 0);
  rightEdge.addColorStop(0, 'rgba(51,48,54,0)');
  rightEdge.addColorStop(1, '#8d5336');
  ctx.fillStyle = rightEdge;
  ctx.fillRect(460, 0, 52, 1024);

  // Subtle asphalt grain
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,245,230,0.06)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(rng() * 512, rng() * 1024, 2, 3);
  }

  // Edge stripes
  ctx.fillStyle = '#efe6d0';
  ctx.fillRect(36, 18, 10, 988);
  ctx.fillRect(466, 18, 10, 988);

  // Piano-key threshold markings at both ends
  for (const ty of [34, 922]) {
    for (let i = 0; i < 6; i++) {
      const bx = 66 + i * 66;
      if (i === 2 || i === 3) continue;
      ctx.fillRect(bx, ty, 38, 68);
    }
    ctx.fillRect(194, ty, 38, 68);
    ctx.fillRect(280, ty, 38, 68);
  }

  // Aiming point blocks
  ctx.fillRect(110, 220, 58, 92);
  ctx.fillRect(344, 220, 58, 92);
  ctx.fillRect(110, 712, 58, 92);
  ctx.fillRect(344, 712, 58, 92);

  // Dashed centerline
  for (let y = 178; y < 860; y += 64) {
    ctx.fillRect(249, y, 14, 34);
  }

  // Runway numbers 09 (approach end) and 27 (far end)
  ctx.fillStyle = '#f5ecd8';
  ctx.font = 'bold 74px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('09', 256, 868);
  ctx.save();
  ctx.translate(256, 152);
  ctx.rotate(Math.PI);
  ctx.fillText('27', 0, 0);
  ctx.restore();

  // Rubber touchdown skid marks
  ctx.fillStyle = 'rgba(18, 16, 20, 0.34)';
  ctx.fillRect(178, 660, 42, 160);
  ctx.fillRect(292, 660, 42, 160);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

export function createWingFabricTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Warm vintage cream linen canvas with rib shading
  ctx.fillStyle = '#f3e5c8';
  ctx.fillRect(0, 0, 512, 256);

  for (let x = 0; x < 512; x += 24) {
    const g = ctx.createLinearGradient(x, 0, x + 24, 0);
    g.addColorStop(0.0, 'rgba(120, 82, 46, 0.22)');
    g.addColorStop(0.2, 'rgba(255, 250, 238, 0.14)');
    g.addColorStop(0.8, 'rgba(255, 250, 238, 0.12)');
    g.addColorStop(1.0, 'rgba(120, 82, 46, 0.24)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 24, 256);
  }

  // Crimson wingtip flashes & gold air-mail pinstripe
  ctx.fillStyle = '#b7282e';
  ctx.fillRect(0, 0, 62, 256);
  ctx.fillRect(450, 0, 62, 256);
  ctx.fillStyle = '#e6a83c';
  ctx.fillRect(62, 0, 10, 256);
  ctx.fillRect(440, 0, 10, 256);

  // Leading-edge crimson band
  ctx.fillStyle = '#9e2127';
  ctx.fillRect(0, 0, 512, 26);

  // Vintage Ember Air Mail wing roundels
  for (const cx of [130, 382]) {
    ctx.beginPath();
    ctx.arc(cx, 134, 34, 0, Math.PI * 2);
    ctx.fillStyle = '#1f2d4d';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, 134, 24, 0, Math.PI * 2);
    ctx.fillStyle = '#e6a83c';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, 134, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#b7282e';
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Live-updated high-resolution illuminated 3D cockpit instrument panel canvas.
 * Draws 6 backlit warm-amber analog dials + brass bezels + glowing annunciator lamps.
 */
export function createCockpitPanelSurface(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  function drawBezel(cx, cy, r) {
    // Outer brass bezel
    const outer = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    outer.addColorStop(0, '#d8a657');
    outer.addColorStop(0.5, '#7c5324');
    outer.addColorStop(1, '#c99342');
    ctx.beginPath();
    ctx.arc(cx, cy, r + 7, 0, Math.PI * 2);
    ctx.fillStyle = outer;
    ctx.fill();

    // Inner dark backlit face
    const face = ctx.createRadialGradient(cx, cy - r * 0.2, r * 0.1, cx, cy, r);
    face.addColorStop(0, '#1e2533');
    face.addColorStop(1, '#0d1119');
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = face;
    ctx.fill();

    // Subtle warm backlight halo
    ctx.strokeStyle = 'rgba(255, 196, 98, 0.36)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 4 brass corner mounting screws
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.beginPath();
      ctx.arc(cx + dx * (r * 0.88), cy + dy * (r * 0.88), 4.2, 0, Math.PI * 2);
      ctx.fillStyle = '#5a3d1e';
      ctx.fill();
      ctx.strokeStyle = '#c89b52';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  function drawGlassGlint(cx, cy, r) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
    ctx.clip();
    const g = ctx.createLinearGradient(cx - r, cy - r, cx + r * 0.4, cy + r * 0.2);
    g.addColorStop(0, 'rgba(255, 240, 210, 0.14)');
    g.addColorStop(0.5, 'rgba(255, 240, 210, 0.02)');
    g.addColorStop(1, 'rgba(255, 240, 210, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 1.1);
    ctx.restore();
  }

  function drawNeedle(cx, cy, angle, len, color = '#ffcf70') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(-14, -2.5);
    ctx.lineTo(len, 0);
    ctx.lineTo(-14, 2.5);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#cfa052';
    ctx.fill();
  }

  function render(state) {
    const knots = Math.round(state.speed * MS_TO_KNOTS);
    const altFt = Math.max(0, Math.round(state.y * M_TO_FEET));
    const vsiFpm = Math.round(state.vy * MS_TO_FPM);
    const hdgDeg = ((Math.round(state.headingDeg) % 360) + 360) % 360;

    // Brushed walnut & dark leather cockpit panel background
    const bg = ctx.createLinearGradient(0, 0, 0, 384);
    bg.addColorStop(0, '#302019');
    bg.addColorStop(0.14, '#211917');
    bg.addColorStop(1, '#131116');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 384);

    // Subtle brushed grain lines
    ctx.strokeStyle = 'rgba(255, 210, 150, 0.045)';
    ctx.lineWidth = 1;
    for (let y = 12; y < 384; y += 7) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1024, y);
      ctx.stroke();
    }

    // Top stitched brass coaming trim
    ctx.fillStyle = '#9e7238';
    ctx.fillRect(0, 0, 1024, 9);
    ctx.fillStyle = '#472c18';
    ctx.fillRect(0, 9, 1024, 5);

    // Annunciator strip across top of dashboard
    const flapInfo = FLAP_SETTINGS[state.flapIndex] || FLAP_SETTINGS[0];
    const lamps = [
      { label: 'GEAR DN', on: state.gearDown, col: '#5be382' },
      { label: `FLAPS ${flapInfo.label}`, on: state.flapIndex > 0, col: '#ffca57' },
      { label: 'BOOST', on: state.boosting, col: '#ff8243' },
      { label: 'ON GLIDE', on: state.phase === 'approach' && Math.abs(state.glideDev) < 0.35, col: '#5be382' },
      { label: 'STALL', on: state.stalling, col: '#ff4d4d' },
      { label: 'LOW FUEL', on: state.fuel < 22, col: '#ff5c4d' },
      { label: `WIND ${Math.round(Math.abs(state.windX * MS_TO_KNOTS))} KT`, on: Math.abs(state.windX) > 3, col: '#7ec8ff' },
    ];
    let lx = 58;
    for (const lamp of lamps) {
      const w = 122;
      ctx.fillStyle = lamp.on ? 'rgba(255, 220, 160, 0.12)' : 'rgba(10, 12, 18, 0.85)';
      ctx.strokeStyle = lamp.on ? lamp.col : 'rgba(180, 150, 100, 0.25)';
      ctx.lineWidth = lamp.on ? 2 : 1;
      ctx.fillRect(lx, 24, w, 30);
      ctx.strokeRect(lx, 24, w, 30);
      ctx.fillStyle = lamp.on ? lamp.col : '#5e564e';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (lamp.on) {
        ctx.shadowColor = lamp.col;
        ctx.shadowBlur = 10;
      }
      ctx.fillText(lamp.label, lx + w / 2, 39);
      ctx.shadowBlur = 0;
      lx += w + 10;
    }

    const rowY = 212;
    const dialR = 90;

    // 1. AIRSPEED (KT)
    {
      const cx = 132;
      drawBezel(cx, rowY, dialR);
      // Colored speed arcs (white flap, green normal, red overboost)
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#5be382';
      ctx.beginPath();
      ctx.arc(cx, rowY, dialR - 14, -Math.PI * 0.75, Math.PI * 0.35);
      ctx.stroke();
      ctx.strokeStyle = '#ff6b4d';
      ctx.beginPath();
      ctx.arc(cx, rowY, dialR - 14, Math.PI * 0.35, Math.PI * 0.72);
      ctx.stroke();

      for (let k = 0; k <= 180; k += 20) {
        const a = -Math.PI * 1.25 + (k / 180) * Math.PI * 1.5;
        ctx.strokeStyle = '#f5dfba';
        ctx.lineWidth = k % 40 === 0 ? 2.5 : 1.4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (dialR - 18), rowY + Math.sin(a) * (dialR - 18));
        ctx.lineTo(cx + Math.cos(a) * (dialR - 6), rowY + Math.sin(a) * (dialR - 6));
        ctx.stroke();
        if (k % 40 === 0) {
          ctx.fillStyle = '#ffe4b5';
          ctx.font = 'bold 13px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(k), cx + Math.cos(a) * (dialR - 32), rowY + Math.sin(a) * (dialR - 32));
        }
      }
      ctx.fillStyle = '#cbb089';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('AIRSPEED', cx, rowY - 26);
      ctx.fillStyle = '#ffd27a';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText(`${knots} KT`, cx, rowY + 42);
      const needleAngle = -Math.PI * 1.25 + clamp(knots / 180, 0, 1) * Math.PI * 1.5;
      drawNeedle(cx, rowY, needleAngle, dialR - 22, '#ffcf70');
      drawGlassGlint(cx, rowY, dialR);
    }

    // 2. ARTIFICIAL HORIZON (ATTITUDE)
    {
      const cx = 344;
      drawBezel(cx, rowY, dialR);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, rowY, dialR - 3, 0, Math.PI * 2);
      ctx.clip();
      ctx.translate(cx, rowY);
      ctx.rotate(-state.roll);
      const pitchPx = clamp(state.pitch * 135, -72, 72);
      // Warm dusk-blue sky & canyon terracotta ground
      ctx.fillStyle = '#2d6fa8';
      ctx.fillRect(-130, -140 + pitchPx, 260, 140);
      ctx.fillStyle = '#8b4628';
      ctx.fillRect(-130, pitchPx, 260, 140);
      ctx.strokeStyle = '#ffdf9e';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-110, pitchPx);
      ctx.lineTo(110, pitchPx);
      ctx.stroke();
      // Pitch ladder ticks
      ctx.strokeStyle = 'rgba(255, 240, 210, 0.85)';
      ctx.lineWidth = 1.6;
      for (const deg of [-20, -10, 10, 20]) {
        const py = pitchPx - (deg / 10) * 20;
        const w = Math.abs(deg) === 20 ? 28 : 18;
        ctx.beginPath();
        ctx.moveTo(-w, py);
        ctx.lineTo(w, py);
        ctx.stroke();
      }
      ctx.restore();

      // Bank tick marks on top rim
      for (const bDeg of [-45, -30, -15, 0, 15, 30, 45]) {
        const a = -Math.PI / 2 + (bDeg * Math.PI) / 180;
        ctx.strokeStyle = bDeg === 0 ? '#ffd27a' : '#e8cfa0';
        ctx.lineWidth = bDeg === 0 ? 3 : 1.5;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (dialR - 14), rowY + Math.sin(a) * (dialR - 14));
        ctx.lineTo(cx + Math.cos(a) * (dialR - 4), rowY + Math.sin(a) * (dialR - 4));
        ctx.stroke();
      }
      // Fixed orange miniature aircraft wings symbol
      ctx.strokeStyle = '#ffaa3b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - 34, rowY);
      ctx.lineTo(cx - 12, rowY);
      ctx.lineTo(cx - 12, rowY + 8);
      ctx.moveTo(cx + 34, rowY);
      ctx.lineTo(cx + 12, rowY);
      ctx.lineTo(cx + 12, rowY + 8);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, rowY, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#ffaa3b';
      ctx.fill();
      drawGlassGlint(cx, rowY, dialR);
    }

    // 3. ALTIMETER (FT)
    {
      const cx = 556;
      drawBezel(cx, rowY, dialR);
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
        ctx.strokeStyle = '#f5dfba';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (dialR - 17), rowY + Math.sin(a) * (dialR - 17));
        ctx.lineTo(cx + Math.cos(a) * (dialR - 6), rowY + Math.sin(a) * (dialR - 6));
        ctx.stroke();
        ctx.fillStyle = '#ffe4b5';
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(i), cx + Math.cos(a) * (dialR - 30), rowY + Math.sin(a) * (dialR - 30));
      }
      ctx.fillStyle = '#cbb089';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ALTITUDE', cx, rowY - 24);
      ctx.fillStyle = '#ffd27a';
      ctx.font = 'bold 19px system-ui, sans-serif';
      ctx.fillText(`${altFt} FT`, cx, rowY + 38);
      const shortA = -Math.PI / 2 + ((altFt % 1000) / 1000) * Math.PI * 2;
      const longA = -Math.PI / 2 + ((altFt % 100) / 100) * Math.PI * 2;
      drawNeedle(cx, rowY, shortA, dialR - 38, '#e39a48');
      drawNeedle(cx, rowY, longA, dialR - 20, '#fff0c8');
      drawGlassGlint(cx, rowY, dialR);
    }

    // 4. HEADING COMPASS ROSE (HSI)
    {
      const cx = 768;
      drawBezel(cx, rowY, dialR);
      ctx.save();
      ctx.translate(cx, rowY);
      ctx.rotate((-hdgDeg * Math.PI) / 180);
      const cardinals = [
        [0, 'N'], [90, 'E'], [180, 'S'], [270, 'W'],
      ];
      for (let d = 0; d < 360; d += 15) {
        const a = -Math.PI / 2 + (d * Math.PI) / 180;
        ctx.strokeStyle = d % 90 === 0 ? '#ffd27a' : '#c8b490';
        ctx.lineWidth = d % 30 === 0 ? 2.2 : 1.1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (dialR - 15), Math.sin(a) * (dialR - 15));
        ctx.lineTo(Math.cos(a) * (dialR - 5), Math.sin(a) * (dialR - 5));
        ctx.stroke();
      }
      for (const [deg, ch] of cardinals) {
        const a = -Math.PI / 2 + (deg * Math.PI) / 180;
        ctx.fillStyle = ch === 'N' ? '#ff7d54' : '#ffe6b8';
        ctx.font = 'bold 16px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ch, Math.cos(a) * (dialR - 30), Math.sin(a) * (dialR - 30));
      }
      ctx.restore();
      // Fixed lubber triangle at top & digital heading box
      ctx.fillStyle = '#ffad42';
      ctx.beginPath();
      ctx.moveTo(cx, rowY - dialR + 4);
      ctx.lineTo(cx - 7, rowY - dialR + 17);
      ctx.lineTo(cx + 7, rowY - dialR + 17);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0e131d';
      ctx.fillRect(cx - 32, rowY - 14, 64, 28);
      ctx.strokeStyle = '#ffbe5c';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - 32, rowY - 14, 64, 28);
      ctx.fillStyle = '#ffe5ad';
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${String(hdgDeg).padStart(3, '0')}°`, cx, rowY);
      drawGlassGlint(cx, rowY, dialR);
    }

    // 5. RIGHT DUAL CLUSTER: VSI + FUEL/RPM BARS
    {
      const rx = 890;
      const rw = 104;
      // VSI readout box
      ctx.fillStyle = '#101521';
      ctx.strokeStyle = '#b98842';
      ctx.lineWidth = 2;
      ctx.fillRect(rx, 118, rw, 84);
      ctx.strokeRect(rx, 118, rw, 84);
      ctx.fillStyle = '#c8af86';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('VSI (FPM)', rx + rw / 2, 138);
      ctx.fillStyle = vsiFpm < -450 ? '#ff6c5c' : '#ffe3a8';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText(`${vsiFpm >= 0 ? '+' : ''}${vsiFpm}`, rx + rw / 2, 174);

      // Fuel & Engine Temp compact meters
      ctx.fillStyle = '#101521';
      ctx.fillRect(rx, 214, rw, 94);
      ctx.strokeRect(rx, 214, rw, 94);
      ctx.fillStyle = '#c8af86';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`FUEL ${Math.round(state.fuel)}%`, rx + 10, 234);
      ctx.fillStyle = '#252c3d';
      ctx.fillRect(rx + 10, 242, rw - 20, 12);
      ctx.fillStyle = state.fuel < 22 ? '#ff5c4d' : '#ffbe55';
      ctx.fillRect(rx + 10, 242, (rw - 20) * clamp(state.fuel / 100, 0, 1), 12);

      ctx.fillStyle = '#c8af86';
      ctx.fillText(`THR ${Math.round(state.throttle * 100)}%`, rx + 10, 276);
      ctx.fillStyle = '#252c3d';
      ctx.fillRect(rx + 10, 284, rw - 20, 12);
      ctx.fillStyle = state.boosting ? '#ff7c3a' : '#6be38c';
      ctx.fillRect(rx + 10, 284, (rw - 20) * clamp(state.throttle, 0, 1), 12);
    }

    // Bottom plaque: EMBER EXPRESS MK.II
    ctx.fillStyle = '#c99c54';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EMBER EXPRESS MK.II · CANYON AIR MAIL SERVICE', 512, 348);

    texture.needsUpdate = true;
  }

  return { texture, render };
}
