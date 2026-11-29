import { readFileSync, readdirSync } from 'node:fs';
import { test, expect } from 'vitest';
import { z } from 'zod';
import {
  arrayConfigSchema,
  speakerModelSchema,
  venueSchema,
} from '../src/types';
import { predict } from '../src/acoustics';
const folder = new URL('./fixtures/reference/', import.meta.url);
const files = readdirSync(folder).filter((f) => f.endsWith('.json'));
const schema = z.object({
  source: z.string().min(1),
  model: speakerModelSchema,
  array: arrayConfigSchema,
  venue: venueSchema,
  measurements: z
    .array(
      z.object({
        x: z.number(),
        y: z.number(),
        frequencyHz: z.number().positive(),
        splDb: z.number(),
      }),
    )
    .nonempty(),
});
if (!files.length)
  test.skip('aguardando caso medido ou exportado de fabricante', () => {});
for (const file of files)
  test(file, () => {
    const sample = schema.parse(
      JSON.parse(readFileSync(new URL(file, folder), 'utf8')),
    );
    const points = sample.measurements.filter(
      (m) => m.frequencyHz >= 1000 && m.frequencyHz <= 8000,
    );
    expect(points.length).toBeGreaterThan(0);
    for (const m of points) {
      const [spl] = predict(
        sample.model,
        sample.array,
        sample.venue,
        m.frequencyHz,
        [m],
      );
      expect
        .soft(
          Math.abs(spl - m.splDb),
          `${sample.source}, (${m.x}, ${m.y}), ${m.frequencyHz} Hz, previsto ${spl.toFixed(2)} dB, referência ${m.splDb} dB`,
        )
        .toBeLessThanOrEqual(2);
    }
  });
