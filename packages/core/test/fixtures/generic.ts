import { speakerModelSchema } from '../../src/types';

const centers = [
  100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000,
  2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000,
];
export const generic = speakerModelSchema.parse({
  id: '89d10c8f-9c50-4845-8d45-008a22c23712',
  manufacturer: 'Sintético',
  model: 'GENERIC-LA12',
  version: 1,
  heightM: 0.35,
  widthM: 0.7,
  depthM: 0.5,
  weightKg: 30,
  maxBoxesPerArray: 24,
  allowedSplayDeg: [1, 2, 3, 4, 5, 6, 7, 8],
  hingeGapM: 0,
  acousticCenterOffsetM: 0.1,
  sensitivityDb: 95,
  maxSplDb: 125,
  bumper: {
    weightKg: 25,
    maxLoadKg: 800,
    pickupOffsetsM: [-0.3, 0],
    tiltRangeDeg: [-10, 20],
  },
  bands: centers.map((freqHz) => ({
    freqHz,
    responseDb: 0,
    verticalPolar: Array.from({ length: 73 }, (_, i) => {
      const angleDeg = i * 5 - 180;
      return {
        angleDeg,
        levelDb: -Math.min(45, (angleDeg / 30) ** 2 * (freqHz / 1000) ** 0.5),
      };
    }),
  })),
});
