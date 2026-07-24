/**
 * Builds the full application shell:
 *   - DaisyUI drawer (sidebar controls) on the left
 *   - 3:2 stage in the center with sensor overlay
 *   - Navbar with clip actions + audio unlock button
 */

import {
  listClips,
  loadClip,
  saveClip,
  saveClipAs,
  deleteClip,
} from '../clips/manager.js';
import { getState, setState, resetState } from '../state/app-state.js';
import { syncFromState } from '../sensors/overlay.js';
import { syncAllSensorParams, syncGlobalReverb } from '../audio/engine.js';
import { renderPanel } from '../controls/render-panel.js';
import { unlockAudio, silenceAll } from '../audio/engine.js';
import { togglePause, isPaused } from '../animation/engine.js';
import { toggleEditorPanel } from '../editor/editor-panel.js';

const ICON_SAVE_PRESET = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>`;

let _showToast;

/** Resize the stage wrapper to the largest 3:2 box that fits the available area. */
export function updateStageSizing() {
  const wrapper = document.getElementById('stage-wrapper');
  const bottomBar = document.getElementById('bottom-bar');
  const navbar = document.querySelector('nav.navbar');
  if (!wrapper) return;
  const navH = navbar ? navbar.offsetHeight : 48;
  const barH = bottomBar ? bottomBar.offsetHeight : 88;
  const availH = window.innerHeight - navH - barH - 32; // 32px for p-4 stage padding
  const maxW = Math.min(availH * 1.5, 1200);
  wrapper.style.width = `min(100%, ${maxW}px)`;
}

export function buildLayout(appEl) {
  appEl.innerHTML = `
    <!-- DaisyUI drawer layout -->
    <div class="drawer lg:drawer-open h-screen">
      <input id="drawer-toggle" type="checkbox" class="drawer-toggle" />

      <!-- Page content -->
      <div class="drawer-content flex flex-col h-full overflow-hidden">

        <!-- Navbar -->
        <nav class="navbar bg-base-200 shadow-sm min-h-12 px-4 gap-3 shrink-0" style="min-height:48px">
          <label for="drawer-toggle" class="btn btn-ghost btn-sm drawer-button lg:hidden">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16"/>
            </svg>
          </label>

          <span class="font-semibold text-sm tracking-wide mr-2">Piano Projector</span>

          <!-- Clip name input -->
          <input id="clip-name" type="text" placeholder="untitled"
            class="input input-bordered input-xs w-36 mr-1"
            value="${getState().clipName}" />

          <!-- Clip actions -->
          <button id="btn-save"    class="btn btn-sm btn-primary">Save</button>
          <button id="btn-save-as" class="btn btn-sm btn-ghost">Save As</button>

          <div class="dropdown">
            <button tabindex="0" class="btn btn-sm btn-ghost">Load ▾</button>
            <ul id="clip-list" tabindex="0"
              class="dropdown-content menu bg-base-200 rounded-box z-50 w-52 p-2 shadow max-h-60 overflow-y-auto">
              <li class="text-xs opacity-50 px-2 py-1">No clips yet</li>
            </ul>
          </div>

          <button id="btn-new" class="btn btn-sm btn-ghost text-error">New</button>

          <button id="btn-edit-pattern" class="btn btn-sm btn-ghost" title="Edit Pattern">
            <svg class="w-4 h-4 inline-block mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"/>
            </svg>
            Edit Pattern
          </button>

          <div class="ml-auto flex gap-2 items-center">
            <button id="btn-pause" class="btn btn-sm btn-ghost" title="Pause / Resume (Space)">
              ⏸
            </button>
          </div>
        </nav>

        <!-- Stage area -->
        <div class="flex-1 flex items-center justify-center p-4 min-h-0">
          <div id="stage-wrapper" class="stage-wrapper relative rounded overflow-hidden shadow-xl">
            <!-- Two.js mounts here -->
            <div id="canvas-container" class="w-full h-full absolute inset-0"></div>
            <!-- Sensor dots mount here (absolutely positioned over canvas) -->
            <div id="sensor-overlay" class="absolute inset-0 w-full h-full pointer-events-none overflow-hidden"></div>
          </div>
        </div>

        <!-- Bottom bar: preset tray + timeline -->
        <div id="bottom-bar" class="shrink-0 bg-base-200 border-t border-base-300">

          <!-- Header row: mode toggle + save preset -->
          <div class="flex items-center justify-between px-3 py-1 gap-2 border-b border-base-300/40">
            <div class="join">
              <button id="btn-mode-freeform" class="btn btn-xs join-item btn-primary" data-mode="freeform">Freeform</button>
              <button id="btn-mode-timeline" class="btn btn-xs join-item btn-ghost" data-mode="timeline">Timeline</button>
            </div>
            <button id="btn-save-preset" class="btn btn-xs btn-success gap-1" title="Save current state as preset">
              ${ICON_SAVE_PRESET} Save
            </button>
          </div>

          <!-- Preset tray row (always visible) -->
          <div id="preset-tray" class="min-h-[52px]"></div>

          <!-- Timeline rows (hidden in freeform mode) -->
          <div id="timeline-rows" class="hidden border-t border-base-300/40">

            <!-- Timeline track -->
            <div id="timeline-track" class="px-2 py-1 min-h-[88px]"></div>

            <!-- Transport + metronome row -->
            <div id="transport-bar" class="flex items-center gap-1.5 px-3 py-1.5 border-t border-base-300/30 flex-wrap">
              <button id="btn-transport-play" class="btn btn-xs btn-circle btn-ghost" title="Play / Pause"></button>
              <input id="transport-scrubber" type="range" min="0" max="100" value="0"
                class="range range-xs flex-1 min-w-[80px]" step="0.01" />
              <span id="transport-position" class="text-xs opacity-50 tabular-nums w-24 text-right">0:00 / 0:00</span>

              <div class="w-px h-4 bg-base-content/20 mx-0.5"></div>

              <button id="btn-metronome-toggle" class="btn btn-xs btn-ghost" title="Toggle metronome">♩</button>
              <input id="metronome-bpm" type="number" min="20" max="300" value="120"
                class="input input-xs w-14 text-center" title="BPM" />
              <span class="text-xs opacity-40">BPM</span>
              <select id="metronome-beats" class="select select-xs w-14" title="Beats per bar">
                <option value="2">2</option>
                <option value="3">3</option>
                <option value="4" selected>4</option>
                <option value="6">6</option>
                <option value="8">8</option>
              </select>
              <span class="text-xs opacity-40">beat</span>

              <div class="w-px h-4 bg-base-content/20 mx-0.5"></div>

              <div class="join" title="Match animation loops to metronome by adjusting:">
                <button id="btn-matchby-speed"    class="btn btn-xs join-item btn-primary" data-matchby="speed">Speed</button>
                <button id="btn-matchby-duration" class="btn btn-xs join-item btn-ghost"   data-matchby="duration">Duration</button>
              </div>
              <button id="btn-auto-adjust" class="btn btn-xs btn-accent" title="Align all clips to the metronome grid">Match ♩</button>
            </div>

          </div><!-- /timeline-rows -->

        </div><!-- /bottom-bar -->

      </div><!-- /drawer-content -->

      <!-- Sidebar -->
      <div class="drawer-side z-40">
        <label for="drawer-toggle" class="drawer-overlay"></label>
        <aside class="bg-base-200 w-72 min-h-full p-4 overflow-y-auto">
          <div class="text-lg font-bold mb-4 text-accent">Controls</div>
          <div id="sound-panel"></div>
          <div id="audio-panel"></div>
          <div id="control-panel"></div>
          <div id="satellite-panel"></div>
        </aside>
      </div>

    </div>

    <!-- Toast container -->
    <div id="toast-container" class="toast toast-top toast-end z-50 pointer-events-none"></div>

    <!-- Discard confirm modal -->
    <dialog id="modal-discard" class="modal">
      <div class="modal-box">
        <h3 class="font-bold text-lg">Discard changes?</h3>
        <p class="py-4">You have unsaved work. Start a new clip and lose changes?</p>
        <div class="modal-action">
          <button id="modal-confirm-discard" class="btn btn-error">Discard</button>
          <form method="dialog"><button class="btn btn-ghost">Cancel</button></form>
        </div>
      </div>
      <form method="dialog" class="modal-backdrop"><button>close</button></form>
    </dialog>
  `;

  _showToast = showToast;
  wireClipActions();
  wirePauseButton();
  wireEditorButton();
  setupAudioUnlock();
  refreshClipList();

  // Keep stage sized correctly whenever the bottom bar height changes or window resizes.
  requestAnimationFrame(updateStageSizing);
  window.addEventListener('resize', updateStageSizing);
  const bottomBar = appEl.querySelector('#bottom-bar');
  if (bottomBar) {
    new ResizeObserver(updateStageSizing).observe(bottomBar);
  }

  return {
    canvasContainer: appEl.querySelector('#canvas-container'),
    sensorOverlay:   appEl.querySelector('#sensor-overlay'),
    audioPanel:      appEl.querySelector('#audio-panel'),
    controlPanel:    appEl.querySelector('#control-panel'),
    soundPanel:      appEl.querySelector('#sound-panel'),
    satellitePanel:  appEl.querySelector('#satellite-panel'),
    presetTray:      appEl.querySelector('#preset-tray'),
    timelineTrack:   appEl.querySelector('#timeline-track'),
    transportBar:    appEl.querySelector('#transport-bar'),
    showToast,
  };
}

// ── Clip actions ──────────────────────────────────────────────────────────────

function syncClipNameFromInput() {
  const nameInput = document.getElementById('clip-name');
  if (nameInput) getState().clipName = nameInput.value.trim() || 'untitled';
}

function wireClipActions() {
  const nameInput = document.getElementById('clip-name');
  nameInput?.addEventListener('change', syncClipNameFromInput);

  document.getElementById('btn-save')?.addEventListener('click', async () => {
    try {
      syncClipNameFromInput();
      const data = await saveClip();
      showToast(`Saved: ${data.name}`, 'success');
      refreshClipList();
    } catch (e) {
      showToast(e.message, 'error');
    }
  });

  document.getElementById('btn-save-as')?.addEventListener('click', async () => {
    syncClipNameFromInput();
    const name = prompt('Clip name:', getState().clipName);
    if (!name) return;
    try {
      const data = await saveClipAs(name);
      document.getElementById('clip-name').value = data.name;
      showToast(`Saved as: ${data.name}`, 'success');
      refreshClipList();
    } catch (e) {
      showToast(e.message, 'error');
    }
  });

  document.getElementById('btn-new')?.addEventListener('click', () => {
    const modal = document.getElementById('modal-discard');
    modal?.showModal();
  });

  document.getElementById('modal-confirm-discard')?.addEventListener('click', () => {
    resetState();
    document.getElementById('clip-name').value = 'untitled';
    syncFromState();
    syncAllSensorParams();
    syncGlobalReverb();
    renderPanel();
    document.getElementById('modal-discard').close();
    showToast('New clip started', 'info');
  });
}

async function refreshClipList() {
  const list = document.getElementById('clip-list');
  if (!list) return;

  try {
    const clips = await listClips();
    if (clips.length === 0) {
      list.innerHTML = '<li class="text-xs opacity-50 px-2 py-1">No clips yet</li>';
      return;
    }
    list.innerHTML = clips.map(c => `
      <li>
        <a class="flex justify-between items-center" data-load-id="${c.id}">
          <span class="truncate">${escHtml(c.name)}</span>
          <button class="btn btn-ghost btn-xs text-error ml-2" data-delete-id="${c.id}">✕</button>
        </a>
      </li>
    `).join('');

    list.querySelectorAll('[data-load-id]').forEach(el => {
      el.addEventListener('click', async (e) => {
        if (e.target.dataset.deleteId) return; // handled by delete btn
        const id = el.dataset.loadId;
        try {
          await loadClip(id);
          document.getElementById('clip-name').value = getState().clipName;
          syncFromState();
          syncAllSensorParams();
    syncGlobalReverb();
          renderPanel();
          showToast(`Loaded: ${getState().clipName}`, 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    list.querySelectorAll('[data-delete-id]').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = btn.dataset.deleteId;
        if (!confirm('Delete this clip?')) return;
        try {
          await deleteClip(id);
          showToast('Clip deleted', 'info');
          refreshClipList();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

  } catch {
    list.innerHTML = '<li class="text-xs opacity-50 px-2 py-1">Server unavailable</li>';
  }
}

// ── Silent audio unlock on first interaction ──────────────────────────────────

function setupAudioUnlock() {
  let unlocked = false;

  const unlock = () => {
    if (unlocked) return;
    unlocked = true;
    unlockAudio();
  };

  // Unlock on any user interaction
  document.addEventListener('pointerdown', unlock, { once: true, capture: true });
  document.addEventListener('keydown', unlock, { once: true, capture: true });
  document.addEventListener('click', unlock, { once: true, capture: true });
}

function wirePauseButton() {
  const btn = document.getElementById('btn-pause');
  if (!btn) return;

  function applyState() {
    const paused = isPaused();
    btn.textContent = paused ? '▶' : '⏸';
    btn.title       = paused ? 'Resume (Space)' : 'Pause (Space)';
    btn.classList.toggle('btn-warning', paused);
  }

  btn.addEventListener('click', () => {
    const nowPaused = togglePause();
    if (nowPaused) silenceAll();
    applyState();
  });

  document.addEventListener('keydown', e => {
    if (e.code === 'Space' && !['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName)) {
      e.preventDefault();
      const nowPaused = togglePause();
      if (nowPaused) silenceAll();
      applyState();
    }
  });
}

function wireEditorButton() {
  const btn = document.getElementById('btn-edit-pattern');
  btn?.addEventListener('click', () => {
    const open = toggleEditorPanel();
    btn.classList.toggle('btn-active', open);
  });
}


// ── Toast ─────────────────────────────────────────────────────────────────────

function showToast(msg, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const typeClass = { success: 'alert-success', error: 'alert-error', info: 'alert-info' }[type] ?? 'alert-info';
  const el = document.createElement('div');
  el.className = `alert ${typeClass} shadow-md text-sm py-2 px-4`;
  el.innerHTML = `<span>${escHtml(msg)}</span>`;
  container.appendChild(el);

  setTimeout(() => el.remove(), 3000);
}

function escHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
