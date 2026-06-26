/**
 * Floating context menu for per-dot audio controls.
 * Scrollable panel built from SENSOR_CONTROL_DEFS.
 */

import {
  SENSOR_CONTROL_DEFS,
  getEffectiveSensorParams,
  snapshotSensorAudio,
} from '../audio/sensor-params.js';
import {
  getState,
  setSensorParam,
  setState,
} from '../state/app-state.js';
import {
  setSensorAudioParam,
  syncSensorParams,
  syncAllSensorParams,
} from '../audio/engine.js';

let menuEl       = null;
let currentId    = null;
let currentDotEl = null;

export function initDotControls() {
  menuEl = document.createElement('div');
  menuEl.id        = 'dot-controls';
  menuEl.className = [
    'fixed z-50 hidden',
    'bg-base-200 border border-base-300 rounded-xl shadow-2xl',
    'p-3 w-52 text-xs',
  ].join(' ');
  document.body.appendChild(menuEl);

  document.addEventListener('pointerdown', e => {
    if (!menuEl.contains(e.target) && !e.target.closest('.sensor-dot')) {
      hideMenu();
    }
  });
}

export function showMenu(dotId, dotEl) {
  currentId    = dotId;
  currentDotEl = dotEl;
  renderContent();
  positionMenu(dotEl);
  menuEl.classList.remove('hidden');
}

export function hideMenu() {
  currentId    = null;
  currentDotEl = null;
  menuEl?.classList.add('hidden');
}

export function updateMenuPosition() {
  if (currentDotEl && !menuEl.classList.contains('hidden')) {
    positionMenu(currentDotEl);
  }
}

function positionMenu(dotEl) {
  const r  = dotEl.getBoundingClientRect();
  const mw = 208;
  const mh = 420;
  let left = r.right + 10;
  let top  = r.top - 4;

  if (left + mw > window.innerWidth - 8) left = r.left - mw - 10;
  if (top + mh > window.innerHeight - 8) top = window.innerHeight - mh - 8;
  if (top < 8) top = 8;

  menuEl.style.left = `${left}px`;
  menuEl.style.top  = `${top}px`;
}

function renderContent() {
  const state  = getState();
  const sensor = state.sensors.find(s => s.id === currentId);
  if (!sensor || !menuEl) return;

  const p = getEffectiveSensorParams(sensor, state);

  const controlsHtml = SENSOR_CONTROL_DEFS.map(def => renderControl(def, p)).join('');

  menuEl.innerHTML = `
    <div class="flex items-center justify-between mb-2">
      <span class="font-semibold text-accent">Sensor ${currentId + 1}</span>
      <button id="dctl-close" class="btn btn-ghost btn-xs px-1">✕</button>
    </div>
    <div class="max-h-96 overflow-y-auto pr-1 -mr-1 space-y-0">
      ${controlsHtml}
    </div>
    <button id="dctl-apply-all" class="btn btn-outline btn-xs w-full mt-2">
      Apply to all sensors
    </button>
  `;

  menuEl.querySelector('#dctl-close').addEventListener('click', hideMenu);
  menuEl.querySelector('#dctl-apply-all').addEventListener('click', () => {
    const snap = snapshotSensorAudio(sensor);
    const state  = getState();
    setState({
      sensors: state.sensors.map(s => ({
        ...s,
        ...snap,
        id: s.id,
        x: s.x,
        y: s.y,
        placed: s.placed,
        useGlobal: false,
      })),
    });
    syncAllSensorParams();
    renderContent();
  });

  wireControls(p);
}

function renderControl(def, p) {
  const val = p[def.key];
  const id  = `dctl-${def.key}`;

  if (def.type === 'toggle') {
    return `
      <label class="flex items-center justify-between mb-2 cursor-pointer">
        <span class="text-base-content/70">${def.label}</span>
        <input id="${id}" type="checkbox" class="toggle toggle-xs toggle-accent"
          ${val ? 'checked' : ''}>
      </label>`;
  }

  if (def.type === 'select') {
    const opts = def.options.map(o =>
      `<option value="${o.value}" ${String(val) === String(o.value) ? 'selected' : ''}>${o.label}</option>`
    ).join('');
    return `
      <label class="block mb-1 text-base-content/70">${def.label}</label>
      <select id="${id}" class="select select-bordered select-xs w-full mb-2">${opts}</select>`;
  }

  const format = def.format ?? (v => String(v));
  return `
    <label class="flex justify-between mb-1">
      <span class="text-base-content/70">${def.label}</span>
      <span id="${id}-val" class="tabular-nums">${format(val)}</span>
    </label>
    <input id="${id}" type="range" class="range range-xs range-accent w-full mb-2"
      min="${def.min}" max="${def.max}" step="${def.step}" value="${val}">`;
}

function wireControls(p) {
  for (const def of SENSOR_CONTROL_DEFS) {
    const el = menuEl.querySelector(`#dctl-${def.key}`);
    if (!el) continue;

    if (def.type === 'toggle') {
      el.addEventListener('change', () => {
        const val = el.checked;
        setSensorParam(currentId, def.key, val);
        if (def.key === 'useGlobal') {
          syncSensorParams(currentId);
          renderContent();
          return;
        }
        setSensorAudioParam(currentId, def.key, val);
      });
    } else if (def.type === 'select') {
      el.addEventListener('change', () => {
        let val = el.value;
        if (def.key === 'octave') val = parseInt(val, 10);
        setSensorParam(currentId, def.key, val);
        setSensorAudioParam(currentId, def.key, val);
      });
    } else {
      const badge = menuEl.querySelector(`#dctl-${def.key}-val`);
      const format = def.format ?? (v => String(v));
      el.addEventListener('input', () => {
        const val = parseFloat(el.value);
        if (badge) badge.textContent = format(val);
        setSensorParam(currentId, def.key, val);
        setSensorAudioParam(currentId, def.key, val);
      });
    }
  }
}
