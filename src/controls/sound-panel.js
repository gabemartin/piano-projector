/**
 * Fixed sidebar sound workspace (SpecShot annotation #1).
 *
 * Layout:
 *   [Sound Workspace header]
 *   [12-row sensor list — color badge, label, mute/solo, level bar]
 *   [Detail panel — full SENSOR_CONTROL_DEFS for selected sensor]
 *
 * Level bars update via a rAF loop from overlay's _activeMap without
 * touching shared state (purely visual).
 */

import {
  SENSOR_CONTROL_DEFS,
  SENSOR_DOT_COLORS,
  getEffectiveSensorParams,
} from '../audio/sensor-params.js';
import {
  getState,
  setSensorParam,
  onStateChange,
  setSelectedSensorId,
} from '../state/app-state.js';
import {
  setSensorAudioParam,
  syncSensorParams,
  syncAllSensorParams,
} from '../audio/engine.js';
import { getSensorActive } from '../sensors/overlay.js';
import { rebuildFromState } from '../sensors/overlay.js';
import { setState } from '../state/app-state.js';
import { snapshotSensorAudio } from '../audio/sensor-params.js';

let _el        = null;
let _listEl    = null;
let _detailEl  = null;
let _levelEls  = [];
let _rafId     = null;
let _saveHandler = null; // injected from main.js

export function initSoundPanel(el, { onSave } = {}) {
  _el = el;
  _saveHandler = onSave ?? null;
  render();
  _startLevelLoop();
  onStateChange(_onStateChange);
}

// ── State sync ────────────────────────────────────────────────────────────────

let _prevSelectedId = undefined;

function _onStateChange(s) {
  if (s.selectedSensorId !== _prevSelectedId) {
    _prevSelectedId = s.selectedSensorId;
    _renderDetail(s.selectedSensorId);
    _highlightRow(s.selectedSensorId);
  }
  // Refresh mute/solo badges without full re-render
  _syncMuteSoloBadges(s);
}

// ── Full render ───────────────────────────────────────────────────────────────

function render() {
  if (!_el) return;
  _levelEls = [];
  _el.innerHTML = '';

  const section = document.createElement('div');
  section.className = 'mb-4';

  // Header
  const header = document.createElement('div');
  header.className = 'flex items-center justify-between mb-2 px-1';
  const title = document.createElement('h3');
  title.className = 'text-xs font-semibold uppercase tracking-wider text-base-content/50';
  title.textContent = 'Sounds';
  header.appendChild(title);
  if (_saveHandler) {
    const saveBtn = document.createElement('button');
    saveBtn.className = 'btn btn-xs btn-success gap-1';
    saveBtn.title = 'Save current state as preset';
    saveBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg> Save`;
    saveBtn.addEventListener('click', _saveHandler);
    header.appendChild(saveBtn);
  }
  section.appendChild(header);

  // Sensor list
  _listEl = document.createElement('div');
  _listEl.className = 'space-y-0.5 mb-3';

  const state = getState();
  for (let i = 0; i < 12; i++) {
    const row = _buildSensorRow(i, state);
    _listEl.appendChild(row);
  }
  section.appendChild(_listEl);

  // Detail panel
  _detailEl = document.createElement('div');
  _detailEl.className = 'sound-detail-panel';
  _renderDetail(state.selectedSensorId);
  section.appendChild(_detailEl);

  _el.appendChild(section);
}

function _buildSensorRow(id, state) {
  const color  = SENSOR_DOT_COLORS[id] ?? '#fff';
  const sensor = state.sensors[id];
  const p      = getEffectiveSensorParams(sensor, state);
  const isSelected = state.selectedSensorId === id;

  const row = document.createElement('div');
  row.className = `sound-sensor-row flex items-center gap-1.5 px-1.5 py-1 rounded cursor-pointer ${isSelected ? 'sound-sensor-row--selected' : ''}`;
  row.dataset.sensorId = id;
  row.addEventListener('click', () => {
    setSelectedSensorId(id);
  });

  // Color badge
  const badge = document.createElement('span');
  badge.className = 'sound-sensor-badge flex-shrink-0 rounded-full';
  badge.style.width           = '8px';
  badge.style.height          = '8px';
  badge.style.backgroundColor = color;
  badge.style.boxShadow       = `0 0 4px ${color}80`;
  row.appendChild(badge);

  // Label
  const label = document.createElement('span');
  label.className = 'text-[10px] font-bold tabular-nums w-5 flex-shrink-0 text-base-content/60';
  label.textContent = `S${id + 1}`;
  row.appendChild(label);

  // Mute button
  const muteBtn = document.createElement('button');
  muteBtn.className = `btn btn-xs px-1 h-5 min-h-0 sound-mute-btn ${p.mute ? 'btn-error' : 'btn-ghost text-base-content/30'}`;
  muteBtn.textContent = 'M';
  muteBtn.title = 'Mute';
  muteBtn.dataset.sensorMuteId = id;
  muteBtn.addEventListener('click', e => {
    e.stopPropagation();
    const newMute = !getEffectiveSensorParams(getState().sensors[id], getState()).mute;
    setSensorParam(id, 'mute', newMute);
    setSensorAudioParam(id, 'mute', newMute);
  });
  row.appendChild(muteBtn);

  // Solo button
  const soloBtn = document.createElement('button');
  soloBtn.className = `btn btn-xs px-1 h-5 min-h-0 sound-solo-btn ${p.solo ? 'btn-warning' : 'btn-ghost text-base-content/30'}`;
  soloBtn.textContent = 'S';
  soloBtn.title = 'Solo';
  soloBtn.dataset.sensorSoloId = id;
  soloBtn.addEventListener('click', e => {
    e.stopPropagation();
    const newSolo = !getEffectiveSensorParams(getState().sensors[id], getState()).solo;
    setSensorParam(id, 'solo', newSolo);
    setSensorAudioParam(id, 'solo', newSolo);
  });
  row.appendChild(soloBtn);

  // Level bar track
  const track = document.createElement('div');
  track.className = 'flex-1 h-1.5 rounded-full bg-base-content/10 overflow-hidden';
  const bar = document.createElement('div');
  bar.className = 'sound-level-bar h-full rounded-full transition-none';
  bar.style.backgroundColor = color;
  bar.style.width = '0%';
  bar.style.opacity = '0';
  track.appendChild(bar);
  row.appendChild(track);

  _levelEls[id] = bar;
  return row;
}

// ── Level meter rAF loop ──────────────────────────────────────────────────────

function _startLevelLoop() {
  if (_rafId) cancelAnimationFrame(_rafId);
  function loop() {
    for (let i = 0; i < 12; i++) {
      const bar = _levelEls[i];
      if (!bar) continue;
      const active = getSensorActive(i);
      // Simple on/off glow – could expand to peak-hold later
      bar.style.opacity = active ? '1' : '0.15';
      bar.style.width   = active ? '100%' : '20%';
    }
    _rafId = requestAnimationFrame(loop);
  }
  _rafId = requestAnimationFrame(loop);
}

export function destroySoundPanel() {
  if (_rafId) cancelAnimationFrame(_rafId);
  _rafId = null;
}

// ── Row highlight sync ────────────────────────────────────────────────────────

function _highlightRow(selectedId) {
  if (!_listEl) return;
  _listEl.querySelectorAll('.sound-sensor-row').forEach(row => {
    const id = parseInt(row.dataset.sensorId, 10);
    row.classList.toggle('sound-sensor-row--selected', id === selectedId);
  });
}

function _syncMuteSoloBadges(s) {
  if (!_listEl) return;
  for (let i = 0; i < 12; i++) {
    const sensor = s.sensors[i];
    if (!sensor) continue;
    const p = getEffectiveSensorParams(sensor, s);

    const muteBtn = _listEl.querySelector(`[data-sensor-mute-id="${i}"]`);
    if (muteBtn) {
      muteBtn.className = `btn btn-xs px-1 h-5 min-h-0 sound-mute-btn ${p.mute ? 'btn-error' : 'btn-ghost text-base-content/30'}`;
    }
    const soloBtn = _listEl.querySelector(`[data-sensor-solo-id="${i}"]`);
    if (soloBtn) {
      soloBtn.className = `btn btn-xs px-1 h-5 min-h-0 sound-solo-btn ${p.solo ? 'btn-warning' : 'btn-ghost text-base-content/30'}`;
    }
  }
}

// ── Detail panel ──────────────────────────────────────────────────────────────

function _renderDetail(selectedId) {
  if (!_detailEl) return;
  _detailEl.innerHTML = '';

  if (selectedId === null || selectedId === undefined) {
    const hint = document.createElement('p');
    hint.className = 'text-[10px] text-base-content/30 px-1 mb-2';
    hint.textContent = 'Click a sensor to edit its sound.';
    _detailEl.appendChild(hint);
    return;
  }

  const state  = getState();
  const sensor = state.sensors[selectedId];
  if (!sensor) return;
  const p = getEffectiveSensorParams(sensor, state);
  const color = SENSOR_DOT_COLORS[selectedId] ?? '#fff';

  // Detail header
  const dHeader = document.createElement('div');
  dHeader.className = 'flex items-center justify-between mb-2 px-1';
  const dTitle = document.createElement('span');
  dTitle.className = 'text-xs font-semibold';
  dTitle.style.color = color;
  dTitle.textContent = `Sensor ${selectedId + 1}`;
  dHeader.appendChild(dTitle);
  const applyAllBtn = document.createElement('button');
  applyAllBtn.className = 'btn btn-xs btn-ghost text-base-content/50';
  applyAllBtn.textContent = 'Apply all';
  applyAllBtn.title = 'Copy these settings to all sensors';
  applyAllBtn.addEventListener('click', () => {
    const snap = snapshotSensorAudio(sensor);
    setState({
      sensors: getState().sensors.map(s => ({
        ...s, ...snap, id: s.id, x: s.x, y: s.y, placed: s.placed, useGlobal: false,
      })),
    });
    syncAllSensorParams();
  });
  dHeader.appendChild(applyAllBtn);
  _detailEl.appendChild(dHeader);

  // Scrollable controls
  const scroll = document.createElement('div');
  scroll.className = 'max-h-64 overflow-y-auto pr-1 space-y-0';

  for (const def of SENSOR_CONTROL_DEFS) {
    scroll.appendChild(_buildDetailControl(def, p, selectedId));
  }
  _detailEl.appendChild(scroll);
}

function _buildDetailControl(def, p, sensorId) {
  const val = p[def.key];
  const wrap = document.createElement('div');

  if (def.type === 'toggle') {
    wrap.className = 'flex items-center justify-between py-1.5 cursor-pointer';
    wrap.innerHTML = `<span class="text-[11px] text-base-content/70">${def.label}</span>`;
    const inp = document.createElement('input');
    inp.type = 'checkbox';
    inp.className = 'toggle toggle-xs toggle-accent';
    inp.checked = !!val;
    inp.addEventListener('change', () => {
      setSensorParam(sensorId, def.key, inp.checked);
      if (def.key === 'useGlobal') {
        syncSensorParams(sensorId);
        _renderDetail(sensorId);
        return;
      }
      setSensorAudioParam(sensorId, def.key, inp.checked);
    });
    wrap.appendChild(inp);
    return wrap;
  }

  if (def.type === 'select') {
    wrap.className = 'mb-2';
    const lbl = document.createElement('label');
    lbl.className = 'block text-[11px] text-base-content/70 mb-0.5';
    lbl.textContent = def.label;
    wrap.appendChild(lbl);
    const sel = document.createElement('select');
    sel.className = 'select select-bordered select-xs w-full';
    for (const opt of def.options ?? []) {
      const o = document.createElement('option');
      o.value = opt.value;
      o.textContent = opt.label;
      if (String(val) === String(opt.value)) o.selected = true;
      sel.appendChild(o);
    }
    sel.addEventListener('change', () => {
      let v = sel.value;
      if (def.key === 'octave') v = parseInt(v, 10);
      setSensorParam(sensorId, def.key, v);
      setSensorAudioParam(sensorId, def.key, v);
    });
    wrap.appendChild(sel);
    return wrap;
  }

  // Range
  const fmt = def.format ?? (v => String(v));
  wrap.className = 'mb-1.5';
  const lbl = document.createElement('label');
  lbl.className = 'flex justify-between text-[11px] text-base-content/70 mb-0.5';
  lbl.innerHTML = `<span>${def.label}</span><span class="tabular-nums detail-val-${def.key}">${fmt(val)}</span>`;
  wrap.appendChild(lbl);
  const inp = document.createElement('input');
  inp.type = 'range'; inp.className = 'range range-xs range-accent w-full';
  inp.min = def.min; inp.max = def.max; inp.step = def.step; inp.value = val;
  inp.addEventListener('input', () => {
    const v = parseFloat(inp.value);
    const badge = wrap.querySelector(`.detail-val-${def.key}`);
    if (badge) badge.textContent = fmt(v);
    setSensorParam(sensorId, def.key, v);
    setSensorAudioParam(sensorId, def.key, v);
  });
  wrap.appendChild(inp);
  return wrap;
}
