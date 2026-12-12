// All calls to the Express API live here, so components never build URLs or parse errors themselves.

const BASE = '/api/items';

/** Error thrown for any failed request. `details` holds per-field messages from the server. */
export class ApiError extends Error {
  constructor(message, status, details = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

async function request(path, { method = 'GET', body, editKey } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (editKey) headers['X-Edit-Key'] = editKey;

  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check that the API is running.', 0);
  }

  if (res.status === 204) return null;

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(data?.error?.message || `Request failed (${res.status})`, res.status, data?.error?.details || []);
  }
  return data;
}

export function listItems(filters = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== '') params.set(key, value);
  }
  const query = params.toString();
  return request(query ? `?${query}` : '');
}

export const getStats = () => request('/stats');
export const getItem = (id) => request(`/${id}`);
export const createItem = (item) => request('', { method: 'POST', body: item });
export const updateItem = (id, changes, editKey) => request(`/${id}`, { method: 'PATCH', body: changes, editKey });
export const resolveItem = (id, editKey) => request(`/${id}/resolve`, { method: 'PATCH', editKey });
export const deleteItem = (id, editKey) => request(`/${id}`, { method: 'DELETE', editKey });
