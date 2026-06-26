/**
 * Two.js scene manager.
 *
 * Uses canvas renderer so the sampler can read pixel data synchronously
 * via a plain drawImage() blit — no SVG serialization, no async race conditions.
 *
 * The canvas background is transparent (Two.js clears each frame with clearRect).
 * Luminance of transparent pixels = 0, which correctly reads as "dark" against
 * white shapes (luminance = 255). The visual black background comes from CSS.
 */

import Two from 'two.js';

let two       = null;
let container = null;
let pattern   = null;
let resizeObs = null;

export function initEngine(el) {
  container = el;

  two = new Two({
    type:       Two.Types.canvas,
    fullscreen: false,
    autostart:  true,
  });

  two.appendTo(container);

  const canvas = two.renderer.domElement;
  canvas.style.display    = 'block';
  canvas.style.width      = '100%';
  canvas.style.height     = '100%';
  canvas.style.background = '#000';

  fitToContainer();

  resizeObs = new ResizeObserver(fitToContainer);
  resizeObs.observe(container);

  return two;
}

function fitToContainer() {
  if (!two || !container) return;
  const { width, height } = container.getBoundingClientRect();
  const w = width  || 900;
  const h = height || 600;
  two.width  = w;
  two.height = h;
  two.renderer.setSize(w, h);
  pattern?.update?.();
}

export async function loadPattern(nameOrSchema, state) {
  if (pattern) {
    pattern.destroy?.();
    two.clear();
  }

  if (typeof nameOrSchema === 'object' && nameOrSchema !== null) {
    const mod = await import('./dynamic-renderer.js');
    pattern = mod;
    mod.create(two, { ...state, patternSchema: nameOrSchema });
    return;
  }

  const mod = await import(`./patterns/${nameOrSchema}.js`);
  pattern = mod;
  mod.create(two, state);
}

/** Rebuild the active pattern after a schema change. */
export function reloadFromState(state) {
  pattern?.update?.(state);
}

export function setSpeed(v)    { pattern?.setSpeed?.(v); }
export function setDuration(v) { pattern?.setDuration?.(v); }

let _paused = false;

export function isPaused() { return _paused; }

export function pauseAnimation() {
  if (_paused) return;
  _paused = true;
  pattern?.pause?.();
  two?.pause();
}

export function resumeAnimation() {
  if (!_paused) return;
  _paused = false;
  two?.play();
  pattern?.resume?.();
}

export function togglePause() {
  _paused ? resumeAnimation() : pauseAnimation();
  return _paused;
}

/** The canvas element — sampler blits from this synchronously. */
export function getTwo() { return two; }

export function destroy() {
  resizeObs?.disconnect();
  pattern?.destroy?.();
  two?.pause();
}
