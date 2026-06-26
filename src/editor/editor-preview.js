/**
 * Static Two.js preview for the pattern editor mini canvas.
 * Builds shapes from schema and maps shape IDs to Two.js objects for hit-testing.
 */

import { resolveSchema } from '../animation/schema.js';

const PREVIEW_SIZE = 320;

export function getPreviewSize() {
  return PREVIEW_SIZE;
}

export function createEditorPreview(two, schema) {
  const resolved = schema ?? resolveSchema({});
  const scale    = PREVIEW_SIZE * (resolved.turntable?.radius ?? 0.35);
  const cx       = PREVIEW_SIZE / 2;
  const cy       = PREVIEW_SIZE / 2;
  const hitMap   = new Map();

  two.clear();

  const bg = two.makeRectangle(cx, cy, PREVIEW_SIZE, PREVIEW_SIZE);
  bg.fill   = '#111';
  bg.stroke = 'none';

  const tt = resolved.turntable ?? {};
  if (tt.showRing !== false) {
    const ring = two.makeCircle(cx, cy, scale);
    ring.stroke    = tt.stroke ?? '#fff';
    ring.linewidth = tt.strokeWidth ?? 2;
    ring.fill      = tt.fill ?? 'none';
    ring.opacity   = 0.35;
  }

  const turntableGroup = two.makeGroup();
  turntableGroup.translation.set(cx, cy);

  for (const def of resolved.shapes ?? []) {
    const onDisc = def.onTurntable !== false;
    const shape  = buildShape(two, def, scale, onDisc ? turntableGroup : null, onDisc ? 0 : cx, onDisc ? 0 : cy);
    if (shape && def.id) {
      hitMap.set(def.id, { def, shape });
      wireClick(shape, def.id);
    }
  }

  for (const def of resolved.satellites ?? []) {
    const angle = ((def.startAngle ?? 0) * Math.PI) / 180;
    const orbit = (def.orbitRadius ?? 1) * scale;
    const dot   = two.makeCircle(cx + Math.cos(angle) * orbit, cy + Math.sin(angle) * orbit, def.r ?? 4);
    dot.stroke = 'none';
    dot.fill   = def.fill ?? '#fff';
    dot.opacity = 0.5;
  }

  two.update();

  function wireClick(shape, id) {
    const el = shape._renderer?.elem ?? shape._renderer?.domElement;
    if (!el) return;
    el.style.cursor = 'pointer';
    el.addEventListener('click', e => {
      e.stopPropagation();
      onShapeClick?.(id);
    });
  }

  let onShapeClick = null;

  function setSelection(id) {
    for (const [shapeId, { shape, def }] of hitMap) {
      const selected = shapeId === id;
      shape.linewidth = selected ? (def.strokeWidth ?? 1.5) + 2 : (def.strokeWidth ?? 1.5);
      shape.stroke    = selected ? '#38bdf8' : (def.stroke ?? '#fff');
    }
    two.update();
  }

  function setOnShapeClick(fn) {
    onShapeClick = fn;
  }

  function pixelToNorm(px, py) {
    return { x: (px - cx) / scale, y: (py - cy) / scale };
  }

  return { hitMap, setSelection, setOnShapeClick, pixelToNorm, scale, cx, cy, destroy: () => two.clear() };
}

/** Find the topmost shape at normalized coordinates. */
export function hitTestShape(norm, shapes, threshold = 0.06) {
  for (let i = shapes.length - 1; i >= 0; i--) {
    const s = shapes[i];
    if (s.type === 'circle') {
      if (Math.hypot(norm.x - s.cx, norm.y - s.cy) <= (s.r ?? 0.15) + threshold) return s.id;
    } else if (s.type === 'line') {
      if (distToSegment(norm, s) <= threshold) return s.id;
    } else if (s.type === 'rect') {
      if (norm.x >= s.x && norm.x <= s.x + s.w && norm.y >= s.y && norm.y <= s.y + s.h) return s.id;
    } else if (s.type === 'arc') {
      if (Math.hypot(norm.x - s.cx, norm.y - s.cy) <= (s.r ?? 0.5) + threshold) return s.id;
    }
  }
  return null;
}

function distToSegment(p, line) {
  const ax = line.x1, ay = line.y1, bx = line.x2, by = line.y2;
  const dx = bx - ax, dy = by - ay;
  const lenSq = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / lenSq));
  return Math.hypot(p.x - (ax + t * dx), p.y - (ay + t * dy));
}

function buildShape(two, def, scale, parent, offsetX, offsetY) {
  const add = parent ? parent.add.bind(parent) : s => two.add(s);
  const ox  = offsetX;
  const oy  = offsetY;

  switch (def.type) {
    case 'line': {
      const line = two.makeLine(
        def.x1 * scale + ox, def.y1 * scale + oy,
        def.x2 * scale + ox, def.y2 * scale + oy,
      );
      styleShape(line, def);
      add(line);
      return line;
    }
    case 'circle': {
      const c = two.makeCircle(def.cx * scale + ox, def.cy * scale + oy, def.r * scale);
      styleShape(c, def);
      c.fill = def.fill ?? 'none';
      add(c);
      return c;
    }
    case 'rect': {
      const r = two.makeRectangle(
        (def.x + def.w / 2) * scale + ox,
        (def.y + def.h / 2) * scale + oy,
        def.w * scale, def.h * scale,
      );
      styleShape(r, def);
      r.fill = def.fill ?? 'none';
      add(r);
      return r;
    }
    case 'arc': {
      const start = (def.startAngle * Math.PI) / 180;
      const end   = (def.endAngle   * Math.PI) / 180;
      const a = two.makeArcSegment(def.cx * scale + ox, def.cy * scale + oy, 0, def.r * scale, start, end);
      styleShape(a, def);
      a.fill = 'none';
      add(a);
      return a;
    }
    default:
      return null;
  }
}

function styleShape(shape, def) {
  shape.stroke    = def.stroke ?? '#fff';
  shape.linewidth = def.strokeWidth ?? 1.5;
  shape.opacity   = def.opacity ?? 1;
}
