/**
 * Registers base-note and scale-type controls.
 * Wires them to the audio engine via the registry onChange API.
 */

import { registerControl } from './registry.js';
import { setAudioParam } from '../state/app-state.js';
import { retune } from '../audio/engine.js';
import { NOTE_NAMES, SCALE_NAMES } from '../audio/scales.js';

export function registerScaleControls() {
  registerControl({
    id:    'baseNote',
    label: 'Base Note',
    group: 'Audio',
    type:  'select',
    options: NOTE_NAMES.map(n => ({ value: n, label: n })),
    default: 'F#4',
    getValue: state => state.audio.baseNote,
    onChange(value, _state) {
      setAudioParam('baseNote', value);
      retune();
    },
  });

  registerControl({
    id:    'scale',
    label: 'Scale',
    group: 'Audio',
    type:  'select',
    options: Object.entries(SCALE_NAMES).map(([value, label]) => ({ value, label })),
    default: 'major',
    getValue: state => state.audio.scale,
    onChange(value, _state) {
      setAudioParam('scale', value);
      retune();
    },
  });
}
