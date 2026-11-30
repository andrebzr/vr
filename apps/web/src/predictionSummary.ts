import type { listeners } from '@lap/core/geometry';
export function summarizeAudience(
  levels: Float64Array,
  points: ReturnType<typeof listeners>,
) {
  const max = levels.reduce((a, b) => Math.max(a, b), -Infinity);
  const min = levels.reduce((a, b) => Math.min(a, b), Infinity);
  const mean = levels.reduce((a, b) => a + b, 0) / levels.length;
  const threshold = max - 6;
  let depth = 0;
  for (let i = 1; i < points.length; i++) {
    // Adjacent endpoints of disjoint segments share cumulative distance.
    if (points[i].distance <= points[i - 1].distance) continue;
    const a = levels[i - 1],
      b = levels[i];
    const high = Math.max(a, b),
      low = Math.min(a, b);
    if (high < threshold) continue;
    const fraction = low >= threshold ? 1 : (high - threshold) / (high - low);
    depth += Math.abs(points[i].x - points[i - 1].x) * fraction;
  }
  return { min, max, mean, uniformity: (max - min) / 2, depth };
}
