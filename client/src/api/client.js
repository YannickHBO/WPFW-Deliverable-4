// The one place that calls fetch. The other files in this folder say which route to call; the components don't
// know any URLs. Paths are relative: Vite (locally) and Netlify (online) forward /api to the ASP.NET Core API.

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
   */
  constructor(status, errors = {}) {
    super(messages[status] ?? 'The server did not respond as expected. Wait a moment and try again.');
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

/**
 * Sends a request to the API and returns the JSON from the answer (null for 204 No Content).
 * @param {string} path the part after /api, e.g. "/projects/3"
 * @param {{method?: string, body?: object, signal?: AbortSignal}} options
 */
export async function apiRequest(path, { method = 'GET', body, signal } = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      signal,
      credentials: 'include', // Send the sign-in cookie along. JavaScript itself can't read that cookie.
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body && JSON.stringify(body)
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error; // The page was left: not a problem.
    throw new ApiError(0);
  }

  if (!response.ok) {
    // 401 and 403 have no body; a validation error (400) has the messages per field.
    const problem = await response.json().catch(() => null);
    throw new ApiError(response.status, problem?.errors);
  }
  return response.status === 204 ? null : response.json();
}
