// Ember Canyon Mail Run — keyboard, mouse and touch input. Held keys and the pointer give a
// two-axis steering vector; one-shot presses (confirm, pause, mute) are queued as bit flags
// and taken once by the loop, so a press between two frames is never lost or counted twice.
// Space is both brake (held) and confirm (tapped on a menu): the loop reads the flags first,
// so a tap on the title screen starts the flight instead of braking into it.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Enter', 'Space']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  const held = { left: false, right: false, up: false, down: false, boost: false, brake: false };
  let actions = 0;
  let pointerX = 0;
  let pointerY = 0;
  let pointerActive = false;
  let pointerSeenAt = 0;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') held.boost = true;
    else if (event.code === 'Space') held.brake = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') held.boost = false;
    else if (event.code === 'Space') held.brake = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.left = held.right = held.up = held.down = held.boost = held.brake = false;
    pointerActive = false;
  });

  function setPointer(event) {
    const rect = target.getBoundingClientRect();
    pointerX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointerY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    pointerActive = true;
    pointerSeenAt = performance.now();
  }
  target.addEventListener('pointermove', setPointer);
  target.addEventListener('pointerdown', (event) => {
    setPointer(event);
    actions |= ACTION_CONFIRM;
  });
  // Touch drag steers the same way; lifting the finger hands control back to the keys.
  target.addEventListener('pointerup', (event) => {
    if (event.pointerType === 'touch') pointerActive = false;
  });

  return {
    /**
     * The steering vector for this step: keys win while held; otherwise a recently moved
     * pointer steers toward itself (right and up positive), with a small dead zone.
     */
    read() {
      let x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      let y = (held.up ? 1 : 0) - (held.down ? 1 : 0);
      if (x === 0 && y === 0 && pointerActive && performance.now() - pointerSeenAt < 4000) {
        x = Math.abs(pointerX) > 0.08 ? Math.max(-1, Math.min(1, pointerX * 1.5)) : 0;
        y = Math.abs(pointerY) > 0.08 ? Math.max(-1, Math.min(1, -pointerY * 1.5)) : 0;
      }
      return { x, y, boost: held.boost, brake: held.brake };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
