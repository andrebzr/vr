import { z } from 'zod';
import { exact24thOctave, predictFarField, predictTone, powerSum, ENGINE_VERSION } from './acoustics';
import type { ArrayConfig, CalculationOptions, SpeakerModel, Venue } from './types';

/**
 * Reference cases read from the EASE GLL Viewer (balloon "at 100 m", no air absorption,
 * referred to 1 m). The case file says "compute at 100 m and add 40 dB", but the EASE values
 * behave as a far-field (Fraunhofer) balloon: taken on axis from the same 100 m balloon around
 * the frame origin, 8 straight boxes would be ~10 dB low at 8–16 kHz, which EASE is not.
 * So sensitivities use predictFarField.
 * The vertical polars come from the EASE balloon itself, calculated at 100 m (Calculation
 * Parameters → Distance 100 m, confirmed by the user in EASE) around the array origin (frame
 * reference point), so they are computed with the exact sum at 100 m and normalized.
 */
const levels = z.record(z.string(), z.number());
const tolerance = z
  .object({ '1k-8k': z.number(), other: z.number(), all: z.number() })
  .partial();
const polar = z.array(z.object({ angleDeg: z.number(), levelDb: z.number() })).min(3);
export const easeCaseFileSchema = z.object({
  source: z.string(),
  convention: z.string(),
  cases: z
    .array(
      z.object({
        id: z.string(),
        boxes: z.number().int().min(1),
        splayDeg: z.array(z.number()).optional(),
        sensitivityDb: levels.optional(),
        maxSplDb: levels.optional(),
        broadbandSumDb: z.number().optional(),
        ratedDb: z.number().optional(),
        tolerance,
        verticalPolarNormalized: z.record(z.string(), polar).optional(),
      }),
    )
    .nonempty(),
});
export type EaseCaseFile = z.infer<typeof easeCaseFileSchema>;
export type EaseCase = EaseCaseFile['cases'][number];

export interface ValidationCheck {
  label: string;
  ease: number;
  ours: number;
  diff: number;
  tolerance: number;
  unit: 'dB' | '°';
  pass: boolean;
  /** Reported but not counted in the case result (no tolerance for it in the case file). */
  informative?: boolean;
}
export interface ValidationCaseResult {
  id: string;
  title: string;
  /** Headline value shown in the summary table (1 kHz level or broadband sum). */
  headline: ValidationCheck;
  checks: ValidationCheck[];
  pass: boolean;
}
export interface ValidationReport {
  source: string;
  engineVersion: string;
  modelVersion: number;
  cases: ValidationCaseResult[];
  passed: number;
  total: number;
}

const POLAR_TOLERANCE_DEG = 2.5;

/** Exact 1/24-octave frequency of a nominal EASE label (IEC 61260 base-10 series). */
export const grid24 = exact24thOctave;

function caseConfig(model: SpeakerModel, c: EaseCase): ArrayConfig {
  const splayDeg = c.splayDeg ?? [];
  if (splayDeg.length !== c.boxes - 1) throw new Error(`Caso ${c.id}: splays incompatíveis.`);
  // Free field: the array is hung high enough that the floor never matters.
  return {
    modelId: model.id,
    boxCount: c.boxes,
    trimHeightM: 50,
    positionX: 0,
    bumperTiltDeg: 0,
    splayDeg,
    mounting: 'flown',
  };
}

const POLAR_DISTANCE_M = 100;
const freeField: Venue = {
  name: 'Campo livre',
  temperatureC: 20,
  humidityPct: 50,
  listenerHeightM: 1.2,
  stageFrontX: 0,
  audience: [{ startX: 1, startY: 0, endX: 2, endY: 0 }],
};
/** Exact coherent levels at 100 m from the array origin for EASE angles (negative = down). */
function polarAt100m(
  model: SpeakerModel,
  config: ArrayConfig,
  frequencyHz: number,
  easeAnglesDeg: number[],
  calc: CalculationOptions,
) {
  const points = easeAnglesDeg.map((a) => {
    const rad = (-a * Math.PI) / 180;
    return {
      x: config.positionX + POLAR_DISTANCE_M * Math.cos(rad),
      y: config.trimHeightM - POLAR_DISTANCE_M * Math.sin(rad),
    };
  });
  return Array.from(predictTone(model, config, freeField, frequencyHz, points, false, calc));
}

/**
 * Level referred to 1 m in the far field (EASE balloon definition). The magnitude does not
 * depend on the balloon origin, so no reference point is needed.
 */
function referredTo1m(
  model: SpeakerModel,
  config: ArrayConfig,
  frequencyHz: number,
  directionsDeg: number[],
  calc: CalculationOptions,
) {
  return Array.from(predictFarField(model, config, frequencyHz, directionsDeg, calc));
}

function toleranceFor(c: EaseCase, freqHz: number) {
  const t = c.tolerance;
  const value =
    t.all ?? (freqHz >= 1000 && freqHz <= 8000 ? t['1k-8k'] : t.other) ?? t['1k-8k'];
  if (value === undefined) throw new Error(`Caso ${c.id}: tolerância ausente.`);
  return value;
}

function check(label: string, ease: number, ours: number, tol: number, unit: 'dB' | '°'): ValidationCheck {
  const diff = ours - ease;
  return { label, ease, ours, diff, tolerance: tol, unit, pass: Math.abs(diff) <= tol + 1e-9 };
}

/** Peak angle and −6 dB width of the main lobe of a normalized polar (angles ascending). */
export function lobeShape(polarDb: { angleDeg: number; levelDb: number }[]) {
  let peak = 0;
  for (let i = 1; i < polarDb.length; i++)
    if (polarDb[i].levelDb > polarDb[peak].levelDb) peak = i;
  const ref = polarDb[peak].levelDb - 6;
  const crossing = (step: 1 | -1) => {
    let i = peak;
    while (i + step >= 0 && i + step < polarDb.length && polarDb[i + step].levelDb >= ref) i += step;
    const j = i + step;
    if (j < 0 || j >= polarDb.length) return polarDb[i].angleDeg;
    const a = polarDb[i],
      b = polarDb[j];
    return a.angleDeg + ((b.angleDeg - a.angleDeg) * (a.levelDb - ref)) / (a.levelDb - b.levelDb);
  };
  return { peakDeg: polarDb[peak].angleDeg, widthDeg: crossing(1) - crossing(-1) };
}

const titles: Record<string, string> = {
  'ease-1cx-0deg': '1 caixa — sensibilidade',
  'ease-2cx-0deg': '2 caixas a 0°',
  'ease-8cx-0deg': '8 caixas a 0°',
  'ease-8cx-J': '8 caixas em J',
  'ease-1cx-maxspl': '1 caixa — SPL máximo',
};

export function runEaseCase(model: SpeakerModel, c: EaseCase): ValidationCaseResult {
  const config = caseConfig(model, c);
  const checks: ValidationCheck[] = [];
  const sens: CalculationOptions = { excitation: 'voltage', voltageV: 2.83, sourceMode: 'ease' };
  const max: CalculationOptions = { ...sens, excitation: 'maxSpl' };
  const perBand = (table: Record<string, number>, calc: CalculationOptions, kind: string) => {
    for (const [nominal, ease] of Object.entries(table)) {
      const f = Number(nominal);
      const [ours] = referredTo1m(model, config, grid24(f), [0], calc);
      checks.push(check(`${kind} ${f} Hz`, ease, ours, toleranceFor(c, f), 'dB'));
    }
  };
  if (c.sensitivityDb) perBand(c.sensitivityDb, sens, 'Sensibilidade');
  if (c.maxSplDb) perBand(c.maxSplDb, max, 'SPL máximo');
  let headline = checks.find((k) => k.label.endsWith(' 1000 Hz'));
  if (c.broadbandSumDb !== undefined) {
    const freqs = (model.onAxisResponse ?? model.maxInputVoltageDbV ?? []).map((r) => r.freqHz);
    if (!freqs.length) throw new Error('O modelo não tem bandas de 1/24 de oitava.');
    const bands = freqs.map((f) => referredTo1m(model, config, f, [0], max)[0]);
    headline = check('SPL máximo banda larga', c.broadbandSumDb, powerSum(bands), toleranceFor(c, 0), 'dB');
    checks.push(headline);
  }
  for (const [nominal, reference] of Object.entries(c.verticalPolarNormalized ?? {})) {
    const f = Number(nominal);
    const angles = reference.map((p) => p.angleDeg);
    const raw = polarAt100m(model, config, grid24(f), angles, sens);
    const top = Math.max(...raw);
    const ours = lobeShape(angles.map((angleDeg, i) => ({ angleDeg, levelDb: raw[i] - top })));
    const ease = lobeShape(reference);
    checks.push(check(`Polar ${f} Hz — pico`, ease.peakDeg, ours.peakDeg, POLAR_TOLERANCE_DEG, '°'));
    checks.push(check(`Polar ${f} Hz — largura −6 dB`, ease.widthDeg, ours.widthDeg, POLAR_TOLERANCE_DEG, '°'));
    // Point-by-point shape within 10 dB of the peak: informative only (cases.json defines
    // tolerances for the peak and the −6 dB width).
    let sum = 0,
      n = 0;
    reference.forEach((p, i) => {
      if (p.levelDb < -10) return;
      sum += (raw[i] - top - p.levelDb) ** 2;
      n++;
    });
    const rms = Math.sqrt(sum / Math.max(1, n));
    checks.push({ ...check(`Polar ${f} Hz — RMS até −10 dB (informativo)`, 0, rms, 1, 'dB'), informative: true });
  }
  if (!headline) headline = checks[0];
  if (!headline) throw new Error(`Caso ${c.id}: sem valores de referência.`);
  return { id: c.id, title: titles[c.id] ?? c.id, headline, checks, pass: checks.every((k) => k.informative || k.pass) };
}

export function runEaseValidation(model: SpeakerModel, input: unknown): ValidationReport {
  const file = easeCaseFileSchema.parse(input);
  const cases = file.cases.map((c) => runEaseCase(model, c));
  return {
    source: file.source,
    engineVersion: ENGINE_VERSION,
    modelVersion: model.version,
    cases,
    passed: cases.filter((c) => c.pass).length,
    total: cases.length,
  };
}
