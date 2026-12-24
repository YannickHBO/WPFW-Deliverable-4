import { apiRequest } from './client.js';

// My training plans on the calendar. Reading is public, but visitors only get published plans, and per day only the
// run type: the sessions and distances are the book's text. Importing, changing and deleting: only an Editor or Admin.

/**
 * @typedef {{plannedKm:number, doneKm:number, distancePercent:number, graded:number, onTarget:number, partly:number,
 *   offTarget:number, onTargetPercent:number, score:number|null, tags:string[]}} PlanScore  score: distance share ×
 *   adherence (on target 1, partly ½), null without graded sessions; tags: injury/illness/holiday during the plan
 * @typedef {{id:number, name:string, startDate:string, endDate:string, weekCount:number, isPublished:boolean,
 *   score:PlanScore|null}} PlanSummary  score: once the plan is over (visitors: tags from published events only)
 *   startDate: the Monday of the first week, "2026-02-23"; endDate: race day
 * @returns {Promise<PlanSummary[]>} newest start first
 */
export const getPlans = (signal) => apiRequest('/plans', { signal });

/**
 * @returns {Promise<{summary:PlanSummary, days:{date:string, week:number, runType:string, session:string|null,
 *   kmMin:number|null, kmMax:number|null}[], runs:{id:number, date:string, planDate:string|null,
 *   suggestedDate:string|null, distanceM:number|null, timerSeconds:number, purpose:string, isPublished:boolean,
 *   grade:import('./activities.js').RunGrade|null}[], bandSets:{from:string, bands:{runType:string, minBpm:number|null, maxBpm:number}[]}[],
 *   events:import('./events.js').TrainingEvent[]}>} week 0 is the race week; session, km and suggestions only
 *   for editors; planDate null for an extra run. A run day's runs share one grade.
 */
export const getPlan = (signal, id) => apiRequest(`/plans/${encodeURIComponent(id)}`, { signal });

/**
 * @param {{name:string, startDate:string, days:{week:string, day:string, type:string, session:string|null,
 *   kmMin:number|null, kmMax:number|null}[]}} plan the lines of the plan file
 * @returns {Promise<PlanSummary>} 400 with the problems per line in errors.Days
 */
export const createPlan = (plan) => apiRequest('/plans', { method: 'POST', body: plan });

/** @param {{name:string, startDate:string, isPublished:boolean}} changes a new start date moves the whole plan */
export const updatePlan = (id, changes) =>
  apiRequest(`/plans/${encodeURIComponent(id)}`, { method: 'PUT', body: changes });

export const deletePlan = (id) => apiRequest(`/plans/${encodeURIComponent(id)}`, { method: 'DELETE' });

/** My own note on a plan day; empty removes it. Visitors never get notes. */
export const setDayNote = (id, date, note) =>
  apiRequest(`/plans/${encodeURIComponent(id)}/days/${encodeURIComponent(date)}/note`, { method: 'PUT', body: { note } });

/** Puts every run without a day on its suggested day. @returns {Promise<{assigned:number}>} */
export const acceptSuggestions = (id) =>
  apiRequest(`/plans/${encodeURIComponent(id)}/accept-suggestions`, { method: 'POST' });
