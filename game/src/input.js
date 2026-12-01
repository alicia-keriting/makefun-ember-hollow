// Keyboard and mouse in one place: held keys, edge-tapped keys (cleared every frame)
// and the pointer position in canvas pixels.

export const keys = new Set();
export const tapped = new Set();
export const pointer = { x: 640, y: 360, down: false };

const BLOCKED = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

export function attachInput(canvas) {
  window.addEventListener('keydown', (event) => {
    if (!keys.has(event.code)) tapped.add(event.code);
    keys.add(event.code);
    if (BLOCKED.has(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => {
    keys.clear();
    tapped.clear();
    pointer.down = false;
  });

  const movePointer = (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    pointer.y = (event.clientY - rect.top) * (canvas.height / rect.height);
  };
  canvas.addEventListener('mousemove', movePointer);
  canvas.addEventListener('mousedown', (event) => {
    movePointer(event);
    pointer.down = true;
  });
  window.addEventListener('mouseup', () => {
    pointer.down = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

// Normalised movement axis from WASD / arrows.
export function moveAxis() {
  let x = 0;
  let y = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
}

export function tap(code) {
  return tapped.has(code);
}

// Called at the end of every frame so a key press fires exactly once.
export function endFrame() {
  tapped.clear();
}
