import { apiRequest } from './client.js';

// The US states quiz (/play/us-states). The server picks the order of the states and measures the time.

const base = '/quiz/us-states';

/** @returns {Promise<{id:string, states:string[]}>} the 50 state codes in the order they will be asked; 429 when
 *  too many games were started this hour */
export const startGame = () => apiRequest(`${base}/games`, { method: 'POST' });

/**
 * @param {string[]} answers per asked state, in the same order, the state that was clicked
 * @returns {Promise<{correct:number, total:number, timeMs:number, qualifies:boolean}>}
 */
export const finishGame = (id, answers) =>
  apiRequest(`${base}/games/${encodeURIComponent(id)}/finish`, { method: 'POST', body: { answers } });

/** Puts a finished game on the leaderboard: once, and only shortly after finishing (409 otherwise). */
export const nameGame = (id, nickname) =>
  apiRequest(`${base}/games/${encodeURIComponent(id)}/name`, { method: 'POST', body: { nickname } });

/**
 * @typedef {{id:string, nickname:string, correct:number, total:number, timeMs:number, finishedAt:string}} LeaderboardEntry
 * @returns {Promise<LeaderboardEntry[]>} the top 10: most correct first, then fastest
 */
export const getLeaderboard = (signal) => apiRequest(`${base}/leaderboard`, { signal });

/** Moderation: only an Editor or Admin may do this. */
export const removeFromLeaderboard = (id) =>
  apiRequest(`${base}/leaderboard/${encodeURIComponent(id)}`, { method: 'DELETE' });
