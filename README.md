# Piano Projector

A browser-based animation loop player with a scale-aware audio sensor system. Three selectable render sources — vector pattern, spinning bitmap, and video loop — play on a 3:2 canvas; 12 draggable luminance sensors trigger musical notes in harmony when bright areas of the animation pass over them.

---

## Quick Start

### Requirements
- Node.js 20+
- PHP 8.1+

### Install and run

```bash
npm install
npm run dev
```

This starts two processes in parallel:
- **Vite** dev server at `http://localhost:5173` (browser)
- **PHP** built-in server at `http://localhost:8080` (API, proxied through Vite)

Open `http://localhost:5173` in your browser. Audio will be enabled automatically on your first interaction (click or keystroke).

### Build for production

```bash
npm run build
```

Outputs to `dist/`. Point your PHP-capable web server at the project root with `dist/` as the document root and `api/` accessible at `/api/`.

---

## Architecture

```
Browser (Vite SPA)
├── Two.js              — procedural vector geometry (canvas renderer)
├── GSAP                — loop timing, duration, speed (timeScale); tray physics animation
├── dynamic-renderer.js — renders pattern JSON schemas as live animations (vector source);
│                         supports per-shape rotation field
├── bitmap-spin.js      — spins a square image on the canvas (bitmap source)
├── video-loop.js       — plays a video letterboxed with optional crossfade (video source)
├── Pattern Editor      — floating panel with mini SVG canvas for shape editing
│   └── shape-properties.js — stroke 0.5–20, fill color, rotation, line tilt
├── Web Audio API       — oscillator synth + metronome clicks
├── Tailwind/DaisyUI    — UI components
├── Sidebar (w-72)
│   ├── src/controls/sound-panel.js   — 12-row sound workspace: color-coded dots, mute/solo,
│   │                                   level bars (rAF), detail controls, Save Preset shortcut
│   ├── src/controls/audio-panel.js   — piano keyboard + scale buttons
│   ├── src/controls/render-panel.js  — registry-driven parameter controls
│   └── src/controls/satellite-panel.js — arrange-mode panel: per-satellite size/fill/orbit/angle/speed
├── Bottom bar
│   ├── src/controls/preset-store.js  — localStorage CRUD + applyPresetData
│   ├── src/controls/preset-tray.js   — keyed-DOM tray; new icons pop+spring in, neighbors
│   │                                   roll/settle via GSAP elastic ease (marble physics feel)
│   └── src/timeline/
│       ├── track.js        — drag-drop timeline track, chips, loop stepper, ratio, reorder
│       ├── player.js       — RAF scheduler: apply each preset for loops×wallTime, loop sequence
│       ├── metronome.js    — Web Audio lookahead click scheduler, visual beat flash
│       └── auto-adjust.js — pure math: derive BPM, compute grid, set loops/speed/duration
└── app-state.js carries: playbackMode, patternEditMode ('play'|'arrange'), selectedSensorId,
    timeline{items,matchBy}, metronome{enabled,bpm,beatsPerBar,derive}

PHP (built-in server / Apache / Nginx)
├── api/clips.php    — REST CRUD for session clips → data/clips/
└── api/patterns.php — REST CRUD for pattern schemas → data/patterns/

public/media/
├── manifest.json   — lists available bitmap and video assets (edit manually)
└── *.png / *.mp4   — place assets here; they are served as static files
```

State flows one way: controls → `app-state.js` → animation/audio engines and draft-store.

### Adding media assets (bitmap or video)

1. Drop your file into `public/media/` (or `dist/media/` for production builds).
2. Edit `public/media/manifest.json` to add an entry:

```json
{
  "bitmaps": [{ "file": "disc.png", "label": "Disc" }],
  "videos":  [{ "file": "loop.mp4", "label": "Loop" }]
}
```

3. The asset appears in the **Bitmap Image** / **Video File** dropdowns automatically on next page load. No build step required.

Alternatively, paste any `https://` URL into the **Bitmap URL** / **Video URL** field (select "Custom URL…" first). Cross-origin assets without CORS headers will play visually but sensors won't trigger (canvas taint).

---

## Adding New Controls

The control panel is driven by a registry. To add a new real-time parameter:

1. Open (or create) a file in `src/controls/`.
2. Call `registerControl()` with a descriptor:

```js
import { registerControl } from './registry.js';

registerControl({
  id:      'strokeWidth',
  label:   'Stroke Width',
  group:   'Animation',
  type:    'range',
  min:     0.5, max: 8, step: 0.5,
  default: 1.5,
  getValue:  state => state.animation.strokeWidth,
  onChange(value, state) {
    setAnimationParam('strokeWidth', value);
    engine.setStrokeWidth(value);
  },
});
```

3. Import your file in `src/main.js` and call the register function during boot.

Supported control types: `range`, `select`, `number`, `toggle`, `text`.

Optional descriptor fields:
- `visible: (state) => boolean` — hide the control when the predicate returns false (panel re-renders on source change to apply visibility)
- `placeholder: string` — placeholder text for `text` inputs

---

## Clip Format

Clips are saved as JSON under `data/clips/<uuid>/clip.json`.

```json
{
  "version": 1,
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "my loop",
  "animation": {
    "speed": 1,
    "duration": 4,
    "pattern": "default-loop",
    "source": "vector",
    "media": {
      "bitmapAsset": "",
      "bitmapUrl": "",
      "bitmapScale": 0.7,
      "videoAsset": "",
      "videoUrl": "",
      "videoCrossfade": true,
      "crossfadeDuration": 0.5
    }
  },
  "audio": { "baseNote": "F#4", "scale": "major" },
  "sensors": [
    { "id": 0, "x": 0.15, "y": 0.2 },
    "...×12"
  ]
}
```

`animation.source` is `"vector"` (default), `"bitmap"`, or `"video"`. When `source` is `"bitmap"` or `"video"`, `animation.media` fields control the asset and playback options. Old clips without `source`/`media` default to `"vector"` automatically.

---

## API Reference

### Clips — `/api/clips.php`

| Method | Query | Body | Response |
|--------|-------|------|----------|
| `GET` | — | — | Array of `{ id, name }` |
| `GET` | `?id=<uuid>` | — | Full clip JSON |
| `POST` | — | Clip payload | `{ id, name }` |
| `PUT` | `?id=<uuid>` | Clip payload | `{ id, name }` |
| `DELETE` | `?id=<uuid>` | — | `{ deleted: id }` |

### Patterns — `/api/patterns.php`

Same REST shape as clips. Pattern JSON is stored at `data/patterns/<uuid>/pattern.json` and matches the schema in `src/animation/schema.js` (turntable settings, shapes, satellites).

| Method | Query | Body | Response |
|--------|-------|------|----------|
| `GET` | — | — | Array of `{ id, name }` |
| `GET` | `?id=<uuid>` | — | Full pattern JSON |
| `POST` | — | Pattern payload | `{ id, name }` |
| `PUT` | `?id=<uuid>` | Pattern payload | `{ id, name }` |
| `DELETE` | `?id=<uuid>` | — | `{ deleted: id }` |

---

## Audio and Sensor Behavior

**Sensors**: 12 draggable dots overlaid on the 3:2 canvas. Drag them to any position. Positions are stored as normalized 0–1 coordinates so they survive window resizes.

**Triggering**: Each sensor continuously samples the luminance under its center (using an off-screen canvas mirror of the SVG). When luminance exceeds the threshold (~128/255), the sensor's assigned note sustains. The note releases with a short tail when the sensor returns to dark.

**Scale mapping**: Sensor 0 = root note, sensor 1 = 2nd scale degree, etc., wrapping to the next octave when scale degrees are exhausted. All 12 sensors always produce in-key pitches.

**Reset behavior**: Pressing Reset restores all 12 sensors to their deterministic profiles (bass → treble), clears their placements, and enters tap-to-place mode. Each profile has a unique waveform, filter, envelope, and pan: sensor 0 is a griddy sub-bass sawtooth; sensor 1 is a thumpy flatwound-bass-punch square wave; sensors 2–11 step progressively to the highest open-filter sine. No randomization occurs on Reset. Each sensor has its own visual color (red → amber → teal → violet → white).

**Audio unlock**: Browsers require a user gesture before playing audio. The first click or keystroke anywhere in the app silently unlocks audio.

---

## Dependencies

| Package | Version | Purpose |
|---------|---------|---------|
| `two.js` | ^0.8.23 | SVG/canvas vector scene graph; also handles image sprites for bitmap spin |
| `gsap` | ^3.15.0 | Animation timing, loops, morphing; crossfade opacity tweens |
| `tailwindcss` | ^4.3.1 | Utility-first styling |
| `daisyui` | ^5.6.0 | DaisyUI component library |
| `vite` | ^8.1.0 | Build tool and dev server |
| `@tailwindcss/vite` | ^4.3.1 | Tailwind v4 Vite plugin |
| `concurrently` | ^9.2.3 | Run Vite + PHP in parallel during dev |

Video and bitmap rendering use Web platform APIs (Canvas2D, HTMLVideoElement) — no additional packages needed.

The bottom preset tray uses native CSS `scroll-snap-type` (Swiper was explicitly avoided). The metronome uses the Web Audio API already present in the project — no new dependency added for either feature.

---

## Deployment Notes

### GitHub Pages (frontend only)

The static SPA is published automatically on push to `main`:

**https://gabemartin.github.io/piano-projector/**

GitHub Actions builds `dist/` via Vite and deploys with `.github/workflows/deploy.yml`. The PHP clip/pattern API is **not** available on Pages — use `npm run dev` locally or a PHP-capable host for full save/load.

### Self-hosted (full stack)

- Ensure PHP 8.1+ is available and the `data/` directory is writable.
- The `data/clips/` and `data/patterns/` directories are created automatically on first API call.
- No database required — all data is flat JSON files.
- For production, configure your web server to:
  - Serve static files from `dist/`
  - Route `/api/*` requests to PHP scripts in `api/`

---

## Changelog

### 2026-07-02 — Fix preset Save tray sync and state listeners

- `src/controls/preset-tray.js`: detect when tray DOM is out of sync with stored presets (common after Vite HMR) and rebuild icons instead of silently skipping render.
- `src/state/app-state.js`: `onStateChange` now supports multiple subscribers so sound panel, satellite panel, and editor panel all receive updates.
- `src/ui/layout.js`: clip name input is synced immediately on Save / Save As click (no longer requires blurring the field first).
- `src/main.js`: preset Save handler wrapped in try/catch with error toast.

### 2026-06-28 — SpecShot feature pass: sound sidebar, deterministic reset, arrange mode, shape controls, preset animation

**Sound sidebar (annotation #1)**
- New `src/controls/sound-panel.js`: fixed sidebar with 12-row sensor list, per-sensor color-coded badge, Mute/Solo quick buttons, real-time level bar (rAF loop), and a full detail-control panel that reuses `SENSOR_CONTROL_DEFS` for the selected sensor. A secondary Save Preset shortcut lives at the top of this panel.
- `src/ui/layout.js`: sidebar widened from `w-64` to `w-72`; added `#sound-panel` and `#satellite-panel` mounts.
- Sensor overlay selection propagates to shared `selectedSensorId` in app-state so the sidebar stays in sync.

**Deterministic Reset (annotation #2)**
- `src/audio/sensor-params.js`: `DETERMINISTIC_SENSOR_PROFILES[12]` — hand-tuned audio params from griddy sub-bass sawtooth (sensor 0) through thumpy flatwound square (sensor 1) up to highest open-filter sine (sensor 11). Also exports `SENSOR_DOT_COLORS[12]` (red → amber → teal → violet → white).
- `src/state/app-state.js`: `DEFAULT_SENSORS` now uses deterministic profiles; added `resetSensorsDeterministic()` helper; added `selectedSensorId` and `patternEditMode` to state shape.
- `src/sensors/overlay.js`: Reset calls `resetSensorsDeterministic()` instead of generic `clearAllSensors()`; dot borders/glow use per-sensor `SENSOR_DOT_COLORS`; `_activeMap` exported as `getSensorActive(id)` for level meters.

**Shape stroke / fill / rotation / tilt (annotation #3)**
- `src/editor/shape-properties.js`: stroke range expanded to 20 px; fill color picker added for circle/rect/arc; rotation slider (±180°) added for all shapes; line tilt slider rotates line around midpoint.
- `src/animation/schema.js`: `rotation` and `tiltDeg` added to `SHAPE_DEFAULTS`.
- `src/animation/dynamic-renderer.js`: `def.rotation` applied as `Two.js` shape rotation on build.

**Arrange mode + satellite editor (annotation #4)**
- `src/controls/satellite-panel.js`: sidebar panel visible when `patternEditMode === 'arrange'`. Shows turntable disc size, ring stroke, fill toggle; per-satellite size, fill color picker, orbit radius, start angle, and speed multiplier sliders; Add / Remove Last buttons.
- `src/controls/pattern-controls.js`: "Arrange Mode" toggle registered; satellite size range extended to 20; ring stroke range extended to 20.
- `src/main.js`: `onStateChange` toggles `pauseAnimation` / `resumeAnimation` and freezes sensor overlay (`opacity: 0.25`, `pointer-events: none`) when entering arrange mode.
- UX handoff: NN/g mode indicators (active badge + cursor + opacity dim) + NN/g direct manipulation (sidebar controls + schema-driven positions) + progressive disclosure (arrange panel hidden until toggled).

**Preset Save visibility + tray animation (annotations #5, #6)**
- Save Preset button added to the sound panel header in the sidebar (always visible, not buried in the bottom bar).
- `src/controls/preset-tray.js`: refactored from full `innerHTML` replacement to keyed DOM: new icons are inserted at the front, animated with GSAP `back.out(2.2)` pop-in, and neighbors displace with `elastic.out(1, 0.5)` settle — marble rolling and landing feel. Zero new npm packages; uses the existing `gsap` dependency.

### 2026-06-27 — Overhaul timeline track UX with visual playback feedback

- **Replaced emoji pause button with proper icons** — The pause button now uses a play/pause icon from the icon library instead of emoji
- **Current playing track is clearly highlighted** — Shows cyan "▶ NOW PLAYING" label above the active track with a pulsing animation
- **Progress bar on active track** — A cyan progress bar at the bottom of each track shows how far along the clip playback is (0–100%)
- **Track highlighting** — Active tracks get a cyan 3px border to clearly indicate which one is playing
- **Real-time updates** — Timeline re-renders every frame during playback for smooth visual feedback
- **Better track sizing** — Tracks now have a minimum width (140px) so they're easier to see and interact with
- **Smooth animations** — Transitions and pulsing effects make the playback state obvious

### 2026-06-27 — Fix BPM derivation; clips span multiple bars

- Fixed `computeGrid` to use a sensible default BPM (120) instead of deriving from clip length
- Clips now naturally span multiple bars based on their duration, instead of being squeezed into one bar
- This produces normal metronome tempos (120+ BPM) instead of glacially slow clicks (2–10 BPM)
- Users can manually set higher BPMs (240, 300) in the transport bar UI, or change the default in code

### 2026-06-27 — Silent audio unlock on first interaction

- Removed the intrusive "Enable Audio" button from the navbar; audio is now initialized silently on the user's first interaction (click, pointer, or keypress)
- Updated browser autoplay policy handling to request AudioContext permission only once at boot time, with actual unlock deferred to first user action — eliminates repeated permission prompts on page refresh
- The pause button (⏸) already silences audio via `silenceAll()` — confirmed this is working correctly

### 2026-06-27 — Fix layout overflow and blank stage

- `drawer-content` carries `h-full overflow-hidden` so the flex column never exceeds 100vh
- Stage wrapper dimensions driven by `updateStageSizing()` — a `ResizeObserver` on `#bottom-bar` + `window resize` computes the largest 3:2 box from actual DOM heights; no hardcoded pixel offsets, adapts automatically when Timeline mode expands the bottom bar
- Preset tray locked to `flex-nowrap` + `overflow-y:hidden` so it never wraps to a second row

### 2026-06-27 — Bottom preset tray, draggable timeline, metronome

- Moved presets out of the sidebar into a horizontal, scroll-snap **bottom tray** (`src/controls/preset-tray.js`); preset logic extracted from the retired `presets-panel.js` into the shared `src/controls/preset-store.js` module
- Added a **Freeform / Timeline** mode toggle in the bottom bar header row; Timeline mode reveals the track and transport
- Created `src/timeline/track.js` — a drag-drop zone that accepts presets from the tray, renders thumbnail chips (with loop stepper, 1/½/¼ ratio selector, and × remove), and supports Pointer-Events-based drag-to-reorder
- Created `src/timeline/player.js` — a `requestAnimationFrame` scheduler that applies each item's preset for `loops × wallTime` seconds, loops the full sequence, and exposes `play/pause/seek/stop`; integrated with animation/engine.js pause/resume so Space key still works
- Added a **transport bar**: Play/Pause button, `<input type="range">` scrubber, and position/total display
- Created `src/timeline/metronome.js` — Web Audio lookahead scheduler (25 ms interval, 100 ms lookahead); accent on beat 1 with visual flash on `#transport-bar`; anchored to the playhead phase
- Created `src/timeline/auto-adjust.js` — pure math module: `computeGrid` derives BPM from the longest clip or uses manual BPM; `applyAutoAdjust` rewrites items' `loops`, `animSpeed`, and/or `animDuration` so every clip is grid-locked to the metronome bar
- Added metronome UI to transport: toggle (♩), BPM input (disabled in derive mode), beats-per-bar select (2/3/4/6/8), Match-by Speed/Duration toggle, Match ♩ button
- Added `playbackMode`, `timeline`, and `metronome` fields to `app-state.js` with deep-merge in `setState`; added `setPlaybackMode`, `setTimelineItems`, `setTimelineMatchBy`, `setMetronomeParam` setters; all fields persist through draft-store automatically
- Exported `getAudioContext()` from `src/audio/engine.js` for use by the metronome
- No new npm dependencies added — native CSS scroll-snap used instead of Swiper; Web Audio API used for metronome

### 2026-06-26 — Remove unload confirmation prompt

- Removed the `beforeunload` handler that triggered the browser's "Reload site? Changes you made may not be saved." dialog. Drafts are auto-saved to local storage on every state change, so the warning was redundant and just interrupted reloads.

### 2026-06-26 — Invert Colors toggle for bitmap and video sources

- Added **Invert Colors** toggle (per-source, visible in bitmap and video modes) — uses `ctx.filter = 'invert(1)'` so the sampler sees inverted luminance values; useful for white-on-black footage that needs to be flipped
- Added `mediaInvert` to `animation.media` state defaults

### 2026-06-26 — Randomize skips None/Custom URL for asset selects

- Added `randomizeFilter: (opt) => boolean` to the control descriptor contract; randomizer uses it to exclude options before picking randomly
- Bitmap Image and Video File selects now only randomize among real manifest assets; if no manifest assets exist the control is left unchanged rather than reset to None

### 2026-06-26 — Bitmap spin: circular mask toggle

- Added **Circle Mask** toggle to the bitmap controls — when on, the image is clipped to a circle so it looks like a vinyl record spinning on a turntable
- Refactored `bitmap-spin.js` to draw directly to the Two.js canvas context (consistent with `video-loop.js`), enabling arbitrary 2D clipping paths
- Added `bitmapCircleMask` to `animation.media` state defaults

### 2026-06-26 — Video loop fills full canvas width

- Changed video-loop scaling from contain (letterbox) to fill-width: video always spans edge-to-edge horizontally, maintains aspect ratio, and centers vertically

### 2026-06-26 — Selectable render sources: Vector / Bitmap Spin / Video Loop

- Added `animation.source` state field (`'vector' | 'bitmap' | 'video'`) and `animation.media` sub-object for per-source asset and playback settings
- Added `setMediaParam()` to `app-state.js`; `setState` merges `media` safely so old drafts load without changes
- Added `src/animation/patterns/bitmap-spin.js` — spins a centered square image with GSAP rotation; `bitmapScale` range control resizes it live relative to the shorter canvas dimension
- Added `src/animation/patterns/video-loop.js` — plays a video letterboxed (contain, centered); crossfade mode (default) dissolves between two video elements at the loop seam; hard-cut mode uses native `loop`; `setSpeed` maps to `video.playbackRate`
- Added `loadActivePattern(state)` and `updateActive(state)` to the animation engine; boot now uses `loadActivePattern` instead of the old `loadPattern(schema, state)` call
- Added `src/media/assets.js` with `loadManifest()` (fetches `public/media/manifest.json`, fail-soft) and `resolveMediaUrl()` (prepends `import.meta.env.BASE_URL` for GitHub Pages subpath support)
- Added `public/media/manifest.json` — empty arrays by default; populate with `{ "file", "label" }` entries for the asset dropdowns
- Added `src/controls/source-controls.js` registering: Source select, Bitmap Image select + Custom URL text + Bitmap Scale range, Video File select + Custom URL text + Crossfade Loop toggle + Crossfade (s) range
- Render panel now supports `visible(state)` predicate on control descriptors (hides/shows controls per source) and a `'text'` input type with optional `placeholder`
- No new npm dependencies added

### 2026-06-26 — GitHub Pages deployment

- Added `.github/workflows/deploy.yml` — builds Vite `dist/` and publishes to GitHub Pages on push to `main`
- Set Vite `base` to `/piano-projector/` for project-page asset paths
- Documented live URL and Pages vs self-hosted limitations in README

### 2026-06-26 — Collapsible global settings

- Merged **Global Reverb** and **Global Sensor** into a single **Global Settings** collapse in the sidebar (closed by default; expand state persists across re-renders)
- Reverb and sensor template controls grouped under sub-headings inside the collapse

### 2026-06-26 — Fix missing pattern controls import

- Added missing `registerPatternControls` import in `main.js` (boot was failing with ReferenceError)

### 2026-06-26 — Full per-sensor effects + global audio template

- Added per-sensor controls: waveform, filter, detune, glide, pan, chorus, drive, bitcrush, attack, sustain, velocity curve, threshold, retrigger, note cap, mute, solo, fixed note degree
- Added **Global Reverb** (mix + decay) on a shared bus; **Global Sensor** template in the sidebar with all effect defaults
- Sensors can toggle **Use global settings** to follow the template, or **Apply global to all sensors** / **Apply to all sensors** from the dot menu
- Centralized audio param definitions in `src/audio/sensor-params.js`; presets, clips, and randomize include all fields

### 2026-06-26 — Per-sensor echo and feedback

- Added **Echo** (wet mix) and **Feedback** sliders to the sensor dot menu
- Audio engine now routes each voice through a delay feedback loop; delay time and echo mix are independent
- Presets, clips, and randomize include the new `echo` and `feedback` sensor params; legacy clips with delay only keep the previous implicit wet mix

### 2026-06-25 — Pattern editor (Phase 1 complete)

- Added `api/patterns.php` REST CRUD for pattern schemas in `data/patterns/`
- Added floating **Edit Pattern** panel: tool palette (Select/Line/Circle/Rect/Arc), 320×320 mini SVG canvas, shape properties, save/load
- Added `src/editor/` modules: `editor-state.js`, `editor-tools.js`, `editor-preview.js`, `shape-properties.js`, `editor-panel.js`
- Added `src/patterns/manager.js` for pattern API client
- Added **Pattern** control group: disc size, ring stroke, satellite count, satellite size
- Navbar **Edit Pattern** button toggles the editor panel

### 2026-06-25 — Dynamic pattern renderer (Phase 1)

- Added `src/animation/schema.js` with shape/turntable defaults and `TURNTABLE_SNAPSHOT` (default-loop as JSON)
- Added `src/animation/dynamic-renderer.js` — renders any pattern schema via Two.js groups + GSAP (breathing ring, rotating spokes, orbiting satellites)
- Extended `loadPattern()` to accept a schema object; main boot uses dynamic renderer with turntable snapshot
- Added `patternSchema` and `setPatternSchema()` to app state; schema changes trigger live rebuild

### 2026-06-25 — Randomize includes sensors

- Randomize now picks a random number of sensors (1–12), places them at random positions on the stage, and randomizes each sensor's volume, decay, delay, and octave settings

### 2026-06-25 — Fix crash on corrupted sensor draft

- Added `normalizeSensors()` so localStorage drafts and presets with missing or invalid sensor data no longer crash boot with `partial.sensors.map is not a function`

### 2026-06-25 — Presets capture sensors; Reset clears overlay

- Presets now save and restore full sensor snapshots: position, volume, decay, delay, octave, and placed state
- Preset grid is 3 columns wide; trash icons removed
- **Reset** button sits beside **Randomize** — clears all sensor dots and enters tap-to-place mode (crosshair cursor; place sensors 1–12 by clicking the canvas)
- Clip API and clip manager updated to persist per-sensor audio params

### 2026-06-25 — Fix boot crash with button controls

- `render-panel.js` skips calling `getValue` on button-type registry entries (e.g. Randomize)
- `presets-panel.js` only drives controls that expose both `getValue` and `onChange` when applying a preset

### 2026-06-25 — Toy-style preset buttons

- Each preset gets a randomly generated toy-button identity at save time: vivid hex color, playful icon (star, heart, note, zap, etc.), and border-radius shape
- Buttons use inline colors and a 3D press effect so they stay distinct on the dark theme; settings summary appears on hover only
- Added `src/controls/preset-looks.js` for color palette, icon set, and seeded look generation (existing presets derive a stable look from their id)

### 2026-06-25 — Presets save without dialog

- Save Current no longer opens a browser prompt — presets are saved instantly with an auto-generated name from speed, duration, base note, and scale

### 2026-06-25 — Add presets panel

- Added `src/controls/presets-panel.js` — standalone panel below the control sidebar that saves/restores animation+audio snapshots to localStorage (`piano-projector:presets:v1`)
- Presets render as chunky toy buttons with random color, icon, and shape from `preset-looks.js`
- Save button (bookmark icon) saves instantly; delete button (trash icon) removes a preset; clicking a toy button applies it via `setState` + engine setters (`setSpeed`, `setDuration`, `retune`) + `renderPanel()`
- Inline SVG icons used for Save and Delete — no emoji, no new npm dependencies
- Injected `<div id="presets-panel">` into the sidebar in `layout.js`; `initPresetsPanel()` called in `main.js` after panel init

### 2026-06-25 — Animation editor handoff plan

- Created `HANDOFF-animation-editor.md` with full architecture, schema design, and implementation order for the pattern editor system
- Defines the turntable concept, dynamic renderer approach, pattern JSON schema, editor panel spec, and PHP patterns API
- Includes copy-paste prompt for starting the next session

### 2026-06-25 — Randomizer, per-dot controls, dot context menu

- Added **Randomize** button to the Animation section — randomizes all range and select controls within their bounds
- Added `type: 'button'` support to the control registry and render panel
- Extended sensor state with per-dot audio params: `volume`, `decay`, `delay`, `octave`
- Updated audio engine with a full per-voice signal chain: gate → volume gain → dry/wet delay split
- Per-voice setters: `setSensorVolume`, `setSensorDecay`, `setSensorDelay`, `setSensorOctave`, `setSensorAudioParam`
- Updated `buildSensorFrequencies` to apply per-sensor octave offsets when computing frequencies
- Added `src/sensors/dot-controls.js`: `position:fixed` floating context menu with Volume, Decay, Delay, and Octave sliders per dot
- Clicking or dragging a dot selects it (white border highlight) and opens its context menu; menu follows the dot during drag; closes on outside click
- `setState` now merges sensor audio params with defaults when loading clips (positions update, audio params preserved)

### 2026-06-25 — Add pause/resume control

- Added ⏸/▶ pause button to the navbar (toggles between paused and playing states)
- Space bar shortcut also toggles pause (when focus is not on an input field)
- Pausing silences all active sensor voices immediately via `silenceAll()`
- Pattern modules now export `pause()` and `resume()` hooks for GSAP timeline control
- Engine exports `togglePause()`, `isPaused()`, `pauseAnimation()`, `resumeAnimation()`

### 2026-06-25 — Fix luminance sensor detection

- Switched Two.js renderer from SVG to canvas so sampler can read pixel data synchronously
- Replaced async SVG→blob→Image→canvas pipeline (which had race conditions and stale-frame lag) with a direct synchronous `drawImage()` blit from the Two.js canvas
- Added black background rectangle as first shape in each pattern so dark areas reliably read as luminance 0
- Changed luminance calculation from average-over-box to **peak pixel** — correctly detects thin strokes (1-2px wide) that would otherwise average well below any useful threshold
- Fixed DaisyUI v5 CSS variable: `--a` → `--color-accent` for sensor active glow
- Sensor dot active state (teal glow) now visually confirms luminance detection in real time

### 2026-06-27 — Fix btnPlay initialization error

- Moved `const btnPlay`, `const scrubber`, and `const posDisplay` declarations above `applyModeUi` in `src/main.js`
- These were referenced via `updateTransportUi` (called inside `applyModeUi` at boot) before their `const` declaration executed, causing a JavaScript temporal dead zone crash on every boot
- `updateTransportUi` is a hoisted function declaration that closes over `btnPlay`; moving the declaration earlier resolves the TDZ without restructuring the rest of the transport wiring

### 2026-06-25 — Initial scaffold

- Initialized Vite + Tailwind CSS v4 + DaisyUI 5 build pipeline
- Built Two.js animation engine with GSAP loop timelines (`default-loop` pattern)
- Implemented extensible control registry with speed and duration controls
- Built 12 draggable sensor dots with Pointer Events drag and normalized coordinate persistence
- Implemented luminance sampler using off-screen canvas mirror of SVG
- Added Web Audio synth engine: scale-aware oscillator voices, sustain-while-bright trigger model, 20ms hysteresis
- Registered base note (F#4 default) and scale controls (7 scale types)
- Implemented localStorage draft-store with 300ms debounce and boot restore
- Built PHP REST API for clip save/load/list/delete with UUID validation and path sanitization
- Added DaisyUI drawer layout with navbar, clip manager UI, and toast notifications
- Created three Cursor rules (project.mdc, animation.mdc, clips-api.mdc)
