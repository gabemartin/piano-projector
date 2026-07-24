/**
 * Horizontal scroll-snap preset tray rendered in the bottom bar.
 * In Freeform mode: click applies the preset.
 * In Timeline mode: buttons are drag sources for the track.
 *
 * SpecShot annotations #5 + #6:
 *   - Uses keyed DOM updates so newly saved icons can animate in.
 *   - New icon pops in with a spring scale, neighbors roll and settle
 *     like marbles (GSAP physics-feeling spring ease).
 *   - Natural pinball-machine energy — applied lightly.
 */

import { gsap } from 'gsap';
import { getState } from '../state/app-state.js';
import { loadPresets, saveCurrentPreset, applyPresetData, getPresetById } from './preset-store.js';
import {
  ensurePresetLook,
  iconSvg,
  shapeRadius,
  contrastColor,
  shadowColor,
} from './preset-looks.js';

let _trayEl    = null;
let _scrollEl  = null;
// Track which preset IDs are currently rendered, newest → oldest
let _renderedIds = [];

export function initPresetTray(el) {
  _trayEl = el;
  _renderedIds = [];
  _buildScroll();
  renderPresetTray();
}

function _buildScroll() {
  if (_scrollEl) return;
  _scrollEl = document.createElement('div');
  _scrollEl.className = 'preset-tray-scroll flex flex-row flex-nowrap gap-2 items-center py-1 px-2';
  _scrollEl.style.cssText = 'scroll-snap-type:x mandatory;scrollbar-width:none';
  _trayEl.appendChild(_scrollEl);
}

function escHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function _createButton(preset) {
  const label = preset.name ?? '';
  const look  = ensurePresetLook(preset);
  const fg    = contrastColor(look.color);
  const lip   = shadowColor(look.color);

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'preset-toy-btn shrink-0 h-11 w-11 flex items-center justify-center cursor-pointer';
  btn.dataset.applyId      = preset.id;
  btn.draggable            = true;
  btn.dataset.dragPresetId = preset.id;
  btn.title                = escHtml(label);
  btn.setAttribute('aria-label', escHtml(label));
  btn.style.cssText = `background-color:${look.color};color:${fg};border-radius:${shapeRadius(look.shape)};box-shadow:0 4px 0 ${lip};--preset-shadow:${lip};scroll-snap-align:start`;
  btn.innerHTML = iconSvg(look.icon, 20);

  btn.addEventListener('click', () => {
    if (getState().playbackMode !== 'freeform') return;
    applyPresetData(getPresetById(btn.dataset.applyId));
  });

  btn.addEventListener('dragstart', e => {
    e.dataTransfer.setData('text/plain', btn.dataset.dragPresetId);
    e.dataTransfer.effectAllowed = 'copy';
  });

  return btn;
}

/**
 * Diff the current preset list against the rendered DOM.
 * Inserts new buttons at the front with a pop animation.
 * Animates existing neighbors to roll and settle.
 */
export function renderPresetTray() {
  if (!_trayEl || !_scrollEl) return;

  const presets = loadPresets();

  if (presets.length === 0) {
    _scrollEl.innerHTML = '<span class="text-xs opacity-40 shrink-0 px-2">No presets yet — click Save</span>';
    _renderedIds = [];
    return;
  }

  // Newest first
  const orderedPresets = [...presets].reverse();
  const newIds = orderedPresets.map(p => p.id);

  // If module state and DOM disagree (e.g. after HMR), rebuild the tray.
  const domIds = [..._scrollEl.querySelectorAll('.preset-toy-btn')].map(b => b.dataset.applyId);
  const domInSync = domIds.length === newIds.length
    && newIds.every((id, i) => id === domIds[i]);

  if (!domInSync) {
    _scrollEl.innerHTML = '';
    _renderedIds = [];
  }

  // Find truly new IDs (not in the current DOM)
  const existingIds = new Set(_renderedIds);
  const additions   = newIds.filter(id => !existingIds.has(id));

  if (additions.length === 0) return;

  // Remove "no presets" hint if it was present
  const hint = _scrollEl.querySelector('span');
  if (hint) _scrollEl.innerHTML = '';

  // Snapshot positions of current buttons for the displacement animation
  const existingButtons = [..._scrollEl.querySelectorAll('.preset-toy-btn')];
  const snapshots = existingButtons.map(btn => {
    const r = btn.getBoundingClientRect();
    return { btn, x: r.left };
  });

  // Insert new buttons at the front.
  // Process in reverse order (oldest → newest) so the final insertBefore
  // leaves the newest item at position 0 after all insertions.
  const newButtons = [];
  for (const id of [...additions].reverse()) {
    const preset = presets.find(p => p.id === id);
    if (!preset) continue;
    const btn = _createButton(preset);
    // Start invisible and scaled down for the pop-in animation
    btn.style.transform  = 'scale(0)';
    btn.style.opacity    = '0';
    _scrollEl.insertBefore(btn, _scrollEl.firstChild);
    newButtons.push(btn);
  }
  // Restore newest-first order for the animation targets
  newButtons.reverse();

  _renderedIds = newIds;

  // Scroll to front so the new item (position 0) is immediately visible
  _scrollEl.scrollTo({ left: 0, behavior: 'smooth' });

  // Animate: new buttons pop in, neighbors roll to settle
  if (newButtons.length > 0) {
    // Pop-in: spring scale from 0 → 1.2 → 1 (marble landing)
    gsap.to(newButtons, {
      scale: 1, opacity: 1,
      duration: 0.45,
      ease: 'back.out(2.2)',
      stagger: 0.05,
    });

    // Neighbors: displaced right, then roll/settle back (marble cascade)
    if (snapshots.length > 0) {
      // After new buttons land, nudge neighbors with a slight bounce
      gsap.from(existingButtons, {
        x: -52 * additions.length,
        duration: 0.55,
        ease: 'elastic.out(1, 0.5)',
        stagger: 0.04,
        delay: 0.08,
      });
    }
  }
}
