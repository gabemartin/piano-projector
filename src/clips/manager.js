/**
 * Clip manager — save, load, list, and delete clips via the PHP REST API.
 * Integrates with draft-store and app-state.
 */

import { getState, setState, setClipMeta } from '../state/app-state.js';
import { snapshotSensor } from '../audio/sensor-params.js';
import { clearDraft, markSaved } from '../state/draft-store.js';

const API = '/api/clips.php';

export async function listClips() {
  const res = await fetch(API);
  if (!res.ok) throw new Error('Failed to list clips');
  return res.json();
}

export async function loadClip(id) {
  const res = await fetch(`${API}?id=${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error('Clip not found');
  const clip = await res.json();
  applyClip(clip);
  markSaved(id);
  return clip;
}

export async function saveClip() {
  const state = getState();
  const body  = buildPayload(state);

  if (state.clipId) {
    // Update existing
    const res = await fetch(`${API}?id=${encodeURIComponent(state.clipId)}`, {
      method:  'PUT',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(body),
    });
    if (!res.ok) throw new Error('Save failed');
    const data = await res.json();
    setClipMeta(data.id, data.name);
    markSaved(data.id);
    clearDraft();
    return data;
  } else {
    return createClip(body);
  }
}

export async function saveClipAs(name) {
  const state   = getState();
  const payload = { ...buildPayload(state), name };
  return createClip(payload);
}

export async function deleteClip(id) {
  const res = await fetch(`${API}?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Delete failed');
  return res.json();
}

// ── Internal ──────────────────────────────────────────────────────────────────

async function createClip(payload) {
  const res = await fetch(API, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Create failed');
  const data = await res.json();
  setClipMeta(data.id, data.name);
  markSaved(data.id);
  clearDraft();
  return data;
}

function buildPayload(state) {
  return {
    name:      state.clipName,
    animation: { ...state.animation },
    audio:     { ...state.audio },
    sensors: state.sensors.map(snapshotSensor),
  };
}

function applyClip(clip) {
  setState({
    clipId:    clip.id,
    clipName:  clip.name,
    animation: clip.animation,
    audio:     clip.audio,
    sensors:   clip.sensors,
  });
}
