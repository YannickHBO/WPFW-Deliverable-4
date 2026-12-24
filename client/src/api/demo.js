import { apiRequest } from './client.js';

// The try-it demo of the training plan: made-up data on the real grading, for everyone. What the visitor changed
// (the state) stays in the browser and goes along with every request; the server stores nothing.

/**
 * @typedef {{moves:{runId:number, date:string|null}[], events:{kind:string, from:string, to:string|null,
 *   note:string|null, isPublished:boolean}[], uploads:string[]}} DemoState  an event's id is its place in the list, from 1
 * @returns {Promise<{state:DemoState, samples:string[]}>} where the demo starts, and the files a visitor can upload
 */
export const getDemoStart = (signal) => apiRequest('/demo', { signal });

/** @returns the plan like getPlan (plans.js) gives it to an editor; 400 for an event that isn't valid */
export const getDemoPlan = (state, signal) => apiRequest('/demo/plan', { method: 'POST', body: state, signal });

export const getDemoRun = (state, id, signal) =>
  apiRequest(`/demo/runs/${encodeURIComponent(id)}`, { method: 'POST', body: state, signal });

export const getDemoStreams = (state, id, signal) =>
  apiRequest(`/demo/runs/${encodeURIComponent(id)}/streams`, { method: 'POST', body: state, signal });

/** @returns {Promise<import('./activities.js').UploadedActivity>} 409 when uploaded before, 400 with the reason in `title` */
export const uploadDemoSample = (state, file) => apiRequest('/demo/upload', { method: 'POST', body: { state, file } });
