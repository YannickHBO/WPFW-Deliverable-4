import { apiRequest, apiUpload } from './client.js';

// My Garmin activities. Uploading and correcting distances: only an Editor or Admin. The API cuts the privacy zone
// out of every route before it stores anything.

/**
 * @typedef {{id:number, startTime:string, sport:string, subSport:string|null, isIndoor:boolean, distanceM:number,
 *   timerSeconds:number, hasRoute:boolean, pointCount:number, bestEffortCount:number}} UploadedActivity
 * @param {File} file a FIT file
 * @returns {Promise<UploadedActivity>} 409 when this file was uploaded before; 400 or 413 with the reason in `title`
 */
export const uploadActivity = (file, signal) => apiUpload('/activities', file, { signal });

/**
 * @typedef {{id:number, localStartTime:string, timerSeconds:number, avgHr:number|null, distanceM:number}} CorrectionCandidate
 *   localStartTime: the watch's own time, e.g. "2026-03-02T19:04:11"
 * @returns {Promise<CorrectionCandidate[]>} treadmill runs recorded with GPS on that have no real distance yet
 */
export const getCorrectionCandidates = (signal) => apiRequest('/activities/corrections', { signal });

/**
 * @param {{startTime:string, distanceM:number}[]} lines from corrections.csv (scripts/garmin-export.cs)
 * @returns {Promise<{applied:number, notFound:string[], notIndoor:string[]}>}
 */
export const applyCorrections = (lines) => apiRequest('/activities/corrections', { method: 'POST', body: { lines } });

/** @param {number|null} correctedDistanceM null goes back to the watch's distance */
export const setCorrectedDistance = (id, correctedDistanceM) =>
  apiRequest(`/activities/${encodeURIComponent(id)}/corrected-distance`, { method: 'PUT', body: { correctedDistanceM } });
