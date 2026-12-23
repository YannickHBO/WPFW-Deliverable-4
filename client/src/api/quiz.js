import { apiRequest } from './client.js';

// The leaderboards of the geography quiz (/play/us-states, /play/europe, ...): one per map, by the slug in
// quiz/regions.js. The game itself runs in the browser.

const base = (region) => `/quiz/${encodeURIComponent(region)}`;

/**
 * @typedef {{id:number, nickname:string, correct:number, total:number, timeMs:number, playedAt:string}} LeaderboardEntry
 * @returns {Promise<LeaderboardEntry[]>} the top 10 of this map: most correct first, then fastest
 */
export const getLeaderboard = (signal, region) => apiRequest(`${base(region)}/leaderboard`, { signal });

/**
 * Puts a result on the leaderboard of this map. 429 when many results were sent in the last hour.
 * @param {{nickname:string, correct:number, timeMs:number}} score
 * @returns {Promise<LeaderboardEntry>}
 */
export const submitScore = (region, score) => apiRequest(`${base(region)}/scores`, { method: 'POST', body: score });

/** Moderation: only an Editor or Admin may do this. */
export const removeFromLeaderboard = (region, id) =>
  apiRequest(`${base(region)}/leaderboard/${encodeURIComponent(id)}`, { method: 'DELETE' });
