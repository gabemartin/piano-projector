/**
 * bitmap-spin — centered square image that spins on the canvas.
 *
 * Draws directly to the Two.js canvas context (like video-loop) so that
 * arbitrary 2D clipping paths can be applied — specifically the optional
 * circular mask that makes the image look like a spinning vinyl record.
 *
 * The image source should be square for perfect rotation.
 * Scale is relative to the shorter canvas dimension (0–1).
 *
 * Exports: { create, setSpeed, setDuration, update, pause, resume, destroy }
 */

import { resolveMediaUrl } from '../../media/assets.js';

let two       = null;
let _state    = null;
let _origPlay = null;
let _rafId    = null;
let _playing  = false;

let _img      = null;   // loaded HTMLImageElement
let _angle    = 0;      // current rotation in radians
let _speed    = 1;
let _dur      = 4;
let _lastTime = null;

// ── Helpers ──────────────────────────────────────────────────────────────────

function canvasDims() {
  const ctx = two?.renderer?.ctx;
  if (ctx) return { cw: ctx.canvas.width, ch: ctx.canvas.height };
  return { cw: two?.width ?? 0, ch: two?.height ?? 0 };
}

function activeUrl() {
  const m = _state?.animation?.media ?? {};
  return resolveMediaUrl(m.bitmapUrl || m.bitmapAsset || '');
}

function circleMask() {
  return _state?.animation?.media?.bitmapCircleMask === true;
}

function invertColors() {
  return _state?.animation?.media?.mediaInvert === true;
}

function targetSize() {
  const { cw, ch } = canvasDims();
  const factor = _state?.animation?.media?.bitmapScale ?? 0.7;
  return Math.min(cw, ch) * factor;
}

// ── Image loading ─────────────────────────────────────────────────────────────

function loadImage(url) {
  _img = null;
  if (!url) return;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => { _img = img; };
  img.src = url;
}

// ── Render ────────────────────────────────────────────────────────────────────

function renderFrame(dt) {
  const radsPerSec = (Math.PI * 2 * _speed) / _dur;
  _angle += radsPerSec * dt;

  const ctx      = two.renderer.ctx;
  const { cw, ch } = canvasDims();
  const cx       = cw / 2;
  const cy       = ch / 2;
  const size     = targetSize();

  ctx.clearRect(0, 0, cw, ch);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, cw, ch);

  if (!_img) return;

  ctx.save();
  if (invertColors()) ctx.filter = 'invert(1)';
  ctx.translate(cx, cy);

  if (circleMask()) {
    ctx.beginPath();
    ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
    ctx.clip();
  }

  ctx.rotate(_angle);
  ctx.drawImage(_img, -size / 2, -size / 2, size, size);
  ctx.filter = 'none';
  ctx.restore();
}

// ── Loop ──────────────────────────────────────────────────────────────────────

function startLoop() {
  _playing  = true;
  _lastTime = null;

  function loop(now) {
    if (!_playing) return;
    const dt  = _lastTime != null ? (now - _lastTime) / 1000 : 0;
    _lastTime = now;
    renderFrame(dt);
    _rafId = requestAnimationFrame(loop);
  }

  _rafId = requestAnimationFrame(loop);
}

// ── Contract ──────────────────────────────────────────────────────────────────

export function create(twoInstance, state) {
  two    = twoInstance;
  _state = state;
  _speed = state.animation?.speed    ?? 1;
  _dur   = state.animation?.duration ?? 4;
  _angle = 0;

  // Intercept two.play() so engine.resumeAnimation() doesn't restart Two.js's
  // own rAF loop and clobber our direct canvas draws.
  _origPlay = two.play.bind(two);
  two.play  = () => {};
  two.pause();

  loadImage(activeUrl());
  startLoop();
}

export function setSpeed(v) {
  _speed = v;
}

export function setDuration(v) {
  _dur = v;
}

export function update(state) {
  if (state) _state = state;
  // speed / duration / scale / mask are all read per-frame — no rebuild needed
}

export function pause() {
  _playing = false;
  cancelAnimationFrame(_rafId);
}

export function resume() {
  startLoop();
}

export function destroy() {
  _playing = false;
  cancelAnimationFrame(_rafId);
  _img = null;

  if (two && _origPlay) {
    two.play = _origPlay;
    _origPlay();
  }

  two       = null;
  _state    = null;
  _origPlay = null;
  _rafId    = null;
}
