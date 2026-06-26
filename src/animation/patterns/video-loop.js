/**
 * video-loop — plays a video file letterboxed on the canvas.
 *
 * Crossfade mode (default): two video elements A/B cross-dissolve at the loop
 * seam. Hard-cut mode: single element with native loop.
 *
 * CORS note: cross-origin video without CORS headers taints the canvas;
 * getImageData then throws and the sampler skips silently — sensors won't
 * trigger for such assets.
 *
 * Exports: { create, setSpeed, setDuration, update, pause, resume, destroy }
 */

import { gsap } from 'gsap';
import { resolveMediaUrl } from '../../media/assets.js';

let two       = null;
let _state    = null;
let _rafId    = null;
let _playing  = false;
let _origPlay = null; // intercepted two.play to prevent engine from restarting Two.js loop

let videoA    = null;
let videoB    = null;
let opacityA  = 1;
let opacityB  = 0;
let _crossfading = false;
let _fadeTl   = null;

// Letterbox geometry (computed on video metadata + resize)
let _vw = 0, _vh = 0;
let _drawX = 0, _drawY = 0, _drawW = 0, _drawH = 0;

// ── Helpers ─────────────────────────────────────────────────────────────────

function activeUrl() {
  const m = _state?.animation?.media ?? {};
  return resolveMediaUrl(m.videoUrl || m.videoAsset || '');
}

function useCrossfade() {
  return _state?.animation?.media?.videoCrossfade !== false;
}

function crossfadeSec() {
  return Math.max(0.1, _state?.animation?.media?.crossfadeDuration ?? 0.5);
}

function activeSpeed() {
  return Math.max(0.1, _state?.animation?.speed ?? 1);
}

function invertColors() {
  return _state?.animation?.media?.mediaInvert === true;
}

function makeVideoEl(url) {
  const v = document.createElement('video');
  v.crossOrigin    = 'anonymous';
  v.muted          = true;
  v.playsInline    = true;
  v.preload        = 'auto';
  v.playbackRate   = activeSpeed();
  v.src            = url;
  return v;
}

function canvasDims() {
  // Use actual canvas pixel dimensions, not two.width/two.height (CSS pixels).
  // On Retina displays the canvas buffer is 2× larger than the CSS size;
  // drawImage operates in physical pixels, so we must match.
  const ctx = two?.renderer?.ctx;
  if (ctx) return { cw: ctx.canvas.width, ch: ctx.canvas.height };
  return { cw: two?.width ?? 0, ch: two?.height ?? 0 };
}

function recomputeLetterbox() {
  if (!_vw || !_vh || !two) return;
  const { cw, ch } = canvasDims();
  // Scale to fill full canvas width; center vertically.
  const scale = cw / _vw;
  _drawW = cw;
  _drawH = _vh * scale;
  _drawX = 0;
  _drawY = (ch - _drawH) / 2;
}

function drawVideo(ctx, video, alpha) {
  if (!video || video.readyState < 2 || alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (invertColors()) ctx.filter = 'invert(1)';
  ctx.drawImage(video, _drawX, _drawY, _drawW, _drawH);
  ctx.filter = 'none';
  ctx.restore();
}

// ── Video setup ──────────────────────────────────────────────────────────────

function teardownVideos() {
  _fadeTl?.kill();
  _fadeTl = null;
  _crossfading = false;
  opacityA = 1;
  opacityB = 0;
  [videoA, videoB].forEach(v => {
    if (!v) return;
    v.pause();
    v.src = '';
    v.load();
  });
  videoA = null;
  videoB = null;
  _vw = _vh = 0;
}

function setupVideo(url) {
  teardownVideos();
  if (!url) return;

  videoA = makeVideoEl(url);
  videoA.loop = !useCrossfade();

  videoA.addEventListener('loadedmetadata', () => {
    _vw = videoA.videoWidth;
    _vh = videoA.videoHeight;
    recomputeLetterbox();
  }, { once: true });

  videoA.play().catch(() => {});

  if (useCrossfade()) {
    videoB = makeVideoEl(url);
    videoB.loop = false;
  }
}

// ── Crossfade logic ───────────────────────────────────────────────────────────

function tickCrossfade() {
  if (!useCrossfade() || !videoA || !videoB || _crossfading) return;
  const dur = videoA.duration;
  if (!isFinite(dur) || dur <= 0) return;

  const fadeSec  = crossfadeSec();
  const timeLeft = dur - videoA.currentTime;

  if (timeLeft > fadeSec) return;

  _crossfading = true;
  videoB.currentTime = 0;
  videoB.playbackRate = activeSpeed();
  videoB.play().catch(() => {});

  opacityB = 0;
  _fadeTl?.kill();
  _fadeTl = gsap.timeline({
    onComplete() {
      // Swap roles
      const tmp = videoA;
      videoA = videoB;
      videoB = tmp;
      opacityA = 1;
      opacityB = 0;
      videoB.pause();
      _crossfading = false;
    },
  });
  _fadeTl.to({}, {
    duration: fadeSec,
    ease: 'power1.inOut',
    onUpdate() {
      const p = _fadeTl.progress();
      opacityA = 1 - p;
      opacityB = p;
    },
  });
}

// ── Render loop ──────────────────────────────────────────────────────────────

function renderFrame() {
  const ctx     = two.renderer.ctx;
  const { cw, ch } = canvasDims();

  ctx.clearRect(0, 0, cw, ch);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, cw, ch);

  recomputeLetterbox();
  tickCrossfade();
  drawVideo(ctx, videoA, opacityA);
  drawVideo(ctx, videoB, opacityB);
}

function startLoop() {
  _playing = true;
  function loop() {
    if (!_playing) return;
    renderFrame();
    _rafId = requestAnimationFrame(loop);
  }
  _rafId = requestAnimationFrame(loop);
}

// ── Contract ─────────────────────────────────────────────────────────────────

export function create(twoInstance, state) {
  two    = twoInstance;
  _state = state;

  // Intercept two.play() so engine.resumeAnimation() cannot restart Two.js's own
  // rAF loop (which would clear our canvas draws via its own clearRect).
  _origPlay = two.play.bind(two);
  two.play  = () => {};
  two.pause();

  setupVideo(activeUrl());
  startLoop();
}

export function setSpeed(v) {
  const rate = Math.max(0.1, v);
  if (videoA) videoA.playbackRate = rate;
  if (videoB) videoB.playbackRate = rate;
}

export function setDuration(_v) {
  // Video duration is fixed by the source file — no-op.
}

export function update(state) {
  if (state) _state = state;
  recomputeLetterbox();
}

export function pause() {
  _playing = false;
  cancelAnimationFrame(_rafId);
  videoA?.pause();
  videoB?.pause();
  _fadeTl?.pause();
}

export function resume() {
  videoA?.play().catch(() => {});
  if (_crossfading && videoB) videoB.play().catch(() => {});
  _fadeTl?.resume();
  startLoop();
}

export function destroy() {
  _playing = false;
  cancelAnimationFrame(_rafId);
  teardownVideos();

  // Restore Two.js play method and restart its rAF loop
  if (two && _origPlay) {
    two.play = _origPlay;
    _origPlay();
  }

  two       = null;
  _state    = null;
  _origPlay = null;
  _rafId    = null;
}
