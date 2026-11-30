import type { ArrayConfig, CalculationOptions, SpeakerModel, Venue } from './types';
import { geometry, listeners, mountingError, type Point } from './geometry';
import { directivitySampler } from './directivity';

/** Bump when a change alters calculated levels; shown with validation results. */
export const ENGINE_VERSION = '0.5.0';
/** Default drive (EASE/GLL convention): 2.83 Vrms on every band, sub-sources along the face. */
export const defaultCalculation: CalculationOptions = {
  excitation: 'voltage',
  voltageV: 2.83,
  sourceMode: 'realistic',
};
const REFERENCE_VOLTAGE_V = 2.83;

/** Interpolates a level table linearly in dB over log-frequency, clamped at the ends. */
function logInterpolate<T>(rows: T[], f: number, freq: (r: T) => number, level: (r: T) => number) {
  if (f <= freq(rows[0])) return level(rows[0]);
  const last = rows[rows.length - 1];
  if (f >= freq(last)) return level(last);
  let lo = 0,
    hi = rows.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >>> 1;
    if (freq(rows[mid]) <= f) lo = mid;
    else hi = mid;
  }
  const a = rows[lo],
    b = rows[hi];
  return level(a) + ((level(b) - level(a)) * Math.log(f / freq(a))) / Math.log(freq(b) / freq(a));
}

/**
 * Exact base-2 1/24-octave frequency for a nominal label (IEC 61260 base-10 series),
 * e.g. 160 → 157.49 Hz, 12 500 → 12 699 Hz. Idempotent for exact frequencies in 20 Hz–20 kHz.
 */
export function exact24thOctave(nominalHz: number) {
  return 1000 * 2 ** (Math.round(80 * Math.log10(nominalHz / 1000)) / 24);
}

/** IEC 61672 A-weighting (dB), normalized to 0 dB at 1 kHz. */
export function aWeightingDb(f: number) {
  const f2 = f * f;
  return (
    2.0 +
    20 *
      Math.log10(
        (12194 ** 2 * f2 * f2) /
          ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2)),
      )
  );
}

/**
 * Gain (dB) added to the reference on-axis level for the selected excitation.
 * The reference level is the sensitivity/response measured at `measurement.voltageV`
 * (2.83 V when absent). Max SPL follows the GLL definition:
 * maxSPL(f) = sens(f) + Vmax(f)[dBV] − 20·log10(Vref).
 */
export function excitationGainDb(model: SpeakerModel, calc: CalculationOptions, f: number) {
  const reference = 20 * Math.log10(model.measurement?.voltageV ?? REFERENCE_VOLTAGE_V);
  if (calc.excitation === 'relative') return -model.sensitivityDb;
  if (calc.excitation === 'voltage') return 20 * Math.log10(calc.voltageV) - reference;
  const table = model.maxInputVoltageDbV;
  if (!table)
    throw new Error('O modelo não tem a tensão máxima de entrada por banda; use o modo Tensão.');
  // The table is labelled with nominal 1/24-octave frequencies; interpolate on the exact ones.
  return logInterpolate(table, f, (r) => exact24thOctave(r.freqHz), (r) => r.dBV) - reference;
}

/** Power sum of levels in dB (e.g. bands into a broadband level). */
export function powerSum(levels: ArrayLike<number>) {
  let sum = 0;
  for (let i = 0; i < levels.length; i++) sum += 10 ** (levels[i] / 10);
  return 10 * Math.log10(sum);
}

export function absorption(f: number, celsius: number, humidity: number) {
  const t = celsius + 273.15,
    ratio = t / 293.15;
  const h = humidity * 10 ** (-6.8346 * (273.16 / t) ** 1.261 + 4.6151);
  const oxygen = 24 + (4.04e4 * h * (0.02 + h)) / (0.391 + h);
  const nitrogen =
    ratio ** -0.5 * (9 + 280 * h * Math.exp(-4.17 * (ratio ** (-1 / 3) - 1)));
  return (
    8.686 *
    f *
    f *
    (1.84e-11 * Math.sqrt(ratio) +
      ratio ** -2.5 *
        ((0.01275 * Math.exp(-2239.1 / t)) / (oxygen + (f * f) / oxygen) +
          (0.1068 * Math.exp(-3352 / t)) / (nitrogen + (f * f) / nitrogen)))
  );
}
export { polarDb } from './polar';
const phaseSize = 65536;
const phaseMask = phaseSize - 1;
const sine = Float64Array.from({ length: phaseSize }, (_, i) =>
  Math.sin((2 * Math.PI * i) / phaseSize),
);
// Interpolate amplitude in 0.05 dB intervals across the normal operating range.
const amplitude = Float64Array.from(
  { length: 12001 },
  (_, i) => 10 ** ((i / 20 - 300) / 20),
);
function linearPressure(db: number) {
  const index = (db + 300) * 20;
  if (index < 0 || index >= amplitude.length - 1) return 10 ** (db / 20);
  const lo = index | 0;
  return amplitude[lo] + (index - lo) * (amplitude[lo + 1] - amplitude[lo]);
}
export function predictBands(
  model: SpeakerModel,
  config: ArrayConfig,
  venue: Venue,
  frequencies: number[],
  points: Point[] = listeners(venue),
  subCount = 8,
  calc: CalculationOptions = defaultCalculation,
) {
  return calculate(model, config, venue, frequencies, points, subCount, true, true, calc);
}

/** Monochromatic SPL, including the measured on-axis level at the reference drive. */
export function predictTone(
  model: SpeakerModel, config: ArrayConfig, venue: Venue, frequency: number,
  points: Point[], airAbsorptionEnabled = true, calc: CalculationOptions = defaultCalculation,
) {
  return calculate(model, config, venue, [frequency], points, 8, false, airAbsorptionEnabled, calc)[0];
}

function calculate(
  model: SpeakerModel, config: ArrayConfig, venue: Venue, frequencies: number[],
  points: Point[], subCount: number, averageBand: boolean, includeAir: boolean,
  calc: CalculationOptions,
) {
  const mounting = mountingError(model, config);
  if (mounting) throw new Error(mounting);
  // Vmax(f) is the program voltage of each 1/24-octave band: a 1/3-octave band holds eight
  // of them, so its max-SPL level is their power sum = mean band power + 10·log10(8).
  const bandGainDb = averageBand && calc.excitation === 'maxSpl' ? 10 * Math.log10(8) : 0;
  // EASE-compatible: one point source per box at the GLL acoustic position.
  // Realistic: sub-sources along the face, except for measured balloons, which already
  // include the radiation of the whole enclosure (sub-dividing them would count it twice).
  if (calc.sourceMode === 'ease' || model.sourceType === 'measured-point') subCount = 1;
  const sources = geometry(model, config).boxes.flatMap((box) =>
    Array.from({ length: subCount }, (_, i) => {
      const offset = ((i + 0.5) / subCount - 0.5) * model.heightM;
      return {
        x: box.center.x + offset * box.face.x,
        y: box.center.y + offset * box.face.y,
        angle: box.angle,
      };
    }),
  );
  const size = points.length * sources.length;
  const ranges = new Float64Array(size),
    invR = new Float64Array(size),
    angles = new Float64Array(size);
  let cursor = 0;
  for (const point of points)
    for (const source of sources) {
      const dx = point.x - source.x,
        dy = point.y - source.y;
      ranges[cursor] = Math.max(1e-6, Math.hypot(dx, dy));
      invR[cursor] = 1 / (subCount * ranges[cursor]);
      angles[cursor] =
        (((Math.atan2(-dy, dx) * 180) / Math.PI - source.angle + 540) % 360) -
        180;
      cursor++;
    }
  const bands = [...model.bands].sort((a, b) => a.freqHz - b.freqHz);
  // Complex directivity (level + phase when available), cached per frequency index.
  const directivity = directivitySampler(model, angles);
  const radToIndex = phaseSize / (2 * Math.PI);
  return frequencies.map((center) => {
    const powers = new Float64Array(points.length);
    const halfSamples = averageBand ? 2 : 0;
    for (let sample = -halfSamples; sample <= halfSamples; sample++) {
      const f = center * 2 ** (sample / 15),
        phaseStep = (f * phaseSize) / (331.3 + 0.606 * venue.temperatureC);
      const air = includeAir ? absorption(f, venue.temperatureC, venue.humidityPct) : 0;
      const next = bands.findIndex((b) => b.freqHz >= f);
      const upper = next < 0 ? bands.length - 1 : next,
        lower = next < 0 ? upper : Math.max(0, upper - 1);
      const a = bands[lower],
        b = bands[upper];
      const mix =
        a === b ? 0 : Math.log(f / a.freqHz) / Math.log(b.freqHz / a.freqHz);
      const curve = model.onAxisResponse;
      let base = model.sensitivityDb +
        a.responseDb +
        mix * (b.responseDb - a.responseDb);
      if (curve) {
        const nextPoint = curve.findIndex(point => point.freqHz >= f);
        const hi = nextPoint < 0 ? curve.length - 1 : nextPoint;
        const top = curve[hi], bottom = curve[nextPoint < 0 ? hi : Math.max(0, hi - 1)];
        base = top === bottom ? top.levelDb : bottom.levelDb + (top.levelDb - bottom.levelDb) *
          Math.log(f / bottom.freqHz) / Math.log(top.freqHz / bottom.freqHz);
      }
      base += excitationGainDb(model, calc, f) + bandGainDb;
      const dir = directivity(f),
        gainDb = dir.db,
        dirPhase = dir.phase;
      let idx = 0;
      for (let p = 0; p < points.length; p++) {
        let real = 0,
          imag = 0;
        const end = idx + sources.length;
        for (; idx < end; idx++) {
          const r = ranges[idx],
            db = base + gainDb[idx] - air * r;
          const amp = linearPressure(db) * invR[idx];
          // The sum uses e^{+jkr} (conjugate convention), so the directivity phase φ of
          // H·e^{−jkr} enters as −φ; φ may be large (delay term),
          // so it is reduced mod 2π first; +2·phaseSize then keeps the index positive.
          // ToInt32 wraps mod 2^32, so the low 16 bits stay exact while phaseStep·r < 2^53.
          const phase =
            (phaseStep * r - (dirPhase ? (dirPhase[idx] % (2 * Math.PI)) * radToIndex : 0) + 2 * phaseSize + 0.5) &
            phaseMask;
          real += amp * sine[(phase + phaseSize / 4) & phaseMask];
          imag += amp * sine[phase];
        }
        powers[p] += (real * real + imag * imag) / (2 * halfSamples + 1);
      }
    }
    return powers.map((v) => 10 * Math.log10(Math.max(1e-30, v)));
  });
}
/**
 * Far-field (Fraunhofer) level referred to 1 m, as in GLL/EASE balloons: coherent sum with
 * plane-wave phase k·(s·û) and no 1/r spreading between sources. Valid when the distance is
 * well beyond 2·L²/λ (L = array length), which 100 m does not reach above a few kHz for an
 * 8-box array. One point source per box (EASE/GLL model); `calc.sourceMode` is ignored.
 * Directions in degrees, positive = down. No air absorption; c fixed at 20 °C (only the
 * relative phase between boxes depends on it).
 */
export function predictFarField(
  model: SpeakerModel,
  config: ArrayConfig,
  frequency: number,
  directionsDeg: number[],
  calc: CalculationOptions = defaultCalculation,
) {
  const mounting = mountingError(model, config);
  if (mounting) throw new Error(mounting);
  const subCount = 1;
  const sources = geometry(model, config).boxes.map((box) => ({
    x: box.center.x,
    y: box.center.y,
    angle: box.angle,
  }));
  const bands = [...model.bands].sort((a, b) => a.freqHz - b.freqHz);
  const angles = new Float64Array(directionsDeg.length * sources.length);
  directionsDeg.forEach((direction, d) =>
    sources.forEach((s, i) => {
      angles[d * sources.length + i] = ((direction - s.angle + 540) % 360) - 180;
    }),
  );
  const dir = directivitySampler(model, angles)(frequency);
  const next = bands.findIndex((b) => b.freqHz >= frequency);
  const upper = next < 0 ? bands.length - 1 : next,
    lower = next < 0 ? upper : Math.max(0, upper - 1);
  const lo = bands[lower],
    hi = bands[upper];
  const mix = lo === hi ? 0 : Math.log(frequency / lo.freqHz) / Math.log(hi.freqHz / lo.freqHz);
  const curve = model.onAxisResponse;
  const base =
    (curve
      ? logInterpolate(curve, frequency, (r) => r.freqHz, (r) => r.levelDb)
      : model.sensitivityDb + lo.responseDb + mix * (hi.responseDb - lo.responseDb)) +
    excitationGainDb(model, calc, frequency);
  // k = 2πf/c, c = 331.3 + 0.606·T at 20 °C (only relative phase matters here).
  const k = (2 * Math.PI * frequency) / (331.3 + 0.606 * 20);
  return Float64Array.from(directionsDeg, (direction, d) => {
    const rad = (direction * Math.PI) / 180;
    const ux = Math.cos(rad),
      uy = -Math.sin(rad);
    let real = 0,
      imag = 0;
    for (let i = 0; i < sources.length; i++) {
      const s = sources[i],
        idx = d * sources.length + i;
      const db = base + dir.db[idx];
      // Standard convention here: e^{−jkR}·e^{+jk s·û}·H, so the directivity phase adds.
      const amp = 10 ** (db / 20) / subCount,
        phase = k * (s.x * ux + s.y * uy) + (dir.phase ? dir.phase[idx] : 0);
      real += amp * Math.cos(phase);
      imag += amp * Math.sin(phase);
    }
    return 10 * Math.log10(Math.max(1e-30, real * real + imag * imag));
  });
}
/** Broadband RMS at maximum drive on the frame axis, in the GLL far-field 1 m convention. */
export function arrayReferenceRmsDb(model: SpeakerModel, config: ArrayConfig): number | null {
  if (!model.maxInputVoltageDbV) return null;
  const drive: CalculationOptions = { ...defaultCalculation, excitation: 'maxSpl', sourceMode: 'ease' };
  const axis = [config.bumperTiltDeg];
  const levels = model.maxInputVoltageDbV.map(({ freqHz }) =>
    predictFarField(model, config, exact24thOctave(freqHz), axis, drive)[0],
  );
  return powerSum(levels);
}

/**
 * Broadband level: power sum of the model's 1/3-octave bands. In max-SPL mode the program
 * spectrum is already in Vmax(f), so no spectral tilt is added; only optional A-weighting.
 */
export function predictBroadband(
  model: SpeakerModel,
  config: ArrayConfig,
  venue: Venue,
  points: Point[] = listeners(venue),
  calc: CalculationOptions = defaultCalculation,
  aWeighted = false,
  subCount = 8,
) {
  const freqs = model.bands.map((b) => b.freqHz);
  const all = predictBands(model, config, venue, freqs, points, subCount, calc);
  const sums = new Float64Array(points.length);
  all.forEach((levels, k) => {
    const w = aWeighted ? aWeightingDb(freqs[k]) : 0;
    for (let i = 0; i < levels.length; i++) sums[i] += 10 ** ((levels[i] + w) / 10);
  });
  return sums.map((v) => 10 * Math.log10(Math.max(1e-30, v)));
}
export function predict(
  model: SpeakerModel,
  config: ArrayConfig,
  venue: Venue,
  frequency: number,
  points: Point[] = listeners(venue),
  subCount = 8,
  calc: CalculationOptions = defaultCalculation,
) {
  return predictBands(model, config, venue, [frequency], points, subCount, calc)[0];
}
