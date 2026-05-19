const API_BASE = '/api';

export async function captureThought(thought, description = '', skipExpansion = false) {
  const res = await fetch(`${API_BASE}/notes/capture`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ thought, description, skipExpansion })
  });
  if (!res.ok) throw new Error((await res.json()).error || 'Capture failed');
  return res.json();
}

export async function getNotes(params = {}) {
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`${API_BASE}/notes${query ? '?' + query : ''}`);
  if (!res.ok) throw new Error('Failed to fetch notes');
  return res.json();
}

export async function getNote(id) {
  const res = await fetch(`${API_BASE}/notes/${id}`);
  if (!res.ok) throw new Error('Note not found');
  return res.json();
}

export async function deleteNote(id) {
  const res = await fetch(`${API_BASE}/notes/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Delete failed');
  return res.json();
}

export async function semanticSearch(query, limit = 10) {
  const res = await fetch(`${API_BASE}/search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, limit })
  });
  if (!res.ok) throw new Error('Search failed');
  return res.json();
}

export async function textSearch(q, limit = 20) {
  const res = await fetch(`${API_BASE}/search/text?q=${encodeURIComponent(q)}&limit=${limit}`);
  if (!res.ok) throw new Error('Search failed');
  return res.json();
}

export async function getGraph() {
  const res = await fetch(`${API_BASE}/graph`);
  if (!res.ok) throw new Error('Failed to fetch graph');
  return res.json();
}

export async function getNeighborhood(id, depth = 2) {
  const res = await fetch(`${API_BASE}/graph/neighborhood/${id}?depth=${depth}`);
  if (!res.ok) throw new Error('Failed to fetch neighborhood');
  return res.json();
}
