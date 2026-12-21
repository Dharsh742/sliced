// Tiny wrapper around fetch for our Express API.
// In development Vite proxies /api to localhost:5000; in production the same
// server serves both the API and this React app, so a relative URL works.
const BASE = import.meta.env.VITE_API_URL || '';

async function request(method, path, body) {
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  listTrips: () => request('GET', '/trips'),
  createTrip: body => request('POST', '/trips', body),
  createDemo: () => request('POST', '/trips/demo'),
  getTrip: id => request('GET', `/trips/${id}`),
  updateTrip: (id, body) => request('PATCH', `/trips/${id}`, body),
  deleteTrip: id => request('DELETE', `/trips/${id}`),
  addParticipant: (id, body) => request('POST', `/trips/${id}/participants`, body),
  updateParticipant: (id, pid, body) => request('PATCH', `/trips/${id}/participants/${pid}`, body),
  removeParticipant: (id, pid) => request('DELETE', `/trips/${id}/participants/${pid}`),
  addExpense: (id, body) => request('POST', `/trips/${id}/expenses`, body),
  updateExpense: (id, eid, body) => request('PUT', `/trips/${id}/expenses/${eid}`, body),
  deleteExpense: (id, eid) => request('DELETE', `/trips/${id}/expenses/${eid}`),
  addPayment: (id, body) => request('POST', `/trips/${id}/payments`, body),
  deletePayment: (id, payid) => request('DELETE', `/trips/${id}/payments/${payid}`),
};
