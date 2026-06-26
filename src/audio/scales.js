/**
 * Scale definitions and MIDI/frequency helpers.
 * All 12 sensors map to scale degrees, wrapping across octaves.
 */

export const NOTE_NAMES = [
  'C3','C#3','D3','D#3','E3','F3','F#3','G3','G#3','A3','A#3','B3',
  'C4','C#4','D4','D#4','E4','F4','F#4','G4','G#4','A4','A#4','B4',
  'C5','C#5','D5','D#5','E5',
];

export const SCALE_NAMES = {
  'major':              'Major',
  'natural-minor':      'Natural Minor',
  'harmonic-minor':     'Harmonic Minor',
  'pentatonic-major':   'Pentatonic Major',
  'pentatonic-minor':   'Pentatonic Minor',
  'whole-tone':         'Whole Tone',
  'chromatic':          'Chromatic',
};

/** Semitone intervals from root for each scale. */
const INTERVALS = {
  'major':            [0, 2, 4, 5, 7, 9, 11],
  'natural-minor':    [0, 2, 3, 5, 7, 8, 10],
  'harmonic-minor':   [0, 2, 3, 5, 7, 8, 11],
  'pentatonic-major': [0, 2, 4, 7, 9],
  'pentatonic-minor': [0, 3, 5, 7, 10],
  'whole-tone':       [0, 2, 4, 6, 8, 10],
  'chromatic':        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};

/**
 * Parse a note name like "F#4" → MIDI number.
 * MIDI 60 = C4.
 */
export function noteToMidi(name) {
  const m = name.match(/^([A-Ga-g])([#b]?)(\d+)$/);
  if (!m) return 66; // F#4 fallback
  const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1].toUpperCase()];
  const acc  = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  const oct  = parseInt(m[3], 10);
  return (oct + 1) * 12 + base + acc;
}

/** Convert MIDI number to frequency in Hz. A4 = 440 Hz = MIDI 69. */
export function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Build an array of 12 frequencies for the 12 sensors,
 * mapping them across scale degrees starting from baseNote.
 * @param {string} baseNote
 * @param {string} scaleName
 * @param {Array<{octave?: number}>} sensors  Optional per-sensor octave offsets.
 */
export function buildSensorFrequencies(baseNote, scaleName, sensors = []) {
  const intervals = INTERVALS[scaleName] ?? INTERVALS['major'];
  const rootMidi  = noteToMidi(baseNote);
  const freqs     = [];

  for (let i = 0; i < 12; i++) {
    const sensor       = sensors[i] ?? {};
    const degreeIndex  = sensor.fixedDegree === 'auto' || sensor.fixedDegree == null
      ? i
      : parseInt(sensor.fixedDegree, 10);
    const scaleOctave  = Math.floor(degreeIndex / intervals.length);
    const degree       = intervals[degreeIndex % intervals.length];
    const octaveOffset = sensor.octave ?? 0;
    const midi         = rootMidi + (scaleOctave + octaveOffset) * 12 + degree;
    freqs.push(midiToFreq(midi));
  }

  return freqs;
}
