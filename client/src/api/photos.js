import { apiUpload } from './client.js';

/** The address a photo or screenshot from the API has: "/api/photos/" and a random id. */
export const isUploadedPhoto = (url) => url.startsWith('/api/photos/');

/**
 * Stores a photo for a blog post or a screenshot for a project (a JPEG or PNG). The API takes the metadata (such as
 * where it was taken) out first. Only an Editor or Admin may. Use shrinkPhoto (photoUpload.js) first.
 * @returns {Promise<{url:string, width:number, height:number}>} the address to put in the post or project
 */
export const uploadPhoto = (file) => apiUpload('/photos', file);
