/**
 * Property panel for the selected shape in the pattern editor.
 * SpecShot annotation #3: bigger stroke, fill option, rotation, tilt.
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
    // Stroke width — expanded to 20 to allow bold statement lines
    container.appendChild(buildRange('Stroke', shape.strokeWidth ?? 1.5, 0.5, 20, 0.25, v => {
      updateShape(selectedId, s => { s.strokeWidth = v; });
    }, 'px'));

    // Fill color (circle, rect, arc shapes)
    if (['circle', 'rect', 'arc'].includes(shape.type)) {
      container.appendChild(buildColorRow('Fill', shape.fill ?? 'none', v => {
        updateShape(selectedId, s => { s.fill = v; });
      }));
    }

    if (shape.type === 'line') {
      const len = lineLength(shape);
      container.appendChild(buildRange('Length', len, 0.1, 2, 0.05, v => {
        updateShape(selectedId, s => scaleLine(s, v));
      }, '%', v => `${Math.round(v * 100)}%`));

      // Tilt — rotate the line around its midpoint
      container.appendChild(buildRange('Tilt', shape.tiltDeg ?? 0, -180, 180, 1, v => {
        updateShape(selectedId, s => applyLineTilt(s, v));
      }, '°', v => `${Math.round(v)}°`));
    }

    if (shape.type === 'circle') {
      container.appendChild(buildRange('Radius', shape.r ?? 0.15, 0.05, 0.8, 0.01, v => {
        updateShape(selectedId, s => { s.r = v; });
      }));
    }

    // Rotation — spin the shape around its anchor point
    container.appendChild(buildRange('Rotation', shape.rotation ?? 0, -180, 180, 1, v => {
      updateShape(selectedId, s => { s.rotation = v; });
    }, '°', v => `${Math.round(v)}°`));

    // Opacity
    container.appendChild(buildRange('Opacity', shape.opacity ?? 1, 0, 1, 0.05, v => {
      updateShape(selectedId, s => { s.opacity = v; });
    }, '', v => v.toFixed(2)));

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

function buildColorRow(label, current, onChange) {
  const wrap = document.createElement('div');
  wrap.className = 'form-control mb-2';

  const hasFill = current && current !== 'none';

  const row = document.createElement('div');
  row.className = 'flex items-center gap-2';

  const toggle = document.createElement('input');
  toggle.type = 'checkbox'; toggle.className = 'toggle toggle-xs toggle-accent'; toggle.checked = hasFill;

  const colorInput = document.createElement('input');
  colorInput.type = 'color';
  colorInput.className = 'w-7 h-7 rounded border-0 cursor-pointer bg-transparent';
  colorInput.value = (hasFill && /^#/.test(current)) ? current.slice(0, 7) : '#ffffff';
  colorInput.disabled = !hasFill;

  const lbl = document.createElement('span');
  lbl.className = 'label-text text-xs';
  lbl.textContent = label;

  toggle.addEventListener('change', () => {
    colorInput.disabled = !toggle.checked;
    onChange(toggle.checked ? colorInput.value : 'none');
  });
  colorInput.addEventListener('input', () => {
    if (toggle.checked) onChange(colorInput.value);
  });

  row.append(lbl, toggle, colorInput);
  wrap.appendChild(row);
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

/** Rotate a line segment around its midpoint by tiltDeg degrees. */
function applyLineTilt(shape, tiltDeg) {
  const mx = (shape.x1 + shape.x2) / 2;
  const my = (shape.y1 + shape.y2) / 2;
  const rad = (tiltDeg * Math.PI) / 180;
  const dx  = shape.x2 - mx;
  const dy  = shape.y2 - my;
  const len = Math.sqrt(dx * dx + dy * dy);
  // Determine original angle and add tilt
  const origAngle = Math.atan2(shape.y2 - shape.y1, shape.x2 - shape.x1);
  const curAngle  = origAngle; // store tiltDeg on the shape for idempotent re-apply
  shape.tiltDeg = tiltDeg;
  const baseAngle = Math.atan2(shape.y2 - shape.y1, shape.x2 - shape.x1) - ((shape._prevTilt ?? 0) * Math.PI / 180);
  shape._prevTilt = tiltDeg;
  const newAngle  = baseAngle + rad;
  shape.x1 = mx - Math.cos(newAngle) * len;
  shape.y1 = my - Math.sin(newAngle) * len;
  shape.x2 = mx + Math.cos(newAngle) * len;
  shape.y2 = my + Math.sin(newAngle) * len;
}

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
