import { z } from 'zod';

const number = z.number().finite();
const positive = number.positive();
const count = number.int().min(1).max(24);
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
export const speakerModelSchema = z.object({
  id: z.string().uuid(),
  manufacturer: z.string().trim().min(1),
  model: z.string().trim().min(1),
  version: number.int().positive(),
  notes: z.string().optional(),
  heightM: positive,
  depthM: positive,
  widthM: positive,
  weightKg: positive,
  allowedSplayDeg: z.array(splay).nonempty(),
  maxBoxesPerArray: count,
  hingeGapM: number.nonnegative(),
  bumper: z.object({
    weightKg: number.nonnegative(),
    maxLoadKg: positive,
    pickupOffsetsM: z.array(number).nonempty(),
    tiltRangeDeg: z.tuple([number, number]).refine(([lo, hi]) => lo <= hi),
  }),
  acousticCenterOffsetM: number.nonnegative(),
  sensitivityDb: number,
  maxSplDb: number,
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
    modelId: z.string().uuid(),
    boxCount: count,
    trimHeightM: positive,
    positionX: number,
    bumperTiltDeg: number,
    splayDeg: z.array(splay),
  })
  .refine(
    (a) => a.splayDeg.length === a.boxCount - 1,
    'Informe um ângulo por junção.',
  );
export const layoutSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('single') }),
  z.object({ mode: z.literal('lr'), spacingM: positive }),
]);
export type SpeakerModel = z.infer<typeof speakerModelSchema>;
export type BandData = z.infer<typeof bandDataSchema>;
export type PolarPoint = z.infer<typeof point>;
export type Venue = z.infer<typeof venueSchema>;
export type AudienceSegment = z.infer<typeof audienceSegmentSchema>;
export type ArrayConfig = z.infer<typeof arrayConfigSchema>;
export type Layout = z.infer<typeof layoutSchema>;
