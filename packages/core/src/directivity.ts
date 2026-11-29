import type { SpeakerModel } from './types';
import { polarDb } from './polar';

/** Wraps an angle difference in degrees to (−180, 180]. */
export function wrapDeg(d: number) {
  const w = ((((d + 180) % 360) + 360) % 360) - 180;
  return w === -180 ? 180 : w;
}

export interface DirectivitySample {
  /** Level relative to the axis (dB) at each requested off-axis angle. */
  db: Float64Array;
  /** Phase relative to the axis (rad, measurement convention p ∝ H·e^{−jkr}), or null without phase data. */
  phase: Float64Array | null;
}

/**
 * Samples the directivity of one box at frequency f for a fixed set of off-axis angles
 * (degrees, positive = down). With `model.directivity`, level is linear in dB and phase is
 * linear after local unwrapping (difference wrapped to ±180°), both in angle and in log-frequency.
 * Without it, the per-band vertical polars (magnitude only) are used as before.
 * Tables per frequency index are cached, so a sweep over neighbouring frequencies is cheap.
 */
export function directivitySampler(model: SpeakerModel, angles: ArrayLike<number>) {
  const d = model.directivity;
  const bands = [...model.bands].sort((a, b) => a.freqHz - b.freqHz);
  const freqs = d ? d.freqHz : bands.map((b) => b.freqHz);
  const cache = new Map<number, DirectivitySample>();

  // Angle bracket (index + fraction) for every requested angle, computed once.
  const lo = new Int32Array(angles.length),
    frac = new Float64Array(angles.length);
  if (d) {
    const grid = d.angleDeg;
    for (let i = 0; i < angles.length; i++) {
      const a = d.symmetric ? Math.abs(angles[i]) : angles[i];
      let l = 0,
        h = grid.length - 1;
      if (a <= grid[0]) h = 0;
      else if (a >= grid[h]) l = h;
      else
        while (h - l > 1) {
          const m = (l + h) >>> 1;
          if (grid[m] <= a) l = m;
          else h = m;
        }
      lo[i] = l;
      frac[i] = h === l ? 0 : (a - grid[l]) / (grid[h] - grid[l]);
    }
  }

  function table(index: number): DirectivitySample {
    let t = cache.get(index);
    if (t) return t;
    const db = new Float64Array(angles.length);
    let phase: Float64Array | null = null;
    if (d) {
      const level = d.levelDb[index],
        ph = d.phaseDeg?.[index];
      if (ph) phase = new Float64Array(angles.length);
      for (let i = 0; i < angles.length; i++) {
        const l = lo[i],
          h = Math.min(l + 1, level.length - 1),
          f = frac[i];
        db[i] = level[l] + f * (level[h] - level[l]);
        if (phase && ph) phase[i] = ((ph[l] + f * wrapDeg(ph[h] - ph[l])) * Math.PI) / 180;
      }
    } else {
      const polar = bands[index].verticalPolar;
      for (let i = 0; i < angles.length; i++) db[i] = polarDb(polar, angles[i]);
    }
    t = { db, phase };
    cache.set(index, t);
    if (cache.size > 4) cache.delete(cache.keys().next().value!);
    return t;
  }

  return (f: number): DirectivitySample => {
    const next = freqs.findIndex((x) => x >= f);
    const upper = next < 0 ? freqs.length - 1 : next,
      lower = next < 0 ? upper : Math.max(0, upper - 1);
    const mix = lower === upper ? 0 : Math.log(f / freqs[lower]) / Math.log(freqs[upper] / freqs[lower]);
    const a = table(lower),
      b = table(upper);
    if (mix === 0) return a;
    const db = new Float64Array(angles.length);
    for (let i = 0; i < db.length; i++) db[i] = a.db[i] + mix * (b.db[i] - a.db[i]);
    let phase: Float64Array | null = null;
    if (a.phase && b.phase) {
      phase = new Float64Array(angles.length);
      for (let i = 0; i < phase.length; i++) {
        const diff = b.phase[i] - a.phase[i];
        const wrapped = diff - 2 * Math.PI * Math.round(diff / (2 * Math.PI));
        phase[i] = a.phase[i] + mix * wrapped;
      }
    }
    return { db, phase };
  };
}
