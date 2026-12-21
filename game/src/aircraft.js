// Ember Canyon Mail Run — 3D Vintage Canyon Mail Biplane ("Ember Express Mk.II") +
// Dedicated Illuminated 3D Cockpit Interior Rig + Wingtip Trails & Touchdown Tire Smoke.

import { clamp, lerp } from './random.js';
import { createWingFabricTexture, createCockpitPanelSurface } from './textures.js';
import { FLAP_SETTINGS } from './config.js';

export function buildAircraftRig(THREE, scene) {
  const root = new THREE.Group();
  const exterior = new THREE.Group();
  const cockpit = new THREE.Group();

  const wingTex = createWingFabricTexture(THREE);
  const crimsonMat = new THREE.MeshStandardMaterial({ color: 0xb6252c, roughness: 0.38, metalness: 0.22 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf2e3c6, roughness: 0.55, metalness: 0.08 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd49b46, roughness: 0.28, metalness: 0.78 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x262933, roughness: 0.42, metalness: 0.65 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x4d2a18, roughness: 0.8 });
  const wingMat = new THREE.MeshStandardMaterial({ map: wingTex, roughness: 0.52, metalness: 0.06 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b3c1f, roughness: 0.45, metalness: 0.12 });
  const wireMat = new THREE.LineBasicMaterial({ color: 0x3b3532, transparent: true, opacity: 0.7 });

  // ==================== EXTERIOR 3D BIPLANE ====================
  // Tapered fuselage body (nose toward -Z, tail toward +Z)
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.82, 1.3, 14), brassMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = -2.25;
  exterior.add(nose);

  const midFuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.74, 2.9, 14), crimsonMat);
  midFuselage.rotation.x = Math.PI / 2;
  midFuselage.position.z = -0.2;
  exterior.add(midFuselage);

  const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.24, 3.2, 12), crimsonMat);
  tailCone.rotation.x = Math.PI / 2;
  tailCone.position.z = 2.85;
  exterior.add(tailCone);

  // Cream & gold mail-courier fuselage side trim stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.22, 4.6), creamMat);
  stripe.position.set(0, 0.02, 0.6);
  exterior.add(stripe);

  // 7-Cylinder Radial Engine peeking from brass cowling
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.56, 7), darkMetal);
    cyl.position.set(Math.cos(a) * 0.62, Math.sin(a) * 0.62, -2.68);
    cyl.rotation.z = a + Math.PI / 2;
    exterior.add(cyl);
  }

  // Spinning 2-Blade Carved Wood Propeller + Translucent Motion-Blur Disc
  const propHub = new THREE.Group();
  propHub.position.set(0, 0, -3.02);
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.62, 12), brassMat);
  spinner.rotation.x = -Math.PI / 2;
  spinner.position.z = -0.22;
  propHub.add(spinner);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.22, 0.06), woodMat);
  propHub.add(blade);

  const blurDisc = new THREE.Mesh(
    new THREE.CircleGeometry(1.36, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffe8c2,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  propHub.add(blurDisc);
  exterior.add(propHub);

  // Upper & Lower Cambered Biplane Wings
  const upperWing = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.18, 1.85), wingMat);
  upperWing.position.set(0, 1.38, -0.78);
  exterior.add(upperWing);

  const lowerWing = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.16, 1.65), wingMat);
  lowerWing.position.set(0, -0.42, -0.45);
  exterior.add(lowerWing);

  // Live Animated Ailerons & Trailing Flaps
  const leftAileron = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.10, 0.42), crimsonMat);
  leftAileron.position.set(-4.35, 1.36, 0.22);
  exterior.add(leftAileron);

  const rightAileron = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.10, 0.42), crimsonMat);
  rightAileron.position.set(4.35, 1.36, 0.22);
  exterior.add(rightAileron);

  const leftFlap = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.10, 0.44), creamMat);
  leftFlap.position.set(-2.3, -0.44, 0.44);
  exterior.add(leftFlap);

  const rightFlap = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.10, 0.44), creamMat);
  rightFlap.position.set(2.3, -0.44, 0.44);
  exterior.add(rightFlap);

  // Interplane N-Struts & Cabane Struts
  const strutGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.86, 6);
  for (const sx of [-3.6, -1.1, 1.1, 3.6]) {
    for (const sz of [-1.18, -0.18]) {
      const st = new THREE.Mesh(strutGeo, woodMat);
      st.position.set(sx, 0.48, sz);
      st.rotation.x = 0.16;
      exterior.add(st);
    }
  }
  // Cross-bracing steel rigging wires
  const wirePts = [
    new THREE.Vector3(-3.6, 1.34, -0.8), new THREE.Vector3(-1.1, -0.4, -0.45),
    new THREE.Vector3(-1.1, 1.34, -0.8), new THREE.Vector3(-3.6, -0.4, -0.45),
    new THREE.Vector3(3.6, 1.34, -0.8), new THREE.Vector3(1.1, -0.4, -0.45),
    new THREE.Vector3(1.1, 1.34, -0.8), new THREE.Vector3(3.6, -0.4, -0.45),
  ];
  const wireGeo = new THREE.BufferGeometry().setFromPoints(wirePts);
  exterior.add(new THREE.LineSegments(wireGeo, wireMat));

  // Tailplane, Live Animated Elevator & Vertical Fin + Rudder
  const hStab = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 0.92), wingMat);
  hStab.position.set(0, 0.24, 3.85);
  exterior.add(hStab);

  const elevator = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.10, 0.45), crimsonMat);
  elevator.position.set(0, 0.24, 4.46);
  exterior.add(elevator);

  const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.55, 1.15), crimsonMat);
  vFin.position.set(0, 0.92, 3.82);
  exterior.add(vFin);

  const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.55, 0.65), creamMat);
  rudder.position.set(0, 0.92, 4.55);
  exterior.add(rudder);

  // Open Leather Cockpit Coaming, Windscreen, Aviator Pilot & Fluttering Silk Scarf
  const coaming = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.12, 8, 16), leatherMat);
  coaming.rotation.x = Math.PI / 2;
  coaming.position.set(0, 0.72, 0.72);
  exterior.add(coaming);

  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.42, 0.05),
    new THREE.MeshStandardMaterial({ color: 0xbfe7ff, transparent: true, opacity: 0.45, roughness: 0.1 })
  );
  windshield.position.set(0, 0.92, 0.24);
  windshield.rotation.x = -0.48;
  exterior.add(windshield);

  const pilotHead = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), leatherMat);
  pilotHead.position.set(0, 0.98, 0.74);
  exterior.add(pilotHead);

  const scarf = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.08, 1.25),
    new THREE.MeshStandardMaterial({ color: 0xffd15c, emissive: 0x704900, emissiveIntensity: 0.25, roughness: 0.7 })
  );
  scarf.position.set(0.14, 0.90, 1.44);
  exterior.add(scarf);

  // Fixed V-Strut Landing Gear + Spoked Tires + Tail Skid
  for (const side of [-1, 1]) {
    const legA = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.35, 6), darkMetal);
    legA.position.set(side * 0.85, -1.02, -0.95);
    legA.rotation.z = side * 0.28;
    exterior.add(legA);

    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 14), darkMetal);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(side * 1.12, -1.46, -0.95);
    exterior.add(wheel);

    const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.27, 10), brassMat);
    hubCap.rotation.z = Math.PI / 2;
    hubCap.position.set(side * 1.12, -1.46, -0.95);
    exterior.add(hubCap);
  }
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.25, 6), darkMetal);
  axle.rotation.z = Math.PI / 2;
  axle.position.set(0, -1.46, -0.95);
  exterior.add(axle);

  // Navigation Wingtip Lights (Port Red, Starboard Green, Tail White)
  const navPort = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xff3b30 })
  );
  navPort.position.set(-5.72, 1.40, -0.78);
  exterior.add(navPort);

  const navStbd = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0x4cd964 })
  );
  navStbd.position.set(5.72, 1.40, -0.78);
  exterior.add(navStbd);

  // Subtle Overboost Exhaust Glow Plumes behind engine cowling
  const exhaustMat = new THREE.MeshBasicMaterial({
    color: 0xff9a3c,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const exhaustLeft = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.6, 8), exhaustMat);
  exhaustLeft.rotation.x = Math.PI / 2;
  exhaustLeft.position.set(-0.76, -0.18, -1.1);
  exterior.add(exhaustLeft);

  const exhaustRight = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.6, 8), exhaustMat);
  exhaustRight.rotation.x = Math.PI / 2;
  exhaustRight.position.set(0.76, -0.18, -1.1);
  exterior.add(exhaustRight);

  root.add(exterior);

  // ==================== ILLUMINATED 3D COCKPIT INTERIOR RIG ====================
  // Anchored directly to the pilot's eye position (0, 0.96, 0.48) so the entire
  // 6-gauge backlit walnut-and-brass instrument panel sits crisply in the lower third
  // with ZERO clipping while keeping the upper 58% windscreen wide open!
  cockpit.position.set(0, 0.96, 0.48);
  const panelSurface = createCockpitPanelSurface(THREE);

  const dashHousing = new THREE.Mesh(
    new THREE.BoxGeometry(2.38, 0.86, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x261813, roughness: 0.72 })
  );
  dashHousing.position.set(0, -0.57, -1.78);
  dashHousing.rotation.x = -0.10;
  cockpit.add(dashHousing);

  // Curved leather top glareshield lip
  const glareShield = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.068, 2.42, 10),
    leatherMat
  );
  glareShield.rotation.z = Math.PI / 2;
  glareShield.position.set(0, -0.16, -1.66);
  cockpit.add(glareShield);

  // The Live Backlit 6-Gauge Illuminated Instrument Panel (100% visible inside frustum!)
  const panelPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.04, 0.76),
    new THREE.MeshBasicMaterial({ map: panelSurface.texture })
  );
  panelPlane.position.set(0, -0.54, -1.64);
  panelPlane.rotation.x = -0.10;
  cockpit.add(panelPlane);

  // Brushed Brass Windscreen Frame Posts (framing left & right without blocking view)
  const postMat = new THREE.MeshStandardMaterial({ color: 0xc29248, roughness: 0.30, metalness: 0.78 });
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 1.32, 8), postMat);
    post.position.set(side * 1.18, 0.46, -1.55);
    post.rotation.z = side * 0.16;
    cockpit.add(post);
  }
  const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 2.18, 8), postMat);
  topBar.rotation.z = Math.PI / 2;
  topBar.position.set(0, 0.96, -1.55);
  cockpit.add(topBar);

  // Overhead Upper Biplane Wing Underside peeking neatly at the very top edge
  const cockpitUpperWing = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.12, 1.15),
    new THREE.MeshStandardMaterial({ color: 0xe6d4b2, roughness: 0.65 })
  );
  cockpitUpperWing.position.set(0, 1.12, -1.85);
  cockpit.add(cockpitUpperWing);

  // Sleek Crimson Nose Cowling & Translucent Prop Blur peeking just over the glareshield
  const cockpitNose = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.50, 2.1, 14),
    crimsonMat
  );
  cockpitNose.rotation.x = Math.PI / 2;
  cockpitNose.position.set(0, -0.34, -2.75);
  cockpit.add(cockpitNose);

  const cockpitBrassRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.33, 0.04, 8, 18),
    brassMat
  );
  cockpitBrassRing.position.set(0, -0.34, -3.78);
  cockpit.add(cockpitBrassRing);

  const cockpitProp = new THREE.Mesh(
    new THREE.CircleGeometry(0.82, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffe4b5,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  cockpitProp.position.set(0, -0.24, -3.88);
  cockpit.add(cockpitProp);

  cockpit.visible = false;
  root.add(cockpit);
  scene.add(root);

  // ==================== WINGTIP TRAILS & TIRE SMOKE PARTICLES ====================
  const trailMax = 64;
  const trailPtsL = Array.from({ length: trailMax }, () => new THREE.Vector3());
  const trailPtsR = Array.from({ length: trailMax }, () => new THREE.Vector3());
  let trailInit = false;

  const trailMat = new THREE.LineBasicMaterial({
    color: 0xfff0d4,
    transparent: true,
    opacity: 0.42,
  });
  const trailLineL = new THREE.Line(new THREE.BufferGeometry().setFromPoints(trailPtsL), trailMat);
  const trailLineR = new THREE.Line(new THREE.BufferGeometry().setFromPoints(trailPtsR), trailMat);
  scene.add(trailLineL);
  scene.add(trailLineR);

  // Touchdown / Rollout Tire Smoke Puffs
  const smokePool = [];
  const smokeGeo = new THREE.SphereGeometry(0.62, 8, 6);
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0xf2e4cc,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(smokeGeo, smokeMat.clone());
    m.visible = false;
    scene.add(m);
    smokePool.push({ mesh: m, life: 0, vx: 0, vy: 0, vz: 0 });
  }
  let smokeIdx = 0;

  function emitTireSmoke(wx, wy, wz) {
    for (const side of [-1.1, 1.1]) {
      const p = smokePool[smokeIdx++ % smokePool.length];
      p.mesh.position.set(wx + side, wy - 1.35, wz - 0.6);
      p.mesh.scale.setScalar(0.55);
      p.mesh.visible = true;
      p.life = 1.0;
      p.vx = side * 1.4;
      p.vy = 1.1;
      p.vz = 5.0;
    }
  }

  function resetTrails(wx, wy, wz, roll = 0, pitch = 0, yaw = 0) {
    const rot = new THREE.Euler(pitch, -yaw * 0.55, -roll, 'YXZ');
    const basePos = new THREE.Vector3(wx, wy, wz);
    const tipL = new THREE.Vector3(-5.65, 1.38, -0.45).applyEuler(rot).add(basePos);
    const tipR = new THREE.Vector3(5.65, 1.38, -0.45).applyEuler(rot).add(basePos);
    for (let i = 0; i < trailMax; i++) {
      const lag = i * 0.95;
      const curveX = -Math.sin(roll) * lag * 0.16;
      const curveY = -Math.sin(pitch) * lag * 0.18;
      trailPtsL[i].set(tipL.x + curveX, tipL.y + curveY, tipL.z + lag);
      trailPtsR[i].set(tipR.x + curveX, tipR.y + curveY, tipR.z + lag);
    }
    trailLineL.geometry.setFromPoints(trailPtsL);
    trailLineR.geometry.setFromPoints(trailPtsR);
    trailInit = true;
  }

  function update(state, dt, camera) {
    const wx = state.x;
    const wy = state.y;
    const wz = -state.s;

    root.position.set(wx, wy, wz);
    root.rotation.order = 'YXZ';
    root.rotation.y = -state.yaw * 0.55;
    root.rotation.x = state.pitch;
    root.rotation.z = -state.roll;

    // Spin propeller proportional to throttle & airspeed
    const rpmSpin = (14 + state.throttle * 26 + (state.boosting ? 16 : 0)) * dt;
    propHub.rotation.z += rpmSpin;
    cockpitProp.rotation.z += rpmSpin;

    // Animate control surfaces & pilot scarf
    const flapDeg = (FLAP_SETTINGS[state.flapIndex]?.deg || 0) * (Math.PI / 180);
    leftFlap.rotation.x = -flapDeg;
    rightFlap.rotation.x = -flapDeg;
    leftAileron.rotation.x = clamp(state.roll * 0.45, -0.35, 0.35);
    rightAileron.rotation.x = clamp(-state.roll * 0.45, -0.35, 0.35);
    elevator.rotation.x = clamp(-state.pitch * 0.55, -0.38, 0.38);
    rudder.rotation.y = clamp(state.yaw * 0.65, -0.4, 0.4);

    scarf.rotation.y = Math.sin(state.time * 18) * 0.24;
    scarf.rotation.x = Math.cos(state.time * 14) * 0.12;
    exhaustMat.opacity = state.boosting ? 0.65 + Math.sin(state.time * 40) * 0.15 : 0.0;

    // Switch exterior vs illuminated cockpit rig cleanly
    const isCockpit = state.cameraMode === 'cockpit';
    exterior.visible = !isCockpit;
    cockpit.visible = isCockpit;
    trailLineL.visible = !isCockpit && !state.onGround;
    trailLineR.visible = !isCockpit && !state.onGround;

    if (isCockpit) {
      panelSurface.render(state);
    }

    // Update smooth wingtip condensation ribbons
    if (!trailInit) resetTrails(wx, wy, wz, state.roll, state.pitch, state.yaw);
    const tipL = new THREE.Vector3(-5.65, 1.38, -0.45).applyEuler(root.rotation).add(root.position);
    const tipR = new THREE.Vector3(5.65, 1.38, -0.45).applyEuler(root.rotation).add(root.position);
    if (tipL.distanceToSquared(trailPtsL[0]) > 0.02) {
      for (let i = trailMax - 1; i > 0; i--) {
        trailPtsL[i].copy(trailPtsL[i - 1]);
        trailPtsR[i].copy(trailPtsR[i - 1]);
      }
      trailPtsL[0].copy(tipL);
      trailPtsR[0].copy(tipR);
      trailLineL.geometry.setFromPoints(trailPtsL);
      trailLineR.geometry.setFromPoints(trailPtsR);
    }
    const trailStrength = clamp((Math.abs(state.roll) * 0.7 + (state.boosting ? 0.55 : 0.18)), 0.14, 0.68);
    trailMat.opacity = state.onGround ? 0 : trailStrength;

    // Emit & update touchdown tire smoke puffs
    if (state.events.some((ev) => ev.type === 'touchdown') || (state.phase === 'rollout' && state.speed > 10 && Math.floor(state.time * 18) % 2 === 0)) {
      emitTireSmoke(wx, wy, wz);
    }
    for (const p of smokePool) {
      if (p.life <= 0) continue;
      p.life -= dt * 1.1;
      if (p.life <= 0) {
        p.mesh.visible = false;
      } else {
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.scale.addScalar(dt * 1.1);
        p.mesh.material.opacity = p.life * 0.28;
      }
    }

    // Silky camera rig (never fights the pilot, subtle speed-FOV & touchdown shake)
    const shakeX = (Math.sin(state.time * 57) * state.shake) * 0.55;
    const shakeY = (Math.cos(state.time * 63) * state.shake) * 0.42;

    if (isCockpit) {
      const eyeLocal = new THREE.Vector3(0, 0.96, 0.48);
      const eyeWorld = eyeLocal.applyEuler(root.rotation).add(root.position);
      camera.fov = lerp(camera.fov, 56, 8 * dt);
      camera.updateProjectionMatrix();
      camera.position.set(eyeWorld.x + shakeX * 0.12, eyeWorld.y + shakeY * 0.12, eyeWorld.z);
      camera.rotation.order = 'YXZ';
      camera.rotation.set(state.pitch, -state.yaw * 0.55, -state.roll);
    } else if (state.cameraMode === 'cinema') {
      camera.fov = lerp(camera.fov, 54, 6 * dt);
      camera.updateProjectionMatrix();
      const targetPos = new THREE.Vector3(wx + 12.5, wy + 5.2, wz + 14.5);
      camera.position.lerp(targetPos, Math.min(1, 7 * dt));
      camera.lookAt(wx, wy + 0.5, wz - 24);
    } else {
      // Responsive Golden-Ratio Chase View (plane cleanly framed in lower-center, rings & canyon wide open!)
      const desiredFov = 58 + clamp((state.speed - 50) * 0.24, -4, 14);
      camera.fov = lerp(camera.fov, desiredFov, 5 * dt);
      camera.updateProjectionMatrix();
      const targetPos = new THREE.Vector3(
        wx - state.roll * 4.2 + shakeX,
        wy + 4.8 - state.pitch * 3.2 + shakeY,
        wz + 15.8 + (state.boosting ? 1.8 : 0)
      );
      if (camera.position.distanceTo(targetPos) > 45) {
        camera.position.copy(targetPos);
      } else {
        camera.position.lerp(targetPos, Math.min(1, 9.5 * dt));
      }
      camera.lookAt(
        wx + state.roll * 5.0,
        wy + 1.3 + state.pitch * 9.0,
        wz - 48
      );
    }
  }

  return { root, cockpit, update, resetTrails, emitTireSmoke };
}
