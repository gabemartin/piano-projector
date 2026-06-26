/**
 * Luminance sampler — reads canvas pixels under each sensor dot.
 * Throttled to ~30fps. Per-sensor threshold from effective audio params.
 */

import { getState } from '../state/app-state.js';
import { triggerSensor } from '../audio/engine.js';
import { setDotActive } from './overlay.js';
import { getTwo } from '../animation/engine.js';
import { getEffectiveSensorParams } from '../audio/sensor-params.js';

const SAMPLE_FPS      = 30;
const SAMPLE_INTERVAL = 1000 / SAMPLE_FPS;
const SAMPLE_RADIUS   = 10;

let offCanvas   = null;
let offCtx      = null;
let _running    = false;
let _lastSample = 0;
let _rafId      = null;

export function initSampler() {
  offCanvas = document.createElement('canvas');
  offCtx    = offCanvas.getContext('2d', { willReadFrequently: true });
  _running  = true;
  _rafId    = requestAnimationFrame(loop);
}

export function stopSampler() {
  _running = false;
  if (_rafId) cancelAnimationFrame(_rafId);
}

function loop(now) {
  if (!_running) return;
  _rafId = requestAnimationFrame(loop);

  if (now - _lastSample < SAMPLE_INTERVAL) return;
  _lastSample = now;

  sample();
}

function sample() {
  const two = getTwo();
  if (!two) return;

  const srcCanvas = two.renderer.domElement;
  if (!srcCanvas || srcCanvas.tagName !== 'CANVAS') return;

  const w = srcCanvas.width;
  const h = srcCanvas.height;
  if (w === 0 || h === 0) return;

  if (offCanvas.width !== w || offCanvas.height !== h) {
    offCanvas.width  = w;
    offCanvas.height = h;
  }

  offCtx.clearRect(0, 0, w, h);
  offCtx.drawImage(srcCanvas, 0, 0);

  readSensors(w, h);
}

function readSensors(w, h) {
  const state = getState();

  for (const sensor of state.sensors) {
    if (sensor.placed === false) continue;

    const p  = getEffectiveSensorParams(sensor, state);
    const cx = Math.round(sensor.x * w);
    const cy = Math.round(sensor.y * h);

    const x0 = Math.max(0, cx - SAMPLE_RADIUS);
    const y0 = Math.max(0, cy - SAMPLE_RADIUS);
    const bw = Math.min(SAMPLE_RADIUS * 2 + 1, w - x0);
    const bh = Math.min(SAMPLE_RADIUS * 2 + 1, h - y0);
    if (bw <= 0 || bh <= 0) continue;

    let data;
    try {
      data = offCtx.getImageData(x0, y0, bw, bh).data;
    } catch {
      continue;
    }

    let peak = 0;
    for (let i = 0; i < data.length; i += 4) {
      const a   = data[i + 3] / 255;
      const lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) * a;
      if (lum > peak) peak = lum;
    }

    const threshold = p.threshold ?? 180;
    const bright    = peak > threshold;

    setDotActive(sensor.id, bright);
    triggerSensor(sensor.id, { bright, peak });
  }
}
