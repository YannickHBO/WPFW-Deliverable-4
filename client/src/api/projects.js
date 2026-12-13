import { getJson } from './http.js';

/**
 * @typedef {{id:number, title:string, description:string, category:string, gitHubUrl:string|null, date:string,
 *   inProgress:boolean, tags:string[]}} Project  date e.g. "2026-11-11"
 */

/** @returns {Promise<Project[]>} */
export const getProjects = (signal) => getJson('/api/projects', signal);

/** @returns {Promise<Project>} */
export const getProject = (signal, id) => getJson(`/api/projects/${encodeURIComponent(id)}`, signal);
