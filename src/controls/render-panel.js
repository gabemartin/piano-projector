/**
 * Renders the DaisyUI control sidebar from the registry.
 * Re-renders whenever the registry changes or state is loaded.
 */

import { getControls, onRegistryChange } from './registry.js';
import { getState } from '../state/app-state.js';

let panelEl = null;
/** Persists expand/collapse across full panel re-renders. */
const _groupExpanded = new Map();

export function initPanel(el) {
  panelEl = el;
  onRegistryChange(() => renderPanel());
  renderPanel();
}

export function renderPanel() {
  if (!panelEl) return;

  const state    = getState();
  const controls = getControls();

  // Group controls by their group label
  const groups = new Map();
  for (const ctrl of controls) {
    const g = ctrl.group ?? 'General';
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(ctrl);
  }

  panelEl.innerHTML = '';

  for (const [groupName, items] of groups) {
    // Groups starting with '_' are internal/hidden — skip rendering
    if (groupName.startsWith('_')) continue;
    const visibleItems = items.filter(c => !c.visible || c.visible(state));
    if (visibleItems.length === 0) continue;
    const isCollapsible = visibleItems.some(c => c.collapsible);
    panelEl.appendChild(
      isCollapsible
        ? buildCollapsibleSection(groupName, visibleItems, state)
        : buildSection(groupName, visibleItems, state)
    );
  }
}

function buildSection(groupName, items, state) {
  const section = document.createElement('div');
  section.className = 'mb-4';

  const heading = document.createElement('h3');
  heading.className = 'text-xs font-semibold uppercase tracking-wider text-base-content/50 mb-2 px-1';
  heading.textContent = groupName;
  section.appendChild(heading);
  section.appendChild(renderGroupItems(items, state));

  return section;
}

function buildCollapsibleSection(groupName, items, state) {
  const section = document.createElement('div');
  section.className = 'collapse collapse-arrow bg-base-300/25 rounded-lg mb-4';

  const toggle = document.createElement('input');
  toggle.type = 'checkbox';
  toggle.checked = _groupExpanded.get(groupName) ?? false;
  toggle.addEventListener('change', () => {
    _groupExpanded.set(groupName, toggle.checked);
  });

  const title = document.createElement('div');
  title.className = 'collapse-title min-h-0 py-2.5 px-3 text-xs font-semibold uppercase tracking-wider text-base-content/60';
  title.textContent = groupName;

  const content = document.createElement('div');
  content.className = 'collapse-content px-3 pb-3';
  content.appendChild(renderGroupItems(items, state, { subgroups: true }));

  section.append(toggle, title, content);
  return section;
}

function buildButtonRow(items) {
  const row = document.createElement('div');
  row.className = 'flex gap-2 mb-3';
  for (const ctrl of items) {
    const btn = document.createElement('button');
    btn.className   = 'btn btn-outline btn-sm flex-1';
    btn.textContent = ctrl.label;
    btn.dataset.ctrlId = ctrl.id;
    btn.addEventListener('click', () => ctrl.onClick?.(getState()));
    row.appendChild(btn);
  }
  return row;
}

function renderGroupItems(items, state, { subgroups = false } = {}) {
  const fragment = document.createDocumentFragment();
  let i = 0;

  while (i < items.length) {
    const ctrl = items[i];

    if (subgroups && ctrl.subgroup) {
      const subName = ctrl.subgroup;
      const subItems = [];
      while (i < items.length && items[i].subgroup === subName) {
        subItems.push(items[i]);
        i++;
      }
      fragment.appendChild(buildSubgroup(subName, subItems, state));
      continue;
    }

    if (ctrl.type === 'button' && ctrl.row) {
      const rowItems = [];
      while (i < items.length && items[i].type === 'button' && items[i].row === ctrl.row) {
        rowItems.push(items[i]);
        i++;
      }
      fragment.appendChild(buildButtonRow(rowItems));
      continue;
    }

    fragment.appendChild(buildControl(ctrl, state));
    i++;
  }

  return fragment;
}

function buildSubgroup(name, items, state) {
  const wrap = document.createElement('div');
  wrap.className = 'mb-3 last:mb-0';

  const label = document.createElement('p');
  label.className = 'text-[10px] font-semibold uppercase tracking-wider text-base-content/40 mb-2';
  label.textContent = name;
  wrap.appendChild(label);
  wrap.appendChild(renderGroupItems(items, state));

  return wrap;
}

function buildControl(ctrl, state) {
  const wrapper = document.createElement('div');
  wrapper.className = 'form-control mb-3';

  const label = document.createElement('label');
  label.className = 'label pb-1';
  label.innerHTML = `<span class="label-text text-sm">${ctrl.label}</span>`;

  // Standalone buttons (no row) render full-width
  if (ctrl.type === 'button') {
    const btn = document.createElement('button');
    btn.className   = 'btn btn-outline btn-sm w-full mb-3';
    btn.textContent = ctrl.label;
    btn.dataset.ctrlId = ctrl.id;
    btn.addEventListener('click', () => ctrl.onClick?.(getState()));
    return btn;
  }

  const currentVal = ctrl.getValue?.(state) ?? ctrl.default;

  let input;

  if (ctrl.type === 'range') {
    input = document.createElement('input');
    input.type      = 'range';
    input.className = 'range range-xs range-accent';
    input.min       = ctrl.min;
    input.max       = ctrl.max;
    input.step      = ctrl.step;
    input.value     = currentVal;

    // Value badge
    const badge = document.createElement('span');
    badge.className = 'label-text-alt text-right tabular-nums min-w-8';
    badge.textContent = formatVal(currentVal, ctrl);
    label.appendChild(badge);

    input.addEventListener('input', () => {
      const v = parseFloat(input.value);
      badge.textContent = formatVal(v, ctrl);
      ctrl.onChange(v, getState());
    });

  } else if (ctrl.type === 'select') {
    input = document.createElement('select');
    input.className = 'select select-bordered select-sm w-full';
    for (const opt of ctrl.options ?? []) {
      const o = document.createElement('option');
      o.value       = opt.value;
      o.textContent = opt.label;
      if (opt.value === currentVal) o.selected = true;
      input.appendChild(o);
    }
    input.addEventListener('change', () => {
      ctrl.onChange(input.value, getState());
    });

  } else if (ctrl.type === 'number') {
    input = document.createElement('input');
    input.type      = 'number';
    input.className = 'input input-bordered input-sm w-full';
    input.min       = ctrl.min;
    input.max       = ctrl.max;
    input.step      = ctrl.step;
    input.value     = currentVal;
    input.addEventListener('change', () => {
      ctrl.onChange(parseFloat(input.value), getState());
    });

  } else if (ctrl.type === 'toggle') {
    // Render as a single row: label left, switch right
    const row = document.createElement('label');
    row.className = 'flex items-center justify-between mb-3 cursor-pointer';

    const span = document.createElement('span');
    span.className   = 'label-text text-sm';
    span.textContent = ctrl.label;

    input = document.createElement('input');
    input.type      = 'checkbox';
    input.className = 'toggle toggle-accent';
    input.checked   = !!currentVal;
    input.dataset.ctrlId = ctrl.id;
    input.addEventListener('change', () => {
      ctrl.onChange(input.checked, getState());
    });

    row.append(span, input);
    return row;

  } else if (ctrl.type === 'text') {
    input = document.createElement('input');
    input.type        = 'text';
    input.className   = 'input input-bordered input-sm w-full';
    input.value       = currentVal ?? '';
    input.placeholder = ctrl.placeholder ?? '';
    input.addEventListener('change', () => {
      ctrl.onChange(input.value, getState());
    });

  }

  if (input) {
    input.dataset.ctrlId = ctrl.id;
    wrapper.appendChild(label);
    wrapper.appendChild(input);
  }

  return wrapper;
}

/** Update a single control's displayed value without full re-render. */
export function syncControlValue(ctrlId, value) {
  if (!panelEl) return;
  const el = panelEl.querySelector(`[data-ctrl-id="${ctrlId}"]`);
  if (!el) return;
  if (el.type === 'range' || el.type === 'number') {
    el.value = value;
    const badge = el.closest('.form-control')?.querySelector('.label-text-alt');
    if (badge) badge.textContent = formatVal(value, getControls().find(c => c.id === ctrlId));
  } else if (el.tagName === 'SELECT') {
    el.value = value;
  } else if (el.type === 'checkbox') {
    el.checked = !!value;
  } else if (el.type === 'text') {
    el.value = value ?? '';
  }
}

function formatVal(v, ctrl) {
  if (ctrl.step && ctrl.step < 1) return parseFloat(v).toFixed(2);
  return String(v);
}
