/**
 * Registers Reset — clears all sensor dots and enters tap-to-place mode.
 */

import { registerControl } from './registry.js';
import { resetAllSensors } from '../sensors/overlay.js';

export function registerSensorReset() {
  registerControl({
    id:    'reset-sensors',
    label: 'Reset',
    group: 'Animation',
    type:  'button',
    row:   'anim-actions',
    onClick() {
      resetAllSensors();
    },
  });
}
