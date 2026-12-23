import { states } from './usStatesMap.js';

/** Every state by its code, such as stateByCode.OH.name === 'Ohio'. */
export const stateByCode = Object.fromEntries(states.map((state) => [state.code, state]));

/** 133400 ms becomes "2:13.4". */
export function formatTime(ms) {
  const tenths = Math.floor(ms / 100);
  const seconds = Math.floor(tenths / 10) % 60;
  return `${Math.floor(tenths / 600)}:${String(seconds).padStart(2, '0')}.${tenths % 10}`;
}

/** The running clock: whole seconds, "2:13". */
export const formatClock = (ms) => formatTime(ms).slice(0, -2);

/** What the leaderboard shows: the time for a perfect game, otherwise the number of correct states. */
export const formatScore = ({ correct, total, timeMs }) => (correct === total ? formatTime(timeMs) : `${correct}/${total}`);

/** The same rules as the API: 3 to 20 letters, digits, spaces, _ . or -, without a space at the start or end. */
export function findNicknameError(nickname) {
  if (nickname.length < 3 || nickname.length > 20) return 'Use 3 to 20 characters.';
  if (!/^(?! )[\p{L}\p{N} _.-]+(?<! )$/u.test(nickname)) return 'Use only letters, digits, spaces, _ . or -.';
  return '';
}

const directions = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0]
};

/** The angle between the arrow key's direction and the line from (fromX, fromY) to (x, y), in degrees. */
function angleTo([dx, dy], fromX, fromY, x, y) {
  const length = Math.hypot(x - fromX, y - fromY) || 1;
  return (Math.acos(((x - fromX) * dx + (y - fromY) * dy) / length) * 180) / Math.PI;
}

/**
 * Keyboard play: the state next to `code` in the direction of the arrow key.
 * First choice: a state across the border on that side. The direction goes to the middle of the shared border, not
 * to the middle of the other state, so it also feels right for long or oddly shaped states.
 * When no border lies on that side (a coast, Alaska, Hawaii): the nearest state in that direction.
 * @returns {string} the code of that state, or `code` itself when there is nothing in that direction
 */
export function neighbour(code, key) {
  const direction = directions[key];
  const [dx, dy] = direction;
  const [fromX, fromY] = stateByCode[code].centre;

  let acrossBorder = null;
  let smallestAngle = 80; // degrees: anything wider is not "on that side"
  for (const [other, [x, y]] of Object.entries(stateByCode[code].neighbours)) {
    const angle = angleTo(direction, fromX, fromY, x, y);
    if (angle < smallestAngle) {
      acrossBorder = other;
      smallestAngle = angle;
    }
  }
  if (acrossBorder) return acrossBorder;

  let best = code;
  let bestScore = Infinity;

  for (const state of states) {
    const vx = state.centre[0] - fromX;
    const vy = state.centre[1] - fromY;
    const along = vx * dx + vy * dy; // how far in the direction of the arrow
    const across = Math.abs(vx * dy - vy * dx); // how far off to the side
    if (state.code === code || along <= 0 || across > along * 2) continue;

    const score = along + across * 2;
    if (score < bestScore) {
      best = state.code;
      bestScore = score;
    }
  }
  return best;
}

export const isArrowKey = (key) => key in directions;
