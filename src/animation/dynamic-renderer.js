/**
 * Dynamic pattern renderer — builds Two.js shapes + GSAP timelines from a schema object.
 * Same interface as pattern modules: create, update, setSpeed, setDuration, pause, resume, destroy.
 */

import { gsap } from 'gsap';
import { resolveSchema } from './schema.js';

let two       = null;
let shapes    = [];
let timelines = [];
let _schema   = null;
let _speed    = 1;
let _duration = 4;

export function create(twoInstance, state) {
  two       = twoInstance;
  _speed    = state.animation?.speed    ?? 1;
  _duration = state.animation?.duration ?? 4;
  _schema   = resolveSchema(state);
  shapes    = [];
  timelines = [];
  buildScene();
}

function scaleFactor() {
  const tt = _schema.turntable ?? {};
  return Math.min(two.width, two.height) * (tt.radius ?? 0.35);
}

function center() {
  return { cx: two.width / 2, cy: two.height / 2 };
}

function applyStroke(shape, stroke, strokeWidth, opacity = 1) {
  shape.stroke    = stroke ?? '#fff';
  shape.linewidth = strokeWidth ?? 1.5;
  shape.opacity   = opacity ?? 1;
}

function buildShape(def, scale, parent, offsetX = 0, offsetY = 0) {
  const add = parent ? parent.add.bind(parent) : s => two.add(s);
  const ox = offsetX;
  const oy = offsetY;
  const rotRad = def.rotation ? (def.rotation * Math.PI) / 180 : 0;

  switch (def.type) {
    case 'line': {
      const line = two.makeLine(
        def.x1 * scale + ox, def.y1 * scale + oy,
        def.x2 * scale + ox, def.y2 * scale + oy,
      );
      applyStroke(line, def.stroke, def.strokeWidth, def.opacity);
      if (rotRad) line.rotation = rotRad;
      add(line);
      return line;
    }
    case 'circle': {
      const circle = two.makeCircle(def.cx * scale + ox, def.cy * scale + oy, def.r * scale);
      applyStroke(circle, def.stroke, def.strokeWidth, def.opacity);
      circle.fill = def.fill ?? 'none';
      if (rotRad) circle.rotation = rotRad;
      add(circle);
      return circle;
    }
    case 'rect': {
      const rect = two.makeRectangle(
        (def.x + def.w / 2) * scale + ox,
        (def.y + def.h / 2) * scale + oy,
        def.w * scale,
        def.h * scale,
      );
      applyStroke(rect, def.stroke, def.strokeWidth, def.opacity);
      rect.fill = def.fill ?? 'none';
      if (rotRad) rect.rotation = rotRad;
      add(rect);
      return rect;
    }
    case 'arc': {
      const start = (def.startAngle * Math.PI) / 180;
      const end   = (def.endAngle   * Math.PI) / 180;
      const arc = two.makeArcSegment(
        def.cx * scale + ox, def.cy * scale + oy, 0, def.r * scale, start, end,
      );
      applyStroke(arc, def.stroke, def.strokeWidth, def.opacity);
      arc.fill = 'none';
      if (rotRad) arc.rotation = rotRad;
      add(arc);
      return arc;
    }
    default:
      return null;
  }
}

function buildScene() {
  const { cx, cy } = center();
  const scale = scaleFactor();
  const tt    = { ..._schema.turntable };

  // Black background so transparent pixels never falsely trigger sensors
  const bg = two.makeRectangle(cx, cy, two.width, two.height);
  bg.fill   = '#000';
  bg.stroke = 'none';
  shapes.push(bg);

  let ring = null;
  if (tt.showRing !== false) {
    ring = two.makeCircle(cx, cy, scale);
    applyStroke(ring, tt.stroke, tt.strokeWidth);
    ring.fill = tt.fill ?? 'none';
    shapes.push(ring);
  }

  const turntableGroup = two.makeGroup();
  turntableGroup.translation.set(cx, cy);
  shapes.push(turntableGroup);

  for (const def of _schema.shapes ?? []) {
    const onDisc = def.onTurntable !== false;
    const shape = onDisc
      ? buildShape(def, scale, turntableGroup)
      : buildShape(def, scale, null, cx, cy);
    if (shape) shapes.push(shape);
  }

  const satellites = [];
  for (const def of _schema.satellites ?? []) {
    const dot = two.makeCircle(cx, cy, def.r ?? 4);
    dot.stroke = 'none';
    dot.fill   = def.fill ?? '#fff';
    dot.opacity = def.opacity ?? 1;
    shapes.push(dot);
    satellites.push({ dot, def });
  }

  buildTimelines(ring, turntableGroup, satellites, cx, cy, scale);
}

function buildTimelines(ring, turntableGroup, satellites, cx, cy, scale) {
  timelines.forEach(tl => tl.kill());
  timelines = [];

  if (ring) {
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
  }

  // Spokes rotate at half the satellite speed (matches default-loop)
  const spinTl = gsap.timeline({ repeat: -1, ease: 'none' });
  spinTl.to(turntableGroup, {
    rotation: Math.PI * 2,
    duration: _duration * 2,
    ease: 'none',
    onUpdate: () => two.update(),
  });
  spinTl.timeScale(_speed);
  timelines.push(spinTl);

  satellites.forEach(({ dot, def }) => {
    const startRad = ((def.startAngle ?? 0) * Math.PI) / 180;
    const orbit    = (def.orbitRadius ?? 1) * scale;
    const mult     = def.speedMultiplier ?? 1;
    const proxy    = { angle: startRad };
    const tl = gsap.timeline({ repeat: -1, ease: 'none' });
    tl.to(proxy, {
      angle: startRad + Math.PI * 2,
      duration: _duration / mult,
      ease: 'none',
      onUpdate() {
        dot.translation.x = cx + Math.cos(proxy.angle) * orbit;
        dot.translation.y = cy + Math.sin(proxy.angle) * orbit;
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
  destroy();
  buildScene();
}

export function pause()  { timelines.forEach(tl => tl.pause()); }
export function resume() { timelines.forEach(tl => tl.resume()); }

export function update(state) {
  if (!two) return;
  if (state) _schema = resolveSchema(state);
  destroy();
  buildScene();
}

export function destroy() {
  timelines.forEach(tl => tl.kill());
  timelines = [];
  shapes    = [];
  two?.clear();
}
