import { apiRequest } from './client.js';

/**
 * @typedef {{id:number, title:string, description:string, category:string, gitHubUrl:string|null, date:string,
 *   inProgress:boolean, tags:string[], images:{url:string, alt:string}[], tryItUrl:string|null}} Project
 *   date e.g. "2026-11-11"; images are the screenshots, in gallery order; tryItUrl e.g. "/play/us-states"
 */

const path = (id) => `/projects/${encodeURIComponent(id)}`;

/** @returns {Promise<Project[]>} */
export const getProjects = (signal) => apiRequest('/projects', { signal });

/** @returns {Promise<Project>} */
export const getProject = (signal, id) => apiRequest(path(id), { signal });

// Writing: the API only allows this for an Editor or Admin.

/** @returns {Promise<Project>} the stored project, with its new id */
export const createProject = (project) => apiRequest('/projects', { method: 'POST', body: project });

/** Replaces the whole project. @returns {Promise<Project>} */
export const updateProject = (id, project) => apiRequest(path(id), { method: 'PUT', body: project });

export const deleteProject = (id) => apiRequest(path(id), { method: 'DELETE' });
