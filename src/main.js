/**
 * Application entry point.
 * Boot order:
 *   1. Build UI shell
 *   2. Restore draft (if any) from localStorage
 *   3. Init animation engine + load active source (vector/bitmap/video)
 *   4. Init sensor overlay + sampler
 *   5. Register controls + render panel
 *   6. Init bottom bar: preset tray + timeline track + player + metronome
 *   7. Wire draft-store to state changes
 */

import { buildLayout } from './ui/layout.js';
import { initEngine, loadActivePattern, reloadFromState, pauseAnimation, resumeAnimation } from './animation/engine.js';
import { initOverlay, syncFromState } from './sensors/overlay.js';
import { initSampler } from './sensors/sampler.js';
import { initDotControls } from './sensors/dot-controls.js';
import { initPanel } from './controls/render-panel.js';
import { registerSpeedDuration } from './controls/speed-duration.js';
import { registerScaleControls } from './controls/scale-controls.js';
import { registerRandomizer } from './controls/randomizer.js';
import { registerSensorReset } from './controls/sensor-reset.js';
import { registerGlobalAudioControls } from './controls/global-audio-controls.js';
import { registerPatternControls } from './controls/pattern-controls.js';
import { registerSourceControls } from './controls/source-controls.js';
import { initAudioPanel, syncAudioPanel } from './controls/audio-panel.js';
import { initEditorPanel } from './editor/editor-panel.js';
import { initSoundPanel } from './controls/sound-panel.js';
import { initSatellitePanel } from './controls/satellite-panel.js';
import { getState, setState, onStateChange, setPlaybackMode, setTimelineItems, setTimelineMatchBy, setMetronomeParam } from './state/app-state.js';
import { initDraftStore, loadDraft, saveDraft, DRAFT_DEBOUNCE_MS } from './state/draft-store.js';
import { initPresetTray, renderPresetTray } from './controls/preset-tray.js';
import { saveCurrentPreset, loadPresets } from './controls/preset-store.js';
import { initTrack, renderTrack } from './timeline/track.js';
import { initPlayer, play, pause, stop, seek, getPlaybackPosition, isPlaying } from './timeline/player.js';
import { initMetronome, startMetronome, stopMetronome, setMetronomeParams } from './timeline/metronome.js';
import { applyAutoAdjust, computeGrid } from './timeline/auto-adjust.js';
import { playPauseIcon } from './controls/preset-looks.js';
import { silenceAll } from './audio/engine.js';

async function boot() {
  const appEl = document.getElementById('app');

  // 1. Build HTML shell
  const {
    canvasContainer,
    sensorOverlay,
    audioPanel,
    controlPanel,
    soundPanel,
    satellitePanel,
    presetTray,
    timelineTrack,
    transportBar,
    showToast,
  } = buildLayout(appEl);

  // 2. Restore draft before anything else renders
  const draft = loadDraft();
  if (draft) setState(draft);

  // 3. Init animation engine
  initEngine(canvasContainer);
  const state = getState();
  await loadActivePattern(state);

  // 4. Sensor overlay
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
  registerSourceControls();

  // 5a. Sound panel (sidebar, sound workspace)
  const _handleSavePreset = () => {
    try {
      saveCurrentPreset();
      renderPresetTray();
      showToast('Preset saved', 'success');
    } catch (e) {
      showToast(e.message ?? 'Preset save failed', 'error');
    }
  };
  initSoundPanel(soundPanel, { onSave: _handleSavePreset });

  initAudioPanel(audioPanel);
  initPanel(controlPanel);
  initEditorPanel(appEl, showToast);

  // 5b. Satellite/arrange panel (sidebar, shown in arrange mode)
  initSatellitePanel(satellitePanel);

  // 6a. Per-dot context menu
  initDotControls();

  // 6b. Bottom bar — preset tray
  initPresetTray(presetTray);

  // Wire "Save" preset button (bottom bar — kept as secondary trigger)
  document.getElementById('btn-save-preset')?.addEventListener('click', _handleSavePreset);

  // 6c. Bottom bar — timeline track
  initTrack(timelineTrack);

  // 6d. Mode toggle
  const timelineRows = document.getElementById('timeline-rows');
  const btnFreeform  = document.getElementById('btn-mode-freeform');
  const btnTimeline  = document.getElementById('btn-mode-timeline');

  // Declared here so updateTransportUi (called inside applyModeUi) can close over them
  const btnPlay      = document.getElementById('btn-transport-play');
  const scrubber     = document.getElementById('transport-scrubber');
  const posDisplay   = document.getElementById('transport-position');

  function applyModeUi(mode) {
    const isTl = mode === 'timeline';
    timelineRows?.classList.toggle('hidden', !isTl);
    btnFreeform?.classList.toggle('btn-primary', !isTl);
    btnFreeform?.classList.toggle('btn-ghost',   isTl);
    btnTimeline?.classList.toggle('btn-primary',  isTl);
    btnTimeline?.classList.toggle('btn-ghost',   !isTl);
    if (!isTl) {
      stop();
      stopMetronome();
      updateTransportUi(false);
    }
  }

  applyModeUi(getState().playbackMode ?? 'freeform');

  btnFreeform?.addEventListener('click', () => {
    setPlaybackMode('freeform');
    applyModeUi('freeform');
  });

  btnTimeline?.addEventListener('click', () => {
    setPlaybackMode('timeline');
    applyModeUi('timeline');
  });

  // 6e. Player + transport
  initMetronome(transportBar);

  function updateTransportUi(playing) {
    if (btnPlay) {
      btnPlay.innerHTML = playPauseIcon(playing, 18);
      btnPlay.title = playing ? 'Pause (Space)' : 'Play (Space)';
    }
  }

  function fmtTime(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }

  initPlayer((pos, total) => {
    if (posDisplay) {
      posDisplay.textContent = `${fmtTime(pos)} / ${fmtTime(total)}`;
    }
    if (scrubber && total > 0) {
      scrubber.max   = String(total);
      scrubber.value = String(pos % total);
    }
    // Update track highlighting during playback
    renderTrack();
  });

  btnPlay?.addEventListener('click', () => {
    if (isPlaying()) {
      pause();
      stopMetronome();
      updateTransportUi(false);
    } else {
      play();
      const st = getState();
      if (st.metronome?.enabled) {
        setMetronomeParams({ bpm: st.metronome.bpm, beatsPerBar: st.metronome.beatsPerBar });
        startMetronome(0);
      }
      updateTransportUi(true);
    }
  });

  let _scrubbing = false;
  scrubber?.addEventListener('pointerdown', () => {
    _scrubbing = true;
    if (isPlaying()) pause();
  });
  scrubber?.addEventListener('input', () => {
    if (_scrubbing) seek(parseFloat(scrubber.value));
  });
  scrubber?.addEventListener('pointerup', () => {
    _scrubbing = false;
    seek(parseFloat(scrubber.value));
  });

  // 6f. Metronome controls
  const btnMetro    = document.getElementById('btn-metronome-toggle');
  const bpmInput    = document.getElementById('metronome-bpm');
  const beatsSelect = document.getElementById('metronome-beats');

  function syncMetronomeUi(met) {
    if (!met) return;
    if (bpmInput)    bpmInput.value    = met.bpm;
    if (beatsSelect) beatsSelect.value = String(met.beatsPerBar);
    if (btnMetro)    btnMetro.classList.toggle('btn-primary', met.enabled);
    if (bpmInput)    bpmInput.disabled  = met.derive;
  }

  syncMetronomeUi(getState().metronome);

  btnMetro?.addEventListener('click', () => {
    const enabled = !getState().metronome.enabled;
    setMetronomeParam('enabled', enabled);
    syncMetronomeUi(getState().metronome);
    if (enabled && isPlaying()) {
      const met = getState().metronome;
      setMetronomeParams({ bpm: met.bpm, beatsPerBar: met.beatsPerBar });
      startMetronome(0);
    } else {
      stopMetronome();
    }
  });

  bpmInput?.addEventListener('change', () => {
    const bpm = Math.max(20, Math.min(300, parseInt(bpmInput.value, 10) || 120));
    setMetronomeParam('bpm', bpm);
    setMetronomeParam('derive', false);
    setMetronomeParams({ bpm });
    bpmInput.value = bpm;
    bpmInput.disabled = false;
    syncMetronomeUi(getState().metronome);
  });

  beatsSelect?.addEventListener('change', () => {
    const bpb = parseInt(beatsSelect.value, 10);
    setMetronomeParam('beatsPerBar', bpb);
    setMetronomeParams({ beatsPerBar: bpb });
  });

  // Match-by toggle
  const btnMatchSpeed    = document.getElementById('btn-matchby-speed');
  const btnMatchDuration = document.getElementById('btn-matchby-duration');

  function syncMatchByUi(matchBy) {
    btnMatchSpeed?.classList.toggle('btn-primary', matchBy === 'speed');
    btnMatchSpeed?.classList.toggle('btn-ghost',   matchBy !== 'speed');
    btnMatchDuration?.classList.toggle('btn-primary', matchBy === 'duration');
    btnMatchDuration?.classList.toggle('btn-ghost',   matchBy !== 'duration');
  }

  syncMatchByUi(getState().timeline?.matchBy ?? 'speed');

  btnMatchSpeed?.addEventListener('click', () => {
    setTimelineMatchBy('speed');
    syncMatchByUi('speed');
  });

  btnMatchDuration?.addEventListener('click', () => {
    setTimelineMatchBy('duration');
    syncMatchByUi('duration');
  });

  // Auto-adjust button
  document.getElementById('btn-auto-adjust')?.addEventListener('click', () => {
    const st       = getState();
    const presets  = loadPresets();
    const metState = { ...st.metronome, matchBy: st.timeline.matchBy };
    const adjusted = applyAutoAdjust(st.timeline.items, presets, metState);

    // Sync derived BPM back to metronome state
    if (st.metronome.derive) {
      const { bpm } = computeGrid(st.timeline.items, presets, metState);
      setMetronomeParam('bpm', Math.round(bpm * 10) / 10);
      setMetronomeParams({ bpm, beatsPerBar: st.metronome.beatsPerBar });
      syncMetronomeUi(getState().metronome);
    }

    setTimelineItems(adjusted);
    renderTrack();
    showToast('Items matched to metronome', 'success');
  });

  // 7. Wire draft-store
  initDraftStore();
  let _draftTimer = null;
  let schemaRef = state.patternSchema;
  let _prevEditMode = 'play';
  onStateChange(s => {
    clearTimeout(_draftTimer);
    _draftTimer = setTimeout(() => saveDraft(s), DRAFT_DEBOUNCE_MS);
    if (s.patternSchema !== schemaRef) {
      schemaRef = s.patternSchema;
      reloadFromState(s);
    }
    syncAudioPanel();

    // Handle arrange ↔ play mode transitions
    const mode = s.patternEditMode ?? 'play';
    if (mode !== _prevEditMode) {
      _prevEditMode = mode;
      if (mode === 'arrange') {
        pauseAnimation();
        silenceAll();
        // Freeze sensor overlay — no accidental triggering while arranging
        sensorOverlay.style.pointerEvents = 'none';
        sensorOverlay.style.opacity = '0.25';
      } else {
        resumeAnimation();
        sensorOverlay.style.pointerEvents = 'auto';
        sensorOverlay.style.opacity = '1';
      }
    }
  });
}

boot().catch(err => {
  console.error('Boot failed:', err);
  document.getElementById('app').innerHTML =
    `<div class="flex items-center justify-center h-screen text-error text-xl">Boot failed: ${err.message}</div>`;
});
