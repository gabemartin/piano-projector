/**
 * Preset storage and apply logic — shared by the tray and timeline player.
 * Extracted from the retired presets-panel.js.
 */

import { snapshotSensor } from '../audio/sensor-params.js';
import { getState, setState } from '../state/app-state.js';
import { getControls } from './registry.js';
import { renderPanel } from './render-panel.js';
import { rebuildFromState } from '../sensors/overlay.js';
import { syncAllSensorParams, syncGlobalReverb } from '../audio/engine.js';
import { SCALE_NAMES } from '../audio/scales.js';
import { generatePresetLook } from './preset-looks.js';

const STORAGE_KEY = 'piano-projector:presets:v1';

export function loadPresets() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
  } catch {
    return [];
  }
}

export function persistPresets(presets) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
}

export function getPresetById(id) {
  return loadPresets().find(p => p.id === id) ?? null;
}

export function deletePreset(id) {
  persistPresets(loadPresets().filter(p => p.id !== id));
}

function snapshotSensors(sensors) {
  return sensors.map(snapshotSensor);
}

function buildPresetName(animation, audio) {
  const speed    = Number(animation.speed).toFixed(2);
  const duration = Number(animation.duration).toFixed(1);
  const scale    = SCALE_NAMES[audio.scale] ?? audio.scale;
  return `${speed}×${duration}s · ${audio.baseNote} · ${scale}`;
}

export function saveCurrentPreset() {
  const presets = loadPresets();
  const { animation, audio, sensors } = getState();
  const id = crypto.randomUUID();
  presets.push({
    id,
    name:      buildPresetName(animation, audio),
    look:      generatePresetLook(id),
    animation: { ...animation },
    audio:     { ...audio },
    sensors:   snapshotSensors(sensors),
  });
  persistPresets(presets);
  return id;
}

/**
 * Apply a preset object to the live state and all engines.
 * Accepts an optional animOverride for player-side speed/duration overrides.
 */
export function applyPresetData(preset, animOverride = null) {
  if (!preset) return;

  const animation = animOverride
    ? { ...preset.animation, ...animOverride }
    : { ...preset.animation };

  const partial = {
    animation,
    audio: { ...preset.audio },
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
