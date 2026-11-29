import { optimize, type AimAllowance } from '@lap/core/optimizer';
import type { Project } from '@lap/db';
self.onmessage = ({
  data,
}: {
  data: {
    project: Project;
    coherent: boolean;
    slope: number;
    optimizeTilt: boolean;
    allowance: AimAllowance;
  };
}) => {
  try {
    const { project: p, coherent, slope, optimizeTilt, allowance } = data;
    self.postMessage({
      result: optimize(p.model, p.array, p.venue, {
        coherent,
        slope,
        optimizeTilt,
        allowance,
        calc: p.calculation,
        progress: (progress: number) => self.postMessage({ progress }),
      }),
    });
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
