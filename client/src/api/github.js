import { getJson } from './http.js';

/** @returns {Promise<{total:number, days:{date:string, count:number}[]}>} the last 28 days, oldest first */
export const getGitHubActivity = (signal) => getJson('/api/github/activity', signal);
