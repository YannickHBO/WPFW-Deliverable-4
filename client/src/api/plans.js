import { apiRequest } from './client.js';

// My training plans on the calendar. Reading is public, but visitors only get published plans, and per day only the
// run type: the sessions and distances are the book's text. Importing, changing and deleting: only an Editor or Admin.

/**
 * @typedef {{id:number, name:string, startDate:string, endDate:string, weekCount:number, isPublished:boolean}} PlanSummary
 *   startDate: the Monday of the first week, "2026-02-23"; endDate: race day
 * @returns {Promise<PlanSummary[]>} newest start first
 */
export const getPlans = (signal) => apiRequest('/plans', { signal });

/**
 * @returns {Promise<{summary:PlanSummary, days:{date:string, week:number, runType:string, session:string|null,
 *   kmMin:number|null, kmMax:number|null}[]}>} week 0 is the race week; session and km only for editors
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
