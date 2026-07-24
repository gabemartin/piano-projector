/**
 * Satellite + arrange-mode sidebar panel (SpecShot annotation #4).
 *
 * Visible only when patternEditMode === 'arrange'.
 * Provides per-satellite controls (size, fill, orbit radius, start angle,
 * speed multiplier) and Add / Remove actions.
 *
 * Arrange mode pauses the animation, silences audio, and freezes sensor
 * sampling. Exiting restores play state.
 */

import { getState, onStateChange, setPatternEditMode, setPatternSchema } from '../state/app-state.js';
import { TURNTABLE_SNAPSHOT } from '../animation/schema.js';

let _el = null;

export function initSatellitePanel(el) {
  _el = el;
  _render();
  onStateChange(_onStateChange);
}

function _getSchema() {
  return getState().patternSchema ?? TURNTABLE_SNAPSHOT;
}

function _patchSchema(fn) {
  const next = fn(structuredClone(_getSchema()));
  setPatternSchema(next);
}

// ── State sync ────────────────────────────────────────────────────────────────

let _lastMode = null;

function _onStateChange(s) {
  const mode = s.patternEditMode ?? 'play';
  if (mode !== _lastMode) {
    _lastMode = mode;
    _render();
    return;
  }
  // Re-render on schema changes when in arrange mode
  if (mode === 'arrange') {
    _render();
  }
}

// ── Render ────────────────────────────────────────────────────────────────────

function _render() {
  if (!_el) return;
  _el.innerHTML = '';
  const state = getState();
  const mode  = state.patternEditMode ?? 'play';
  if (mode !== 'arrange') return;

  const section = document.createElement('div');
  section.className = 'mb-4';

  // Header
  const header = document.createElement('div');
  header.className = 'flex items-center justify-between mb-2 px-1';

  const title = document.createElement('h3');
  title.className = 'text-xs font-semibold uppercase tracking-wider text-warning';
  title.textContent = 'Arrange Mode';
  header.appendChild(title);

  const playBtn = document.createElement('button');
  playBtn.className = 'btn btn-xs btn-success gap-1';
  playBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg> Play`;
  playBtn.title = 'Exit arrange mode and resume animation';
  playBtn.addEventListener('click', () => setPatternEditMode('play'));
  header.appendChild(playBtn);
  section.appendChild(header);

  // Hint
  const hint = document.createElement('p');
  hint.className = 'text-[10px] text-base-content/40 px-1 mb-3';
  hint.textContent = 'Animation paused. Adjust satellites, then press Play to resume.';
  section.appendChild(hint);

  // Turntable controls
  section.appendChild(_buildTurntableSection(state));

  // Satellite list
  const schema = _getSchema();
  const sats = schema.satellites ?? [];

  if (sats.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'text-[10px] text-base-content/30 px-1 mb-2';
    empty.textContent = 'No satellites. Add one below.';
    section.appendChild(empty);
  } else {
    const listTitle = document.createElement('p');
    listTitle.className = 'text-[10px] font-semibold uppercase tracking-wider text-base-content/40 px-1 mb-2';
    listTitle.textContent = 'Satellites';
    section.appendChild(listTitle);

    sats.forEach((sat, idx) => {
      section.appendChild(_buildSatelliteCard(sat, idx, sats.length));
    });
  }

  // Add / remove row
  const actions = document.createElement('div');
  actions.className = 'flex gap-2 px-1 mt-2';
  const addBtn = document.createElement('button');
  addBtn.className = 'btn btn-xs btn-outline flex-1';
  addBtn.textContent = '+ Add';
  addBtn.addEventListener('click', () => {
    _patchSchema(schema => {
      const n = (schema.satellites ?? []).length;
      schema.satellites = [...(schema.satellites ?? []), {
        id: `sat-${n}`,
        r: 4, fill: '#fff',
        orbitRadius: 1.0,
        startAngle: (n / Math.max(n + 1, 1)) * 360,
        speedMultiplier: 1,
      }];
      return schema;
    });
  });
  actions.appendChild(addBtn);

  const removeBtn = document.createElement('button');
  removeBtn.className = 'btn btn-xs btn-outline btn-error flex-1';
  removeBtn.textContent = '− Remove last';
  removeBtn.disabled = sats.length === 0;
  removeBtn.addEventListener('click', () => {
    _patchSchema(schema => {
      schema.satellites = (schema.satellites ?? []).slice(0, -1);
      return schema;
    });
  });
  actions.appendChild(removeBtn);
  section.appendChild(actions);

  _el.appendChild(section);
}

function _buildTurntableSection(state) {
  const schema = _getSchema();
  const tt = schema.turntable ?? {};
  const wrap = document.createElement('div');
  wrap.className = 'mb-3';

  const lbl = document.createElement('p');
  lbl.className = 'text-[10px] font-semibold uppercase tracking-wider text-base-content/40 px-1 mb-1';
  lbl.textContent = 'Turntable';
  wrap.appendChild(lbl);

  wrap.appendChild(_buildRange('Disc Size', tt.radius ?? 0.35, 0.1, 0.55, 0.01, v => {
    _patchSchema(s => { s.turntable = { ...s.turntable, radius: v }; return s; });
  }));
  wrap.appendChild(_buildRange('Ring Stroke', tt.strokeWidth ?? 2, 0.5, 20, 0.5, v => {
    _patchSchema(s => { s.turntable = { ...s.turntable, strokeWidth: v }; return s; });
  }, 'px'));

  // Fill toggle
  const hasFill = tt.fill && tt.fill !== 'none';
  const fillRow = document.createElement('div');
  fillRow.className = 'flex items-center gap-2 mb-2 px-1';
  const fillToggle = document.createElement('input');
  fillToggle.type = 'checkbox'; fillToggle.className = 'toggle toggle-xs toggle-accent'; fillToggle.checked = hasFill;
  fillToggle.addEventListener('change', () => {
    _patchSchema(s => { s.turntable = { ...s.turntable, fill: fillToggle.checked ? '#ffffff22' : 'none' }; return s; });
  });
  const fillLabel = document.createElement('span');
  fillLabel.className = 'text-[11px] text-base-content/70';
  fillLabel.textContent = 'Fill ring';
  fillRow.appendChild(fillLabel);
  fillRow.appendChild(fillToggle);
  wrap.appendChild(fillRow);

  return wrap;
}

function _buildSatelliteCard(sat, idx, total) {
  const card = document.createElement('div');
  card.className = 'bg-base-300/30 rounded-lg px-2 py-2 mb-2';

  const cardHeader = document.createElement('div');
  cardHeader.className = 'flex items-center justify-between mb-2';
  const cardTitle = document.createElement('span');
  cardTitle.className = 'text-[10px] font-semibold text-base-content/60';
  cardTitle.textContent = `Satellite ${idx + 1}`;
  cardHeader.appendChild(cardTitle);

  // Fill color
  const colorPicker = document.createElement('input');
  colorPicker.type = 'color';
  colorPicker.className = 'w-6 h-6 rounded border-0 cursor-pointer bg-transparent';
  colorPicker.value = sat.fill && sat.fill !== 'none' ? sat.fill.slice(0, 7) : '#ffffff';
  colorPicker.title = 'Satellite color';
  colorPicker.addEventListener('input', () => {
    _patchSchema(s => {
      if (s.satellites?.[idx]) s.satellites[idx].fill = colorPicker.value;
      return s;
    });
  });
  cardHeader.appendChild(colorPicker);
  card.appendChild(cardHeader);

  card.appendChild(_buildRange('Size', sat.r ?? 4, 1, 20, 0.5, v => {
    _patchSchema(s => { if (s.satellites?.[idx]) s.satellites[idx].r = v; return s; });
  }, 'px'));

  card.appendChild(_buildRange('Orbit', sat.orbitRadius ?? 1, 0.2, 2, 0.05, v => {
    _patchSchema(s => { if (s.satellites?.[idx]) s.satellites[idx].orbitRadius = v; return s; });
  }));

  card.appendChild(_buildRange('Angle', sat.startAngle ?? 0, 0, 360, 1, v => {
    _patchSchema(s => { if (s.satellites?.[idx]) s.satellites[idx].startAngle = v; return s; });
  }, '°'));

  card.appendChild(_buildRange('Speed ×', sat.speedMultiplier ?? 1, 0.1, 5, 0.1, v => {
    _patchSchema(s => { if (s.satellites?.[idx]) s.satellites[idx].speedMultiplier = v; return s; });
  }));

  return card;
}

// ── Generic range row ─────────────────────────────────────────────────────────

function _buildRange(label, value, min, max, step, onChange, suffix = '') {
  const wrap = document.createElement('div');
  wrap.className = 'mb-1.5';
  const fmt = suffix === 'px'
    ? v => `${v.toFixed(1)}px`
    : suffix === '°'
      ? v => `${Math.round(v)}°`
      : v => v.toFixed(2);

  const lbl = document.createElement('label');
  lbl.className = 'flex justify-between text-[11px] text-base-content/70 mb-0.5';
  const badge = document.createElement('span');
  badge.className = 'tabular-nums';
  badge.textContent = fmt(value);
  lbl.innerHTML = `<span>${label}</span>`;
  lbl.appendChild(badge);
  wrap.appendChild(lbl);

  const inp = document.createElement('input');
  inp.type = 'range'; inp.className = 'range range-xs range-accent w-full';
  inp.min = min; inp.max = max; inp.step = step; inp.value = value;
  inp.addEventListener('input', () => {
    const v = parseFloat(inp.value);
    badge.textContent = fmt(v);
    onChange(v);
  });
  wrap.appendChild(inp);
  return wrap;
}
