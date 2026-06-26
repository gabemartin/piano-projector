/**
 * Animation source controls — Vector / Bitmap Spin / Video Loop.
 *
 * Registers all source-selection and per-source parameter controls.
 * Controls are conditionally visible via the `visible(state)` predicate
 * supported by render-panel.js.
 *
 * Asset select uses sentinel value '__url__' to mean "Custom URL…".
 * Manifest assets (filenames) and '__url__' are stored in media.bitmapAsset /
 * media.videoAsset; the pasted URL lives in media.bitmapUrl / media.videoUrl.
 */

import { registerControl, getControl } from './registry.js';
import { getState, setAnimationParam, setMediaParam } from '../state/app-state.js';
import { loadManifest } from '../media/assets.js';
import { loadActivePattern, updateActive } from '../animation/engine.js';
import { renderPanel } from './render-panel.js';

const URL_SENTINEL = '__url__';

// ── Helpers ──────────────────────────────────────────────────────────────────

function source(state) {
  return state.animation?.source ?? 'vector';
}

function isBitmap(state) { return source(state) === 'bitmap'; }
function isVideo(state)  { return source(state) === 'video';  }

function mediaParam(state, key, fallback) {
  return state.animation?.media?.[key] ?? fallback;
}

// ── Source selector ──────────────────────────────────────────────────────────

function registerSourceSelector() {
  registerControl({
    id:      'animationSource',
    label:   'Source',
    group:   'Animation',
    type:    'select',
    options: [
      { value: 'vector', label: 'Vector Pattern' },
      { value: 'bitmap', label: 'Bitmap Spin' },
      { value: 'video',  label: 'Video Loop' },
    ],
    default:  'vector',
    getValue: s => source(s),
    onChange(value) {
      setAnimationParam('source', value);
      loadActivePattern(getState()).catch(() => {});
      renderPanel();
    },
  });
}

// ── Bitmap controls ──────────────────────────────────────────────────────────

function registerBitmapControls(bitmapOptions) {
  registerControl({
    id:      'bitmapAsset',
    label:   'Bitmap Image',
    group:   'Animation',
    type:    'select',
    options: bitmapOptions,
    default: '',
    visible: isBitmap,
    // Randomize only picks real manifest assets, not None or Custom URL
    randomizeFilter: opt => opt.value !== '' && opt.value !== URL_SENTINEL,
    getValue: s => mediaParam(s, 'bitmapAsset', ''),
    onChange(value) {
      setMediaParam('bitmapAsset', value);
      if (value !== URL_SENTINEL) setMediaParam('bitmapUrl', '');
      loadActivePattern(getState()).catch(() => {});
      renderPanel();
    },
  });

  registerControl({
    id:          'bitmapUrl',
    label:       'Bitmap URL',
    group:       'Animation',
    type:        'text',
    placeholder: 'https://example.com/image.png',
    default:     '',
    visible:     s => isBitmap(s) && mediaParam(s, 'bitmapAsset', '') === URL_SENTINEL,
    getValue:    s => mediaParam(s, 'bitmapUrl', ''),
    onChange(value) {
      setMediaParam('bitmapUrl', value);
      loadActivePattern(getState()).catch(() => {});
    },
  });

  registerControl({
    id:      'bitmapScale',
    label:   'Bitmap Scale',
    group:   'Animation',
    type:    'range',
    min:     0.1,
    max:     1.0,
    step:    0.05,
    default: 0.7,
    visible: isBitmap,
    getValue: s => mediaParam(s, 'bitmapScale', 0.7),
    onChange(value) {
      setMediaParam('bitmapScale', value);
      updateActive(getState());
    },
  });

  registerControl({
    id:      'bitmapCircleMask',
    label:   'Circle Mask',
    group:   'Animation',
    type:    'toggle',
    default: false,
    visible: isBitmap,
    getValue: s => mediaParam(s, 'bitmapCircleMask', false),
    onChange(value) {
      setMediaParam('bitmapCircleMask', value);
      updateActive(getState());
    },
  });

  registerControl({
    id:      'bitmapInvert',
    label:   'Invert Colors',
    group:   'Animation',
    type:    'toggle',
    default: false,
    visible: isBitmap,
    getValue: s => mediaParam(s, 'mediaInvert', false),
    onChange(value) {
      setMediaParam('mediaInvert', value);
      updateActive(getState());
    },
  });
}

// ── Video controls ───────────────────────────────────────────────────────────

function registerVideoControls(videoOptions) {
  registerControl({
    id:      'videoAsset',
    label:   'Video File',
    group:   'Animation',
    type:    'select',
    options: videoOptions,
    default: '',
    visible: isVideo,
    // Randomize only picks real manifest assets, not None or Custom URL
    randomizeFilter: opt => opt.value !== '' && opt.value !== URL_SENTINEL,
    getValue: s => mediaParam(s, 'videoAsset', ''),
    onChange(value) {
      setMediaParam('videoAsset', value);
      if (value !== URL_SENTINEL) setMediaParam('videoUrl', '');
      loadActivePattern(getState()).catch(() => {});
      renderPanel();
    },
  });

  registerControl({
    id:          'videoUrl',
    label:       'Video URL',
    group:       'Animation',
    type:        'text',
    placeholder: 'https://example.com/video.mp4',
    default:     '',
    visible:     s => isVideo(s) && mediaParam(s, 'videoAsset', '') === URL_SENTINEL,
    getValue:    s => mediaParam(s, 'videoUrl', ''),
    onChange(value) {
      setMediaParam('videoUrl', value);
      loadActivePattern(getState()).catch(() => {});
    },
  });

  registerControl({
    id:      'videoCrossfade',
    label:   'Crossfade Loop',
    group:   'Animation',
    type:    'toggle',
    default: true,
    visible: isVideo,
    getValue: s => mediaParam(s, 'videoCrossfade', true),
    onChange(value) {
      setMediaParam('videoCrossfade', value);
      loadActivePattern(getState()).catch(() => {});
      renderPanel();
    },
  });

  registerControl({
    id:      'crossfadeDuration',
    label:   'Crossfade (s)',
    group:   'Animation',
    type:    'range',
    min:     0.1,
    max:     3.0,
    step:    0.1,
    default: 0.5,
    visible: s => isVideo(s) && mediaParam(s, 'videoCrossfade', true),
    getValue: s => mediaParam(s, 'crossfadeDuration', 0.5),
    onChange(value) {
      setMediaParam('crossfadeDuration', value);
    },
  });

  registerControl({
    id:      'videoInvert',
    label:   'Invert Colors',
    group:   'Animation',
    type:    'toggle',
    default: false,
    visible: isVideo,
    getValue: s => mediaParam(s, 'mediaInvert', false),
    onChange(value) {
      setMediaParam('mediaInvert', value);
      updateActive(getState());
    },
  });
}

// ── Manifest refresh ─────────────────────────────────────────────────────────

function buildBitmapOptions(bitmaps) {
  return [
    { value: '',          label: 'None' },
    ...bitmaps.map(b => ({ value: b.file, label: b.label ?? b.file })),
    { value: URL_SENTINEL, label: 'Custom URL…' },
  ];
}

function buildVideoOptions(videos) {
  return [
    { value: '',          label: 'None' },
    ...videos.map(v => ({ value: v.file, label: v.label ?? v.file })),
    { value: URL_SENTINEL, label: 'Custom URL…' },
  ];
}

async function refreshManifest() {
  try {
    const manifest = await loadManifest();
    const bitmapDescriptor = getControl('bitmapAsset');
    const videoDescriptor  = getControl('videoAsset');

    if (bitmapDescriptor) {
      registerControl({ ...bitmapDescriptor, options: buildBitmapOptions(manifest.bitmaps) });
    }
    if (videoDescriptor) {
      registerControl({ ...videoDescriptor, options: buildVideoOptions(manifest.videos) });
    }

    renderPanel();
  } catch {
    // Manifest unavailable — asset selects stay with None + Custom URL only
  }
}

// ── Entry point ──────────────────────────────────────────────────────────────

export function registerSourceControls() {
  const initialBitmapOptions = buildBitmapOptions([]);
  const initialVideoOptions  = buildVideoOptions([]);

  registerSourceSelector();
  registerBitmapControls(initialBitmapOptions);
  registerVideoControls(initialVideoOptions);

  // Populate asset dropdowns from manifest (async, non-blocking)
  refreshManifest();
}
