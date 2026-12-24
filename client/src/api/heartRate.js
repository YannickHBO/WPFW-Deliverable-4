import { apiRequest } from './client.js';

// My resting and maximum heart rate from a date on: the zones, bands and grades of a run use the values of its date.
// Only an Editor or Admin.

/**
 * @returns {Promise<{defaultRestBpm:number, defaultMaxBpm:number, periods:{from:string, restBpm:number, maxBpm:number}[]}>}
 *   the defaults come from the API's settings and count before the first period; periods in date order
 */
export const getHeartRate = (signal) => apiRequest('/heart-rate', { signal });

/** The values from this date ("2026-03-01") on; the same date again changes them. */
export const setHeartRate = (from, restBpm, maxBpm) =>
  apiRequest(`/heart-rate/${encodeURIComponent(from)}`, { method: 'PUT', body: { restBpm, maxBpm } });

export const deleteHeartRate = (from) => apiRequest(`/heart-rate/${encodeURIComponent(from)}`, { method: 'DELETE' });
