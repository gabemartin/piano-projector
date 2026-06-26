/**
 * Ephemeral editor state — not persisted in app-state.
 */

let activeTool = 'select';
let selectedId = null;
let _onChange  = null;

export function setActiveTool(tool) {
  activeTool = tool;
  notify();
}

export function setSelected(id) {
  selectedId = id;
  notify();
}

export function getEditorState() {
  return { activeTool, selectedId };
}

export function onEditorChange(fn) {
  _onChange = fn;
}

function notify() {
  _onChange?.(getEditorState());
}

export function clearSelection() {
  setSelected(null);
}
