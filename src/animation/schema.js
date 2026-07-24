/**
 * Pattern schema constants and the turntable snapshot (default-loop as JSON).
 * Coordinates are normalized to turntable center; 1.0 = edge of the ring.
 */

export const SHAPE_DEFAULTS = {
  line: {
    type: 'line', onTurntable: true,
    x1: 0, y1: 0, x2: 1, y2: 0,
    stroke: '#fff', strokeWidth: 1.5, opacity: 1,
    rotation: 0, tiltDeg: 0,
  },
  circle: {
    type: 'circle', onTurntable: true,
    cx: 0, cy: 0, r: 0.15,
    stroke: '#fff', fill: 'none', strokeWidth: 2, opacity: 1,
    rotation: 0,
  },
  rect: {
    type: 'rect', onTurntable: true,
    x: -0.5, y: -0.5, w: 1, h: 1,
    stroke: '#fff', fill: 'none', strokeWidth: 1.5, opacity: 1,
    rotation: 0,
  },
  arc: {
    type: 'arc', onTurntable: true,
    cx: 0, cy: 0, r: 0.5, startAngle: 0, endAngle: 180,
    stroke: '#fff', strokeWidth: 2, opacity: 1,
    rotation: 0,
  },
};

export const TURNTABLE_DEFAULTS = {
  radius: 0.35,
  strokeWidth: 2,
  stroke: '#fff',
  fill: 'none',
  showRing: true,
};

export const TURNTABLE_SNAPSHOT = {
  version: 1,
  name: 'Turntable',
  turntable: { ...TURNTABLE_DEFAULTS },
  shapes: Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * Math.PI * 2;
    return {
      id: `spoke-${i}`,
      type: 'line',
      onTurntable: true,
      x1: Math.cos(a) * 0.3,
      y1: Math.sin(a) * 0.3,
      x2: Math.cos(a) * 1.0,
      y2: Math.sin(a) * 1.0,
      stroke: '#fff',
      strokeWidth: 1.5,
      opacity: 1,
    };
  }),
  satellites: Array.from({ length: 5 }, (_, i) => ({
    id: `sat-${i}`,
    r: 4,
    fill: '#fff',
    orbitRadius: 1.0,
    startAngle: (i / 5) * 360,
    speedMultiplier: 1,
  })),
};

/** Resolve the active schema — falls back to the turntable snapshot. */
export function resolveSchema(state) {
  return state?.patternSchema ?? TURNTABLE_SNAPSHOT;
}
