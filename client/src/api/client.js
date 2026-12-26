// The one place that calls fetch. The other files in this folder say which route to call; the components don't
// know any URLs. Paths are relative: Vite (npm run dev) and Nginx (in the container) forward /api to the ASP.NET Core API.

// What a status means for the visitor. The API decides; React only explains its answer.
const messages = {
  400: 'Some fields are not filled in correctly.',
  401: 'You are not signed in, or your session has ended. Sign in and try again.',
  403: 'You are signed in, but your account is not allowed to do this. Only an Editor or Admin can.',
  404: 'This item does not exist. It may have been removed.'
};

/** An answer from the API that is not a success. */
export class ApiError extends Error {
  /**
   * @param {number} status HTTP status, or 0 when the API could not be reached
   * @param {Object<string, string[]>} errors with status 400: the messages per field, e.g. { Title: ['...'] }
   * @param {string} [title] the API's own explanation, when it gives one (e.g. why a FIT file was refused)
   */
  constructor(status, errors = {}, title = undefined) {
    super(messages[status] ?? 'The server did not respond as expected. Wait a moment and try again.');
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
    this.title = title;
  }
}

// Lets AuthContext know when the API answers 401, so the menu doesn't keep saying "Signed in as".
let sessionEndedListener = null;

export function onSessionEnded(listener) {
  sessionEndedListener = listener;
  return () => {
    sessionEndedListener = null;
  };
}

/** fetch, with the sign-in cookie. Throws an ApiError when the API can't be reached. */
async function send(path, options) {
  try {
    // JavaScript itself can't read the cookie.
    return await fetch(`/api${path}`, { ...options, credentials: 'include' });
  } catch (error) {
    if (error.name === 'AbortError') throw error; // The page was left: not a problem.
    throw new ApiError(0);
  }
}

/**
 * The token that proves to the API that a write comes from this site (CSRF). Asked again for every write, because
 * a token only works for the account that was signed in at that moment.
 */
async function getCsrfToken(signal) {
  const response = await send('/security/csrf', { signal, cache: 'no-store' });
  if (!response.ok) throw new ApiError(0);
  return (await response.json()).token;
}

/**
 * Sends a request to the API and returns the JSON from the answer (null for 204 No Content).
 * @param {string} path the part after /api, e.g. "/projects/3"
 * @param {{method?: string, body?: object, signal?: AbortSignal, csrf?: boolean}} options csrf: false for a POST
 *   the API takes without a token (the demo's)
 */
export async function apiRequest(path, { method = 'GET', body, signal, csrf = method !== 'GET' } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (csrf) headers['X-CSRF-TOKEN'] = await getCsrfToken(signal);

  const response = await send(path, { method, signal, headers, body: body && JSON.stringify(body) });
  return readAnswer(response);
}

/**
 * Sends one file to the API as a form (multipart/form-data), in the field "file", and returns the JSON from the answer.
 * @param {string} path the part after /api, e.g. "/activities"
 * @param {File} file
 */
export async function apiUpload(path, file, { signal } = {}) {
  const body = new FormData();
  body.append('file', file);
  // No Content-Type of our own: the browser sets it, with the boundary between the parts of the form.
  const headers = { 'X-CSRF-TOKEN': await getCsrfToken(signal) };
  return readAnswer(await send(path, { method: 'POST', signal, headers, body }));
}

async function readAnswer(response) {
  if (!response.ok) {
    if (response.status === 401) sessionEndedListener?.();
    // 401 and 403 have no body; a validation error (400) has the messages per field; other problems may have a title.
    const problem = await response.json().catch(() => null);
    throw new ApiError(response.status, problem?.errors, problem?.title);
  }
  return response.status === 204 ? null : response.json();
}
