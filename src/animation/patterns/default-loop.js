/**
 * default-loop — high-contrast vector pattern.
 *
 * Draws a breathing ring with orbiting satellites and rotating spokes.
 * Two.js manages geometry; GSAP manages timing.
 *
 * Exports: { create, update, setSpeed, setDuration, destroy }
 */

import { gsap } from 'gsap';

const SHAPE_COUNT = 5;

let two       = null;
let shapes    = [];
let timelines = [];
let _speed    = 1;
let _duration = 4;

export function create(twoInstance, state) {
  two      = twoInstance;
  _speed   = state.animation?.speed    ?? 1;
  _duration= state.animation?.duration ?? 4;

  shapes    = [];
  timelines = [];

  buildScene();
}

function buildScene() {
  const cx = two.width  / 2;
  const cy = two.height / 2;
  const r  = Math.min(two.width, two.height) * 0.35;

  // Black background so transparent pixels never falsely trigger sensors
  const bg = two.makeRectangle(cx, cy, two.width, two.height);
  bg.fill   = '#000';
  bg.stroke = 'none';
  shapes.push(bg);

  // Central ring
  const ring = two.makeCircle(cx, cy, r);
  ring.stroke    = '#fff';
  ring.linewidth = 2;
  ring.fill      = 'none';
  shapes.push(ring);

  // Spokes — stored as proxy objects so we can rotate them via GSAP
  const spokeGroup = { angle: 0, cx, cy, r, shapes: [] };
  for (let i = 0; i < SHAPE_COUNT; i++) {
    const angle = (i / SHAPE_COUNT) * Math.PI * 2;
    const line = two.makeLine(
      cx + Math.cos(angle) * r * 0.3,
      cy + Math.sin(angle) * r * 0.3,
      cx + Math.cos(angle) * r,
      cy + Math.sin(angle) * r,
    );
    line.stroke    = '#fff';
    line.linewidth = 1.5;
    spokeGroup.shapes.push(line);
    shapes.push(line);
  }

  // Satellite dots
  const satellites = [];
  for (let i = 0; i < SHAPE_COUNT; i++) {
    const dot = two.makeCircle(cx, cy, 4);
    dot.stroke = 'none';
    dot.fill   = '#fff';
    satellites.push(dot);
    shapes.push(dot);
  }

  buildTimelines(ring, spokeGroup, satellites, cx, cy, r);
}

function buildTimelines(ring, spokeGroup, satellites, cx, cy, r) {
  timelines.forEach(tl => tl.kill());
  timelines = [];

  // Ring breathes
  const breathProxy = { scale: 1 };
  const breathTl = gsap.timeline({ repeat: -1 });
  breathTl
    .to(breathProxy, {
      scale: 1.08,
      duration: _duration / 2,
      ease: 'sine.inOut',
      onUpdate() { ring.scale = breathProxy.scale; two.update(); },
    })
    .to(breathProxy, {
      scale: 0.92,
      duration: _duration / 2,
      ease: 'sine.inOut',
      onUpdate() { ring.scale = breathProxy.scale; two.update(); },
    });
  breathTl.timeScale(_speed);
  timelines.push(breathTl);

  // Spokes rotate in place around canvas center
  const spinProxy = { angle: 0 };
  const spinTl = gsap.timeline({ repeat: -1, ease: 'none' });
  spinTl.to(spinProxy, {
    angle: Math.PI * 2,
    duration: _duration * 2,
    ease: 'none',
    onUpdate() {
      spokeGroup.shapes.forEach((line, i) => {
        const base = (i / SHAPE_COUNT) * Math.PI * 2 + spinProxy.angle;
        line.vertices[0].x = cx + Math.cos(base) * r * 0.3;
        line.vertices[0].y = cy + Math.sin(base) * r * 0.3;
        line.vertices[1].x = cx + Math.cos(base) * r;
        line.vertices[1].y = cy + Math.sin(base) * r;
      });
      two.update();
    },
  });
  spinTl.timeScale(_speed);
  timelines.push(spinTl);

  // Satellites orbit the ring
  satellites.forEach((dot, i) => {
    const startAngle = (i / SHAPE_COUNT) * Math.PI * 2;
    const proxy = { angle: startAngle };
    const tl = gsap.timeline({ repeat: -1, ease: 'none' });
    tl.to(proxy, {
      angle: startAngle + Math.PI * 2,
      duration: _duration,
      ease: 'none',
      onUpdate() {
        dot.translation.x = cx + Math.cos(proxy.angle) * r;
        dot.translation.y = cy + Math.sin(proxy.angle) * r;
        two.update();
      },
    });
    tl.timeScale(_speed);
    timelines.push(tl);
  });
}

export function setSpeed(v) {
  _speed = v;
  timelines.forEach(tl => tl.timeScale(v));
}

export function setDuration(v) {
  if (Math.abs(v - _duration) < 0.01) return;
  _duration = v;
  // Rebuild everything with new duration
  destroy();
  buildScene();
}

export function pause()  { timelines.forEach(tl => tl.pause()); }
export function resume() { timelines.forEach(tl => tl.resume()); }

export function update() {
  if (!two || shapes.length === 0) return;
  destroy();
  buildScene();
}

export function destroy() {
  timelines.forEach(tl => tl.kill());
  timelines = [];
  shapes    = [];
  two?.clear();
}
