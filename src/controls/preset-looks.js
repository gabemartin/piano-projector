/**
 * Random toy-button identities for presets.
 * Each preset gets a vivid color, playful icon, and shape — stored once at save time.
 */

export const TOY_COLORS = [
  '#FF4757', '#FF6B81', '#FF6348', '#FFA502', '#FFD32A',
  '#F368E0', '#FF9FF3', '#5352ED', '#6C5CE7', '#A29BFE',
  '#3742FA', '#1E90FF', '#54A0FF', '#00D2D3', '#18DCFF',
  '#2ED573', '#7BED9F', '#26DE81', '#20BF6B', '#10AC84',
  '#EE5A24', '#0984E3', '#5F27CD', '#C44569', '#F8A5C2',
];

export const TOY_SHAPES = ['pill', 'soft', 'chunky', 'bubble'];

const ICONS = {
  star:     '<polygon points="12 2 15 9 22 9 16.5 13.5 18.5 21 12 17 5.5 21 7.5 13.5 2 9 9 9"/>',
  heart:    '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/>',
  note:     '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  zap:      '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  sun:      '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon:     '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  cloud:    '<path d="M18 10h-1.3A6 6 0 1 0 8 16h10a4 4 0 0 0 0-8z"/>',
  bell:     '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  sparkles: '<path d="m12 3 1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5L12 3zM5 17l.8 2.5L8.3 20l-2.5.8L5 23l-.8-2.2L2 20l2.2-.5L5 17zM19 15l.8 2.5L22.3 18l-2.5.8L19 21l-.8-2.2L16 18l2.2-.5L19 15z"/>',
  circle:   '<circle cx="12" cy="12" r="9"/>',
  diamond:  '<rect x="5" y="5" width="14" height="14" rx="1" transform="rotate(45 12 12)"/>',
  triangle: '<path d="M12 3 22 20H2z"/>',
  smile:    '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/>',
  wave:     '<path d="M2 12c2-3 4-3 6 0s4 3 6 0 4-3 6 0"/>',
  flower:   '<circle cx="12" cy="12" r="2.5"/><circle cx="12" cy="6" r="2"/><circle cx="12" cy="18" r="2"/><circle cx="6" cy="12" r="2"/><circle cx="18" cy="12" r="2"/>',
  play:     '<polygon points="5 3 19 12 5 21 5 3"/>',
  pause:    '<rect x="6" y="4" width="3" height="16"/><rect x="15" y="4" width="3" height="16"/>',
  stop:     '<rect x="6" y="6" width="12" height="12"/>',
};

const ICON_KEYS = Object.keys(ICONS);

const SHAPE_RADIUS = {
  pill:   '9999px',
  soft:   '1rem',
  chunky: '0.45rem',
  bubble: '1.35rem',
};

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRandom(seed) {
  let s = seed || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

/** Pick a random toy identity. Pass a seed string for stable results (e.g. preset id). */
export function generatePresetLook(seed) {
  const rand  = seededRandom(seed ? hashSeed(seed) : (Math.random() * 0xffffffff) >>> 0);
  const color = TOY_COLORS[Math.floor(rand() * TOY_COLORS.length)];
  const icon  = ICON_KEYS[Math.floor(rand() * ICON_KEYS.length)];
  const shape = TOY_SHAPES[Math.floor(rand() * TOY_SHAPES.length)];

  return { color, icon, shape };
}

export function ensurePresetLook(preset) {
  if (preset.look?.color && preset.look?.icon) return preset.look;
  return generatePresetLook(preset.id);
}

export function iconSvg(iconKey, size = 22) {
  const path = ICONS[iconKey] ?? ICONS.star;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
}

export function playPauseIcon(isPlaying, size = 22) {
  const iconKey = isPlaying ? 'pause' : 'play';
  return iconSvg(iconKey, size);
}

export function shapeRadius(shape) {
  return SHAPE_RADIUS[shape] ?? SHAPE_RADIUS.soft;
}

/** Pick white or near-black icon color for contrast on vivid backgrounds. */
export function contrastColor(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? '#1a1a2e' : '#ffffff';
}

/** Darken a hex color for the 3D shadow lip beneath the button. */
export function shadowColor(hex) {
  const r = Math.max(0, parseInt(hex.slice(1, 3), 16) - 48);
  const g = Math.max(0, parseInt(hex.slice(3, 5), 16) - 48);
  const b = Math.max(0, parseInt(hex.slice(5, 7), 16) - 48);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}
