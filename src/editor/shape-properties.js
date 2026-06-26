/**
 * Property panel for the selected shape in the pattern editor.
 */

import { getState } from '../state/app-state.js';
import { mutatePatternSchema } from '../patterns/manager.js';
import { getEditorState } from './editor-state.js';

export function renderShapeProperties(container, { onDelete, onAdd }) {
  const { selectedId } = getEditorState();
  const schema         = getState().patternSchema;
  const shape          = schema?.shapes?.find(s => s.id === selectedId) ?? null;

  container.innerHTML = '';

  const header = document.createElement('div');
  header.className = 'text-xs font-semibold uppercase tracking-wider text-base-content/50 mb-2';
  header.textContent = shape ? `Selected: ${capitalize(shape.type)}` : 'No shape selected';
  container.appendChild(header);

  if (shape) {
    container.appendChild(buildRange('Stroke', shape.strokeWidth ?? 1.5, 0.5, 8, 0.25, v => {
      updateShape(selectedId, s => { s.strokeWidth = v; });
    }, 'px'));

    if (shape.type === 'line') {
      const len = lineLength(shape);
      container.appendChild(buildRange('Length', len, 0.1, 1.5, 0.05, v => {
        updateShape(selectedId, s => scaleLine(s, v));
      }, '%', v => `${Math.round(v * 100)}%`));
    }

    if (shape.type === 'circle') {
      container.appendChild(buildRange('Radius', shape.r ?? 0.15, 0.05, 0.8, 0.01, v => {
        updateShape(selectedId, s => { s.r = v; });
      }));
    }

    container.appendChild(buildToggle('On disc', shape.onTurntable !== false, v => {
      updateShape(selectedId, s => { s.onTurntable = v; });
    }));
  }

  const actions = document.createElement('div');
  actions.className = 'flex gap-2 mt-3';

  const addBtn = document.createElement('button');
  addBtn.className   = 'btn btn-outline btn-xs flex-1';
  addBtn.textContent = '+ Add';
  addBtn.addEventListener('click', () => onAdd?.());
  actions.appendChild(addBtn);

  const delBtn = document.createElement('button');
  delBtn.className   = 'btn btn-outline btn-xs btn-error flex-1';
  delBtn.textContent = 'Delete';
  delBtn.disabled    = !shape;
  delBtn.addEventListener('click', () => onDelete?.(selectedId));
  actions.appendChild(delBtn);

  container.appendChild(actions);
}

function buildRange(label, value, min, max, step, onChange, suffix = '', format) {
  const wrap = document.createElement('div');
  wrap.className = 'form-control mb-2';

  const lbl = document.createElement('label');
  lbl.className = 'label py-0';
  const fmt = format ?? (v => suffix === 'px' ? `${v.toFixed(1)}px` : v.toFixed(2));
  lbl.innerHTML = `<span class="label-text text-xs">${label}</span>
    <span class="label-text-alt tabular-nums">${fmt(value)}</span>`;

  const input = document.createElement('input');
  input.type      = 'range';
  input.className = 'range range-xs range-accent';
  input.min = min; input.max = max; input.step = step; input.value = value;

  const badge = lbl.querySelector('.label-text-alt');
  input.addEventListener('input', () => {
    const v = parseFloat(input.value);
    badge.textContent = fmt(v);
    onChange(v);
  });

  wrap.appendChild(lbl);
  wrap.appendChild(input);
  return wrap;
}

function buildToggle(label, checked, onChange) {
  const wrap = document.createElement('label');
  wrap.className = 'label cursor-pointer justify-start gap-3 py-1 mb-2';
  wrap.innerHTML = `<span class="label-text text-xs">${label}</span>`;
  const input = document.createElement('input');
  input.type      = 'checkbox';
  input.className = 'toggle toggle-xs toggle-accent';
  input.checked   = checked;
  input.addEventListener('change', () => onChange(input.checked));
  wrap.appendChild(input);
  return wrap;
}

function updateShape(id, fn) {
  mutatePatternSchema(schema => {
    const shape = schema.shapes?.find(s => s.id === id);
    if (shape) fn(shape);
    return schema;
  });
}

function lineLength(shape) {
  const dx = shape.x2 - shape.x1;
  const dy = shape.y2 - shape.y1;
  return Math.sqrt(dx * dx + dy * dy);
}

function scaleLine(shape, newLen) {
  const dx = shape.x2 - shape.x1;
  const dy = shape.y2 - shape.y1;
  const cur = Math.sqrt(dx * dx + dy * dy) || 1;
  const s   = newLen / cur;
  shape.x2  = shape.x1 + dx * s;
  shape.y2  = shape.y1 + dy * s;
}

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
