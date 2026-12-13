import { apiRequest } from './client.js';

/**
 * Mails a message to the owner of this site.
 * @param {{name:string, email:string, message:string, leaveEmpty:string}} message leaveEmpty is the trap for bots
 */
export const sendMessage = (message) => apiRequest('/contact', { method: 'POST', body: message });
