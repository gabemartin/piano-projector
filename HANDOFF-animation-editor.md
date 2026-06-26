# Animation Editor — Handoff Plan

> Created: 2026-06-25  
> Status: Ready to implement (Phase 1)  
> Context: This picks up after the Piano Projector scaffold is complete. The current app has a working canvas (`default-loop` pattern, referred to here as **"the turntable"**), 12 draggable luminance sensors, a Web Audio synth, clip save/load, and a control sidebar.

---

## What we're building

A **floating editor panel** that lets you design animation patterns visually and in real time. Patterns become data (JSON schema) that a new **dynamic renderer** plays back — no hand-coding needed per pattern.

The first pattern is the turntable: a rotating ring with spokes and orbiting satellites. The editor will let you place items **on the turntable** (they rotate with it) or **off it** (they animate independently).

---

## Concept: The Turntable

The "turntable" is a rotating disc at the center of the canvas. Anything placed on it inherits its rotation. Think of it like a vinyl record — you can place shapes at any point on the record surface and they'll spin with it.

```
         ┌─────────────────────────────┐
         │          CANVAS             │
         │                             │
         │      ╭───────────╮         │
         │    ╭─┤  ● spoke  ├─╮       │
         │    │ │  on-disc  │ │       │
         │    │ ╰───────────╯ │       │
         │    ╰───── ring ────╯       │
         │         ↻ rotates          │
         │                             │
         │  ●  ← satellite (orbits    │
         │       independently)       │
         └─────────────────────────────┘
```

---

## Architecture

### New modules to create

```
piano-projector/
├── api/
│   └── patterns.php               NEW — REST CRUD for patterns (mirrors clips.php)
├── data/patterns/                 NEW — gitignored, like data/clips/
│   └── .gitkeep
└── src/
    ├── animation/
    │   ├── patterns/
    │   │   ├── default-loop.js    EXISTING — keep as fallback
    │   │   └── turntable.js       NEW — the turntable saved as a JS snapshot
    │   ├── schema.js              NEW — pattern schema constants and defaults
    │   └── dynamic-renderer.js   NEW — renders any schema JSON as a live animation
    └── editor/
        ├── editor-panel.js        NEW — floating panel (toggle button in navbar)
        ├── editor-tools.js        NEW — tool implementations (select, add shapes)
        ├── editor-state.js        NEW — editor-local state (active tool, selection)
        └── shape-properties.js   NEW — property panel for the selected shape
```

### Modules to modify

| File | Change |
|------|--------|
| `src/animation/engine.js` | `loadPattern` already supports dynamic imports by name; extend to also accept a schema object |
| `src/state/app-state.js` | Add `patternSchema` to app state; add `setPatternSchema(schema)` |
| `src/ui/layout.js` | Add editor toggle button to navbar |
| `src/main.js` | Init editor panel on boot |
| `api/config.php` | Add `PATTERNS_DIR` constant |
| `.gitignore` | Add `data/patterns/*` |
| `README.md` | Update architecture section |

---

## Pattern Schema (JSON format)

Every pattern is a JSON object stored in `data/patterns/<uuid>/pattern.json`.

```json
{
  "version": 1,
  "id": "<uuid-v4>",
  "name": "Turntable",
  "turntable": {
    "radius": 0.35,
    "strokeWidth": 2,
    "stroke": "#fff",
    "fill": "none",
    "showRing": true
  },
  "shapes": [
    {
      "id": "<uuid>",
      "type": "line",
      "onTurntable": true,
      "x1": 0.3, "y1": 0,
      "x2": 1.0, "y2": 0,
      "stroke": "#fff",
      "strokeWidth": 1.5,
      "opacity": 1
    },
    {
      "id": "<uuid>",
      "type": "circle",
      "onTurntable": false,
      "cx": 0, "cy": 0,
      "r": 0.12,
      "stroke": "#fff",
      "strokeWidth": 2,
      "fill": "none",
      "opacity": 1
    }
  ],
  "satellites": [
    {
      "id": "<uuid>",
      "r": 4,
      "fill": "#fff",
      "orbitRadius": 1.0,
      "startAngle": 0,
      "speedMultiplier": 1
    }
  ]
}
```

**Coordinate system**: All positions are normalized relative to the turntable center. `x=0, y=0` = center. `x=1.0` = at the edge of the turntable ring. The dynamic renderer converts these to canvas pixels on every resize.

---

## Phase 1 scope (build this first)

### 1. `src/animation/schema.js`

Schema defaults and helper functions.

```js
export const SHAPE_DEFAULTS = {
  line:   { type:'line', onTurntable:true, x1:0, y1:0, x2:1, y2:0, stroke:'#fff', strokeWidth:1.5, opacity:1 },
  circle: { type:'circle', onTurntable:true, cx:0, cy:0, r:0.15, stroke:'#fff', fill:'none', strokeWidth:2, opacity:1 },
  rect:   { type:'rect', onTurntable:true, x:-0.5, y:-0.5, w:1, h:1, stroke:'#fff', fill:'none', strokeWidth:1.5, opacity:1 },
  arc:    { type:'arc', onTurntable:true, cx:0, cy:0, r:0.5, startAngle:0, endAngle:180, stroke:'#fff', strokeWidth:2 },
};

export const TURNTABLE_DEFAULTS = {
  radius:0.35, strokeWidth:2, stroke:'#fff', fill:'none', showRing:true,
};

export const TURNTABLE_SNAPSHOT = { /* the current default-loop rendered as schema — see below */ };
```

### 2. `src/animation/dynamic-renderer.js`

The renderer reads a schema object and builds Two.js shapes + GSAP timelines from it. Exposes the same interface as pattern modules: `create(two, state)`, `setSpeed(v)`, `setDuration(v)`, `pause()`, `resume()`, `update()`, `destroy()`.

Key rendering logic:
- Build a `turntableGroup` (Two.js group) centered on the canvas
- Place all `onTurntable: true` shapes as children of the group (they inherit the rotation)
- Use GSAP to rotate the group one full revolution per `duration` seconds
- Satellites orbit independently (same as current `default-loop.js` satellite logic)
- Ring breathes via GSAP scale tween on the group

```js
export function create(two, state) {
  const schema = state.patternSchema ?? TURNTABLE_SNAPSHOT;
  buildFromSchema(two, schema, state.animation);
}
```

### 3. `src/editor/editor-state.js`

Simple editor-local state (NOT in app-state, editor state is ephemeral):

```js
let activeTool = 'select';   // 'select' | 'line' | 'circle' | 'rect' | 'arc'
let selectedId = null;        // UUID of selected shape
let _onChange  = null;

export function setActiveTool(tool) { activeTool = tool; notify(); }
export function setSelected(id)     { selectedId = id; notify(); }
export function onEditorChange(fn)  { _onChange = fn; }
export function getEditorState()    { return { activeTool, selectedId }; }
```

### 4. `src/editor/editor-panel.js`

A fixed-position floating square panel. Renders:
- **Mini canvas** (square, ~320px): a live Two.js SVG preview of the current pattern schema. Interactive — click to select shapes, drag to move them.
- **Tool palette**: row of buttons (Select, Line, Circle, Rect, Arc) — text labels, no emojis, using icon SVGs from the inline constants pattern already established.
- **Properties strip**: below the mini canvas — shows properties for the selected shape (stroke width range, size range, on-turntable toggle).

The mini canvas is its OWN Two.js instance (separate from the main canvas). It syncs from the same schema object. When you move a shape in the editor, it updates `app-state.patternSchema` and the main renderer re-renders automatically.

```
┌─────────────────────────────┐  ← position: fixed, right: 16px, bottom: 64px
│ ✎ Pattern Editor  [×]      │
├───┬───┬───┬───┬─────────────┤
│ S │ L │ ○ │ □ │ ⌒           │  ← tool buttons (S=Select, L=Line, etc.)
├───┴───┴───┴───┴─────────────┤
│                             │
│   ┌────────────────────┐   │
│   │  mini SVG canvas   │   │  ← clickable, draggable shapes
│   │  (same schema)     │   │
│   └────────────────────┘   │
│                             │
│  ─── Selected: Line ──────  │
│  Stroke  [────●──────]  2px │
│  Length  [──●────────]  80% │
│  On disc  [ ● ]             │  ← toggle: on/off turntable
│                             │
│  [+ Add]  [Delete]          │
│  [Save Pattern]             │
└─────────────────────────────┘
```

### 5. `api/patterns.php` + PHP config

Clone of `api/clips.php` but for patterns. Data stored in `data/patterns/`. UUID validation via `validate_uuid()` in `api/config.php`.

Add to `api/config.php`:
```php
define('PATTERNS_DIR', __DIR__ . '/../data/patterns');
if (!is_dir(PATTERNS_DIR)) mkdir(PATTERNS_DIR, 0755, true);
```

Pattern JSON is the schema defined above.

---

## The Turntable Snapshot

The current `default-loop.js` in schema form (hardcode this in `schema.js` as the fallback):

```js
export const TURNTABLE_SNAPSHOT = {
  version: 1,
  name: 'Turntable',
  turntable: { radius: 0.35, strokeWidth: 2, stroke: '#fff', fill: 'none', showRing: true },
  shapes: [
    // 5 spokes (lines from 30% to 100% of radius)
    ...Array.from({ length: 5 }, (_, i) => ({
      id: `spoke-${i}`,
      type: 'line',
      onTurntable: true,
      x1: Math.cos((i / 5) * Math.PI * 2) * 0.3,
      y1: Math.sin((i / 5) * Math.PI * 2) * 0.3,
      x2: Math.cos((i / 5) * Math.PI * 2) * 1.0,
      y2: Math.sin((i / 5) * Math.PI * 2) * 1.0,
      stroke: '#fff',
      strokeWidth: 1.5,
    })),
  ],
  satellites: Array.from({ length: 5 }, (_, i) => ({
    id: `sat-${i}`,
    r: 4,
    fill: '#fff',
    orbitRadius: 1.0,
    startAngle: (i / 5) * 360,
    speedMultiplier: 1,
  })),
};
```

---

## Implementation order (recommended)

1. **`src/animation/schema.js`** — schema constants + `TURNTABLE_SNAPSHOT`. No dependencies. (~60 lines)
2. **`src/animation/dynamic-renderer.js`** — renders schema to Two.js. The main rendering engine for all future patterns. (~120 lines)
3. **Wire dynamic renderer** — change `loadPattern('default-loop', state)` in `main.js` to use the dynamic renderer with `TURNTABLE_SNAPSHOT` when no pattern schema is set.
4. **`api/patterns.php`** + `api/config.php` update — file CRUD, same pattern as `api/clips.php`. (~80 lines)
5. **`src/editor/editor-state.js`** — ephemeral editor state. (~40 lines)
6. **`src/editor/editor-panel.js`** — the floating UI panel. (~200 lines)
   - Toolbar (Select/Line/Circle/Rect)
   - Mini Two.js canvas (its own `Two` instance at ~320×320, type SVG)
   - Properties strip (stroke width, size, on-turntable toggle)
   - Save Pattern button (calls `api/patterns.php` POST)
7. **`src/editor/editor-tools.js`** — click/drag handlers for the mini canvas. (~100 lines)
8. **Navbar button** — "Edit Pattern" toggle in `layout.js`
9. **Pattern load UI** — dropdown/modal to load saved patterns (similar to clips Load dropdown)
10. **README + changelog**

---

## Key technical decisions

### Two.js group rotation for the turntable

Two.js groups support `.rotation` property. GSAP tweens it from 0 → Math.PI*2 over `duration` seconds (`repeat: -1, ease: 'none'`). All `onTurntable: true` shapes are added to the group as children — they rotate automatically without per-shape position updates.

```js
const group = two.makeGroup(...turntableShapes);
group.translation.set(cx, cy);
gsap.to(group, { rotation: Math.PI * 2, duration, repeat: -1, ease: 'none' });
```

This is cleaner than the current `default-loop.js` which manually updates each spoke's vertices each frame.

### Mini canvas sync

The editor mini canvas and the main canvas share the same schema object (from `app-state.patternSchema`). When you change a property in the editor:
1. Mutate `app-state.patternSchema` via `setPatternSchema(updatedSchema)`
2. `onStateChange` fires → main renderer receives the update
3. Main renderer calls its own `update()` to rebuild shapes from the new schema
4. Editor mini canvas also re-renders from the same schema

No need for two separate state systems — same schema drives both canvases.

### Shape selection in editor mini canvas

Use Two.js SVG renderer's native click events. Each shape gets a `.addEventListener('click', ...)` on its SVG `<path>` or `<circle>` element. On click, call `setSelected(shape.id)` and re-render the properties strip.

### Coordinate normalization

The mini canvas is always 320×320. Main canvas varies (3:2 aspect). Both use the same normalized coordinates (turntable radius = `0.35 × min(w,h)`). The dynamic renderer scales all coordinates by `Math.min(two.width, two.height) * turntable.radius` when building shapes.

---

## Controls to add (via control registry)

After the dynamic renderer is wired in, add these to `controls/`:

```js
// Stroke width for the whole turntable
registerControl({
  id: 'strokeWidth',
  label: 'Stroke Width',
  group: 'Animation',
  type: 'range',
  min: 0.5, max: 8, step: 0.25,
  default: 2,
  getValue: s => s.patternSchema?.turntable?.strokeWidth ?? 2,
  onChange(v, s) {
    const schema = { ...s.patternSchema };
    schema.turntable = { ...schema.turntable, strokeWidth: v };
    setPatternSchema(schema);
  }
});
```

Similarly for turntable radius (size of the whole thing), satellite count, satellite size.

---

## Files NOT to touch

- `src/sensors/` — sensor system is independent of pattern editor
- `src/audio/` — audio engine is independent
- `src/clips/` — clip save/load is for the full session, not patterns
- `api/clips.php` — separate from pattern API

---

## How to start the next session

Paste this into the new chat:

> **Context**: Piano Projector is a browser app at `/Users/gabemartin/Projects/piano-projector`. It runs with `npm run dev` (Vite :5173 + PHP :8080). The codebase uses Two.js + GSAP for animation, Web Audio API for sound, Tailwind/DaisyUI for UI, and PHP for file storage.
>
> **Task**: Implement the animation editor system as described in `HANDOFF-animation-editor.md`. Start with steps 1–3: `schema.js`, `dynamic-renderer.js`, and wiring the renderer into `main.js`. The dynamic renderer must produce the same visual result as the current `default-loop.js` (breathe ring, rotating spokes, orbiting satellites) before we move to the editor UI.
>
> Read these files first:
> - `HANDOFF-animation-editor.md` (the full plan)
> - `src/animation/patterns/default-loop.js` (what the renderer must replicate)
> - `src/animation/engine.js` (how patterns are loaded)
> - `src/state/app-state.js` (where `patternSchema` will live)
> - `src/main.js` (boot sequence)

---

## Appendix: Current file inventory

```
src/
  main.js                    Boot sequence
  state/
    app-state.js             All shared state (add patternSchema here)
    draft-store.js           localStorage persistence
  animation/
    engine.js                Two.js renderer, pattern hot-swap
    timeline.js              GSAP helpers
    patterns/
      default-loop.js        Current hardcoded turntable pattern
  sensors/
    overlay.js               12 draggable dots
    sampler.js               Luminance detection → audio gate
    dot-controls.js          Per-dot context menu (vol/decay/delay/octave)
  audio/
    engine.js                Web Audio synth, per-voice params
    scales.js                Scale/note math
  controls/
    registry.js              Extensible control registration
    render-panel.js          Sidebar renderer
    speed-duration.js        Speed + Duration sliders
    scale-controls.js        Base note + Scale selects
    randomizer.js            Randomize all controls button
    presets-panel.js         Preset save/load (localStorage)
  clips/
    manager.js               Full session save/load via PHP
  ui/
    layout.js                HTML shell, navbar, drawer
api/
  config.php                 DATA_DIR, validate_uuid(), CORS
  clips.php                  REST CRUD for clips
data/
  clips/                     Gitignored clip files
```
