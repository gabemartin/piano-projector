/**
 * Registers speed and duration controls.
 * Wires them to the animation engine via the registry onChange API.
 */

import { registerControl } from './registry.js';
import { setAnimationParam, getState } from '../state/app-state.js';
import { setSpeed, setDuration } from '../animation/engine.js';

export function registerSpeedDuration() {
  registerControl({
    id:    'speed',
    label: 'Speed',
    group: 'Animation',
    type:  'range',
    min:   0.25,
    max:   4,
    step:  0.05,
    default: 1,
    getValue: state => state.animation.speed,
    onChange(value, _state) {
      setAnimationParam('speed', value);
      setSpeed(value);
    },
  });

  registerControl({
    id:    'duration',
    label: 'Duration (s)',
    group: 'Animation',
    type:  'range',
    min:   1,
    max:   16,
    step:  0.5,
    default: 4,
    getValue: state => state.animation.duration,
    onChange(value, _state) {
      setAnimationParam('duration', value);
      setDuration(value);
    },
  });
}
