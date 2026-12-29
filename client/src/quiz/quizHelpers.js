import { getLanguage, translate as t } from '../language.js';

/**
 * A loaded map file (see regions.js) with every state or country by its code as well, such as
 * map.byCode.OH.name === 'Ohio'.
 */
export const indexMap = (module) => ({
  ...module,
  byCode: Object.fromEntries(module.areas.map((area) => [area.code, area]))
});

/** The Dutch names of countries, from the browser itself. Undefined in a browser without them: then English. */
const dutchNames = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['nl'], { type: 'region' }) : undefined;

/**
 * The name of a state or country in the language of the page. Countries have a country code (ISO 3166), so the
 * browser knows their Dutch name; US states keep their English name, as in Dutch.
 */
export function areaName(area, region) {
  if (getLanguage() !== 'nl' || !region.countries || !dutchNames) return area.name;
  const name = dutchNames.of(area.code);
  return name && name !== area.code ? name : area.name;
}

/** 133400 ms becomes "2:13.4", in Dutch "2:13,4". */
export function formatTime(ms) {
  const tenths = Math.floor(ms / 100);
  const seconds = Math.floor(tenths / 10) % 60;
  const point = getLanguage() === 'nl' ? ',' : '.';
  return `${Math.floor(tenths / 600)}:${String(seconds).padStart(2, '0')}${point}${tenths % 10}`;
}

/** The running clock: whole seconds, "2:13". */
export const formatClock = (ms) => formatTime(ms).slice(0, -2);

/** What the leaderboard shows: the time for a perfect game, otherwise the number of correct answers. */
export const formatScore = ({ correct, total, timeMs }) => (correct === total ? formatTime(timeMs) : `${correct}/${total}`);

/** The same rule as the API: exactly 3 letters (A to Z) or digits, like on an arcade machine. */
export function findNicknameError(nickname) {
  if (nickname.length !== 3) return t('Use exactly 3 characters.', 'Gebruik precies 3 tekens.');
  if (!/^[A-Za-z0-9]{3}$/.test(nickname)) return t('Use only letters A to Z or digits.', 'Gebruik alleen de letters A tot Z of cijfers.');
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
 * Keyboard play: the state or country next to `code` on `map` (from indexMap), in the direction of the arrow key.
 * First choice: one across the border on that side. The direction goes to the middle of the shared border, not to
 * the middle of the other one, so it also feels right for long or oddly shaped states and countries.
 * When no border lies on that side (a coast, an island, Alaska): the nearest one in that direction.
 * @returns {string} the code of that state or country, or `code` itself when there is nothing in that direction
 */
export function neighbour(map, code, key) {
  const direction = directions[key];
  const [dx, dy] = direction;
  const [fromX, fromY] = map.byCode[code].centre;

  let acrossBorder = null;
  let smallestAngle = 80; // degrees: anything wider is not "on that side"
  for (const [other, [x, y]] of Object.entries(map.byCode[code].neighbours)) {
    const angle = angleTo(direction, fromX, fromY, x, y);
    if (angle < smallestAngle) {
      acrossBorder = other;
      smallestAngle = angle;
    }
  }
  if (acrossBorder) return acrossBorder;

  let best = code;
  let bestScore = Infinity;

  for (const area of map.areas) {
    const vx = area.centre[0] - fromX;
    const vy = area.centre[1] - fromY;
    const along = vx * dx + vy * dy; // how far in the direction of the arrow
    const across = Math.abs(vx * dy - vy * dx); // how far off to the side
    if (area.code === code || along <= 0 || across > along * 2) continue;

    const score = along + across * 2;
    if (score < bestScore) {
      best = area.code;
      bestScore = score;
    }
  }
  return best;
}

export const isArrowKey = (key) => key in directions;
