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

let _showToast;

export function buildLayout(appEl) {
  appEl.innerHTML = `
    <!-- DaisyUI drawer layout -->
    <div class="drawer lg:drawer-open h-screen">
      <input id="drawer-toggle" type="checkbox" class="drawer-toggle" />

      <!-- Page content -->
      <div class="drawer-content flex flex-col">

        <!-- Navbar -->
        <nav class="navbar bg-base-200 shadow-sm min-h-12 px-4 gap-3 flex-shrink-0" style="min-height:48px">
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
            <button id="btn-audio" class="btn btn-sm btn-accent">
              Enable Audio
            </button>
          </div>
        </nav>

        <!-- Stage area -->
        <div class="flex-1 flex items-center justify-center p-4 min-h-0">
          <div id="stage-wrapper" class="stage-wrapper relative rounded overflow-hidden shadow-xl"
            style="width:min(100%, calc((100vh - 80px) * 3/2)); max-width:1200px">
            <!-- Two.js mounts here -->
            <div id="canvas-container" class="w-full h-full absolute inset-0"></div>
            <!-- Sensor dots mount here (absolutely positioned over canvas) -->
            <div id="sensor-overlay" class="absolute inset-0 w-full h-full pointer-events-none overflow-hidden"></div>
          </div>
        </div>

      </div><!-- /drawer-content -->

      <!-- Sidebar -->
      <div class="drawer-side z-40">
        <label for="drawer-toggle" class="drawer-overlay"></label>
        <aside class="bg-base-200 w-64 min-h-full p-4 overflow-y-auto">
          <div class="text-lg font-bold mb-4 text-accent">Controls</div>
          <div id="audio-panel"></div>
          <div id="control-panel"></div>
          <div id="presets-panel"></div>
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
  wireAudioButton();
  wirePauseButton();
  wireEditorButton();
  refreshClipList();

  return {
    canvasContainer: appEl.querySelector('#canvas-container'),
    sensorOverlay:   appEl.querySelector('#sensor-overlay'),
    audioPanel:      appEl.querySelector('#audio-panel'),
    controlPanel:    appEl.querySelector('#control-panel'),
    presetsPanel:    appEl.querySelector('#presets-panel'),
    showToast,
  };
}

// ── Clip actions ──────────────────────────────────────────────────────────────

function wireClipActions() {
  const nameInput = document.getElementById('clip-name');
  nameInput?.addEventListener('change', () => {
    getState().clipName = nameInput.value;
  });

  document.getElementById('btn-save')?.addEventListener('click', async () => {
    try {
      const data = await saveClip();
      showToast(`Saved: ${data.name}`, 'success');
      refreshClipList();
    } catch (e) {
      showToast(e.message, 'error');
    }
  });

  document.getElementById('btn-save-as')?.addEventListener('click', async () => {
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

// ── Audio unlock button ───────────────────────────────────────────────────────

function wireAudioButton() {
  const btn = document.getElementById('btn-audio');
  btn?.addEventListener('click', () => {
    unlockAudio();
    btn.textContent = 'Audio On';
    btn.classList.replace('btn-accent', 'btn-success');
    btn.disabled = true;
  });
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
