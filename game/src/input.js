// Unified Keyboard + Smooth Mouse Yoke + Wheel Throttle + Touch input controller.
// Keyboard input cleanly takes precedence whenever pressed so mouse never fights the pilot.

import { clamp } from './random.js';

export function createInputController(canvas, callbacks) {
  const keys = new Set();
  let mouseYokeEnabled = false;
  let pointerActive = false;
  let pointerX = 0; // normalized -1..1
  let pointerY = 0; // normalized -1..1
  let wheelImpulse = 0;

  function onKeyDown(ev) {
    const code = ev.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      ev.preventDefault();
    }
    if (!keys.has(code)) {
      if (code === 'KeyC') callbacks.onCycleCamera?.();
      else if (code === 'KeyF') callbacks.onCycleFlaps?.();
      else if (code === 'KeyM') callbacks.onToggleMute?.();
      else if (code === 'KeyY') {
        mouseYokeEnabled = !mouseYokeEnabled;
        callbacks.onToggleMouseYoke?.(mouseYokeEnabled);
      } else if (code === 'KeyP') callbacks.onTogglePause?.();
      else if (code === 'KeyR') callbacks.onRestart?.();
      else if (code === 'Enter') callbacks.onConfirm?.();
      else if (code === 'Digit1') callbacks.onSelectMission?.(0);
      else if (code === 'Digit2') callbacks.onSelectMission?.(1);
      else if (code === 'Digit3') callbacks.onSelectMission?.(2);
      else if (code === 'Digit4') callbacks.onSelectMission?.(3);
      else if (code === 'KeyV') callbacks.onToggleFreeFlight?.();
    }
    keys.add(code);
  }

  function onKeyUp(ev) {
    keys.delete(ev.code);
  }

  function updatePointer(ev) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointerX = clamp(((ev.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    pointerY = clamp(((ev.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
  }

  function onPointerDown(ev) {
    canvas.focus();
    pointerActive = true;
    updatePointer(ev);
    callbacks.onPointerClick?.(ev.clientX, ev.clientY);
  }

  function onPointerMove(ev) {
    updatePointer(ev);
  }

  function onPointerUp() {
    pointerActive = false;
  }

  function onWheel(ev) {
    ev.preventDefault();
    wheelImpulse += ev.deltaY < 0 ? 0.85 : -0.85;
  }

  function onBlur() {
    keys.clear();
    pointerActive = false;
  }

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  function sample() {
    // Pitch: W / Up = pitch down or arcade climb? Classic flight arcade-sim:
    // Up / W climbs intuitively on web browsers unless inverted; let's keep W/Up = climb (+1)
    // and S/Down = dive (-1) matching the original Ember Canyon Mail Run controls!
    let pitch = 0;
    if (keys.has('ArrowUp') || keys.has('KeyW')) pitch += 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) pitch -= 1;

    let roll = 0;
    if (keys.has('ArrowRight') || keys.has('KeyD')) roll += 1;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) roll -= 1;

    let yaw = 0;
    if (keys.has('KeyE')) yaw += 1;
    if (keys.has('KeyQ')) yaw -= 1;

    let throttleDelta = 0;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Equal')) throttleDelta += 1;
    if (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('Minus')) throttleDelta -= 1;

    if (Math.abs(wheelImpulse) > 0.01) {
      throttleDelta += wheelImpulse;
      wheelImpulse *= 0.4;
    }

    const usingKeyboardSteer = pitch !== 0 || roll !== 0;
    if (!usingKeyboardSteer && (mouseYokeEnabled || pointerActive)) {
      const dead = 0.08;
      const mx = Math.abs(pointerX) < dead ? 0 : (pointerX - Math.sign(pointerX) * dead) / (1 - dead);
      const my = Math.abs(pointerY) < dead ? 0 : (pointerY - Math.sign(pointerY) * dead) / (1 - dead);
      roll = clamp(mx * 1.15, -1, 1);
      pitch = clamp(-my * 1.05, -1, 1);
    }

    return {
      pitch: clamp(pitch, -1, 1),
      roll: clamp(roll, -1, 1),
      yaw: clamp(yaw, -1, 1),
      throttleDelta: clamp(throttleDelta, -1.5, 1.5),
      overboost: keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Tab'),
      brake: keys.has('Space') || keys.has('KeyB'),
      mouseYoke: mouseYokeEnabled || pointerActive,
      pointerX,
      pointerY,
    };
  }

  return {
    sample,
    isMouseYoke: () => mouseYokeEnabled,
    setMouseYoke: (v) => { mouseYokeEnabled = Boolean(v); },
  };
}
