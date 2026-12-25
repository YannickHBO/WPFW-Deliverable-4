import { apiRequest, apiUpload } from './client.js';

// My Garmin activities. Reading is public, but visitors only get what I published; uploading, correcting, renaming,
// publishing, setting a purpose and deleting: only an Editor or Admin. The API cuts the privacy zone out of every
// route before it stores anything.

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

/**
 * @typedef {{id:number, date:string, dayPart:'morning'|'afternoon'|'evening', sport:string, subSport:string|null,
 *   isIndoor:boolean, title:string|null, distanceM:number|null, distanceIsCorrected:boolean, timerSeconds:number,
 *   avgHr:number|null, ascentM:number|null, hasRoute:boolean, isPublished:boolean, isPublic:boolean, purpose:string|null,
 *   purposeIsEstimated:boolean}} ActivitySummary
 *   date: the watch's local date, "2026-06-01"; the clock time is never sent
 *   purpose: one of runTypes (activityFormat.js), a guess while purposeIsEstimated; null for walks and hikes
 * @param {{sport?:string, year?:number, skip?:number, take?:number}} filter
 * @returns {Promise<{items:ActivitySummary[], totalCount:number, totalDistanceM:number, totalSeconds:number,
 *   years:number[], sports:string[], unpublishedCount:number}>} visitors get the published activities of the public
 *   sports, editors all of them; unpublishedCount: for editors, what "Publish all" would publish
 */
export function getActivities(signal, { sport, year, skip = 0, take = 30 } = {}) {
  const query = new URLSearchParams({ skip, take });
  if (sport) query.set('sport', sport);
  if (year) query.set('year', year);
  return apiRequest(`/activities?${query}`, { signal });
}

/**
 * @returns {Promise<{summary:ActivitySummary, maxHr:number|null, elapsedSeconds:number,
 *   splits:{index:number, distanceM:number, seconds:number, avgHr:number|null, ascentM:number|null}[],
 *   zones:{zone:number, minBpm:number|null, maxBpm:number|null, seconds:number}[],
 *   bestEfforts:{distanceM:number, seconds:number, isRecord:boolean}[], grade:RunGrade|null}>}
 * @typedef {{verdict:'on_target'|'partly'|'off_target'|'not_judged',
 *   reason:'in_band'|'easier'|'harder'|'too_short'|'no_heart_rate'|'intervals'|'race',
 *   bandMinBpm:number|null, bandMaxBpm:number|null, skippedSeconds:number, countedSeconds:number,
 *   belowSeconds:number, inBandSeconds:number, aboveSeconds:number, segmentSeconds:number|null,
 *   targetSeconds:number|null, marginBpm:number, rules:{easyInBandShare:number, easyTooHardShare:number,
 *   workoutOnTargetShare:number, shortRunShare:number}}} RunGrade
 *   segmentSeconds and targetSeconds: only for workouts (marathon pace, threshold, dress rehearsal)
 *   marginBpm: for workouts, how far under the band still counts (0 otherwise)
 */
export const getActivity = (signal, id) => apiRequest(`/activities/${encodeURIComponent(id)}`, { signal });

/**
 * The measurements as columns of the same length; a column the activity doesn't have is missing. Positions, distance,
 * speed and altitude are only there outdoors, and the privacy zone is already cut out.
 * @returns {Promise<{seconds:number[], distance?:(number|null)[], latitude?:(number|null)[], longitude?:(number|null)[],
 *   heartRate?:(number|null)[], cadence?:(number|null)[], altitude?:(number|null)[], speed?:(number|null)[]}>}
 */
export const getActivityStreams = (signal, id) => apiRequest(`/activities/${encodeURIComponent(id)}/streams`, { signal });

/** @param {{title:string|null, isPublished:boolean}} changes an empty title goes back to the automatic one */
export const updateActivity = (id, changes) =>
  apiRequest(`/activities/${encodeURIComponent(id)}`, { method: 'PUT', body: changes });

/** @param {string|null} purpose one of runTypes, or null to go back to the guess */
export const setPurpose = (id, purpose) =>
  apiRequest(`/activities/${encodeURIComponent(id)}/purpose`, { method: 'PUT', body: { purpose } });

/**
 * Publishes everything in the filter that isn't published yet (public sports only).
 * @returns {Promise<{published:number}>}
 */
export function publishAll({ sport, year } = {}) {
  const query = new URLSearchParams();
  if (sport) query.set('sport', sport);
  if (year) query.set('year', year);
  const search = query.toString();
  return apiRequest(`/activities/publish${search ? `?${search}` : ''}`, { method: 'POST' });
}

export const deleteActivity = (id) => apiRequest(`/activities/${encodeURIComponent(id)}`, { method: 'DELETE' });

/** @param {number|null} correctedDistanceM null goes back to the watch's distance */
export const setCorrectedDistance = (id, correctedDistanceM) =>
  apiRequest(`/activities/${encodeURIComponent(id)}/corrected-distance`, { method: 'PUT', body: { correctedDistanceM } });

/**
 * Puts a run on a plan day: the day's run type becomes its purpose, and the day's runs are graded together. Both null
 * takes it off its day again.
 * @param {number|null} planId
 * @param {string|null} date the plan day, "2026-02-24"
 */
export const setPlanDay = (id, planId, date) =>
  apiRequest(`/activities/${encodeURIComponent(id)}/plan-day`, { method: 'PUT', body: { planId, date } });
