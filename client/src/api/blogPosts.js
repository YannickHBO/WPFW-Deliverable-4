import { apiRequest } from './client.js';

/**
 * @typedef {{id:number, title:string, content:string, publishedDate:string, images:{url:string, alt:string}[],
 *   commitSha:string|null, commitUrl:string|null}} BlogPost  publishedDate e.g. "2026-11-01T18:00:00"
 */

const path = (id) => `/blogposts/${encodeURIComponent(id)}`;

/** @returns {Promise<BlogPost[]>} */
export const getBlogPosts = (signal) => apiRequest('/blogposts', { signal });

/** @returns {Promise<BlogPost>} */
export const getBlogPost = (signal, id) => apiRequest(path(id), { signal });

// Writing: the API only allows this for an Editor or Admin.

/** @returns {Promise<BlogPost>} the stored post, with its new id */
export const createBlogPost = (post) => apiRequest('/blogposts', { method: 'POST', body: post });

/** Replaces the whole post, including its photos. @returns {Promise<BlogPost>} */
export const updateBlogPost = (id, post) => apiRequest(path(id), { method: 'PUT', body: post });

export const deleteBlogPost = (id) => apiRequest(path(id), { method: 'DELETE' });
