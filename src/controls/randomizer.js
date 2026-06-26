/**
 * Registers a "Randomize" button that randomly sets all range and select
 * controls to values within their defined bounds/options, and randomizes
 * sensor count, positions, and per-sensor audio params.
 */

import { registerControl, getControls } from './registry.js';
import { getState, setState } from '../state/app-state.js';
import { renderPanel } from './render-panel.js';
import { syncFromState } from '../sensors/overlay.js';
import { hideMenu } from '../sensors/dot-controls.js';
import { syncAllSensorParams } from '../audio/engine.js';
import { randomSensorAudio } from '../audio/sensor-params.js';

const SENSOR_COUNT = 12;

function randomStep(min, max, step) {
  const steps = Math.round((max - min) / step);
  const val   = min + Math.round(Math.random() * steps) * step;
  return parseFloat(val.toFixed(10));
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildRandomSensors() {
  const count     = Math.floor(Math.random() * SENSOR_COUNT) + 1;
  const placedIds = new Set(
    shuffle([...Array(SENSOR_COUNT).keys()]).slice(0, count)
  );

  return Array.from({ length: SENSOR_COUNT }, (_, id) => {
    if (!placedIds.has(id)) {
      return {
        id,
        x: 0.5,
        y: 0.5,
        placed: false,
        ...randomSensorAudio(),
      };
    }

    return {
      id,
      x: randomStep(0.05, 0.95, 0.01),
      y: randomStep(0.05, 0.95, 0.01),
      placed: true,
      ...randomSensorAudio(),
    };
  });
}

const SKIP_RANDOMIZE_IDS = new Set(['randomize', 'applyGlobalSensor']);

export function registerRandomizer() {
  registerControl({
    id:    'randomize',
    label: 'Randomize',
    group: 'Animation',
    type:  'button',
    row:   'anim-actions',
    onClick() {
      const controls = getControls().filter(
        c => (c.type === 'range' || c.type === 'select')
          && !SKIP_RANDOMIZE_IDS.has(c.id)
          && !c.id.startsWith('global_')
      );

      for (const ctrl of controls) {
        let val;
        if (ctrl.type === 'range') {
          val = randomStep(ctrl.min, ctrl.max, ctrl.step);
        } else {
          // Apply optional filter (e.g. exclude "None" and sentinel values)
          const allOpts = ctrl.options ?? [];
          const opts = ctrl.randomizeFilter
            ? allOpts.filter(ctrl.randomizeFilter)
            : allOpts;
          // If filtering leaves nothing, skip this control
          if (opts.length === 0) continue;
          val = opts[Math.floor(Math.random() * opts.length)]?.value;
        }
        if (val !== undefined) ctrl.onChange(val, getState());
      }

      setState({ sensors: buildRandomSensors() });
      hideMenu();
      syncFromState();
      syncAllSensorParams();
      renderPanel();
    },
  });
}
