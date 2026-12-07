// Kickoff Clash — input. Keyboard state plus mouse clicks, kept apart from
// the game logic so the match never reads the DOM directly.

export function createInput(canvas) {
  const input = {
    keys: new Set(), // currently held physical keys (e.code)
    pressed: new Set(), // keys pressed since the last frame was consumed
    click: null, // { x, y } in canvas pixels, consumed once
    canvas,
  };

  const down = (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(event.code);
    input.keys.add(event.code);
  };
  const up = (event) => {
    input.keys.delete(event.code);
  };
  const blur = () => {
    input.keys.clear();
  };
  const click = (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    input.click = { x, y };
  };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', blur);
  canvas.addEventListener('mousedown', click);

  return input;
}

// Movement vector from WASD or the arrow keys, normalised.
export function moveVector(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) x -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) x += 1;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) y -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    const len = Math.hypot(x, y);
    x /= len;
    y /= len;
  }
  return { x, y };
}

export function held(input, ...codes) {
  return codes.some((c) => input.keys.has(c));
}

export function wasPressed(input, code) {
  return input.pressed.has(code);
}

// Call once per frame after the game has read the presses.
export function endFrame(input) {
  input.pressed.clear();
  input.click = null;
}
