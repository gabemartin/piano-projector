/**
 * Pattern schema controls — turntable radius, stroke width, satellites, arrange mode.
 */

import { registerControl } from './registry.js';
import { getState, setPatternSchema, setPatternEditMode } from '../state/app-state.js';
import { TURNTABLE_SNAPSHOT } from '../animation/schema.js';

function getSchema(state) {
  return state.patternSchema ?? TURNTABLE_SNAPSHOT;
}

function patchTurntable(state, patch) {
  const base = structuredClone(getSchema(state));
  base.turntable = { ...base.turntable, ...patch };
  setPatternSchema(base);
}

const isVector = s => (s.animation?.source ?? 'vector') === 'vector';

export function registerPatternControls() {
  registerControl({
    id:      'turntableRadius',
    label:   'Disc Size',
    group:   'Pattern',
    type:    'range',
    visible: isVector,
    min:   0.15,
    max:   0.5,
    step:  0.01,
    default: 0.35,
    getValue: s => getSchema(s).turntable?.radius ?? 0.35,
    onChange(v, s) {
      patchTurntable(s, { radius: v });
    },
  });

  registerControl({
    id:      'turntableStroke',
    label:   'Ring Stroke',
    group:   'Pattern',
    type:    'range',
    visible: isVector,
    min:   0.5,
    max:   20,
    step:  0.25,
    default: 2,
    getValue: s => getSchema(s).turntable?.strokeWidth ?? 2,
    onChange(v, s) {
      patchTurntable(s, { strokeWidth: v });
    },
  });

  registerControl({
    id:      'satelliteCount',
    label:   'Satellites',
    group:   'Pattern',
    type:    'range',
    visible: isVector,
    min:   0,
    max:   12,
    step:  1,
    default: 5,
    getValue: s => getSchema(s).satellites?.length ?? 5,
    onChange(count, s) {
      const base = structuredClone(getSchema(s));
      const n    = Math.round(count);
      const existing = base.satellites ?? [];
      base.satellites = Array.from({ length: n }, (_, i) => existing[i] ?? {
        id: `sat-${i}`,
        r: 4,
        fill: '#fff',
        orbitRadius: 1.0,
        startAngle: (i / Math.max(n, 1)) * 360,
        speedMultiplier: 1,
      });
      setPatternSchema(base);
    },
  });

  registerControl({
    id:      'satelliteSize',
    label:   'Satellite Size',
    group:   'Pattern',
    type:    'range',
    visible: isVector,
    min:   1,
    max:   20,
    step:  0.5,
    default: 4,
    getValue: s => s.patternSchema?.satellites?.[0]?.r ?? 4,
    onChange(v, s) {
      const base = structuredClone(getSchema(s));
      base.satellites = (base.satellites ?? []).map(sat => ({ ...sat, r: v }));
      setPatternSchema(base);
    },
  });

  registerControl({
    id:      'patternArrangeMode',
    label:   'Arrange Mode',
    group:   'Pattern',
    type:    'toggle',
    visible: isVector,
    default: false,
    getValue: s => s.patternEditMode === 'arrange',
    onChange(active) {
      setPatternEditMode(active ? 'arrange' : 'play');
    },
  });
}
