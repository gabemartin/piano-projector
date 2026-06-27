/**
 * Timeline track — accepts drag-dropped presets from the tray, renders chips,
 * supports Pointer-Events-based drag-to-reorder, loop stepper, ratio, and remove.
 * 
 * Provides visual feedback:
 * - Current playing item is highlighted with a border and "now playing" indicator
 * - Progress bar shows time until next track
 * - Skeleton loader visible when a track hasn't been fully rendered yet
 */

import { getState, setTimelineItems } from '../state/app-state.js';
import { getPresetById } from '../controls/preset-store.js';
import {
  ensurePresetLook,
  iconSvg,
  shapeRadius,
  contrastColor,
  shadowColor,
} from '../controls/preset-looks.js';
import { getPlaybackPosition } from './player.js';

let _trackEl = null;
let _currentItemIndex = -1;

export function initTrack(el) {
  _trackEl = el;
  wireDropTarget();
  renderTrack();
}

function wireDropTarget() {
  _trackEl.addEventListener('dragover', e => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    _trackEl.classList.add('track-dragover');
  });

  _trackEl.addEventListener('dragleave', e => {
    if (!_trackEl.contains(e.relatedTarget)) {
      _trackEl.classList.remove('track-dragover');
    }
  });

  _trackEl.addEventListener('drop', e => {
    e.preventDefault();
    _trackEl.classList.remove('track-dragover');
    const presetId = e.dataTransfer.getData('text/plain');
    if (!presetId || !getPresetById(presetId)) return;
    const items = [...(getState().timeline?.items ?? [])];
    items.push({ id: crypto.randomUUID(), presetId, loops: 1, ratio: 1 });
    setTimelineItems(items);
    renderTrack();
  });
}

function chipHtml(item, index, isPlaying, progressPercent) {
  const preset = getPresetById(item.presetId);
  if (!preset) {
    return `<div class="timeline-chip missing flex items-center justify-center gap-1" data-chip-index="${index}">
      <span class="text-xs opacity-40">missing</span>
      <button class="btn btn-xs btn-ghost px-1" data-remove="${index}" title="Remove">×</button>
    </div>`;
  }

  const look = ensurePresetLook(preset);
  const fg   = contrastColor(look.color);
  const lip  = shadowColor(look.color);
  const ratioOpts = [
    { val: '1',    label: '1' },
    { val: '0.5',  label: '½' },
    { val: '0.25', label: '¼' },
  ];

  const nowPlayingBorder = isPlaying ? '3px solid #00d2d3' : '2px solid transparent';
  const nowPlayingBg = isPlaying ? 'inset 0 0 20px rgba(0,210,211,0.2)' : 'none';

  return `<div class="timeline-chip cursor-grab relative group" data-chip-index="${index}"
    style="background:${look.color};color:${fg};border-radius:${shapeRadius(look.shape)};box-shadow:0 3px 0 ${lip}, ${nowPlayingBg};border:${nowPlayingBorder};scroll-snap-align:start;transition:all 0.2s;min-width:140px">
    ${isPlaying ? `<div class="absolute -top-6 left-1/2 -translate-x-1/2 text-xs font-bold text-cyan-400 whitespace-nowrap animate-pulse">▶ NOW PLAYING</div>` : ''}
    <div class="chip-icon">${iconSvg(look.icon, 16)}</div>
    <div class="chip-body">
      <div class="flex items-center gap-0.5">
        <button class="btn btn-xs px-1 leading-none chip-loops-dec" data-loops-dec="${index}" style="color:${fg};background:rgba(0,0,0,.25)">−</button>
        <span class="chip-loops-val text-xs font-mono min-w-[1.25rem] text-center">${item.loops}×</span>
        <button class="btn btn-xs px-1 leading-none chip-loops-inc" data-loops-inc="${index}" style="color:${fg};background:rgba(0,0,0,.25)">+</button>
      </div>
      <div class="flex items-center gap-0.5 mt-0.5">
        ${ratioOpts.map(r => {
          const active = String(item.ratio ?? 1) === r.val;
          return `<button class="chip-ratio-btn btn btn-xs px-1 leading-none" data-ratio="${r.val}" data-ratio-idx="${index}"
            style="${active ? 'background:rgba(255,255,255,.35);font-weight:700' : 'background:rgba(0,0,0,.2)'};color:${fg}">${r.label}</button>`;
        }).join('')}
      </div>
    </div>
    ${isPlaying ? `<div class="absolute bottom-0 left-0 right-0 h-1 bg-cyan-400/40 rounded-b" style="width:${progressPercent}%;transition:width 0.1s linear;border-radius:0 0 ${shapeRadius(look.shape)} ${shapeRadius(look.shape)}"></div>` : ''}
    <button class="chip-remove-btn" data-remove="${index}" title="Remove">×</button>
  </div>`;
}

export function renderTrack() {
  if (!_trackEl) return;
  const items = getState().timeline?.items ?? [];

  // Calculate current playing item and progress
  let currentIdx = -1;
  let progressPercent = 0;
  
  if (items.length > 0) {
    const pos = getPlaybackPosition();
    let cursor = 0;
    
    for (let i = 0; i < items.length; i++) {
      const preset = getPresetById(items[i].presetId);
      if (!preset) continue;
      
      const speed = preset.animation.speed;
      const duration = preset.animation.duration;
      const wallTime = duration / speed;
      const itemTotal = wallTime * items[i].loops;
      
      if (pos < cursor + itemTotal && pos >= cursor) {
        currentIdx = i;
        const itemPos = pos - cursor;
        progressPercent = Math.min(100, (itemPos / itemTotal) * 100);
        break;
      }
      cursor += itemTotal;
    }
  }

  _currentItemIndex = currentIdx;

  _trackEl.innerHTML = `<div class="timeline-chips-row flex flex-row gap-2 items-start overflow-x-auto py-1 px-2"
    style="scroll-snap-type:x mandatory;scrollbar-width:none;min-height:100px">
    ${items.length === 0
      ? '<div class="track-empty-hint">Drag presets here</div>'
      : items.map((item, i) => chipHtml(item, i, i === currentIdx, progressPercent)).join('')}
  </div>`;

  wireChipControls();
}

function wireChipControls() {
  if (!_trackEl) return;

  _trackEl.querySelectorAll('[data-remove]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const idx = parseInt(btn.dataset.remove, 10);
      const items = [...(getState().timeline?.items ?? [])];
      items.splice(idx, 1);
      setTimelineItems(items);
      renderTrack();
    });
  });

  _trackEl.querySelectorAll('[data-loops-dec]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const idx = parseInt(btn.dataset.loopsDec, 10);
      const items = [...(getState().timeline?.items ?? [])];
      items[idx] = { ...items[idx], loops: Math.max(1, items[idx].loops - 1) };
      setTimelineItems(items);
      renderTrack();
    });
  });

  _trackEl.querySelectorAll('[data-loops-inc]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const idx = parseInt(btn.dataset.loopsInc, 10);
      const items = [...(getState().timeline?.items ?? [])];
      items[idx] = { ...items[idx], loops: items[idx].loops + 1 };
      setTimelineItems(items);
      renderTrack();
    });
  });

  _trackEl.querySelectorAll('[data-ratio]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const idx   = parseInt(btn.dataset.ratioIdx, 10);
      const ratio = parseFloat(btn.dataset.ratio);
      const items = [...(getState().timeline?.items ?? [])];
      items[idx] = { ...items[idx], ratio };
      setTimelineItems(items);
      renderTrack();
    });
  });

  _trackEl.querySelectorAll('[data-chip-index]').forEach(chip => {
    attachChipDrag(chip);
  });
}

function attachChipDrag(chip) {
  const idx = parseInt(chip.dataset.chipIndex, 10);

  chip.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    e.preventDefault();
    chip.setPointerCapture(e.pointerId);

    const startX = e.clientX;
    let dragging  = false;
    let targetIdx = idx;

    const chips = [..._trackEl.querySelectorAll('[data-chip-index]')];
    const rects = chips.map(c => c.getBoundingClientRect());

    document.body.classList.add('dragging');
    chip.classList.add('chip-dragging');

    const onMove = me => {
      const dx = me.clientX - startX;
      if (!dragging && Math.abs(dx) > 6) dragging = true;
      if (!dragging) return;

      chip.style.transform = `translateX(${dx}px)`;

      let closest = idx, minDist = Infinity;
      rects.forEach((r, i) => {
        const cx = r.left + r.width / 2;
        const d  = Math.abs(me.clientX - cx);
        if (d < minDist) { minDist = d; closest = i; }
      });
      targetIdx = closest;
      chips.forEach((c, i) => c.classList.toggle('chip-drop-target', i === targetIdx && i !== idx));
    };

    const onUp = () => {
      document.body.classList.remove('dragging');
      chip.style.transform = '';
      chip.classList.remove('chip-dragging');
      chips.forEach(c => c.classList.remove('chip-drop-target'));

      chip.removeEventListener('pointermove', onMove);
      chip.removeEventListener('pointerup',   onUp);

      if (dragging && targetIdx !== idx) {
        const items = [...(getState().timeline?.items ?? [])];
        const [moved] = items.splice(idx, 1);
        items.splice(targetIdx, 0, moved);
        setTimelineItems(items);
        renderTrack();
      }
    };

    chip.addEventListener('pointermove', onMove);
    chip.addEventListener('pointerup',   onUp);
  });
}
