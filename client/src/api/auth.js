import { apiRequest } from './client.js';

/** @typedef {{id:string, email:string, roles:string[]}} User */

/** @returns {Promise<User>} the new account, always with the role Gast. Does not sign in. */
export const register = (credentials) => apiRequest('/auth/register', { method: 'POST', body: credentials });

/** On success the API sets the sign-in cookie. */
export const login = (credentials) => apiRequest('/auth/login', { method: 'POST', body: credentials });

/** Removes the sign-in cookie. */
export const logout = () => apiRequest('/auth/logout', { method: 'POST' });

/** @returns {Promise<User>} who is signed in, according to the cookie; 401 when nobody is. */
export const getMe = (signal) => apiRequest('/auth/me', { signal });
