/**
 * Renders 12 draggable sensor dots overlaid on the animation canvas.
 *
 * After Reset, dots are cleared and placement mode activates — tap the stage
 * to place sensors one at a time (Sensor 1, then 2, … 12).
 */

import { getState, setSensorPosition, placeSensor, resetSensorsDeterministic, setSelectedSensorId } from '../state/app-state.js';
import { SENSOR_DOT_COLORS } from '../audio/sensor-params.js';
import { showMenu, hideMenu, updateMenuPosition } from './dot-controls.js';
import { silenceAll } from '../audio/engine.js';

const DOT_SIZE   = 18;
const DOT_RADIUS = DOT_SIZE / 2;

let containerEl    = null;
let dots           = [];
let selectedId     = null;
let placementMode  = false;

// Per-sensor active state read by the sound panel level meters.
const _activeMap = new Array(12).fill(false);
export function getSensorActive(id) { return _activeMap[id] ?? false; }

export function initOverlay(el) {
  containerEl = el;
  containerEl.style.position = 'relative';

  rebuildFromState();

  containerEl.addEventListener('pointerdown', e => {
    if (e.target.closest('.sensor-dot')) return;

    if (placementMode) {
      e.preventDefault();
      placeNextSensorAt(e.clientX, e.clientY);
      return;
    }

    deselectAll();
  });
}

export function setDotActive(id, active) {
  const dot = dots[id];
  _activeMap[id] = active;
  if (!dot) return;
  dot.el.classList.toggle('active', active);
}

export function repositionAll() {
  updateMenuPosition();
}

export function syncFromState() {
  rebuildFromState();
}

/** Remove all dots from the stage, reset sensors to deterministic profiles, and enter tap-to-place mode. */
export function resetAllSensors() {
  deselectAll();
  silenceAll();
  resetSensorsDeterministic();
  rebuildFromState();
}

export function rebuildFromState() {
  deselectAll();

  for (const d of dots) {
    d?.el?.remove();
  }
  dots = [];

  const state = getState();
  const sensors = Array.isArray(state.sensors) ? state.sensors : [];
  for (const s of sensors) {
    if (s.placed !== false) {
      dots[s.id] = createDot(s.id, s.x, s.y);
    }
  }

  const anyUnplaced = state.sensors.some(s => s.placed === false);
  if (anyUnplaced) {
    enterPlacementMode();
  } else {
    exitPlacementMode();
  }
}

// ── Selection ─────────────────────────────────────────────────────────────────

function selectDot(id) {
  if (selectedId !== null && dots[selectedId]) {
    dots[selectedId].el.classList.remove('selected');
  }
  selectedId = id;
  dots[id].el.classList.add('selected');
  showMenu(id, dots[id].el);
  setSelectedSensorId(id);
}

function deselectAll() {
  if (selectedId !== null && dots[selectedId]) {
    dots[selectedId].el.classList.remove('selected');
  }
  selectedId = null;
  hideMenu();
  setSelectedSensorId(null);
}

// ── Placement mode ────────────────────────────────────────────────────────────

function enterPlacementMode() {
  placementMode = true;
  containerEl?.classList.add('placement-mode');
  if (containerEl) containerEl.style.cursor = 'crosshair';
}

function exitPlacementMode() {
  placementMode = false;
  containerEl?.classList.remove('placement-mode');
  if (containerEl) containerEl.style.cursor = '';
}

function findNextUnplacedId() {
  for (const s of getState().sensors) {
    if (s.placed === false) return s.id;
  }
  return null;
}

function placeNextSensorAt(clientX, clientY) {
  const id = findNextUnplacedId();
  if (id === null) {
    exitPlacementMode();
    return;
  }

  const rect = containerEl.getBoundingClientRect();
  const nx   = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  const ny   = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));

  placeSensor(id, nx, ny);
  dots[id] = createDot(id, nx, ny);

  if (findNextUnplacedId() === null) {
    exitPlacementMode();
  }
}

// ── Internal ──────────────────────────────────────────────────────────────────

function createDot(id, nx, ny) {
  const color = SENSOR_DOT_COLORS[id] ?? 'var(--color-accent)';
  const el = document.createElement('div');
  el.className = 'sensor-dot absolute rounded-full border-2 cursor-grab z-10';
  el.style.width   = `${DOT_SIZE}px`;
  el.style.height  = `${DOT_SIZE}px`;
  el.style.borderColor = color;
  el.style.background  = `${color}33`; // 20% alpha
  el.style.setProperty('--sensor-color', color);
  el.dataset.id = id;
  el.title      = `Sensor ${id + 1}`;

  const label = document.createElement('span');
  label.className   = 'absolute inset-0 flex items-center justify-center text-[8px] font-bold leading-none pointer-events-none';
  label.style.color = color;
  label.textContent = id + 1;
  el.appendChild(label);

  containerEl.appendChild(el);

  const entry = { el, id, nx, ny };
  positionDot(entry, nx, ny);
  attachDrag(entry);
  return entry;
}

function positionDot(dot, nx, ny) {
  dot.nx = nx;
  dot.ny = ny;
  dot.el.style.left = `calc(${nx * 100}% - ${DOT_RADIUS}px)`;
  dot.el.style.top  = `calc(${ny * 100}% - ${DOT_RADIUS}px)`;
}

function attachDrag(dot) {
  let startPx, startPy, startNx, startNy;

  dot.el.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    dot.el.setPointerCapture(e.pointerId);
    document.body.classList.add('dragging');
    dot.el.style.cursor = 'grabbing';

    startPx = e.clientX;
    startPy = e.clientY;
    startNx = dot.nx;
    startNy = dot.ny;

    selectDot(dot.id);

    const onMove = me => {
      const rect = containerEl.getBoundingClientRect();
      const nx   = Math.max(0, Math.min(1, startNx + (me.clientX - startPx) / rect.width));
      const ny   = Math.max(0, Math.min(1, startNy + (me.clientY - startPy) / rect.height));
      positionDot(dot, nx, ny);
      updateMenuPosition();
    };

    const onUp = () => {
      document.body.classList.remove('dragging');
      dot.el.style.cursor = 'grab';
      dot.el.removeEventListener('pointermove', onMove);
      dot.el.removeEventListener('pointerup',   onUp);
      setSensorPosition(dot.id, dot.nx, dot.ny);
    };

    dot.el.addEventListener('pointermove', onMove);
    dot.el.addEventListener('pointerup',   onUp);
  });
}
