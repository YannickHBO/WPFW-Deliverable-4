import { apiRequest } from './client.js';

// Events on the training calendar: a holiday, an injury. The plans bring them along (GET /plans/{id}); changing them is
// only for an Editor or Admin.

/** @typedef {{id:number, kind:'holiday'|'injury'|'illness'|'other', injuryType:string|null, from:string, to:string,
 *   note:string|null, isPublished:boolean}} TrainingEvent  note: null for visitors, also when published; to = from for
 *   one day; injuryType: only for an injury, one of injuryTypes (EventIcon.jsx) or null */

/** @param {{kind:string, injuryType:string|null, from:string, to:string|null, note:string|null, isPublished:boolean}}
 *   body  to null: one day; injuryType null unless it is an injury */
export const createEvent = (body) => apiRequest('/events', { method: 'POST', body });

export const updateEvent = (id, body) => apiRequest(`/events/${id}`, { method: 'PUT', body });

export const deleteEvent = (id) => apiRequest(`/events/${id}`, { method: 'DELETE' });
