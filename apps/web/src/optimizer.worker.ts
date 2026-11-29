import { optimize } from '@lap/core/optimizer';
import type { Project } from '@lap/db';
self.onmessage = ({
  data,
}: {
  data: {
    project: Project;
    low: number;
    high: number;
    slope: number;
    jShape: boolean;
  };
}) => {
  try {
    const { project: p, low, high, slope, jShape } = data;
    self.postMessage({
      result: optimize(
        p.model,
        p.array,
        p.venue,
        low,
        high,
        slope,
        jShape,
        (progress) => self.postMessage({ progress }),
        p.calculation,
      ),
    });
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
