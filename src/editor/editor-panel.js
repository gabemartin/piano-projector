/**
 * Floating pattern editor panel — mini canvas, tools, properties, save/load.
 */

import Two from 'two.js';
import { getState, onStateChange } from '../state/app-state.js';
import { TURNTABLE_SNAPSHOT } from '../animation/schema.js';
import {
  ensurePatternSchema,
  listPatterns,
  loadPattern,
  savePattern,
  deletePattern,
} from '../patterns/manager.js';
import {
  setActiveTool,
  setSelected,
  onEditorChange,
  getEditorState,
  clearSelection,
} from './editor-state.js';
import { createEditorPreview, getPreviewSize } from './editor-preview.js';
import { attachEditorTools } from './editor-tools.js';
import { renderShapeProperties } from './shape-properties.js';
import { SHAPE_DEFAULTS } from '../animation/schema.js';
import { mutatePatternSchema } from '../patterns/manager.js';

// ── Inline SVG icons (must be defined before TOOLS) ───────────────────────────

const ICON_EDIT = `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"/></svg>`;

const ICON_SELECT = `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z"/></svg>`;

const ICON_LINE = `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-width="2" d="M4 20L20 4"/></svg>`;

const ICON_CIRCLE = `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" stroke-width="2"/></svg>`;

const ICON_RECT = `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><rect x="4" y="6" width="16" height="12" stroke-width="2" rx="1"/></svg>`;

const ICON_ARC = `<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-width="2" d="M4 16a8 8 0 0116 0"/></svg>`;

const TOOLS = [
  { id: 'select', label: 'Select', icon: ICON_SELECT },
  { id: 'line',   label: 'Line',   icon: ICON_LINE },
  { id: 'circle', label: 'Circle', icon: ICON_CIRCLE },
  { id: 'rect',   label: 'Rect',   icon: ICON_RECT },
  { id: 'arc',    label: 'Arc',    icon: ICON_ARC },
];

let panelEl     = null;
let two         = null;
let preview     = null;
let toolsApi    = null;
let _showToast  = null;
let visible     = false;

export function initEditorPanel(appEl, showToast) {
  _showToast = showToast;

  panelEl = document.createElement('div');
  panelEl.id = 'editor-panel';
  panelEl.className = 'editor-panel hidden';
  panelEl.innerHTML = `
    <div class="editor-panel-header">
      <span class="editor-panel-title">
        ${ICON_EDIT}
        Pattern Editor
      </span>
      <button type="button" id="editor-close" class="btn btn-ghost btn-xs btn-square" aria-label="Close">✕</button>
    </div>
    <div id="editor-toolbar" class="editor-toolbar"></div>
    <div id="editor-canvas-wrap" class="editor-canvas-wrap"></div>
    <div id="editor-properties" class="editor-properties"></div>
    <div class="editor-actions">
      <div class="dropdown dropdown-top w-full">
        <button type="button" tabindex="0" class="btn btn-sm btn-ghost w-full">Load Pattern ▾</button>
        <ul id="pattern-list" tabindex="0"
          class="dropdown-content menu bg-base-300 rounded-box z-50 w-full p-2 shadow max-h-40 overflow-y-auto">
          <li class="text-xs opacity-50 px-2 py-1">No patterns yet</li>
        </ul>
      </div>
      <button type="button" id="editor-save" class="btn btn-sm btn-primary w-full">Save Pattern</button>
    </div>
  `;
  appEl.appendChild(panelEl);

  buildToolbar();
  initMiniCanvas();
  wirePanelActions();
  wireStateSync();

  onEditorChange(() => {
    syncToolbarActive();
    refreshProperties();
  });
}

export function toggleEditorPanel() {
  visible = !visible;
  panelEl?.classList.toggle('hidden', !visible);
  if (visible) {
    ensurePatternSchema(TURNTABLE_SNAPSHOT);
    rebuildPreview();
    refreshPatternList();
    refreshProperties();
  }
  return visible;
}

export function isEditorOpen() {
  return visible;
}

function buildToolbar() {
  const bar = panelEl.querySelector('#editor-toolbar');
  bar.innerHTML = TOOLS.map(t => `
    <button type="button" class="editor-tool-btn" data-tool="${t.id}" title="${t.label}">
      ${t.icon}
    </button>
  `).join('');

  bar.querySelectorAll('[data-tool]').forEach(btn => {
    btn.addEventListener('click', () => {
      setActiveTool(btn.dataset.tool);
      syncToolbarActive();
    });
  });
}

function syncToolbarActive() {
  const { activeTool } = getEditorState();
  panelEl.querySelectorAll('[data-tool]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tool === activeTool);
  });
}

function initMiniCanvas() {
  const wrap = panelEl.querySelector('#editor-canvas-wrap');
  const size = getPreviewSize();

  two = new Two({ type: Two.Types.svg, width: size, height: size });
  two.appendTo(wrap);

  const svg = two.renderer.domElement;
  svg.style.display = 'block';
  svg.style.width   = '100%';
  svg.style.height  = '100%';
}

function rebuildPreview() {
  const schema = getState().patternSchema ?? TURNTABLE_SNAPSHOT;
  preview?.destroy?.();
  preview = createEditorPreview(two, schema);

  preview.setOnShapeClick(id => {
    setSelected(id);
    preview.setSelection(id);
    refreshProperties();
  });

  if (!toolsApi) {
    toolsApi = attachEditorTools(panelEl.querySelector('#editor-canvas-wrap'), preview);
  } else {
    toolsApi.onShapeSelected(getEditorState().selectedId);
  }

  preview.setSelection(getEditorState().selectedId);
}

function refreshProperties() {
  const el = panelEl.querySelector('#editor-properties');
  renderShapeProperties(el, {
    onDelete(id) {
      if (!id) return;
      mutatePatternSchema(schema => {
        schema.shapes = schema.shapes?.filter(s => s.id !== id) ?? [];
        return schema;
      });
      clearSelection();
      preview?.setSelection(null);
    },
    onAdd() {
      const id = `line-${crypto.randomUUID().slice(0, 8)}`;
      mutatePatternSchema(schema => {
        schema.shapes ??= [];
        schema.shapes.push({ id, ...structuredClone(SHAPE_DEFAULTS.line) });
        return schema;
      });
      setSelected(id);
    },
  });
}

function wirePanelActions() {
  panelEl.querySelector('#editor-close')?.addEventListener('click', () => toggleEditorPanel());

  panelEl.querySelector('#editor-save')?.addEventListener('click', async () => {
    try {
      const schema = ensurePatternSchema(TURNTABLE_SNAPSHOT);
      const data   = await savePattern(schema);
      _showToast?.(`Pattern saved: ${data.name}`, 'success');
      refreshPatternList();
    } catch (e) {
      _showToast?.(e.message, 'error');
    }
  });
}

function wireStateSync() {
  let schemaRef = getState().patternSchema;
  onStateChange(s => {
    if (s.patternSchema !== schemaRef) {
      schemaRef = s.patternSchema;
      if (visible) rebuildPreview();
    }
  });

  onEditorChange(state => {
    toolsApi?.onShapeSelected(state.selectedId);
  });
}

async function refreshPatternList() {
  const list = panelEl.querySelector('#pattern-list');
  if (!list) return;

  try {
    const patterns = await listPatterns();
    if (patterns.length === 0) {
      list.innerHTML = '<li class="text-xs opacity-50 px-2 py-1">No patterns yet</li>';
      return;
    }

    list.innerHTML = patterns.map(p => `
      <li>
        <a class="flex justify-between items-center text-sm" data-pattern-id="${p.id}">
          <span class="truncate">${escHtml(p.name)}</span>
          <button type="button" class="btn btn-ghost btn-xs text-error" data-pattern-delete="${p.id}">✕</button>
        </a>
      </li>
    `).join('');

    list.querySelectorAll('[data-pattern-id]').forEach(el => {
      el.addEventListener('click', async e => {
        if (e.target.dataset.patternDelete) return;
        try {
          await loadPattern(el.dataset.patternId);
          clearSelection();
          rebuildPreview();
          refreshProperties();
          _showToast?.(`Loaded: ${getState().patternSchema?.name}`, 'success');
        } catch (err) {
          _showToast?.(err.message, 'error');
        }
      });
    });

    list.querySelectorAll('[data-pattern-delete]').forEach(btn => {
      btn.addEventListener('click', async e => {
        e.stopPropagation();
        if (!confirm('Delete this pattern?')) return;
        try {
          await deletePattern(btn.dataset.patternDelete);
          refreshPatternList();
          _showToast?.('Pattern deleted', 'info');
        } catch (err) {
          _showToast?.(err.message, 'error');
        }
      });
    });
  } catch {
    list.innerHTML = '<li class="text-xs opacity-50 px-2 py-1">Server unavailable</li>';
  }
}

function escHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
