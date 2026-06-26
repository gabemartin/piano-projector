/**
 * Pattern CRUD via the PHP REST API.
 */

import { getState, setPatternSchema } from '../state/app-state.js';

const API = '/api/patterns.php';

export async function listPatterns() {
  const res = await fetch(API);
  if (!res.ok) throw new Error('Failed to list patterns');
  return res.json();
}

export async function loadPattern(id) {
  const res = await fetch(`${API}?id=${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error('Pattern not found');
  const pattern = await res.json();
  setPatternSchema(pattern);
  return pattern;
}

export async function savePattern(schema) {
  const body = { ...schema, name: schema.name ?? 'Untitled' };

  if (schema.id && isUuid(schema.id)) {
    const res = await fetch(`${API}?id=${encodeURIComponent(schema.id)}`, {
      method:  'PUT',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(body),
    });
    if (!res.ok) throw new Error('Save failed');
    const data = await res.json();
    setPatternSchema({ ...body, id: data.id, name: data.name });
    return data;
  }

  const res = await fetch(API, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(body),
  });
  if (!res.ok) throw new Error('Create failed');
  const data = await res.json();
  setPatternSchema({ ...body, id: data.id, name: data.name });
  return data;
}

export async function deletePattern(id) {
  const res = await fetch(`${API}?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Delete failed');
  return res.json();
}

function isUuid(id) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

/** Ensure app state has a mutable pattern schema (clone snapshot if null). */
export function ensurePatternSchema(snapshot) {
  if (!getState().patternSchema) {
    setPatternSchema(structuredClone(snapshot));
  }
  return getState().patternSchema;
}

/** Immutable schema update helper. */
export function mutatePatternSchema(updater) {
  const current = structuredClone(getState().patternSchema);
  const next    = updater(current);
  setPatternSchema(next);
  return next;
}
