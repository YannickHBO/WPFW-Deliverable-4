import { apiRequest } from './client.js';

/**
 * @typedef {{id:number, title:string, content:string, publishedDate:string, images:{url:string, alt:string}[],
 *   commitSha:string|null, commitUrl:string|null}} BlogPost  publishedDate e.g. "2026-11-01T18:00:00"
 */

/** @returns {Promise<BlogPost[]>} */
export const getBlogPosts = (signal) => apiRequest('/blogposts', { signal });

/** @returns {Promise<BlogPost>} */
export const getBlogPost = (signal, id) => apiRequest(`/blogposts/${encodeURIComponent(id)}`, { signal });
