import { apiRequest } from './client.js';

// The public running page: how my running developed, from all runs together. Only totals per week and per quarter,
// so it is public, also for runs that aren't published.

/**
 * @returns {Promise<{referenceBpm:number, fitnessDays:number,
 *   weeks:{week:string, fitness:number, km:number}[],
 *   quarters:{year:number, quarter:number, secondsPerKm:number, runs:number}[]}>}
 */
export const getRunningTrends = (signal) => apiRequest('/running/trends', { signal });
