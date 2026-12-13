// The one place that calls fetch. The other files in this folder say which route to call; the components don't
// know any URLs. Paths are relative: Vite (locally) and Netlify (online) forward /api to the ASP.NET Core API.

/** An answer from the API that is not a success. The status tells the page what to explain (404, 401, 403...). */
export class ApiError extends Error {
  constructor(status) {
    super(`The API answered with status ${status}`);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function getJson(path, signal) {
  const response = await fetch(path, { signal });
  if (!response.ok) throw new ApiError(response.status);
  return response.json();
}
