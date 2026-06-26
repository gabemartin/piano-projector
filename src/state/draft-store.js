/**
 * Persists state to localStorage so browser reloads don't lose work in progress.
 * Key: piano-projector:draft:v1
 */

const DRAFT_KEY    = 'piano-projector:draft:v1';
const DEBOUNCE_MS  = 300;

let _timer = null;
let _lastSavedClipId = null;

export function initDraftStore(onStateChange, setState, showToast) {
  // Wire up to state changes with debounce
  onStateChange(state => {
    clearTimeout(_timer);
    _timer = setTimeout(() => saveDraft(state), DEBOUNCE_MS);
  });
}

export function saveDraft(state) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(state));
  } catch {
    // Storage full — non-fatal
  }
}

export function loadDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearDraft() {
  localStorage.removeItem(DRAFT_KEY);
}

/** Returns true if current draft differs from the last saved server clip. */
export function isDraftDirty(state) {
  return state.clipId !== _lastSavedClipId;
}

export function markSaved(clipId) {
  _lastSavedClipId = clipId;
}
