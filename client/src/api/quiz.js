import { apiRequest } from './client.js';

// The leaderboard of the US states quiz (/play/us-states). The game itself runs in the browser.

const base = '/quiz/us-states';

/**
 * @typedef {{id:number, nickname:string, correct:number, total:number, timeMs:number, playedAt:string}} LeaderboardEntry
 * @returns {Promise<LeaderboardEntry[]>} the top 10: most correct first, then fastest
 */
export const getLeaderboard = (signal) => apiRequest(`${base}/leaderboard`, { signal });

/**
 * Puts a result on the leaderboard. 429 when many results were sent in the last hour.
 * @param {{nickname:string, correct:number, timeMs:number}} score
 * @returns {Promise<LeaderboardEntry>}
 */
export const submitScore = (score) => apiRequest(`${base}/scores`, { method: 'POST', body: score });

/** Moderation: only an Editor or Admin may do this. */
export const removeFromLeaderboard = (id) =>
  apiRequest(`${base}/leaderboard/${encodeURIComponent(id)}`, { method: 'DELETE' });
