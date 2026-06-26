/**
 * Global reverb + sensor template controls in the sidebar.
 * Template values apply to sensors with "Use global settings" enabled,
 * or to all sensors via the Apply button.
 */

import { registerControl } from './registry.js';
import {
  getState,
  setGlobalSensorParam,
  setGlobalReverbParam,
  applyGlobalSensorToAll,
} from '../state/app-state.js';
import {
  SENSOR_CONTROL_DEFS,
  GLOBAL_REVERB_DEFAULTS,
} from '../audio/sensor-params.js';
import {
  setSensorAudioParam,
  syncAllSensorParams,
  syncGlobalReverb,
} from '../audio/engine.js';
import { renderPanel } from './render-panel.js';

const GLOBAL_SENSOR_DEFS = SENSOR_CONTROL_DEFS.filter(
  d => !['mute', 'solo', 'useGlobal'].includes(d.key)
);

export function registerGlobalAudioControls() {
  registerControl({
    id:    'reverbMix',
    label: 'Reverb Mix',
    group: 'Global Settings',
    subgroup: 'Reverb',
    collapsible: true,
    type:  'range',
    min:   0, max: 1, step: 0.05,
    default: GLOBAL_REVERB_DEFAULTS.reverbMix,
    getValue: state => state.audio.reverbMix ?? 0,
    onChange(value) {
      setGlobalReverbParam('reverbMix', value);
      syncGlobalReverb();
    },
  });

  registerControl({
    id:    'reverbDecay',
    label: 'Reverb Decay',
    group: 'Global Settings',
    subgroup: 'Reverb',
    collapsible: true,
    type:  'range',
    min:   0.3, max: 4, step: 0.1,
    default: GLOBAL_REVERB_DEFAULTS.reverbDecay,
    getValue: state => state.audio.reverbDecay ?? 1.5,
    onChange(value) {
      setGlobalReverbParam('reverbDecay', value);
      syncGlobalReverb();
    },
  });

  for (const def of GLOBAL_SENSOR_DEFS) {
    registerGlobalSensorControl(def);
  }

  registerControl({
    id:    'applyGlobalSensor',
    label: 'Apply global to all sensors',
    group: 'Global Settings',
    subgroup: 'Sensor',
    collapsible: true,
    type:  'button',
    onClick() {
      applyGlobalSensorToAll();
      syncAllSensorParams();
      renderPanel();
    },
  });
}

function registerGlobalSensorControl(def) {
  const id = `global_${def.key}`;

  if (def.type === 'toggle') {
    registerControl({
      id,
      label: def.label,
      group: 'Global Settings',
      subgroup: 'Sensor',
      collapsible: true,
      type:  'toggle',
      default: false,
      getValue: state => state.audio.globalSensor?.[def.key] ?? false,
      onChange(value) {
        onGlobalSensorChange(def.key, value);
      },
    });
    return;
  }

  if (def.type === 'select') {
    registerControl({
      id,
      label: def.label,
      group: 'Global Settings',
      subgroup: 'Sensor',
      collapsible: true,
      type:  'select',
      options: def.options,
      default: def.options[0]?.value,
      getValue: state => state.audio.globalSensor?.[def.key],
      onChange(value) {
        let val = value;
        if (def.key === 'octave') val = parseInt(value, 10);
        onGlobalSensorChange(def.key, val);
      },
    });
    return;
  }

  registerControl({
    id,
    label: def.label,
    group: 'Global Settings',
    subgroup: 'Sensor',
    collapsible: true,
    type:  'range',
    min:   def.min,
    max:   def.max,
    step:  def.step,
    default: 0,
    getValue: state => state.audio.globalSensor?.[def.key] ?? def.min,
    onChange(value) {
      onGlobalSensorChange(def.key, value);
    },
  });
}

function onGlobalSensorChange(key, value) {
  setGlobalSensorParam(key, value);
  const state = getState();
  for (const s of state.sensors) {
    if (s.useGlobal) {
      setSensorAudioParam(s.id, key, value);
    }
  }
}
