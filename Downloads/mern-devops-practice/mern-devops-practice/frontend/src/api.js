// All requests use a relative /api path. Nginx (production) or the Vite
// dev proxy (local) forwards them to the backend container.
const BASE_URL = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (res.status === 204) return null;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export const getHealth = () => request('/health');
export const getItems = () => request('/items');
export const createItem = (title) =>
  request('/items', { method: 'POST', body: JSON.stringify({ title }) });
export const deleteItem = (id) => request(`/items/${id}`, { method: 'DELETE' });
