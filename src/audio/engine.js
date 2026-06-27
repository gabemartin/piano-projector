/**
 * Web Audio synth engine.
 *
 * Per-voice chain:
 *   osc → filter → drive → crush → gate → volume → panner → sumBus
 *                        → delay ⇄ feedback → echo wet → sumBus
 *                        → chorus delay → chorus wet → sumBus
 *
 * Global: sumBus → master (dry) + reverb convolver → master (wet)
 */

import { buildSensorFrequencies } from './scales.js';
import { getState } from '../state/app-state.js';
import {
  getEffectiveSensorParams,
  velocityFromPeak,
} from './sensor-params.js';

const SENSOR_COUNT    = 12;
const MASTER_GAIN     = 0.08;
const HYSTERESIS_MS   = 20;
const LEGACY_ECHO_WET = 0.35;

let ctx       = null;
let master    = null;
let sumBus    = null;
let reverb    = null;
let reverbWet = null;
let voices    = [];
let freqs     = [];
let _unlocked = false;
let _unlockAttempted = false;

export function isUnlocked() { return _unlocked; }

/** Returns the shared AudioContext (null until unlockAudio() has been called). */
export function getAudioContext() { return ctx; }

export function unlockAudio() {
  if (_unlockAttempted) return;
  _unlockAttempted = true;
  
  if (ctx) { ctx.resume(); return; }
  ctx = new AudioContext();

  master    = ctx.createGain();
  master.gain.value = MASTER_GAIN;
  master.connect(ctx.destination);

  sumBus    = ctx.createGain();
  sumBus.gain.value = 1;
  sumBus.connect(master);

  reverb    = ctx.createConvolver();
  reverbWet = ctx.createGain();
  reverbWet.gain.value = 0;
  sumBus.connect(reverb);
  reverb.connect(reverbWet);
  reverbWet.connect(master);

  _unlocked = true;
  _rebuildReverb();
  retune();
  _buildVoices();
  syncGlobalReverb();
}

function _buildVoices() {
  voices.forEach(v => {
    try { v.osc.stop(); } catch {}
    try { v.chorusLfo.stop(); } catch {}
  });
  voices = [];

  const state = getState();

  for (let i = 0; i < SENSOR_COUNT; i++) {
    const sensor = state.sensors[i] ?? {};
    const p      = getEffectiveSensorParams(sensor, state);

    const osc        = ctx.createOscillator();
    const filter     = ctx.createBiquadFilter();
    const drive      = ctx.createWaveShaper();
    const crush      = ctx.createWaveShaper();
    const gate       = ctx.createGain();
    const volG       = ctx.createGain();
    const panner     = ctx.createStereoPanner();
    const dly        = ctx.createDelay(1);
    const fb         = ctx.createGain();
    const wet        = ctx.createGain();
    const chorusDly  = ctx.createDelay(0.05);
    const chorusWet  = ctx.createGain();
    const chorusLfo  = ctx.createOscillator();
    const chorusLfoG = ctx.createGain();

    osc.type = p.waveform ?? 'sine';
    osc.frequency.value = freqs[i] ?? 440;
    osc.detune.value    = p.detune ?? 0;

    filter.type            = 'lowpass';
    filter.frequency.value = p.filterCutoff ?? 8000;
    filter.Q.value         = p.filterResonance ?? 1;

    drive.curve = _makeDriveCurve(p.drive ?? 0);
    crush.curve = _makeBitcrushCurve(p.bitcrush ?? 0);

    gate.gain.value = 0;
    volG.gain.value = p.volume ?? 1;
    panner.pan.value = p.pan ?? 0;

    dly.delayTime.value = p.delay ?? 0;
    fb.gain.value       = _clampFeedback(p.feedback ?? 0);
    wet.gain.value      = _resolveEchoMix(p);

    chorusDly.delayTime.value = 0.015;
    chorusWet.gain.value      = p.chorusMix ?? 0;
    chorusLfo.type            = 'sine';
    chorusLfo.frequency.value = 1.5;
    chorusLfoG.gain.value     = 0.004;
    chorusLfo.connect(chorusLfoG);
    chorusLfoG.connect(chorusDly.delayTime);
    chorusLfo.start();

    osc.connect(filter);
    filter.connect(drive);
    drive.connect(crush);
    crush.connect(gate);
    gate.connect(volG);
    volG.connect(panner);
    panner.connect(sumBus);
    volG.connect(dly);
    dly.connect(wet);
    wet.connect(sumBus);
    dly.connect(fb);
    fb.connect(dly);
    volG.connect(chorusDly);
    chorusDly.connect(chorusWet);
    chorusWet.connect(sumBus);

    osc.start();

    voices.push({
      osc, filter, drive, crush, gate, volG, panner,
      dly, fb, wet, chorusDly, chorusWet, chorusLfo, chorusLfoG,
      active: false,
      timer: null,
      capTimer: null,
      _params: { ...p },
    });
  }
}

export function setSensorGate(sensorId, bright, peak = 0) {
  triggerSensor(sensorId, { bright, peak });
}

export function triggerSensor(sensorId, { bright, peak = 0 }) {
  if (!ctx || !_unlocked || sensorId >= voices.length) return;

  const state  = getState();
  const sensor = state.sensors[sensorId];
  if (!sensor || sensor.placed === false) return;

  const p = getEffectiveSensorParams(sensor, state);
  const voice = voices[sensorId];
  voice._params = { ...p };

  if (p.mute) bright = false;

  const anySolo = state.sensors.some(s =>
    s.placed !== false && getEffectiveSensorParams(s, state).solo
  );
  if (anySolo && !p.solo) bright = false;

  clearTimeout(voice.timer);
  voice.timer = setTimeout(
    () => _applyTrigger(voice, bright, peak),
    HYSTERESIS_MS
  );
}

function _applyTrigger(voice, bright, peak) {
  const p = voice._params;
  const vel = velocityFromPeak(peak, p.velocityCurve ?? 'linear');

  if (bright && p.retrigger && voice.active) {
    _attackVoice(voice, vel);
    return;
  }

  if (bright === voice.active) return;

  if (bright) {
    voice.active = true;
    _attackVoice(voice, vel);
    clearTimeout(voice.capTimer);
    if (p.noteLengthCap > 0) {
      voice.capTimer = setTimeout(() => {
        if (voice.active) _releaseVoice(voice);
      }, p.noteLengthCap * 1000);
    }
  } else {
    _releaseVoice(voice);
  }
}

function _attackVoice(voice, vel) {
  const p   = voice._params;
  const now = ctx.currentTime;
  const target = (p.sustain ?? 1) * vel;
  const atk    = Math.max(0.005, p.attack ?? 0.02);
  voice.gate.gain.cancelScheduledValues(now);
  voice.gate.gain.setTargetAtTime(target, now, atk / 3);
}

function _releaseVoice(voice) {
  voice.active = false;
  clearTimeout(voice.capTimer);
  const p   = voice._params;
  const now = ctx.currentTime;
  const dec = Math.max(0.02, p.decay ?? 0.15);
  voice.gate.gain.cancelScheduledValues(now);
  voice.gate.gain.setTargetAtTime(0, now, dec / 3);
}

/** Retune all voices — call after baseNote, scale, or note mapping changes. */
export function retune() {
  const state = getState();
  const effective = state.sensors.map(s => getEffectiveSensorParams(s, state));
  freqs = buildSensorFrequencies(state.audio.baseNote, state.audio.scale, effective);
  if (!ctx) return;
  voices.forEach((v, i) => {
    _setVoiceFrequency(v, freqs[i] ?? 440);
  });
}

function _setVoiceFrequency(voice, freq) {
  const glide = voice._params?.glide ?? 0;
  const t     = glide > 0 ? glide : 0.02;
  voice.osc.frequency.setTargetAtTime(freq, ctx.currentTime, t / 3);
}

// ── Per-sensor param setters ──────────────────────────────────────────────────

export function setSensorVolume(id, value) {
  if (!ctx || id >= voices.length) return;
  voices[id].volG.gain.setTargetAtTime(_clamp01(value), ctx.currentTime, 0.02);
}

export function setSensorDecay(id, value) {
  if (id >= voices.length) return;
  voices[id]._params.decay = Math.max(0.02, value);
}

export function setSensorAttack(id, value) {
  if (id >= voices.length) return;
  voices[id]._params.attack = Math.max(0.005, value);
}

export function setSensorSustain(id, value) {
  if (id >= voices.length) return;
  voices[id]._params.sustain = _clamp01(value);
}

export function setSensorDelay(id, value) {
  if (!ctx || id >= voices.length) return;
  voices[id].dly.delayTime.setTargetAtTime(value, ctx.currentTime, 0.02);
}

export function setSensorEcho(id, value) {
  if (!ctx || id >= voices.length) return;
  voices[id].wet.gain.setTargetAtTime(_clamp01(value), ctx.currentTime, 0.02);
}

export function setSensorFeedback(id, value) {
  if (!ctx || id >= voices.length) return;
  voices[id].fb.gain.setTargetAtTime(_clampFeedback(value), ctx.currentTime, 0.02);
}

export function setSensorWaveform(id, value) {
  if (id >= voices.length) return;
  voices[id].osc.type = value;
  voices[id]._params.waveform = value;
}

export function setSensorFilterCutoff(id, value) {
  if (!ctx || id >= voices.length) return;
  voices[id].filter.frequency.setTargetAtTime(value, ctx.currentTime, 0.02);
}

export function setSensorFilterResonance(id, value) {
  if (!ctx || id >= voices.length) return;
  voices[id].filter.Q.setTargetAtTime(value, ctx.currentTime, 0.02);
}

export function setSensorDetune(id, value) {
  if (!ctx || id >= voices.length) return;
  voices[id].osc.detune.setTargetAtTime(value, ctx.currentTime, 0.02);
}

export function setSensorPan(id, value) {
  if (!ctx || id >= voices.length) return;
  voices[id].panner.pan.setTargetAtTime(Math.max(-1, Math.min(1, value)), ctx.currentTime, 0.02);
}

export function setSensorChorusMix(id, value) {
  if (!ctx || id >= voices.length) return;
  voices[id].chorusWet.gain.setTargetAtTime(_clamp01(value), ctx.currentTime, 0.02);
}

export function setSensorDrive(id, value) {
  if (id >= voices.length) return;
  voices[id].drive.curve = _makeDriveCurve(value);
  voices[id]._params.drive = value;
}

export function setSensorBitcrush(id, value) {
  if (id >= voices.length) return;
  voices[id].crush.curve = _makeBitcrushCurve(value);
  voices[id]._params.bitcrush = value;
}

export function setSensorGlide(id, value) {
  if (id >= voices.length) return;
  voices[id]._params.glide = value;
}

export function setSensorOctave(id) {
  if (!ctx || id >= voices.length) return;
  const state = getState();
  const effective = state.sensors.map(s => getEffectiveSensorParams(s, state));
  const newFreqs = buildSensorFrequencies(state.audio.baseNote, state.audio.scale, effective);
  _setVoiceFrequency(voices[id], newFreqs[id] ?? 440);
}

export function setSensorFixedDegree(id) {
  setSensorOctave(id);
}

export function setSensorTriggerFlags(id, p) {
  if (id >= voices.length) return;
  voices[id]._params = { ...voices[id]._params, ...p };
}

/** Dispatch any per-sensor audio param by key name. */
export function setSensorAudioParam(sensorId, key, value) {
  switch (key) {
    case 'volume':          setSensorVolume(sensorId, value); break;
    case 'decay':           setSensorDecay(sensorId, value); break;
    case 'attack':          setSensorAttack(sensorId, value); break;
    case 'sustain':         setSensorSustain(sensorId, value); break;
    case 'delay':           setSensorDelay(sensorId, value); break;
    case 'echo':            setSensorEcho(sensorId, value); break;
    case 'feedback':        setSensorFeedback(sensorId, value); break;
    case 'waveform':        setSensorWaveform(sensorId, value); break;
    case 'filterCutoff':    setSensorFilterCutoff(sensorId, value); break;
    case 'filterResonance': setSensorFilterResonance(sensorId, value); break;
    case 'detune':          setSensorDetune(sensorId, value); break;
    case 'pan':             setSensorPan(sensorId, value); break;
    case 'chorusMix':       setSensorChorusMix(sensorId, value); break;
    case 'drive':           setSensorDrive(sensorId, value); break;
    case 'bitcrush':        setSensorBitcrush(sensorId, value); break;
    case 'glide':           setSensorGlide(sensorId, value); break;
    case 'octave':          setSensorOctave(sensorId); break;
    case 'fixedDegree':     setSensorFixedDegree(sensorId); break;
    case 'velocityCurve':
    case 'threshold':
    case 'retrigger':
    case 'noteLengthCap':
    case 'mute':
    case 'solo':
    case 'useGlobal':
      setSensorTriggerFlags(sensorId, { [key]: value });
      break;
  }
}

/** Re-sync a single sensor from state (e.g. after toggling useGlobal). */
export function syncSensorParams(sensorId) {
  const state  = getState();
  const sensor = state.sensors[sensorId];
  if (!sensor) return;
  const p = getEffectiveSensorParams(sensor, state);
  for (const [key, val] of Object.entries(p)) {
    if (key === 'id' || key === 'x' || key === 'y' || key === 'placed') continue;
    setSensorAudioParam(sensorId, key, val);
  }
  if (sensorId < voices.length) voices[sensorId]._params = { ...p };
}

/** Push every placed sensor's audio params from state into live voices. */
export function syncAllSensorParams() {
  const state = getState();
  for (const s of state.sensors) {
    if (s.placed === false) continue;
    syncSensorParams(s.id);
  }
  retune();
}

export function syncGlobalReverb() {
  if (!ctx) return;
  const state = getState();
  const mix   = state.audio.reverbMix ?? 0;
  const decay = state.audio.reverbDecay ?? 1.5;
  reverbWet.gain.setTargetAtTime(mix, ctx.currentTime, 0.02);
  if (Math.abs(decay - _lastReverbDecay) > 0.05) {
    _lastReverbDecay = decay;
    _rebuildReverb(decay);
  }
}

let _lastReverbDecay = 1.5;

function _rebuildReverb(decay = getState().audio.reverbDecay ?? 1.5) {
  if (!ctx || !reverb) return;
  const sr     = ctx.sampleRate;
  const length = Math.floor(sr * Math.max(0.1, decay));
  const ir     = ctx.createBuffer(2, length, sr);
  for (let c = 0; c < 2; c++) {
    const data = ir.getChannelData(c);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.5);
    }
  }
  reverb.buffer = ir;
}

export function silenceAll() {
  if (!ctx) return;
  voices.forEach(v => {
    v.active = false;
    clearTimeout(v.timer);
    clearTimeout(v.capTimer);
    v.gate.gain.cancelScheduledValues(ctx.currentTime);
    v.gate.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
  });
}

function _clamp01(v) { return Math.max(0, Math.min(1, v)); }

function _clampFeedback(value) {
  return Math.max(0, Math.min(0.75, value));
}

function _resolveEchoMix(p) {
  if (p.echo != null) return _clamp01(p.echo);
  return (p.delay ?? 0) > 0.001 ? LEGACY_ECHO_WET : 0;
}

function _makeDriveCurve(amount) {
  const curve = new Float32Array(256);
  const k     = amount * 100;
  for (let i = 0; i < 256; i++) {
    const x = (i / 255) * 2 - 1;
    curve[i] = k > 0 ? ((1 + k) * x) / (1 + k * Math.abs(x)) : x;
  }
  return curve;
}

function _makeBitcrushCurve(amount) {
  const curve = new Float32Array(256);
  if (amount <= 0) {
    for (let i = 0; i < 256; i++) curve[i] = (i / 255) * 2 - 1;
    return curve;
  }
  const bits  = Math.max(2, Math.round(16 - amount * 14));
  const steps = Math.pow(2, bits);
  for (let i = 0; i < 256; i++) {
    const x = (i / 255) * 2 - 1;
    curve[i] = Math.round(x * steps) / steps;
  }
  return curve;
}
