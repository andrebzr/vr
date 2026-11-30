import { create } from 'zustand';
import { defaultCrestFactorDb } from './splMetric';
import type { Project } from '@lap/db';
import { defaultCalculation } from '@lap/core/acoustics';
import { generic } from '../../../packages/core/test/fixtures/generic';

const demo = (): Project => ({
  id: crypto.randomUUID(),
  name: 'Projeto de demonstração',
  model: generic,
  layout: { mode: 'lr', spacingM: 12 },
  array: {
    modelId: generic.id,
    boxCount: 12,
    trimHeightM: 9,
    positionX: 0,
    bumperTiltDeg: 4,
    splayDeg: Array(11).fill(2),
    mounting: 'flown',
  },
  calculation: { ...defaultCalculation },
  venue: {
    name: 'Plateia',
    temperatureC: 20,
    humidityPct: 50,
    listenerHeightM: 1.2,
    stageFrontX: 0,
    audience: [{ startX: 10, endX: 60, startY: 0, endY: 0 }],
  },
});
type PredictionState = {
  project: Project;
  frequency: number;
  metric: 'rms' | 'peak';
  setMetric: (metric: 'rms' | 'peak') => void;
  crestFactorDb: number;
  setCrestFactorDb: (crestFactorDb: number) => void;
  setProject: (project: Project) => void;
  setFrequency: (frequency: number) => void;
};

export const useProject = create<PredictionState>((set) => ({
  project: demo(),
  frequency: 1000,
  metric: 'rms',
  setMetric: (metric) => set({ metric }),
  crestFactorDb: defaultCrestFactorDb,
  setCrestFactorDb: (crestFactorDb) => set({ crestFactorDb }),
  setProject: (project) => set({ project }),
  setFrequency: (frequency) => set({ frequency }),
}));
