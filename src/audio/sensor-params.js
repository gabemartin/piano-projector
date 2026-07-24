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

/**
 * Perceptually distinct colors for each sensor, ordered bass (warm) → treble (cool).
 * Used for dot visual differentiation and the sound sidebar.
 */
export const SENSOR_DOT_COLORS = [
  '#e53935', // 0  – deep red    (sub-bass)
  '#ff6d00', // 1  – burnt orange (bass punch)
  '#ffa000', // 2  – amber        (warm bass)
  '#8bc34a', // 3  – lime green   (low-mid)
  '#26a69a', // 4  – teal         (mid)
  '#29b6f6', // 5  – sky blue     (mid-high shimmer)
  '#1e88e5', // 6  – blue         (high-mid)
  '#5e35b1', // 7  – deep violet  (high)
  '#8e24aa', // 8  – purple       (bell)
  '#d81b60', // 9  – magenta      (bright high)
  '#ef5350', // 10 – salmon       (very high)
  '#ffffff', // 11 – white        (highest – pure)
];

/**
 * Curated 12-sensor profiles, bass-heavy to highest-pitched.
 * Annotation #2: griddiest bass → thumpy flatwound bass punch → … → highest.
 * All 12 are unique in timbre, envelope, and pan position.
 */
export const DETERMINISTIC_SENSOR_PROFILES = [
  // 0 – Griddy sub-bass: sawtooth, max drive + bitcrush, deep octave
  {
    waveform: 'sawtooth', octave: -2, volume: 0.95, filterCutoff: 280, filterResonance: 9,
    drive: 0.85, bitcrush: 0.55, attack: 0.06, sustain: 0.9, decay: 0.8,
    pan: 0, detune: 0, echo: 0, feedback: 0, chorusMix: 0, delay: 0,
    glide: 0, retrigger: false, noteLengthCap: 0, velocityCurve: 'linear',
    threshold: 170, mute: false, solo: false, useGlobal: false, fixedDegree: 'auto',
  },
  // 1 – Flatwound bass punch: square, hard attack, punchy short decay
  {
    waveform: 'square', octave: -1, volume: 0.9, filterCutoff: 520, filterResonance: 4,
    drive: 0.25, bitcrush: 0, attack: 0.015, sustain: 0.8, decay: 0.25,
    pan: 0, detune: -4, echo: 0, feedback: 0, chorusMix: 0, delay: 0,
    glide: 0, retrigger: false, noteLengthCap: 0, velocityCurve: 'hard',
    threshold: 170, mute: false, solo: false, useGlobal: false, fixedDegree: 'auto',
  },
  // 2 – Warm bass bridge: sawtooth, slight chorus, soft pan
  {
    waveform: 'sawtooth', octave: -1, volume: 0.85, filterCutoff: 900, filterResonance: 3,
    drive: 0.1, bitcrush: 0, attack: 0.03, sustain: 0.85, decay: 0.45,
    pan: -0.15, detune: 6, echo: 0, feedback: 0, chorusMix: 0.05, delay: 0,
    glide: 0, retrigger: false, noteLengthCap: 0, velocityCurve: 'linear',
    threshold: 170, mute: false, solo: false, useGlobal: false, fixedDegree: 'auto',
  },
  // 3 – Low-mid pluck: triangle, chorus, warm filter
  {
    waveform: 'triangle', octave: 0, volume: 0.82, filterCutoff: 1400, filterResonance: 2.5,
    drive: 0, bitcrush: 0, attack: 0.025, sustain: 0.8, decay: 0.38,
    pan: 0.15, detune: 0, echo: 0, feedback: 0, chorusMix: 0.1, delay: 0,
    glide: 0, retrigger: false, noteLengthCap: 0, velocityCurve: 'linear',
    threshold: 170, mute: false, solo: false, useGlobal: false, fixedDegree: 'auto',
  },
  // 4 – Mid clear sine: slight echo, short delay
  {
    waveform: 'sine', octave: 0, volume: 0.8, filterCutoff: 2400, filterResonance: 1.5,
    drive: 0, bitcrush: 0, attack: 0.02, sustain: 0.85, decay: 0.32,
    pan: -0.15, detune: 2, echo: 0.05, feedback: 0, chorusMix: 0, delay: 0.08,
    glide: 0, retrigger: false, noteLengthCap: 0, velocityCurve: 'linear',
    threshold: 170, mute: false, solo: false, useGlobal: false, fixedDegree: 'auto',
  },
  // 5 – Mid-high shimmer: triangle, strong chorus, wide pan
  {
    waveform: 'triangle', octave: 0, volume: 0.78, filterCutoff: 3500, filterResonance: 1.2,
    drive: 0, bitcrush: 0, attack: 0.02, sustain: 0.82, decay: 0.28,
    pan: 0.2, detune: -3, echo: 0, feedback: 0, chorusMix: 0.35, delay: 0,
    glide: 0, retrigger: false, noteLengthCap: 0, velocityCurve: 'linear',
    threshold: 170, mute: false, solo: false, useGlobal: false, fixedDegree: 'auto',
  },
  // 6 – High-mid sine: slight echo + feedback, soft velocity
  {
    waveform: 'sine', octave: 1, volume: 0.76, filterCutoff: 4500, filterResonance: 1,
    drive: 0, bitcrush: 0, attack: 0.018, sustain: 0.8, decay: 0.24,
    pan: -0.2, detune: 4, echo: 0.12, feedback: 0.05, chorusMix: 0.15, delay: 0.06,
    glide: 0, retrigger: false, noteLengthCap: 0, velocityCurve: 'soft',
    threshold: 170, mute: false, solo: false, useGlobal: false, fixedDegree: 'auto',
  },
  // 7 – High sparkle: sine, chorus, wide pan opposite side
  {
    waveform: 'sine', octave: 1, volume: 0.73, filterCutoff: 5500, filterResonance: 1,
    drive: 0, bitcrush: 0, attack: 0.014, sustain: 0.78, decay: 0.2,
    pan: 0.25, detune: -5, echo: 0.08, feedback: 0, chorusMix: 0.3, delay: 0.04,
    glide: 0, retrigger: false, noteLengthCap: 0, velocityCurve: 'soft',
    threshold: 170, mute: false, solo: false, useGlobal: false, fixedDegree: 'auto',
  },
  // 8 – Bell-like: sine, resonant filter, exponential velocity
  {
    waveform: 'sine', octave: 1, volume: 0.72, filterCutoff: 6200, filterResonance: 1.8,
    drive: 0, bitcrush: 0, attack: 0.01, sustain: 0.75, decay: 0.16,
    pan: -0.25, detune: 7, echo: 0.06, feedback: 0, chorusMix: 0, delay: 0,
    glide: 0, retrigger: false, noteLengthCap: 0, velocityCurve: 'exponential',
    threshold: 170, mute: false, solo: false, useGlobal: false, fixedDegree: 'auto',
  },
  // 9 – Bright high sawtooth: open filter, slight drive, chorus
  {
    waveform: 'sawtooth', octave: 2, volume: 0.7, filterCutoff: 6800, filterResonance: 2.5,
    drive: 0.08, bitcrush: 0, attack: 0.01, sustain: 0.72, decay: 0.13,
    pan: 0.3, detune: 0, echo: 0.05, feedback: 0, chorusMix: 0.2, delay: 0.03,
    glide: 0, retrigger: false, noteLengthCap: 0, velocityCurve: 'exponential',
    threshold: 170, mute: false, solo: false, useGlobal: false, fixedDegree: 'auto',
  },
  // 10 – Very high triangle: fully open, short decay, wide stereo
  {
    waveform: 'triangle', octave: 2, volume: 0.68, filterCutoff: 7500, filterResonance: 1,
    drive: 0, bitcrush: 0, attack: 0.008, sustain: 0.7, decay: 0.1,
    pan: -0.3, detune: 3, echo: 0.04, feedback: 0, chorusMix: 0.1, delay: 0,
    glide: 0, retrigger: false, noteLengthCap: 0, velocityCurve: 'exponential',
    threshold: 170, mute: false, solo: false, useGlobal: false, fixedDegree: 'auto',
  },
  // 11 – Highest sine: fully open, fastest envelope, precise detune
  {
    waveform: 'sine', octave: 2, volume: 0.65, filterCutoff: 8000, filterResonance: 1,
    drive: 0, bitcrush: 0, attack: 0.005, sustain: 0.68, decay: 0.08,
    pan: 0.3, detune: -2, echo: 0, feedback: 0, chorusMix: 0, delay: 0,
    glide: 0, retrigger: false, noteLengthCap: 0, velocityCurve: 'exponential',
    threshold: 170, mute: false, solo: false, useGlobal: false, fixedDegree: 'auto',
  },
];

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
