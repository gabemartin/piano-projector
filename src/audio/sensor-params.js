/**
 * Single source of truth for per-sensor audio parameters,
 * UI control metadata, and global template defaults.
 */

export const WAVEFORMS = ['sine', 'triangle', 'square', 'sawtooth'];

export const VELOCITY_CURVES = [
  { value: 'linear', label: 'Linear' },
  { value: 'soft', label: 'Soft' },
  { value: 'hard', label: 'Hard' },
  { value: 'exponential', label: 'Exponential' },
];

export const OCTAVE_OPTIONS = [-2, -1, 0, 1, 2];

export const FIXED_DEGREE_OPTIONS = [
  { value: 'auto', label: 'Auto (sensor index)' },
  ...Array.from({ length: 12 }, (_, i) => ({ value: String(i), label: `Degree ${i}` })),
];

/** Per-sensor audio defaults (also used as global template defaults). */
export const SENSOR_AUDIO_DEFAULTS = {
  volume: 1,
  decay: 0.15,
  delay: 0,
  echo: 0,
  feedback: 0,
  octave: 0,
  waveform: 'sine',
  filterCutoff: 8000,
  filterResonance: 1,
  detune: 0,
  pan: 0,
  chorusMix: 0,
  attack: 0.02,
  sustain: 1,
  velocityCurve: 'linear',
  threshold: 180,
  retrigger: false,
  noteLengthCap: 0,
  drive: 0,
  bitcrush: 0,
  glide: 0,
  fixedDegree: 'auto',
  mute: false,
  solo: false,
  useGlobal: false,
};

export const GLOBAL_REVERB_DEFAULTS = {
  reverbMix: 0,
  reverbDecay: 1.5,
};

export const SENSOR_META_KEYS = ['id', 'x', 'y', 'placed', 'useGlobal'];

export const SENSOR_AUDIO_KEYS = Object.keys(SENSOR_AUDIO_DEFAULTS);

/** UI metadata for sliders, selects, and toggles. */
export const SENSOR_CONTROL_DEFS = [
  { key: 'volume', label: 'Volume', type: 'range', min: 0, max: 1, step: 0.05,
    format: v => v.toFixed(2) },
  { key: 'mute', label: 'Mute', type: 'toggle' },
  { key: 'solo', label: 'Solo', type: 'toggle' },
  { key: 'useGlobal', label: 'Use global settings', type: 'toggle' },
  { key: 'attack', label: 'Attack', type: 'range', min: 0.005, max: 0.5, step: 0.005,
    format: v => v.toFixed(2) + 's' },
  { key: 'sustain', label: 'Sustain', type: 'range', min: 0, max: 1, step: 0.05,
    format: v => v.toFixed(2) },
  { key: 'decay', label: 'Decay', type: 'range', min: 0.02, max: 2, step: 0.02,
    format: v => v.toFixed(2) + 's' },
  { key: 'waveform', label: 'Waveform', type: 'select',
    options: WAVEFORMS.map(w => ({ value: w, label: w })) },
  { key: 'filterCutoff', label: 'Filter', type: 'range', min: 200, max: 8000, step: 50,
    format: v => `${Math.round(v)} Hz` },
  { key: 'filterResonance', label: 'Resonance', type: 'range', min: 0.1, max: 20, step: 0.1,
    format: v => v.toFixed(1) },
  { key: 'detune', label: 'Detune', type: 'range', min: -50, max: 50, step: 1,
    format: v => `${Math.round(v)} ct` },
  { key: 'glide', label: 'Glide', type: 'range', min: 0, max: 0.5, step: 0.01,
    format: v => v.toFixed(2) + 's' },
  { key: 'pan', label: 'Pan', type: 'range', min: -1, max: 1, step: 0.05,
    format: v => v.toFixed(2) },
  { key: 'delay', label: 'Delay', type: 'range', min: 0, max: 0.75, step: 0.01,
    format: v => v.toFixed(2) + 's' },
  { key: 'echo', label: 'Echo', type: 'range', min: 0, max: 1, step: 0.05,
    format: v => v.toFixed(2) },
  { key: 'feedback', label: 'Feedback', type: 'range', min: 0, max: 0.75, step: 0.05,
    format: v => v.toFixed(2) },
  { key: 'chorusMix', label: 'Chorus', type: 'range', min: 0, max: 1, step: 0.05,
    format: v => v.toFixed(2) },
  { key: 'drive', label: 'Drive', type: 'range', min: 0, max: 1, step: 0.05,
    format: v => v.toFixed(2) },
  { key: 'bitcrush', label: 'Bitcrush', type: 'range', min: 0, max: 1, step: 0.05,
    format: v => v.toFixed(2) },
  { key: 'threshold', label: 'Threshold', type: 'range', min: 50, max: 250, step: 5,
    format: v => String(Math.round(v)) },
  { key: 'velocityCurve', label: 'Velocity', type: 'select', options: VELOCITY_CURVES },
  { key: 'retrigger', label: 'Retrigger', type: 'toggle' },
  { key: 'noteLengthCap', label: 'Note cap', type: 'range', min: 0, max: 2, step: 0.05,
    format: v => v === 0 ? 'off' : v.toFixed(2) + 's' },
  { key: 'octave', label: 'Octave', type: 'select',
    options: OCTAVE_OPTIONS.map(o => ({
      value: String(o),
      label: o >= 0 ? `+${o}` : String(o),
    })) },
  { key: 'fixedDegree', label: 'Note', type: 'select', options: FIXED_DEGREE_OPTIONS },
];

export function normalizeSensorAudio(input = {}) {
  const out = { ...SENSOR_AUDIO_DEFAULTS };
  for (const key of SENSOR_AUDIO_KEYS) {
    if (input[key] != null) out[key] = input[key];
  }
  if (typeof out.octave === 'string') out.octave = parseInt(out.octave, 10);
  return out;
}

export function normalizeGlobalReverb(input = {}) {
  return {
    reverbMix: input.reverbMix ?? GLOBAL_REVERB_DEFAULTS.reverbMix,
    reverbDecay: input.reverbDecay ?? GLOBAL_REVERB_DEFAULTS.reverbDecay,
  };
}

export function getGlobalSensorTemplate(state) {
  return normalizeSensorAudio(state.audio?.globalSensor ?? {});
}

export function getEffectiveSensorParams(sensor, state) {
  const template = sensor.useGlobal ? getGlobalSensorTemplate(state) : {};
  const merged = normalizeSensorAudio({ ...template, ...sensor });
  merged.id = sensor.id;
  merged.x = sensor.x;
  merged.y = sensor.y;
  merged.placed = sensor.placed;
  merged.useGlobal = sensor.useGlobal ?? false;
  return merged;
}

export function snapshotSensorAudio(sensor) {
  const audio = normalizeSensorAudio(sensor);
  return {
    ...audio,
    useGlobal: sensor.useGlobal ?? false,
  };
}

export function snapshotSensor(sensor) {
  return {
    id: sensor.id,
    x: sensor.x,
    y: sensor.y,
    placed: sensor.placed !== false,
    ...snapshotSensorAudio(sensor),
  };
}

export function velocityFromPeak(peak, curve) {
  const n = Math.min(1, Math.max(0, peak / 255));
  switch (curve) {
    case 'soft': return Math.pow(n, 0.5);
    case 'hard': return Math.pow(n, 2);
    case 'exponential': return Math.pow(n, 3);
    default: return n;
  }
}

export function randomSensorAudio() {
  const pick = (min, max, step) => {
    const steps = Math.round((max - min) / step);
    return parseFloat((min + Math.round(Math.random() * steps) * step).toFixed(10));
  };
  const pickOpt = opts => opts[Math.floor(Math.random() * opts.length)].value;

  return normalizeSensorAudio({
    volume: pick(0, 1, 0.05),
    decay: pick(0.02, 2, 0.02),
    delay: pick(0, 0.75, 0.01),
    echo: pick(0, 1, 0.05),
    feedback: pick(0, 0.75, 0.05),
    octave: OCTAVE_OPTIONS[Math.floor(Math.random() * OCTAVE_OPTIONS.length)],
    waveform: pickOpt(WAVEFORMS.map(w => ({ value: w }))),
    filterCutoff: pick(200, 8000, 50),
    filterResonance: pick(0.1, 20, 0.1),
    detune: pick(-50, 50, 1),
    pan: pick(-1, 1, 0.05),
    chorusMix: pick(0, 1, 0.05),
    attack: pick(0.005, 0.5, 0.005),
    sustain: pick(0, 1, 0.05),
    velocityCurve: pickOpt(VELOCITY_CURVES),
    threshold: pick(50, 250, 5),
    retrigger: Math.random() > 0.7,
    noteLengthCap: Math.random() > 0.6 ? pick(0.05, 2, 0.05) : 0,
    drive: pick(0, 1, 0.05),
    bitcrush: pick(0, 1, 0.05),
    glide: pick(0, 0.5, 0.01),
    fixedDegree: pickOpt(FIXED_DEGREE_OPTIONS),
    mute: false,
    solo: false,
    useGlobal: false,
  });
}
