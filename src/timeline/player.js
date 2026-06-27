/**
 * Timeline sequence player.
 * Plays each item's preset for loops × wallTime seconds, then advances.
 * Items may carry animSpeed/animDuration overrides set by auto-adjust.
 * Integrates with animation/engine.js pause/resume so Space key still works.
 */

import { getState } from '../state/app-state.js';
import { getPresetById, applyPresetData } from '../controls/preset-store.js';
import { isPaused, pauseAnimation, resumeAnimation } from '../animation/engine.js';

let _playing      = false;
let _startWall    = 0;   // performance.now() when current play segment started
let _offset       = 0;   // accumulated seconds before current segment
let _rafId        = null;
let _lastItemIdx  = -1;
let _onTick       = null; // (positionSec, totalSec) => void

export function initPlayer(onTick) {
  _onTick = onTick;
}

export function play() {
  if (_playing) return;
  _playing    = true;
  _startWall  = performance.now();
  _lastItemIdx = -1;
  if (isPaused()) resumeAnimation();
  _loop();
}

export function pause() {
  if (!_playing) return;
  _offset  += (performance.now() - _startWall) / 1000;
  _playing  = false;
  cancelAnimationFrame(_rafId);
  pauseAnimation();
}

export function stop() {
  _playing     = false;
  _offset      = 0;
  _lastItemIdx = -1;
  cancelAnimationFrame(_rafId);
}

export function seek(positionSec) {
  const wasPlaying = _playing;
  if (wasPlaying) {
    _playing = false;
    cancelAnimationFrame(_rafId);
  }

  _offset      = Math.max(0, positionSec);
  _startWall   = performance.now();
  _lastItemIdx = -1;

  const { items, totalSec } = _buildSequence();
  if (items.length > 0 && totalSec > 0) {
    const looped = _offset % totalSec;
    const entry  = _entryAtPos(items, looped);
    if (entry) applyPresetData(entry.preset, entry.animOverride);
  }

  if (wasPlaying) {
    _playing = true;
    _loop();
  }
}

export function getPlaybackPosition() {
  if (!_playing) return _offset;
  return _offset + (performance.now() - _startWall) / 1000;
}

export function isPlaying() { return _playing; }

// ── Internal ──────────────────────────────────────────────────────────────────

function _buildSequence() {
  const rawItems = getState().timeline?.items ?? [];

  const items = rawItems.map(item => {
    const preset = getPresetById(item.presetId);
    if (!preset) return null;

    const animOverride = _resolveOverride(item);
    const speed    = animOverride?.speed    ?? preset.animation.speed;
    const duration = animOverride?.duration ?? preset.animation.duration;
    const wallTime = duration / speed;
    const total    = wallTime * item.loops;
    return { item, preset, animOverride, wallTime, total };
  }).filter(Boolean);

  const totalSec = items.reduce((s, x) => s + x.total, 0);
  return { items, totalSec };
}

function _resolveOverride(item) {
  const override = {};
  if (item.animSpeed    != null) override.speed    = item.animSpeed;
  if (item.animDuration != null) override.duration = item.animDuration;
  return Object.keys(override).length ? override : null;
}

function _entryAtPos(items, posInCycle) {
  let cursor = 0;
  for (const entry of items) {
    if (posInCycle < cursor + entry.total) return entry;
    cursor += entry.total;
  }
  return items.at(-1) ?? null;
}

function _indexAtPos(items, posInCycle) {
  let cursor = 0;
  for (let i = 0; i < items.length; i++) {
    if (posInCycle < cursor + items[i].total) return i;
    cursor += items[i].total;
  }
  return items.length - 1;
}

function _loop() {
  if (!_playing) return;

  const pos = getPlaybackPosition();
  const { items, totalSec } = _buildSequence();

  if (items.length === 0) {
    _onTick?.(0, 0);
    _rafId = requestAnimationFrame(_loop);
    return;
  }

  const loopedPos = totalSec > 0 ? pos % totalSec : 0;
  const idx       = _indexAtPos(items, loopedPos);

  if (idx !== _lastItemIdx) {
    _lastItemIdx = idx;
    const entry = items[idx];
    applyPresetData(entry.preset, entry.animOverride);
  }

  _onTick?.(pos, totalSec);
  _rafId = requestAnimationFrame(_loop);
}
