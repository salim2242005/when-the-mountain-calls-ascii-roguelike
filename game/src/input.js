// Keyboard input: one keypress is one turn. Arrow keys, WASD and vi keys move;
// the other keys are the tactical tools — feint, torch, ration, wait — and the
// keys that start, pause and restart a run.

export const ACTION_NONE = 0;
export const ACTION_MOVE = 1;
export const ACTION_WAIT = 2;
export const ACTION_FEINT = 3;
export const ACTION_TORCH = 4;
export const ACTION_RATION = 5;
export const ACTION_CONFIRM = 6;
export const ACTION_PAUSE = 7;
export const ACTION_NEW_SEED = 8;

const MOVES = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  w: [0, -1],
  s: [0, 1],
  a: [-1, 0],
  d: [1, 0],
  k: [0, -1],
  j: [0, 1],
  h: [-1, 0],
  l: [1, 0],
  y: [-1, -1],
  u: [1, -1],
  b: [-1, 1],
  n: [1, 1],
};

/** Read one key and say what the game should do with it. */
export function keyToAction(event) {
  const k = event.key;
  if (k === 'Enter' || k === ' ') return { type: ACTION_CONFIRM };
  if (k === 'p' || k === 'P' || k === 'Escape') return { type: ACTION_PAUSE };
  if (k === 'N') return { type: ACTION_NEW_SEED };
  if (k === '.' || k === ',') return { type: ACTION_WAIT };
  if (k === 'x' || k === 'X') return { type: ACTION_FEINT };
  if (k === 't' || k === 'T') return { type: ACTION_TORCH };
  if (k === 'r' || k === 'R') return { type: ACTION_RATION };
  const move = MOVES[k];
  if (move) return { type: ACTION_MOVE, dx: move[0], dy: move[1] };
  return { type: ACTION_NONE };
}

/** Attach the keyboard listener; `onAction` gets each action the player makes. */
export function createInput(onAction) {
  function handler(event) {
    const action = keyToAction(event);
    if (action.type === ACTION_NONE) return;
    event.preventDefault();
    onAction(action);
  }
  window.addEventListener('keydown', handler);
  return {
    destroy() {
      window.removeEventListener('keydown', handler);
    },
  };
}
