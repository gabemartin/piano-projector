/**
 * Extensible control registry.
 *
 * Each control descriptor shape:
 * {
 *   id:       string        — unique key
 *   label:    string        — display label
 *   type:     'range' | 'select' | 'number' | 'toggle' | 'button'
 *   group:    string        — sidebar section header
 *   subgroup?: string       — optional heading inside a collapsible group
 *   collapsible?: boolean   — group renders as a collapse (closed by default)
 *   // range / number:
 *   min?:     number
 *   max?:     number
 *   step?:    number
 *   // select:
 *   options?: Array<{ value, label }>
 *   // button:
 *   onClick?: (state) => void
 *   // range | select | number | toggle (not button):
 *   default?: any
 *   getValue?: (state) => any
 *   onChange?: (value, state) => void
 * }
 */

const controls = new Map();
const listeners = [];

export function registerControl(descriptor) {
  controls.set(descriptor.id, descriptor);
  listeners.forEach(fn => fn(descriptor, 'added'));
}

export function getControls() {
  return [...controls.values()];
}

export function getControl(id) {
  return controls.get(id);
}

/** Subscribe to registry mutations (for dynamic panel rebuilds). */
export function onRegistryChange(fn) {
  listeners.push(fn);
}
