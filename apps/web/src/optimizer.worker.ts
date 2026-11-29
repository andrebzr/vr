import { optimize } from '@lap/core/optimizer';
import type { Project } from '@lap/db';
self.onmessage = ({
  data,
}: {
  data: { project: Project; coherent: boolean; slope: number; optimizeTilt: boolean };
}) => {
  try {
    const { project: p, coherent, slope, optimizeTilt } = data;
    self.postMessage({
      result: optimize(p.model, p.array, p.venue, {
        coherent,
        slope,
        optimizeTilt,
        calc: p.calculation,
        progress: (progress: number) => self.postMessage({ progress }),
      }),
    });
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
