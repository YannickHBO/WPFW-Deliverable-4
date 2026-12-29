import { apiRequest } from './client.js';

// The try-it demo of the training plan: made-up data on the real grading, for everyone. What the visitor changed
// (the state) stays in the browser and goes along with every request; the server stores nothing.
// The POSTs need no CSRF token (DemoController): they change nothing.

/**
 * @typedef {{moves:{runId:number, date:string|null}[], events:{kind:string, injuryType:string|null, from:string, to:string|null,
 *   note:string|null, isPublished:boolean}[], uploads:string[]}} DemoState  an event's id is its place in the list, from 1
 * @returns {Promise<{state:DemoState, samples:string[], built:number, steps:number}>} where the demo starts, and the
 *   files a visitor can upload. The first call after a server start begins building the demo: ready when built = steps.
 */
export const getDemoStart = (signal) => apiRequest('/demo', { signal });

/** @returns the plan like getPlan (plans.js) gives it to an editor; 400 for an event that isn't valid */
export const getDemoPlan = (state, signal) =>
  apiRequest('/demo/plan', { method: 'POST', body: state, signal, csrf: false });

/** @returns the activity list like getActivities (activities.js) gives it, with the visitor's uploads in it */
export function getDemoRuns(state, { sport, year, skip = 0, take = 30 } = {}, signal) {
  const query = new URLSearchParams({ skip: String(skip), take: String(take) });
  if (sport) query.set('sport', sport);
  if (year) query.set('year', String(year));
  return apiRequest(`/demo/runs?${query}`, { method: 'POST', body: state, signal, csrf: false });
}

/** @returns the plans overview like getPlans (plans.js): the demo's plan with its score, and an earlier one */
export const getDemoPlans = (state, signal) =>
  apiRequest('/demo/plans', { method: 'POST', body: state, signal, csrf: false });

export const getDemoRun = (state, id, signal) =>
  apiRequest(`/demo/runs/${encodeURIComponent(id)}`, { method: 'POST', body: state, signal, csrf: false });

export const getDemoStreams = (state, id, signal) =>
  apiRequest(`/demo/runs/${encodeURIComponent(id)}/streams`, { method: 'POST', body: state, signal, csrf: false });

/** @returns {Promise<import('./activities.js').UploadedActivity>} 409 when uploaded before, 400 with the reason in `title` */
export const uploadDemoSample = (state, file) =>
  apiRequest('/demo/upload', { method: 'POST', body: { state, file }, csrf: false });
