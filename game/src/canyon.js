// Ember Canyon Mail Run — 3D Three.js Canyon World, Stratified Terraced Cliffs, Sparkling River,
// Natural Sandstone Arches, Timber Trestle Bridges, Mesa Airstrip 09/27 with Hangar, Windsock &
// Live 4-Lamp PAPI Glideslope Lights, Atmospheric Sky Dome, Cumulus Clouds & Weather Effects.

import { CANYON, ENTITY_KINDS } from './config.js';
import { createRng, clamp, lerp } from './random.js';
import {
  canyonCenterX, riverCenterX, terrainElevation,
} from './physics.js';
import {
  createSandstoneTexture, createRiverTexture, createRunwayTexture,
} from './textures.js';

export function buildCanyonWorld(THREE, scene, state) {
  const worldGroup = new THREE.Group();
  const mission = state.mission;
  const pal = mission.palette;
  const len = mission.length;
  const seed = state.seed;
  const rng = createRng(seed * 499 + mission.seedOffset);

  // Scene atmosphere & lighting matched cohesively to the leg palette
  scene.background = new THREE.Color(pal.skyHorizon);
  scene.fog = new THREE.FogExp2(pal.fogColor, pal.fogDensity);

  const hemi = new THREE.HemisphereLight(pal.hemiSky, pal.hemiGround, pal.ambientIntensity);
  worldGroup.add(hemi);

  const sunLight = new THREE.DirectionalLight(pal.dirLight, pal.dirIntensity);
  sunLight.position.set(160, 210, -len * 0.45);
  worldGroup.add(sunLight);

  // Subtle warm canyon bounce fill from below
  const bounceLight = new THREE.DirectionalLight(pal.sandstoneC, 0.36);
  bounceLight.position.set(-140, -60, 120);
  worldGroup.add(bounceLight);

  // 1. Custom Gradient Sky Dome + Volumetric-Looking Multi-Ring Sun Halo
  const skyGroup = createSkyDome(THREE, pal);
  worldGroup.add(skyGroup);

  // 2. Continuous Sculpted Stratified 3D Canyon Terrain Mesh (vertex-colored + sandstone texture)
  const sandstoneTex = createSandstoneTexture(THREE, pal, seed);
  const terrainMesh = buildTerrainMesh(THREE, len, seed, pal, sandstoneTex);
  worldGroup.add(terrainMesh);

  // 3. Sparkling Animated Canyon River Mesh following riverCenterX(s)
  const riverTex = createRiverTexture(THREE, pal);
  const riverMesh = buildRiverMesh(THREE, len, seed, riverTex);
  worldGroup.add(riverMesh);

  // 4. Departure & Destination Mesa Airstrips (09/27), Timber Hangar, Radio Tower, Windsock & PAPI
  const runwayTex = createRunwayTexture(THREE);
  const departStrip = buildRunwayMesh(THREE, 120, runwayTex, false);
  worldGroup.add(departStrip);

  const destRunwayZ = -(len + CANYON.runwayLength * 0.5);
  const destStrip = buildRunwayMesh(THREE, -destRunwayZ, runwayTex, true);
  worldGroup.add(destStrip);

  const outpost = buildOutpostComplex(THREE, len, pal);
  worldGroup.add(outpost.group);

  // 5. Distant Monument-Valley Buttes & Mesas framing the horizon silhouette
  const buttesGroup = buildDistantButtes(THREE, len, seed, pal, sandstoneTex);
  worldGroup.add(buttesGroup);

  // 6. Desert Canyon Pines & Saguaro Cacti along riverbanks & mesas
  const foliageGroup = buildCanyonFoliage(THREE, len, seed, rng);
  worldGroup.add(foliageGroup);

  // 7. Layered Lit Cumulus Clouds & Circling Canyon Hawks
  const clouds = buildCloudDeck(THREE, len, pal, rng);
  worldGroup.add(clouds.group);

  // 8. Interactive Mission Entities (Rings, Arches, Bridges, Pillars, Parcels, Fuel, Thermals, Dust, Camps)
  const entityVisuals = buildEntityVisuals(THREE, state.entities, pal, sandstoneTex, rng);
  worldGroup.add(entityVisuals.group);

  // 9. Weather Rain Streaks (Stormfront Dusk leg)
  const rain = mission.rainIntensity > 0 ? buildRainSystem(THREE, mission.rainIntensity, rng) : null;
  if (rain) worldGroup.add(rain.lines);

  scene.add(worldGroup);

  function update(flightState, dt) {
    // Keep sky dome & rain centered around the aircraft for infinite horizon feel
    skyGroup.position.set(flightState.x * 0.65, 0, -flightState.s);

    // Animate shimmering river current
    riverTex.offset.y -= dt * 0.55;

    // Orient & billow the runway windsock with real live crosswind
    const windStrength = clamp(Math.abs(flightState.windX) / 10, 0.15, 1.0);
    const windDir = flightState.windX >= 0 ? 0 : Math.PI;
    outpost.windsockPivot.rotation.y = windDir + Math.sin(flightState.time * 4.5) * 0.12;
    outpost.windsockCone.rotation.z = lerp(-0.85, -0.14, windStrength) + Math.sin(flightState.time * 7.2) * 0.08;

    // Blink radio tower beacon & runway approach lead-in rabbit strobes
    const pulse = (Math.sin(flightState.time * 6.0) + 1) * 0.5;
    outpost.beaconMat.emissiveIntensity = 0.6 + pulse * 1.4;
    const strobeIdx = Math.floor(flightState.time * 7) % outpost.strobeMats.length;
    for (let i = 0; i < outpost.strobeMats.length; i++) {
      outpost.strobeMats[i].emissiveIntensity = i === strobeIdx ? 2.4 : 0.45;
    }

    // Update real 4-lamp PAPI glide-slope colors (White = high, Red = low)
    for (let i = 0; i < 4; i++) {
      const isWhite = flightState.papiLamps[i];
      const col = isWhite ? 0xfff4d6 : 0xff3b2f;
      outpost.papiMats[i].color.setHex(col);
      outpost.papiMats[i].emissive.setHex(col);
    }

    // Animate interactive mission entities
    for (const item of entityVisuals.items) {
      const e = item.entity;
      if (e.kind === ENTITY_KINDS.RING) {
        item.mesh.visible = !e.collected;
        if (!e.collected) {
          item.innerRing.rotation.z = flightState.time * 1.4 + e.index * 0.6;
          const sPulse = 1 + Math.sin(flightState.time * 3.8 + e.index) * 0.045;
          item.mesh.scale.setScalar(sPulse);
        }
      } else if (e.kind === ENTITY_KINDS.PARCEL) {
        item.mesh.visible = !e.collected;
        if (!e.collected) {
          item.mesh.position.y = e.y + Math.sin(flightState.time * 2.4 + e.id) * 1.4;
          item.mesh.rotation.y = flightState.time * 1.2 + e.id;
        }
      } else if (e.kind === ENTITY_KINDS.FUEL) {
        item.mesh.visible = !e.collected;
        if (!e.collected) {
          item.mesh.position.y = e.y + Math.cos(flightState.time * 2.8 + e.id) * 1.1;
          item.mesh.rotation.y = flightState.time * 1.8;
        }
      } else if (e.kind === ENTITY_KINDS.DUST) {
        item.mesh.rotation.y = flightState.time * 4.5 + e.spinPhase;
      } else if (e.kind === ENTITY_KINDS.THERMAL) {
        item.mesh.rotation.y = flightState.time * 1.5;
        for (let r = 0; r < item.rings.length; r++) {
          const cycle = (flightState.time * 0.55 + r / item.rings.length) % 1;
          item.rings[r].position.y = cycle * 78;
          item.rings[r].scale.setScalar(0.7 + cycle * 0.55);
        }
      } else if (e.kind === ENTITY_KINDS.CAMP) {
        const glow = e.delivered ? 0x5be382 : 0xff7c3a;
        item.flareMat.color.setHex(glow);
        item.flareMat.emissive.setHex(glow);
      }
    }

    // Gentle cloud drift & soaring canyon hawks
    for (const hawk of clouds.hawks) {
      const a = flightState.time * hawk.speed + hawk.phase;
      hawk.mesh.position.x = hawk.cx + Math.cos(a) * hawk.radius;
      hawk.mesh.position.z = hawk.cz + Math.sin(a) * hawk.radius;
      hawk.mesh.rotation.y = -a;
    }

    if (rain) {
      rain.lines.position.set(flightState.x, flightState.y, -flightState.s);
      const pos = rain.lines.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 2) {
        let ry = pos.getY(i) - 86 * dt;
        let rz = pos.getZ(i) + 42 * dt;
        if (ry < -36) ry += 88;
        if (rz > 22) rz -= 115;
        const rx = pos.getX(i);
        pos.setXYZ(i, rx, ry, rz);
        pos.setXYZ(i + 1, rx - 0.55, ry - 4.2, rz + 1.8);
      }
      pos.needsUpdate = true;
    }
  }

  function dispose() {
    scene.remove(worldGroup);
  }

  return { group: worldGroup, update, dispose };
}

function createSkyDome(THREE, pal) {
  const group = new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, pal.skyZenith);
  g.addColorStop(0.38, pal.skyMid);
  g.addColorStop(0.56, pal.skyHorizon);
  g.addColorStop(0.68, pal.fogColor);
  g.addColorStop(1.0, pal.sandstoneBand);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 512);

  const skyTex = new THREE.CanvasTexture(canvas);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2200, 24, 18),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })
  );
  group.add(dome);

  // Glowing solar disc + soft radial atmospheric bloom ahead on the canyon horizon
  const sunCanvas = document.createElement('canvas');
  sunCanvas.width = 256;
  sunCanvas.height = 256;
  const sctx = sunCanvas.getContext('2d');
  const sg = sctx.createRadialGradient(128, 128, 4, 128, 128, 124);
  sg.addColorStop(0.0, '#fff7dc');
  sg.addColorStop(0.14, pal.sunColor);
  sg.addColorStop(0.32, pal.sunGlow);
  sg.addColorStop(0.65, 'rgba(255, 150, 76, 0.14)');
  sg.addColorStop(1.0, 'rgba(255, 150, 76, 0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 256, 256);

  const sunSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(sunCanvas),
      transparent: true,
      blending: THREE.AdditiveBlending,
      fog: false,
      depthWrite: false,
    })
  );
  sunSprite.position.set(170, 295, -1850);
  sunSprite.scale.set(520, 520, 1);
  group.add(sunSprite);

  return group;
}

function buildTerrainMesh(THREE, missionLen, seed, pal, sandstoneTex) {
  const segX = 68;
  const sStart = -220;
  const sEnd = missionLen + CANYON.runwayLength + 520;
  const segZ = 220;
  const widthX = 580;

  const geo = new THREE.BufferGeometry();
  const vertCount = (segX + 1) * (segZ + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);

  const colLow = new THREE.Color(pal.sandstoneBand);
  const colMid = new THREE.Color(pal.sandstoneA);
  const colHigh = new THREE.Color(pal.sandstoneC);
  const colSand = new THREE.Color('#d29a68');
  const tmp = new THREE.Color();

  let vi = 0;
  for (let iz = 0; iz <= segZ; iz++) {
    const tz = iz / segZ;
    const s = lerp(sStart, sEnd, tz);
    const cx = canyonCenterX(s, missionLen, seed);
    for (let ix = 0; ix <= segX; ix++) {
      const tx = ix / segX;
      // Non-linear cross-section sampling for sharper canyon walls & riverbanks
      const centered = (tx - 0.5) * 2;
      const shaped = Math.sign(centered) * Math.pow(Math.abs(centered), 1.18);
      const x = cx + shaped * (widthX * 0.5);
      const y = terrainElevation(x, s, missionLen, seed);

      positions[vi * 3] = x;
      positions[vi * 3 + 1] = y;
      positions[vi * 3 + 2] = -s;

      uvs[vi * 2] = x * 0.012;
      uvs[vi * 2 + 1] = y * 0.025 + s * 0.004;

      // Height & geological strata tinting
      if (y < 4.5) {
        tmp.copy(colSand);
      } else {
        const hT = clamp(y / 145, 0, 1);
        const strataWave = Math.sin(y * 0.24) * 0.14;
        tmp.copy(colLow).lerp(colMid, clamp(hT * 1.4 + strataWave, 0, 1));
        tmp.lerp(colHigh, clamp((hT - 0.42) * 1.65, 0, 1));
      }
      colors[vi * 3] = tmp.r;
      colors[vi * 3 + 1] = tmp.g;
      colors[vi * 3 + 2] = tmp.b;
      vi++;
    }
  }

  const indices = [];
  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iz * (segX + 1) + ix;
      const b = a + 1;
      const c = (iz + 1) * (segX + 1) + ix;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: sandstoneTex,
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.04,
  });

  return new THREE.Mesh(geo, mat);
}

function buildRiverMesh(THREE, missionLen, seed, riverTex) {
  const sStart = -220;
  const sEnd = missionLen + CANYON.runwayLength + 520;
  const segZ = 180;
  const halfW = CANYON.riverHalfWidth + 6;

  const positions = new Float32Array((segZ + 1) * 2 * 3);
  const uvs = new Float32Array((segZ + 1) * 2 * 2);
  const indices = [];

  for (let i = 0; i <= segZ; i++) {
    const t = i / segZ;
    const s = lerp(sStart, sEnd, t);
    const rx = riverCenterX(s, missionLen, seed);
    const base = i * 2;
    positions[base * 3] = rx - halfW;
    positions[base * 3 + 1] = CANYON.waterLevel + 0.15;
    positions[base * 3 + 2] = -s;
    uvs[base * 2] = 0;
    uvs[base * 2 + 1] = t * 18;

    positions[(base + 1) * 3] = rx + halfW;
    positions[(base + 1) * 3 + 1] = CANYON.waterLevel + 0.15;
    positions[(base + 1) * 3 + 2] = -s;
    uvs[(base + 1) * 2] = 1;
    uvs[(base + 1) * 2 + 1] = t * 18;

    if (i < segZ) {
      const a = base;
      const b = base + 1;
      const c = base + 2;
      const d = base + 3;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: riverTex,
    roughness: 0.22,
    metalness: 0.35,
  });
  return new THREE.Mesh(geo, mat);
}

function buildRunwayMesh(THREE, centerS, runwayTex, isDestination) {
  const group = new THREE.Group();
  const len = isDestination ? CANYON.runwayLength : 240;

  // Raised rock plinth edge so strip sits crisply on the mesa
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(CANYON.runwayWidth + 8, 2.6, len + 12),
    new THREE.MeshStandardMaterial({ color: 0x7a4832, roughness: 0.95 })
  );
  plinth.position.set(0, CANYON.runwayElevation - 1.15, -centerS);
  group.add(plinth);

  const deck = new THREE.Mesh(
    new THREE.PlaneGeometry(CANYON.runwayWidth, len),
    new THREE.MeshStandardMaterial({ map: runwayTex, roughness: 0.82, metalness: 0.05 })
  );
  deck.rotation.x = -Math.PI / 2;
  deck.position.set(0, CANYON.runwayElevation + 0.22, -centerS);
  group.add(deck);

  // Illuminated amber/white runway edge lanterns
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a8,
    emissive: 0xffb84d,
    emissiveIntensity: 1.5,
  });
  const lanternGeo = new THREE.SphereGeometry(0.65, 8, 6);
  const startS = centerS - len * 0.48;
  const endS = centerS + len * 0.48;
  for (let s = startS; s <= endS; s += 38) {
    for (const side of [-1, 1]) {
      const bulb = new THREE.Mesh(lanternGeo, lanternMat);
      bulb.position.set(side * (CANYON.runwayHalfWidth + 1.8), CANYON.runwayElevation + 0.9, -s);
      group.add(bulb);
    }
  }

  return group;
}

function buildOutpostComplex(THREE, missionLen, pal) {
  const group = new THREE.Group();
  const y0 = CANYON.runwayElevation;
  const stripStartS = missionLen;

  // Timber & corrugated-tin Mail Hangar beside the runway (right side +x)
  const hangar = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x8d3b2d, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x4b474d, roughness: 0.55, metalness: 0.35 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xebd9b7, roughness: 0.7 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(24, 10, 30), wallMat);
  body.position.y = 5;
  hangar.add(body);

  // Curved Quonset-style hangar roof
  const roof = new THREE.Mesh(
    new THREE.CylinderGeometry(12.6, 12.6, 31, 14, 1, false, 0, Math.PI),
    roofMat
  );
  roof.rotation.z = Math.PI / 2;
  roof.rotation.y = Math.PI / 2;
  roof.position.y = 9.5;
  hangar.add(roof);

  // Warm illuminated hangar bay door glow
  const bay = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 7.2),
    new THREE.MeshBasicMaterial({ color: 0xffcb78 })
  );
  bay.rotation.y = -Math.PI / 2;
  bay.position.set(-12.1, 3.8, 0);
  hangar.add(bay);

  // Hangar roof sign board
  const sign = new THREE.Mesh(new THREE.BoxGeometry(1.2, 3.2, 18), trimMat);
  sign.position.set(-12.2, 11.4, 0);
  hangar.add(sign);

  hangar.position.set(36, y0, -(stripStartS + 160));
  group.add(hangar);

  // Control & Radio Beacon Tower
  const tower = new THREE.Group();
  const legMat = new THREE.MeshStandardMaterial({ color: 0xd8d0c0, roughness: 0.7 });
  const redBand = new THREE.MeshStandardMaterial({ color: 0xc9352b, roughness: 0.65 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.8, 20, 8), legMat);
  shaft.position.y = 10;
  tower.add(shaft);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 3.1, 5.5, 8), redBand);
  stripe.position.y = 13;
  tower.add(stripe);
  const cab = new THREE.Mesh(
    new THREE.CylinderGeometry(4.4, 3.4, 4.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x263547, emissive: 0x3b6078, emissiveIntensity: 0.65, roughness: 0.25 })
  );
  cab.position.y = 21.5;
  tower.add(cab);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(4.8, 2.6, 8), roofMat);
  cap.position.y = 24.8;
  tower.add(cap);
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xff4c3b,
    emissive: 0xff3b2b,
    emissiveIntensity: 1.5,
  });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8), beaconMat);
  beacon.position.y = 26.8;
  tower.add(beacon);
  tower.position.set(32, y0, -(stripStartS + 95));
  group.add(tower);

  // Animated Orange/White Windsock near threshold
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.35, 11, 6), legMat);
  pole.position.set(23, y0 + 5.5, -(stripStartS + 34));
  group.add(pole);

  const windsockPivot = new THREE.Group();
  windsockPivot.position.set(23, y0 + 10.6, -(stripStartS + 34));
  const windsockCone = new THREE.Mesh(
    new THREE.ConeGeometry(1.15, 6.4, 10, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xff6229, side: THREE.DoubleSide, roughness: 0.6 })
  );
  windsockCone.position.set(3.2, 0, 0);
  windsockCone.rotation.z = -Math.PI / 2;
  windsockPivot.add(windsockCone);
  group.add(windsockPivot);

  // Real 4-Lamp PAPI Glideslope Box on the LEFT of Runway 09 threshold!
  const papiMats = [];
  const papiBase = new THREE.Mesh(
    new THREE.BoxGeometry(11.5, 1.3, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x1c1c22, roughness: 0.8 })
  );
  papiBase.position.set(-24.5, y0 + 0.85, -(stripStartS + CANYON.papiDistFromThreshold));
  group.add(papiBase);
  for (let i = 0; i < 4; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: i < 2 ? 0xfff4d6 : 0xff3b2f,
      emissive: i < 2 ? 0xfff4d6 : 0xff3b2f,
      emissiveIntensity: 2.0,
    });
    papiMats.push(mat);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), mat);
    lamp.position.set(-28.4 + i * 2.6, y0 + 1.5, -(stripStartS + CANYON.papiDistFromThreshold));
    group.add(lamp);
  }

  // Approach Lead-in Rabbit Strobes leading straight to threshold 09
  const strobeMats = [];
  for (let i = 0; i < 6; i++) {
    const sm = new THREE.MeshStandardMaterial({
      color: 0xffefb8,
      emissive: 0xffc660,
      emissiveIntensity: 0.6,
    });
    strobeMats.push(sm);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.9, 1.2), sm);
    bar.position.set(0, y0 - 0.5 - i * 0.4, -(stripStartS - 28 - i * 28));
    group.add(bar);
  }

  // Parked fuel barrels near hangar
  const barrelMat = new THREE.MeshStandardMaterial({ color: 0xe2a036, roughness: 0.45, metalness: 0.35 });
  for (let i = 0; i < 4; i++) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 2.8, 10), barrelMat);
    barrel.position.set(25 + (i % 2) * 2.6, y0 + 1.4, -(stripStartS + 132 + Math.floor(i / 2) * 2.6));
    group.add(barrel);
  }

  return { group, windsockPivot, windsockCone, beaconMat, papiMats, strobeMats };
}

function buildDistantButtes(THREE, missionLen, seed, pal, sandstoneTex) {
  const group = new THREE.Group();
  const rng = createRng(seed * 733 + 19);
  const mat = new THREE.MeshStandardMaterial({
    map: sandstoneTex,
    color: new THREE.Color(pal.sandstoneB).lerp(new THREE.Color(pal.sandstoneC), 0.35),
    roughness: 0.92,
  });

  // Dramatic flat-topped Monument Valley mesas flanking the canyon rim & horizon
  for (let i = 0; i < 22; i++) {
    const s = lerp(180, missionLen + 620, i / 21);
    const side = i % 2 === 0 ? -1 : 1;
    const cx = canyonCenterX(s, missionLen, seed);
    const dist = 210 + rng() * 190;
    const baseR = 44 + rng() * 48;
    const height = 110 + rng() * 125;

    const butte = new THREE.Mesh(
      new THREE.CylinderGeometry(baseR * 0.58, baseR, height, 7),
      mat
    );
    butte.position.set(cx + side * dist, height * 0.48 + 38, -s);
    butte.rotation.y = rng() * Math.PI;
    group.add(butte);
  }
  return group;
}

function buildCanyonFoliage(THREE, missionLen, seed, rng) {
  const group = new THREE.Group();
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x2c4e38, roughness: 0.9 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a25, roughness: 0.95 });
  const cactusMat = new THREE.MeshStandardMaterial({ color: 0x3e6b44, roughness: 0.85 });

  const coneGeo = new THREE.ConeGeometry(2.6, 8.5, 6);
  const trunkGeo = new THREE.CylinderGeometry(0.45, 0.65, 3.2, 5);
  const cactusGeo = new THREE.CylinderGeometry(0.65, 0.75, 6.2, 6);

  for (let s = 120; s < missionLen + 380; s += 54) {
    const cx = canyonCenterX(s, missionLen, seed);
    for (const side of [-1, 1]) {
      const ox = cx + side * (29 + rng() * 24);
      const gy = terrainElevation(ox, s, missionLen, seed);
      if (gy < 2.2 || gy > 42) continue;
      if (Math.abs(ox) < 26 && (s < 260 || s > missionLen - 90)) continue;

      if (rng() > 0.45) {
        const tree = new THREE.Group();
        const t = new THREE.Mesh(trunkGeo, trunkMat);
        t.position.y = 1.6;
        tree.add(t);
        const c1 = new THREE.Mesh(coneGeo, pineMat);
        c1.position.y = 6.2;
        tree.add(c1);
        const sc = 0.8 + rng() * 0.65;
        tree.scale.setScalar(sc);
        tree.position.set(ox, gy - 0.3, -s);
        group.add(tree);
      } else {
        const cactus = new THREE.Group();
        const stem = new THREE.Mesh(cactusGeo, cactusMat);
        stem.position.y = 3.1;
        cactus.add(stem);
        const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 2.5, 5), cactusMat);
        armL.position.set(-1.1, 3.6, 0);
        armL.rotation.z = 0.25;
        cactus.add(armL);
        const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 2.2, 5), cactusMat);
        armR.position.set(1.05, 4.1, 0);
        armR.rotation.z = -0.25;
        cactus.add(armR);
        cactus.position.set(ox, gy - 0.2, -s);
        cactus.rotation.y = rng() * Math.PI;
        group.add(cactus);
      }
    }
  }
  return group;
}

function buildCloudDeck(THREE, missionLen, pal, rng) {
  const group = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: pal.cloudColor,
    roughness: 0.95,
    metalness: 0.0,
    transparent: true,
    opacity: 0.84,
  });
  const puffGeo = new THREE.SphereGeometry(1, 10, 8);

  // Soft wide layered stratocumulus clouds (flattened ellipsoids, never ugly grey rocks!)
  for (let i = 0; i < 36; i++) {
    const cluster = new THREE.Group();
    const puffs = 4 + Math.floor(rng() * 3);
    for (let p = 0; p < puffs; p++) {
      const m = new THREE.Mesh(puffGeo, cloudMat);
      const rx = 20 + rng() * 24;
      const ry = 5.5 + rng() * 5.0;
      const rz = 16 + rng() * 18;
      m.scale.set(rx, ry, rz);
      m.position.set((p - puffs * 0.5) * 18 + rng() * 8, rng() * 5, (rng() - 0.5) * 14);
      cluster.add(m);
    }
    cluster.position.set(
      (rng() - 0.5) * 950,
      205 + rng() * 110,
      -(rng() * (missionLen + 700))
    );
    group.add(cluster);
  }

  // Soaring canyon hawks circling lazily over the gorge
  const hawks = [];
  const hawkMat = new THREE.MeshBasicMaterial({ color: 0x261816, side: THREE.DoubleSide });
  const wingGeo = new THREE.PlaneGeometry(5.5, 1.4);
  for (let i = 0; i < 10; i++) {
    const s = 320 + i * (missionLen / 11);
    const h = new THREE.Mesh(wingGeo, hawkMat);
    h.rotation.x = -Math.PI / 2;
    const cx = canyonCenterX(s, missionLen, 7);
    h.position.set(cx, 72 + rng() * 38, -s);
    group.add(h);
    hawks.push({ mesh: h, cx, cz: -s, radius: 22 + rng() * 18, speed: 0.45 + rng() * 0.3, phase: rng() * 6.28 });
  }

  return { group, hawks };
}

function buildEntityVisuals(THREE, entities, pal, sandstoneTex, rng) {
  const group = new THREE.Group();
  const items = [];

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffcb57,
    emissive: 0xd98a1c,
    emissiveIntensity: 0.72,
    roughness: 0.25,
    metalness: 0.78,
  });
  const innerRingMat = new THREE.MeshStandardMaterial({
    color: 0xfff0b8,
    emissive: 0xffb83b,
    emissiveIntensity: 1.15,
    roughness: 0.2,
    metalness: 0.4,
  });
  const rockMat = new THREE.MeshStandardMaterial({
    map: sandstoneTex,
    color: pal.sandstoneA,
    roughness: 0.92,
  });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x613924, roughness: 0.9 });
  const parcelMat = new THREE.MeshStandardMaterial({ color: 0xc92c2e, emissive: 0x5c1012, emissiveIntensity: 0.35, roughness: 0.65 });
  const chuteMat = new THREE.MeshStandardMaterial({ color: 0xf7ecd4, side: THREE.DoubleSide, roughness: 0.8 });
  const fuelMat = new THREE.MeshStandardMaterial({ color: 0xffbe2e, emissive: 0x8f5900, emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.45 });

  for (const e of entities) {
    if (e.kind === ENTITY_KINDS.RING) {
      const ringGroup = new THREE.Group();
      const outer = new THREE.Mesh(new THREE.TorusGeometry(e.radius, 0.95, 12, 36), goldMat);
      ringGroup.add(outer);

      const innerRing = new THREE.Mesh(
        new THREE.TorusGeometry(e.radius - 2.4, 0.36, 8, 28),
        innerRingMat
      );
      ringGroup.add(innerRing);

      // 4 cardinal glowing sighting chevrons around the brass ring
      const tickGeo = new THREE.BoxGeometry(1.4, 3.8, 1.4);
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        const tick = new THREE.Mesh(tickGeo, innerRingMat);
        tick.position.set(Math.cos(a) * (e.radius + 1.4), Math.sin(a) * (e.radius + 1.4), 0);
        tick.rotation.z = a + Math.PI / 2;
        ringGroup.add(tick);
      }

      ringGroup.position.set(e.x, e.y, -e.s);
      group.add(ringGroup);
      items.push({ entity: e, mesh: ringGroup, innerRing });
    } else if (e.kind === ENTITY_KINDS.ARCH) {
      // Sculpted Natural Red-Rock Sandstone Arch spanning the canyon
      const archGroup = new THREE.Group();
      const halfSpan = e.span * 0.5;
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(8.5, 15.5, e.height, 7),
          rockMat
        );
        leg.position.set(side * halfSpan, e.height * 0.48, 0);
        leg.rotation.z = side * 0.14;
        archGroup.add(leg);
      }
      const bridgeSpan = new THREE.Mesh(
        new THREE.TorusGeometry(halfSpan * 0.95, 7.6, 8, 18, Math.PI),
        rockMat
      );
      bridgeSpan.position.set(0, e.height * 0.62, 0);
      bridgeSpan.scale.set(1.0, 0.58, 1.1);
      archGroup.add(bridgeSpan);
      archGroup.position.set(e.x, 0, -e.s);
      group.add(archGroup);
    } else if (e.kind === ENTITY_KINDS.BRIDGE) {
      // Handcrafted Timber Railway Trestle Bridge across the gorge
      const br = new THREE.Group();
      const deck = new THREE.Mesh(new THREE.BoxGeometry(e.span, 2.2, 6.2), timberMat);
      deck.position.y = e.y;
      br.add(deck);
      for (let px = -e.span * 0.42; px <= e.span * 0.42; px += 22) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(2.4, e.y + 4, 4.4), timberMat);
        pier.position.set(px, e.y * 0.5 - 1, 0);
        br.add(pier);
      }
      br.position.set(e.x, 0, -e.s);
      group.add(br);
    } else if (e.kind === ENTITY_KINDS.PILLAR) {
      // Sculpted desert sandstone hoodoo spire
      const pil = new THREE.Group();
      const main = new THREE.Mesh(
        new THREE.CylinderGeometry(e.radius * 0.65, e.radius * 1.15, e.height, 7),
        rockMat
      );
      main.position.y = e.height * 0.5;
      pil.add(main);
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(e.radius * 0.95, e.radius * 0.62, 6.5, 7),
        rockMat
      );
      cap.position.y = e.height + 2.2;
      pil.add(cap);
      pil.position.set(e.x, 0, -e.s);
      pil.rotation.y = rng() * Math.PI;
      group.add(pil);
    } else if (e.kind === ENTITY_KINDS.PARCEL) {
      // Crimson Canvas Air-Mail Pouch hanging under a cream parachute canopy
      const pGroup = new THREE.Group();
      const bag = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.8, 3.2), parcelMat);
      pGroup.add(bag);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.7, 3.4), goldMat);
      pGroup.add(strap);
      const canopy = new THREE.Mesh(
        new THREE.SphereGeometry(5.2, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48),
        chuteMat
      );
      canopy.position.y = 5.6;
      pGroup.add(canopy);
      pGroup.position.set(e.x, e.y, -e.s);
      group.add(pGroup);
      items.push({ entity: e, mesh: pGroup });
    } else if (e.kind === ENTITY_KINDS.FUEL) {
      // Bright Gold-Amber Reserve Fuel Canister with spinning beacon ring
      const fGroup = new THREE.Group();
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 6.2, 12), fuelMat);
      fGroup.add(drum);
      const stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(2.72, 2.72, 1.4, 12),
        new THREE.MeshBasicMaterial({ color: 0xfff2cc })
      );
      fGroup.add(stripe);
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(4.8, 0.32, 8, 20),
        new THREE.MeshBasicMaterial({ color: 0x86f29c })
      );
      halo.rotation.x = Math.PI / 2;
      fGroup.add(halo);
      fGroup.position.set(e.x, e.y, -e.s);
      group.add(fGroup);
      items.push({ entity: e, mesh: fGroup });
    } else if (e.kind === ENTITY_KINDS.DUST) {
      // Swirling Red-Sand Dust Devil Funnel
      const dGroup = new THREE.Group();
      const dustMat = new THREE.MeshStandardMaterial({
        color: 0xd98c5b,
        transparent: true,
        opacity: 0.44,
        roughness: 1.0,
        side: THREE.DoubleSide,
      });
      const funnel = new THREE.Mesh(new THREE.ConeGeometry(e.radius * 0.85, e.height, 12, 1, true), dustMat);
      funnel.rotation.x = Math.PI;
      funnel.position.y = e.height * 0.5;
      dGroup.add(funnel);
      dGroup.position.set(e.x, 0, -e.s);
      group.add(dGroup);
      items.push({ entity: e, mesh: dGroup });
    } else if (e.kind === ENTITY_KINDS.THERMAL) {
      // Rising Shimmering Thermal Updraft Rings
      const tGroup = new THREE.Group();
      const tMat = new THREE.MeshBasicMaterial({
        color: 0x9ef0ff,
        transparent: true,
        opacity: 0.42,
      });
      const rings = [];
      for (let k = 0; k < 4; k++) {
        const tr = new THREE.Mesh(new THREE.TorusGeometry(e.radius * 0.72, 0.35, 6, 24), tMat);
        tr.rotation.x = Math.PI / 2;
        tr.position.y = k * 19;
        tGroup.add(tr);
        rings.push(tr);
      }
      tGroup.position.set(e.x, 4, -e.s);
      group.add(tGroup);
      items.push({ entity: e, mesh: tGroup, rings });
    } else if (e.kind === ENTITY_KINDS.CAMP) {
      // Canyon Outpost Camp with Signal Smoke Flare Beacon
      const cGroup = new THREE.Group();
      const tent = new THREE.Mesh(
        new THREE.ConeGeometry(6.5, 5.2, 4),
        new THREE.MeshStandardMaterial({ color: 0xe6d4b3, roughness: 0.85 })
      );
      tent.position.y = 2.6;
      cGroup.add(tent);
      const flareMat = new THREE.MeshStandardMaterial({
        color: 0xff7c3a,
        emissive: 0xff6229,
        emissiveIntensity: 1.8,
      });
      const beacon = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.4, 32, 8), flareMat);
      beacon.position.y = 16;
      beacon.material.transparent = true;
      beacon.material.opacity = 0.52;
      cGroup.add(beacon);
      cGroup.position.set(e.x, e.y, -e.s);
      group.add(cGroup);
      items.push({ entity: e, mesh: cGroup, flareMat });
    }
  }

  return { group, items };
}

function buildRainSystem(THREE, intensity, rng) {
  const count = Math.round(320 * intensity);
  const pos = new Float32Array(count * 2 * 3);
  for (let i = 0; i < count; i++) {
    const rx = (rng() - 0.5) * 140;
    const ry = (rng() - 0.5) * 86;
    const rz = -rng() * 110 + 15;
    const base = i * 6;
    pos[base] = rx;
    pos[base + 1] = ry;
    pos[base + 2] = rz;
    pos[base + 3] = rx - 0.55;
    pos[base + 4] = ry - 4.2;
    pos[base + 5] = rz + 1.8;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({
    color: 0xe6d4f5,
    transparent: true,
    opacity: 0.42,
  });
  return { lines: new THREE.LineSegments(geo, mat) };
}
