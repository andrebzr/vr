import { z } from 'zod';

const number = z.number().finite();
const positive = number.positive();
const count = number.int().min(1).max(24);
const modelId = z.union([z.string().uuid(), z.string().regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/)]);
const splay = z.union([z.literal(0), number.min(1).max(8)]);
const point = z.object({
  angleDeg: number.min(-180).max(180),
  levelDb: number,
});
export const polarPointSchema = point;
export const bandDataSchema = z.object({
  freqHz: positive,
  responseDb: number,
  verticalPolar: z.array(point).min(1),
  horizontalPolar: z.array(point).min(1).optional(),
  phaseDeg: number.optional(),
});
const increasing = (v: number[]) => v.every((x, i) => i === 0 || x > v[i - 1]);
/**
 * High-resolution complex directivity of one box in one plane, relative to the axis
 * (0 dB, 0°). levelDb[f][a] and phaseDeg[f][a] follow freqHz × angleDeg.
 * With `delayUs` (one delay per angle, as stored in a GLL), phaseDeg is the residual phase and
 * the total phase is phaseDeg − 360·f·delayUs·1e-6, evaluated exactly at each frequency.
 * `symmetric`: angleDeg spans 0..180 and the pattern is the same above and below the axis.
 * Phase follows the measurement convention H = |H|·e^{+jφ} with p ∝ H·e^{−jkr}.
 */
export const directivitySchema = z
  .object({
    plane: z.literal('vertical'),
    symmetric: z.boolean(),
    freqHz: z.array(positive).min(2).refine(increasing, 'Frequências fora de ordem.'),
    angleDeg: z.array(number.min(-180).max(180)).min(2).refine(increasing, 'Ângulos fora de ordem.'),
    levelDb: z.array(z.array(number)),
    phaseDeg: z.array(z.array(number)).optional(),
    delayUs: z.array(number).optional(),
    source: z.string().optional(),
  })
  .refine(
    (d) =>
      d.levelDb.length === d.freqHz.length &&
      d.levelDb.every((row) => row.length === d.angleDeg.length) &&
      (!d.phaseDeg ||
        (d.phaseDeg.length === d.freqHz.length &&
          d.phaseDeg.every((row) => row.length === d.angleDeg.length))) &&
      (!d.delayUs || (!!d.phaseDeg && d.delayUs.length === d.angleDeg.length)),
    'Dimensões da diretividade incompatíveis.',
  )
  .refine((d) => !d.symmetric || (d.angleDeg[0] === 0 && d.angleDeg.at(-1)! <= 180), 'Diretividade simétrica deve ir de 0° a 180°.');
export type Directivity = z.infer<typeof directivitySchema>;
export const speakerModelSchema = z.object({
  id: modelId,
  manufacturer: z.string().trim().min(1),
  model: z.string().trim().min(1),
  version: number.int().positive(),
  notes: z.string().optional(),
  heightM: positive,
  depthM: positive,
  widthM: positive,
  weightKg: positive,
  centerOfMassM: z.object({ depth: number, down: number }).optional(),
  pivotSpacingM: positive.optional(),
  allowedSplayDeg: z.array(splay).nonempty(),
  maxBoxesPerArray: count,
  hingeGapM: number.nonnegative(),
  bumper: z.object({
    name: z.string().optional(),
    dimensionsM: z.object({width: positive, height: positive, depth: positive}).optional(),
    firstBoxPivotDownM: number.nonnegative().optional(),
    centerOfMassDepthM: number.optional(),
    weightKg: number.nonnegative(),
    maxLoadKg: positive.nullable(),
    pickupOffsetsM: z.array(number).nonempty(),
    tiltRangeDeg: z.tuple([number, number]).refine(([lo, hi]) => lo <= hi).nullable(),
  }),
  acousticCenterOffsetM: number.nonnegative(),
  acousticCenterDownM: number.nonnegative().optional(),
  sourceType: z.literal('measured-point').optional(),
  sensitivityDb: number,
  sensitivityRef: z.string().optional(),
  maxSplDb: number.nullable(),
  nominalImpedanceOhm: positive.optional(),
  nominalCoverageDeg: z.object({vertical: positive, horizontal: positive}).optional(),
  bandwidthHz: z.tuple([positive, positive]).optional(),
  measurement: z.object({voltageV: positive, distanceM: positive, temperatureC: number,
    humidityPct: number.min(0).max(100), pressureKPa: positive, onAxisDelayS: number.nonnegative()}).optional(),
  onAxisResponseFile: z.string().optional(),
  onAxisResponse: z.array(z.object({freqHz: positive, levelDb: number, phaseRad: number})).nonempty()
    .refine(rows => rows.every((p,i) => i === 0 || p.freqHz > rows[i-1].freqHz), 'Frequências fora de ordem.').optional(),
  warnings: z.array(z.string()).optional(),
  /** Maximum input voltage per 1/24-octave band (dBV re 1 V), e.g. IEC 60268-1 program signal. */
  maxInputVoltageDbV: z.array(z.object({ freqHz: positive, dBV: number })).nonempty()
    .refine(rows => rows.every((p, i) => i === 0 || p.freqHz > rows[i - 1].freqHz), 'Frequências fora de ordem.').optional(),
  maxInputVoltageSumDbV: number.optional(),
  maxSplType: z.string().optional(),
  inputSignal: z.string().optional(),
  gllFile: z.string().optional(),
  sensitivityOffsetFromV1Db: number.optional(),
  /** When present, the engine uses it instead of the per-band vertical polars. */
  directivity: directivitySchema.optional(),
  bands: z.array(bandDataSchema).nonempty(),
});
export const audienceSegmentSchema = z
  .object({
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    label: z.string().optional(),
  })
  .refine((s) => s.endX > s.startX, 'O fim deve estar à frente do início.');
export const venueSchema = z.object({
  name: z.string().trim().min(1),
  temperatureC: number.gt(-273.15),
  humidityPct: number.min(0).max(100),
  audience: z.array(audienceSegmentSchema).nonempty(),
  listenerHeightM: positive,
  stageFrontX: number,
});
export const arrayConfigSchema = z
  .object({
    modelId,
    boxCount: count,
    trimHeightM: positive,
    positionX: number,
    bumperTiltDeg: number,
    splayDeg: z.array(splay),
    /** 'flown' (default): hung from the bumper. 'ground': first box on the floor, others stacked up. */
    mounting: z.enum(['flown', 'ground']).optional(),
  })
  .refine(
    (a) => a.splayDeg.length === a.boxCount - 1,
    'Informe um ângulo por junção.',
  );
export const layoutSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('single') }),
  z.object({ mode: z.literal('lr'), spacingM: positive }),
]);
export const calculationSchema = z.object({
  /** maxSpl: per-band max input voltage; voltage: fixed V on every band; relative: 0 dB = rated sensitivity. */
  excitation: z.enum(['maxSpl', 'voltage', 'relative']).default('voltage'),
  voltageV: positive.default(2.83),
  /** ease: one point source per box at the GLL acoustic position; realistic: sub-sources along the face. */
  sourceMode: z.enum(['ease', 'realistic']).default('realistic'),
});
export type CalculationOptions = z.infer<typeof calculationSchema>;
export type SpeakerModel = z.infer<typeof speakerModelSchema>;
export type BandData = z.infer<typeof bandDataSchema>;
export type PolarPoint = z.infer<typeof point>;
export type Venue = z.infer<typeof venueSchema>;
export type AudienceSegment = z.infer<typeof audienceSegmentSchema>;
export type ArrayConfig = z.infer<typeof arrayConfigSchema>;
export type Layout = z.infer<typeof layoutSchema>;
