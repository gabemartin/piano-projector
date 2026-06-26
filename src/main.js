/**
 * Application entry point.
 * Boot order:
 *   1. Build UI shell
 *   2. Restore draft (if any) from localStorage
 *   3. Init animation engine + load pattern
 *   4. Init sensor overlay + sampler
 *   5. Register controls + render panel
 *   6. Wire draft-store to state changes
 */

import { buildLayout } from './ui/layout.js';
import { initEngine, loadPattern, reloadFromState } from './animation/engine.js';
import { TURNTABLE_SNAPSHOT } from './animation/schema.js';
import { initOverlay, syncFromState } from './sensors/overlay.js';
import { initSampler } from './sensors/sampler.js';
import { initDotControls } from './sensors/dot-controls.js';
import { initPanel, renderPanel } from './controls/render-panel.js';
import { initPresetsPanel } from './controls/presets-panel.js';
import { registerSpeedDuration } from './controls/speed-duration.js';
import { registerScaleControls } from './controls/scale-controls.js';
import { registerRandomizer } from './controls/randomizer.js';
import { registerSensorReset } from './controls/sensor-reset.js';
import { registerGlobalAudioControls } from './controls/global-audio-controls.js';
import { registerPatternControls } from './controls/pattern-controls.js';
import { initEditorPanel } from './editor/editor-panel.js';
import { getState, setState, onStateChange } from './state/app-state.js';
import { initDraftStore, loadDraft, saveDraft } from './state/draft-store.js';

async function boot() {
  const appEl = document.getElementById('app');

  // 1. Build HTML shell
  const { canvasContainer, sensorOverlay, controlPanel, presetsPanel, showToast } = buildLayout(appEl);

  // 2. Restore draft before anything else renders
  const draft = loadDraft();
  if (draft) {
    setState(draft);
  }

  // 3. Init animation engine (dynamic renderer with turntable snapshot as default)
  initEngine(canvasContainer);
  const state = getState();
  const schema = state.patternSchema ?? TURNTABLE_SNAPSHOT;
  await loadPattern(schema, state);

  // 4. Sensor overlay (must come after canvas exists)
  // The sensor overlay needs pointer-events enabled on the wrapper
  sensorOverlay.style.pointerEvents = 'auto';
  initOverlay(sensorOverlay);
  syncFromState();
  initSampler();

  // 5. Register controls + render sidebar
  registerSpeedDuration();
  registerScaleControls();
  registerGlobalAudioControls();
  registerRandomizer();
  registerSensorReset();
  registerPatternControls();
  initPanel(controlPanel);
  initPresetsPanel(presetsPanel);
  initEditorPanel(appEl, showToast);

  // 6a. Init per-dot context menu (appended to body, position:fixed)
  initDotControls();

  // 7. Wire draft-store — debounced save on any state change
  initDraftStore(onStateChange, setState, showToast);
  let schemaRef = state.patternSchema;
  onStateChange(s => {
    saveDraft(s);
    if (s.patternSchema !== schemaRef) {
      schemaRef = s.patternSchema;
      reloadFromState(s);
    }
  });

  // Warn on unload if dirty
  window.addEventListener('beforeunload', e => {
    const draft = loadDraft();
    if (draft && !getState().clipId) {
      e.preventDefault();
    }
  });
}

boot().catch(err => {
  console.error('Boot failed:', err);
  document.getElementById('app').innerHTML =
    `<div class="flex items-center justify-center h-screen text-error text-xl">Boot failed: ${err.message}</div>`;
});
