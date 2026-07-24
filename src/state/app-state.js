/**
 * Central application state.
 * All modules read from and write to this object.
 * Mutations trigger the onChange callback which feeds the draft-store.
 */

import {
  SENSOR_AUDIO_DEFAULTS,
  GLOBAL_REVERB_DEFAULTS,
  normalizeSensorAudio,
  normalizeGlobalReverb,
  snapshotSensorAudio,
  DETERMINISTIC_SENSOR_PROFILES,
} from '../audio/sensor-params.js';

const DEFAULT_SENSORS = Array.from({ length: 12 }, (_, i) => ({
  id: i,
  x: (0.15 + (i % 4) * 0.23),
  y: (0.2  + Math.floor(i / 4) * 0.3),
  placed: true,
  ...normalizeSensorAudio(DETERMINISTIC_SENSOR_PROFILES[i] ?? {}),
}));

/** Coerce any persisted sensor payload into a full 12-sensor array. */
export function normalizeSensors(input, fallback = DEFAULT_SENSORS) {
  const base = Array.isArray(fallback) ? fallback : DEFAULT_SENSORS;
  if (!Array.isArray(input)) {
    return base.map(s => ({ ...normalizeSensorAudio(s), id: s.id, x: s.x, y: s.y, placed: s.placed }));
  }

  return Array.from({ length: 12 }, (_, i) => {
    const fromInput    = input.find(s => s?.id === i) ?? {};
    const fromFallback = base.find(s => s?.id === i) ?? { id: i };
    const audio        = normalizeSensorAudio({ ...fromFallback, ...fromInput });
    return {
      id: i,
      x: fromInput.x ?? fromFallback.x ?? 0.5,
      y: fromInput.y ?? fromFallback.y ?? 0.5,
      placed: fromInput.placed ?? fromFallback.placed ?? true,
      ...audio,
    };
  });
}

function createDefaultAudio() {
  return {
    baseNote: 'F#4',
    scale: 'major',
    globalSensor: { ...SENSOR_AUDIO_DEFAULTS },
    ...GLOBAL_REVERB_DEFAULTS,
  };
}

function createDefaultMedia() {
  return {
    bitmapAsset:       '',
    bitmapUrl:         '',
    bitmapScale:       0.7,
    bitmapCircleMask:  false,
    videoAsset:        '',
    videoUrl:          '',
    videoCrossfade:    true,
    crossfadeDuration: 0.5,
    mediaInvert:       false,
  };
}

function createDefaultTimeline() {
  return {
    items:   [],    // [{ id, presetId, loops, ratio, animSpeed?, animDuration? }]
    matchBy: 'speed', // 'speed' | 'duration'
  };
}

function createDefaultMetronome() {
  return {
    enabled:     false,
    bpm:         120,
    beatsPerBar: 4,
    derive:      true, // true = derive BPM from longest clip
  };
}

function createDefaultState() {
  return {
    clipId:          null,
    clipName:        'untitled',
    patternSchema:   null,
    playbackMode:    'freeform',  // 'freeform' | 'timeline'
    patternEditMode: 'play',      // 'play' | 'arrange'
    selectedSensorId: null,
    timeline:        createDefaultTimeline(),
    metronome:       createDefaultMetronome(),
    animation: {
      speed:    1,
      duration: 4,
      pattern:  'default-loop',
      source:   'vector',
      media:    createDefaultMedia(),
    },
    audio: createDefaultAudio(),
    sensors: DEFAULT_SENSORS.map(s => ({ ...s })),
  };
}

let _state     = createDefaultState();
const _listeners = new Set();

export function onStateChange(fn) {
  _listeners.add(fn);
  return () => _listeners.delete(fn);
}

function notify() {
  for (const fn of _listeners) fn(_state);
}

export function getState() {
  return _state;
}

export function setState(partial) {
  const nextAudio = { ..._state.audio, ...(partial.audio ?? {}) };
  if (partial.audio?.globalSensor) {
    nextAudio.globalSensor = normalizeSensorAudio({
      ..._state.audio.globalSensor,
      ...partial.audio.globalSensor,
    });
  }
  nextAudio.reverbMix   = nextAudio.reverbMix ?? GLOBAL_REVERB_DEFAULTS.reverbMix;
  nextAudio.reverbDecay = nextAudio.reverbDecay ?? GLOBAL_REVERB_DEFAULTS.reverbDecay;

  if (!nextAudio.globalSensor) {
    nextAudio.globalSensor = normalizeSensorAudio({});
  }

  const incomingAnim = partial.animation ?? {};
  const mergedMedia  = { ...createDefaultMedia(), ..._state.animation.media, ...(incomingAnim.media ?? {}) };

  _state = {
    ..._state,
    ...partial,
    playbackMode: partial.playbackMode ?? _state.playbackMode,
    timeline: partial.timeline != null
      ? { ..._state.timeline, ...partial.timeline }
      : _state.timeline,
    metronome: partial.metronome != null
      ? { ..._state.metronome, ...partial.metronome }
      : _state.metronome,
    animation: {
      ..._state.animation,
      ...incomingAnim,
      media: mergedMedia,
    },
    audio:   nextAudio,
    sensors: Array.isArray(partial.sensors)
      ? normalizeSensors(partial.sensors, _state.sensors)
      : normalizeSensors(_state.sensors),
  };
  notify();
}

export function setAnimationParam(key, value) {
  _state.animation[key] = value;
  notify();
}

export function setMediaParam(key, value) {
  _state.animation.media = { ..._state.animation.media, [key]: value };
  notify();
}

export function setAudioParam(key, value) {
  _state.audio[key] = value;
  notify();
}

export function setGlobalSensorParam(key, value) {
  _state.audio.globalSensor = normalizeSensorAudio({
    ..._state.audio.globalSensor,
    [key]: value,
  });
  notify();
}

export function setGlobalReverbParam(key, value) {
  const reverb = normalizeGlobalReverb(_state.audio);
  reverb[key] = value;
  _state.audio.reverbMix   = reverb.reverbMix;
  _state.audio.reverbDecay = reverb.reverbDecay;
  notify();
}

/** Copy global sensor template values onto every sensor (clears useGlobal). */
export function applyGlobalSensorToAll() {
  const template = snapshotSensorAudio(_state.audio.globalSensor);
  delete template.useGlobal;
  _state.sensors = _state.sensors.map(s => ({
    ...s,
    ...template,
    useGlobal: false,
  }));
  notify();
}

export function setSensorPosition(id, x, y) {
  const s = _state.sensors.find(s => s.id === id);
  if (s) { s.x = x; s.y = y; s.placed = true; notify(); }
}

export function placeSensor(id, x, y) {
  setSensorPosition(id, x, y);
}

export function clearAllSensors() {
  _state.sensors = _state.sensors.map(s => ({ ...s, placed: false }));
  notify();
}

export function setSensorParam(id, key, value) {
  const s = _state.sensors.find(s => s.id === id);
  if (s) { s[key] = value; notify(); }
}

export function setClipMeta(id, name) {
  _state.clipId   = id;
  _state.clipName = name;
  notify();
}

export function setPatternSchema(schema) {
  _state.patternSchema = schema;
  notify();
}

export function setPlaybackMode(mode) {
  _state.playbackMode = mode;
  notify();
}

export function setTimelineItems(items) {
  _state.timeline = { ..._state.timeline, items };
  notify();
}

export function setTimelineMatchBy(matchBy) {
  _state.timeline = { ..._state.timeline, matchBy };
  notify();
}

export function setMetronomeParam(key, value) {
  _state.metronome = { ..._state.metronome, [key]: value };
  notify();
}

export function resetState() {
  _state = createDefaultState();
  notify();
}

/** Set which sensor is focused in the sound sidebar. */
export function setSelectedSensorId(id) {
  _state.selectedSensorId = id;
  notify();
}

/** Toggle pattern arrange vs play mode. */
export function setPatternEditMode(mode) {
  _state.patternEditMode = mode;
  notify();
}

/**
 * Reset all 12 sensors to the deterministic profiles (placed: false).
 * Called by the Reset button so each consecutive sound is predictable.
 */
export function resetSensorsDeterministic() {
  _state.sensors = Array.from({ length: 12 }, (_, i) => ({
    id: i,
    x: DEFAULT_SENSORS[i]?.x ?? 0.5,
    y: DEFAULT_SENSORS[i]?.y ?? 0.5,
    placed: false,
    ...normalizeSensorAudio(DETERMINISTIC_SENSOR_PROFILES[i] ?? {}),
  }));
  notify();
}
