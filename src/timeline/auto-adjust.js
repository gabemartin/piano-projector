/**
 * Pure math for aligning timeline items to the metronome grid.
 * No side-effects — returns new objects; caller is responsible for state updates.
 */

/** Wall-clock duration of one loop cycle for a preset. */
export function clipLoopWallTime(preset) {
  return preset.animation.duration / preset.animation.speed;
}

/**
 * Compute the master grid from the current items + presets + metronome config.
 * Returns { bpm, barSec, Lmax }.
 *
 * derive=true  → Use a reasonable default BPM (120–300 range); clips span multiple bars.
 * derive=false → BPM is manual; barSec computed from it.
 */
export function computeGrid(items, presets, metronome) {
  const wallTimes = items
    .map(item => {
      const preset = presets.find(p => p.id === item.presetId);
      return preset ? clipLoopWallTime(preset) : null;
    })
    .filter(t => t != null && t > 0);

  if (wallTimes.length === 0) {
    const bpm    = metronome.bpm ?? 120;
    const barSec = (metronome.beatsPerBar ?? 4) * 60 / bpm;
    return { bpm, barSec, Lmax: barSec };
  }

  const Lmax = Math.max(...wallTimes);
  const bpb  = metronome.beatsPerBar ?? 4;

  if (metronome.derive) {
    // Use a sensible default BPM (e.g., 120) instead of deriving from clip length.
    // Clips will naturally span multiple bars.
    const bpm    = 120;
    const barSec = bpb * 60 / bpm;
    return { bpm, barSec, Lmax };
  }

  const bpm    = metronome.bpm ?? 120;
  const barSec = bpb * 60 / bpm;
  return { bpm, barSec, Lmax };
}

/**
 * Returns a new items array with updated `loops`, `animSpeed`, and/or `animDuration`
 * so each clip's loop wall-time equals ratio × Lmax and fills whole bars.
 *
 * matchBy='speed'    → only animSpeed changes; duration stays at preset's value.
 * matchBy='duration' → animDuration is set to Ltarget; animSpeed reset to 1.
 */
export function applyAutoAdjust(items, presets, metronomeState) {
  const { Lmax } = computeGrid(items, presets, metronomeState);
  const matchBy  = metronomeState.matchBy ?? 'speed';

  return items.map(item => {
    const preset = presets.find(p => p.id === item.presetId);
    if (!preset) return item;

    const ratio   = item.ratio ?? 1;
    const Ltarget = ratio * Lmax;
    const loops   = Math.max(1, Math.round(1 / ratio));

    const next = { ...item, loops };

    if (matchBy === 'duration') {
      next.animDuration = Ltarget;
      next.animSpeed    = 1;
    } else {
      // speed only: s = d / Ltarget
      const d = preset.animation.duration;
      next.animSpeed    = d / Ltarget;
      delete next.animDuration;
    }

    return next;
  });
}
