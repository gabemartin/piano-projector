/**
 * Web Audio lookahead metronome.
 * 25 ms timer interval, ~100 ms lookahead window.
 * Accent (higher freq + gain) on beat 1 of each bar; click on beats 2+.
 * Anchored to the transport playhead so clicks stay phase-aligned with clip loops.
 */

import { getAudioContext } from '../audio/engine.js';

const INTERVAL_MS = 25;
const LOOKAHEAD_S = 0.1;

let _intervalId   = null;
let _nextBeatTime = 0;
let _beatCount    = 0;   // 0-indexed position within current bar
let _bpm          = 120;
let _beatsPerBar  = 4;
let _flashEl      = null;

export function initMetronome(flashEl) {
  _flashEl = flashEl ?? null;
}

/**
 * Start the metronome, anchoring beat 0 to (audioContext.currentTime + anchorTimeSec).
 * @param {number} anchorTimeSec - seconds from now to the start of the first beat
 */
export function startMetronome(anchorTimeSec) {
  const ctx = getAudioContext();
  if (!ctx) return;
  stopMetronome();
  _nextBeatTime = ctx.currentTime + (anchorTimeSec ?? 0);
  _beatCount    = 0;
  _intervalId   = setInterval(_scheduler, INTERVAL_MS);
}

export function stopMetronome() {
  clearInterval(_intervalId);
  _intervalId = null;
}

export function setMetronomeParams({ bpm, beatsPerBar } = {}) {
  if (bpm         != null) _bpm         = bpm;
  if (beatsPerBar != null) _beatsPerBar = beatsPerBar;
}

// ── Internal ──────────────────────────────────────────────────────────────────

function _scheduler() {
  const ctx = getAudioContext();
  if (!ctx) return;

  while (_nextBeatTime < ctx.currentTime + LOOKAHEAD_S) {
    _scheduleClick(_nextBeatTime, _beatCount === 0);
    _beatCount    = (_beatCount + 1) % _beatsPerBar;
    _nextBeatTime += 60 / _bpm;
  }
}

function _scheduleClick(time, isAccent) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const osc  = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.frequency.value = isAccent ? 1200 : 800;
  gain.gain.setValueAtTime(isAccent ? 0.25 : 0.12, time);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.04);
  osc.start(time);
  osc.stop(time + 0.05);

  if (isAccent && _flashEl) {
    const delayMs = Math.max(0, (time - ctx.currentTime) * 1000);
    setTimeout(() => {
      _flashEl?.classList.add('metronome-flash');
      setTimeout(() => _flashEl?.classList.remove('metronome-flash'), 120);
    }, delayMs);
  }
}
