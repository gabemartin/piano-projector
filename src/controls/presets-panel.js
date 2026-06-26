/**
 * Presets panel — saves and restores animation, audio, and full sensor snapshots.
 * Each preset is a randomly styled toy button in a 3-column grid.
 */

import { snapshotSensor } from '../audio/sensor-params.js';
import { getState, setState } from '../state/app-state.js';
import { getControls } from './registry.js';
import { renderPanel } from './render-panel.js';
import { rebuildFromState } from '../sensors/overlay.js';
import { syncAllSensorParams, syncGlobalReverb } from '../audio/engine.js';
import { SCALE_NAMES } from '../audio/scales.js';
import {
  generatePresetLook,
  ensurePresetLook,
  iconSvg,
  shapeRadius,
  contrastColor,
  shadowColor,
} from './preset-looks.js';

const STORAGE_KEY = 'piano-projector:presets:v1';

const ICON_SAVE = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>`;

let _panelEl = null;

export function initPresetsPanel(el) {
  _panelEl = el;
  renderPresets();
}

function loadPresets() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
  } catch {
    return [];
  }
}

function persistPresets(presets) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
}

export function renderPresets() {
  if (!_panelEl) return;

  const presets = loadPresets();

  _panelEl.innerHTML = `
    <div class="mb-4 mt-2">
      <h3 class="text-xs font-semibold uppercase tracking-wider text-base-content/50 mb-2 px-1">Presets</h3>
      <button id="btn-save-preset" class="btn btn-success btn-sm w-full gap-1">
        ${ICON_SAVE} Save Current
      </button>
      <div id="presets-list" class="mt-3 grid grid-cols-3 gap-2">
        ${presets.length === 0
          ? '<p class="text-xs opacity-40 px-1 col-span-3">No presets yet</p>'
          : presets.map(presetButtonHtml).join('')}
      </div>
    </div>
  `;

  _panelEl.querySelector('#btn-save-preset')?.addEventListener('click', handleSave);

  _panelEl.querySelectorAll('[data-apply-id]').forEach(el => {
    el.addEventListener('click', () => applyPreset(el.dataset.applyId));
  });
}

function presetButtonHtml(preset) {
  const label = preset.name ?? buildPresetName(preset);
  const look  = ensurePresetLook(preset);
  const fg    = contrastColor(look.color);
  const lip   = shadowColor(look.color);

  return `
    <button
      type="button"
      class="preset-toy-btn h-11 min-h-11 w-full flex items-center justify-center cursor-pointer"
      data-apply-id="${preset.id}"
      title="${escHtml(label)}"
      aria-label="${escHtml(label)}"
      style="
        background-color: ${look.color};
        color: ${fg};
        border-radius: ${shapeRadius(look.shape)};
        box-shadow: 0 4px 0 ${lip};
        --preset-shadow: ${lip};
      "
    >${iconSvg(look.icon, 20)}</button>
  `;
}

function snapshotSensors(sensors) {
  return sensors.map(snapshotSensor);
}

function buildPresetName(presetOrAnimation, audio) {
  if (presetOrAnimation?.animation) {
    return buildPresetName(presetOrAnimation.animation, presetOrAnimation.audio);
  }
  const animation = presetOrAnimation;
  const speed    = Number(animation.speed).toFixed(2);
  const duration = Number(animation.duration).toFixed(1);
  const scale    = SCALE_NAMES[audio.scale] ?? audio.scale;
  return `${speed}×${duration}s · ${audio.baseNote} · ${scale}`;
}

function handleSave() {
  const presets = loadPresets();
  const { animation, audio, sensors } = getState();
  const id = crypto.randomUUID();

  presets.push({
    id,
    name: buildPresetName(animation, audio),
    look: generatePresetLook(id),
    animation: { ...animation },
    audio:     { ...audio },
    sensors:   snapshotSensors(sensors),
  });

  persistPresets(presets);
  renderPresets();
}

function applyPreset(id) {
  const preset = loadPresets().find(p => p.id === id);
  if (!preset) return;

  const partial = {
    animation: { ...preset.animation },
    audio:     { ...preset.audio },
  };
  if (preset.sensors?.length) {
    partial.sensors = snapshotSensors(preset.sensors);
  }

  setState(partial);

  const state = getState();
  for (const ctrl of getControls()) {
    if (typeof ctrl.getValue !== 'function' || typeof ctrl.onChange !== 'function') continue;
    ctrl.onChange(ctrl.getValue(state), state);
  }

  rebuildFromState();
  syncAllSensorParams();
  syncGlobalReverb();
  renderPanel();
}

function escHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
