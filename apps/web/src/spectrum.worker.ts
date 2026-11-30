import type { Project } from '@lap/db';
import { listeners } from '@lap/core/geometry';
import { predict } from '@lap/core/acoustics';
self.onmessage = ({ data }: { data: { project: Project; index: number } }) => {
  const { project: p, index } = data,
    point = listeners(p.venue)[index];
  self.postMessage(
    p.model.bands.map(
      (b) =>
        predict(
          p.model,
          p.array,
          p.venue,
          b.freqHz,
          [point],
          undefined,
          p.calculation,
        )[0],
    ),
  );
};
