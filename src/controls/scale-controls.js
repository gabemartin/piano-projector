/**
 * Registers base-note and scale-type controls.
 * Wires them to the audio engine via the registry onChange API.
 */

import { registerControl } from './registry.js';
import { setAudioParam } from '../state/app-state.js';
import { retune } from '../audio/engine.js';
import { NOTE_NAMES, SCALE_NAMES } from '../audio/scales.js';

export function registerScaleControls() {
  // These controls are hidden from the sidebar panel — the audio-panel.js
  // renders the piano keyboard and scale button strip instead.
  // They remain registered so presets and the randomizer can still read/write them.
  registerControl({
    id:      'baseNote',
    label:   'Base Note',
    group:   '_hidden',          // underscore prefix → filtered out of sidebar
    type:    'select',
    options: NOTE_NAMES.map(n => ({ value: n, label: n })),
    default: 'F#4',
    getValue: state => state.audio.baseNote,
    onChange(value, _state) {
      setAudioParam('baseNote', value);
      retune();
    },
  });

  registerControl({
    id:      'scale',
    label:   'Scale',
    group:   '_hidden',
    type:    'select',
    options: Object.entries(SCALE_NAMES).map(([value, label]) => ({ value, label })),
    default: 'major',
    getValue: state => state.audio.scale,
    onChange(value, _state) {
      setAudioParam('scale', value);
      retune();
    },
  });
}
