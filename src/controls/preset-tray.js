/**
 * Horizontal scroll-snap preset tray rendered in the bottom bar.
 * In Freeform mode: click applies the preset.
 * In Timeline mode: buttons are drag sources for the track.
 */

import { getState } from '../state/app-state.js';
import { loadPresets, saveCurrentPreset, applyPresetData, getPresetById } from './preset-store.js';
import {
  ensurePresetLook,
  iconSvg,
  shapeRadius,
  contrastColor,
  shadowColor,
} from './preset-looks.js';

let _trayEl = null;

export function initPresetTray(el) {
  _trayEl = el;
  renderPresetTray();
}

function escHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function presetButtonHtml(preset) {
  const label = preset.name ?? '';
  const look  = ensurePresetLook(preset);
  const fg    = contrastColor(look.color);
  const lip   = shadowColor(look.color);
  return `<button
    type="button"
    class="preset-toy-btn flex-shrink-0 h-11 w-11 flex items-center justify-center cursor-pointer"
    data-apply-id="${preset.id}"
    draggable="true"
    data-drag-preset-id="${preset.id}"
    title="${escHtml(label)}"
    aria-label="${escHtml(label)}"
    style="background-color:${look.color};color:${fg};border-radius:${shapeRadius(look.shape)};box-shadow:0 4px 0 ${lip};--preset-shadow:${lip};scroll-snap-align:start"
  >${iconSvg(look.icon, 20)}</button>`;
}

export function renderPresetTray() {
  if (!_trayEl) return;
  const presets = loadPresets();

  _trayEl.innerHTML = `<div class="preset-tray-scroll flex flex-row flex-nowrap gap-2 items-center py-1 px-2"
    style="scroll-snap-type:x mandatory;scrollbar-width:none">
    ${presets.length === 0
      ? '<span class="text-xs opacity-40 flex-shrink-0 px-2">No presets yet — click Save</span>'
      : [...presets].reverse().map(presetButtonHtml).join('')}
  </div>`;

  _trayEl.querySelectorAll('[data-apply-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (getState().playbackMode !== 'freeform') return;
      applyPresetData(getPresetById(btn.dataset.applyId));
    });

    btn.addEventListener('dragstart', e => {
      e.dataTransfer.setData('text/plain', btn.dataset.dragPresetId);
      e.dataTransfer.effectAllowed = 'copy';
    });
  });
}
