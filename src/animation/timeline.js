/**
 * GSAP timeline factory helpers.
 * All loops are `repeat: -1` so they never stop.
 * Speed is controlled via `tl.timeScale()` — never rebuild the timeline just to change tempo.
 */

import { gsap } from 'gsap';

/**
 * Create a seamless infinite loop timeline.
 * @param {number} duration  Seconds for one full cycle (before timeScale).
 * @returns {gsap.core.Timeline}
 */
export function createLoop(duration = 4) {
  return gsap.timeline({ repeat: -1, ease: 'none', duration });
}

/**
 * Apply speed multiplier to a timeline without disrupting its progress.
 */
export function applySpeed(tl, speed) {
  if (tl) tl.timeScale(speed);
}

/**
 * Rebuild a loop with a new base duration, preserving the current speed.
 * Returns the new timeline; caller must kill the old one.
 */
export function rescaleDuration(tl, newDuration, speed = 1) {
  const progress = tl ? tl.progress() : 0;
  tl?.kill();
  const next = createLoop(newDuration);
  next.timeScale(speed);
  next.progress(progress);
  return next;
}
