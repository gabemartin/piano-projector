/**
 * Audio panel — piano keyboard + scale button strip.
 *
 * Renders as a standalone section ABOVE the registry control panel.
 * Does not go through the registry renderer; syncs directly with app-state.
 *
 * Piano layout:
 *   Octave [3][4][5]
 *   ┌─────────────── one octave ───────────────┐
 *   │  white keys (full height)                │
 *   │  black keys (shorter, absolute)          │
 *   └──────────────────────────────────────────┘
 *
 * Scale strip: one small button per scale, selected = accent outline.
 */

import { getState, setAudioParam } from '../state/app-state.js';
import { retune } from '../audio/engine.js';
import { NOTE_NAMES, SCALE_NAMES } from '../audio/scales.js';

const WHITE_NOTES  = ['C','D','E','F','G','A','B'];
const BLACK_NOTES  = ['C#','D#',null,'F#','G#','A#',null]; // null = no black key at that gap
const ALL_OCTAVES  = [3, 4, 5];

// Black key left positions as fraction of total white key width (×7 keys)
// Black key sits between two white keys; center is at n/7 of total width
const BLACK_POSITIONS = {
  'C#': 1/7, 'D#': 2/7, 'F#': 4/7, 'G#': 5/7, 'A#': 6/7,
};

const SCALE_ABBREV = {
  'major':            'Major',
  'natural-minor':    'Minor',
  'harmonic-minor':   'H. Minor',
  'pentatonic-major': 'Pent',
  'pentatonic-minor': 'Pent −',
  'whole-tone':       'Whole',
  'chromatic':        'Chrom',
};

let _el = null;

export function initAudioPanel(el) {
  _el = el;
  render();
}

/** Re-render (called after external state restore). */
export function syncAudioPanel() {
  if (_el) render();
}

// ── Render ────────────────────────────────────────────────────────────────────

function render() {
  if (!_el) return;
  const { baseNote, scale } = getState().audio;
  const { noteLetter, octave } = parseNote(baseNote);

  _el.innerHTML = '';

  const section = document.createElement('div');
  section.className = 'mb-4';

  section.appendChild(sectionHeading('Audio'));
  section.appendChild(buildOctaveRow(octave, noteLetter));
  section.appendChild(buildKeyboard(noteLetter, octave));
  section.appendChild(buildScaleStrip(scale));

  _el.appendChild(section);
}

// ── Octave selector ───────────────────────────────────────────────────────────

function buildOctaveRow(activeOct, noteLetter) {
  const row = document.createElement('div');
  row.className = 'flex items-center gap-1 mb-2';

  const lbl = document.createElement('span');
  lbl.className = 'text-xs text-base-content/50 mr-1';
  lbl.textContent = 'Oct';
  row.appendChild(lbl);

  for (const oct of ALL_OCTAVES) {
    const btn = document.createElement('button');
    btn.className = oct === activeOct
      ? 'btn btn-xs btn-accent'
      : 'btn btn-xs btn-ghost';
    btn.textContent = oct;
    btn.addEventListener('click', () => {
      applyNote(noteLetter, oct);
    });
    row.appendChild(btn);
  }

  return row;
}

// ── Piano keyboard ────────────────────────────────────────────────────────────

function buildKeyboard(selectedLetter, selectedOctave) {
  const wrap = document.createElement('div');
  wrap.className = 'relative mb-3 select-none';
  wrap.style.height = '52px';

  // White keys — flex row fills full width
  const whiteRow = document.createElement('div');
  whiteRow.className = 'absolute inset-0 flex gap-px';

  for (const letter of WHITE_NOTES) {
    const isSelected = letter === selectedLetter;
    const btn = document.createElement('button');
    btn.className = [
      'flex-1 rounded-b border text-[9px] font-bold flex items-end justify-center pb-1 transition-colors',
      isSelected
        ? 'bg-accent border-accent text-accent-content'
        : 'bg-white/90 border-white/30 text-black/60 hover:bg-white',
    ].join(' ');
    btn.textContent = letter;
    btn.addEventListener('click', () => applyNote(letter, selectedOctave));
    whiteRow.appendChild(btn);
  }

  wrap.appendChild(whiteRow);

  // Black keys — absolutely positioned on top
  for (const [letter, fraction] of Object.entries(BLACK_POSITIONS)) {
    const isSelected = letter === selectedLetter;
    const btn = document.createElement('button');
    btn.className = [
      'absolute top-0 z-10 rounded-b border text-[8px] font-bold flex items-end justify-center pb-0.5 transition-colors',
      isSelected
        ? 'bg-accent border-accent text-accent-content'
        : 'bg-neutral-900 border-neutral-700 text-white/50 hover:bg-neutral-700',
    ].join(' ');
    btn.style.width  = '20px';
    btn.style.height = '32px';
    // Center black key at the fraction position
    btn.style.left = `calc(${fraction * 100}% - 10px)`;
    btn.textContent = '';   // no text on black keys
    btn.title = letter;
    btn.addEventListener('click', () => applyNote(letter, selectedOctave));
    wrap.appendChild(btn);
  }

  return wrap;
}

// ── Scale button strip ────────────────────────────────────────────────────────

function buildScaleStrip(activeScale) {
  const wrap = document.createElement('div');
  wrap.className = 'mb-3';

  const lbl = document.createElement('p');
  lbl.className = 'text-xs text-base-content/50 mb-1.5';
  lbl.textContent = 'Scale';
  wrap.appendChild(lbl);

  const grid = document.createElement('div');
  grid.className = 'flex flex-wrap gap-1';

  for (const [key, abbrev] of Object.entries(SCALE_ABBREV)) {
    const btn = document.createElement('button');
    const isActive = key === activeScale;
    btn.className = isActive
      ? 'btn btn-xs btn-accent'
      : 'btn btn-xs btn-ghost border border-base-content/20';
    btn.textContent = abbrev;
    btn.title = SCALE_NAMES[key] ?? key;
    btn.addEventListener('click', () => {
      setAudioParam('scale', key);
      retune();
      render();   // re-render to update active style
    });
    grid.appendChild(btn);
  }

  wrap.appendChild(grid);
  return wrap;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function applyNote(letter, octave) {
  const note = `${letter}${octave}`;
  if (!NOTE_NAMES.includes(note)) return;
  setAudioParam('baseNote', note);
  retune();
  render();
}

function parseNote(noteName) {
  const m = (noteName ?? 'F#4').match(/^([A-G]#?)(\d)$/);
  return {
    noteLetter: m?.[1] ?? 'F#',
    octave:     m ? parseInt(m[2], 10) : 4,
  };
}

function sectionHeading(text) {
  const h = document.createElement('h3');
  h.className = 'text-xs font-semibold uppercase tracking-wider text-base-content/50 mb-2 px-1';
  h.textContent = text;
  return h;
}
