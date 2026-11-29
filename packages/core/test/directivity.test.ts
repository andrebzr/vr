import { describe, expect, test } from 'vitest';
import { directivitySampler, wrapDeg } from '../src/directivity';
import { predictFarField, predictTone } from '../src/acoustics';
import type { ArrayConfig, CalculationOptions, Directivity, SpeakerModel } from '../src/types';
import { generic } from './fixtures/generic';

const flat = [{ angleDeg: -180, levelDb: 0 }, { angleDeg: 180, levelDb: 0 }];
const base: SpeakerModel = {
  ...generic,
  acousticCenterOffsetM: 0,
  sourceType: 'measured-point',
  bands: [1000, 2000, 4000].map((freqHz) => ({ freqHz, responseDb: 0, verticalPolar: flat })) as SpeakerModel['bands'],
};
const withDirectivity = (d: Directivity): SpeakerModel => ({ ...base, directivity: d });
const phaseAt = (model: SpeakerModel, f: number, angle: number) =>
  directivitySampler(model, [angle])(f).phase![0];

describe('wrapDeg', () => {
  test('mantém (−180, 180]', () => {
    expect(wrapDeg(-180)).toBe(180);
    expect(wrapDeg(180)).toBe(180);
    expect(wrapDeg(540)).toBe(180);
    expect(wrapDeg(-540)).toBe(180);
    expect(wrapDeg(190)).toBe(-170);
    expect(wrapDeg(-190)).toBe(170);
  });
});

describe('interpolação complexa', () => {
  const seam = withDirectivity({
    plane: 'vertical',
    symmetric: true,
    freqHz: [1000, 4000],
    angleDeg: [0, 10, 90],
    levelDb: [
      [0, -6, -20],
      [0, -12, -30],
    ],
    phaseDeg: [
      [170, -170, 0],
      [-170, 170, 0],
    ],
  });
  test('cruza a costura de ±180° pelo caminho curto (ângulo e frequência)', () => {
    expect(Math.cos(phaseAt(seam, 1000, 5))).toBeCloseTo(-1, 9);
    expect(Math.cos(phaseAt(seam, 2000, 0))).toBeCloseTo(-1, 9);
  });
  test('simetria: −θ = +θ, clamp fora da grade e mix = 0 exato', () => {
    const s = directivitySampler(seam, [-5, 5, 120, 10]);
    const at1k = s(1000);
    expect(at1k.db[0]).toBe(at1k.db[1]);
    expect(at1k.db[0]).toBeCloseTo(-3, 12);
    expect(at1k.db[2]).toBe(-20);
    expect(at1k.db[3]).toBe(-6);
    expect(s(2000).db[3]).toBeCloseTo(-9, 12); // log-f mix 0.5 between −6 and −12
  });
  test('sem tabela de diretividade, usa as polares por banda (sem fase)', () => {
    expect(directivitySampler(base, [10])(1000).phase).toBeNull();
  });
});

describe('convenção de fase nos dois caminhos', () => {
  // A box whose directivity phase is −k·d·sin(θ) radiates like an omni source moved up by d
  // (perpendicular to its aim), with p ∝ H·e^{−jkr}. Splayed boxes make the shift visible in |p|.
  const d = 0.05,
    c = 331.3 + 0.606 * 20;
  const freqHz = [1000, 2000, 4000];
  const angleDeg = Array.from({ length: 721 }, (_, i) => -180 + i * 0.5);
  const phased = withDirectivity({
    plane: 'vertical',
    symmetric: false,
    freqHz,
    angleDeg,
    levelDb: freqHz.map(() => angleDeg.map(() => 0)),
    phaseDeg: freqHz.map((f) =>
      angleDeg.map((a) => wrapDeg((-(2 * Math.PI * f) / c) * d * Math.sin((a * Math.PI) / 180) * (180 / Math.PI))),
    ),
  });
  const moved: SpeakerModel = { ...base, acousticCenterDownM: base.heightM / 2 - d };
  const reference: SpeakerModel = { ...base, acousticCenterDownM: base.heightM / 2 };
  const phasedAtCenter: SpeakerModel = { ...phased, acousticCenterDownM: base.heightM / 2 };
  const config: ArrayConfig = { modelId: base.id, boxCount: 3, trimHeightM: 20, positionX: 0, bumperTiltDeg: 0, splayDeg: [8, 8] };
  const calc: CalculationOptions = { excitation: 'voltage', voltageV: 2.83, sourceMode: 'ease' };
  const directions = [-20, -8, 0, 5, 12, 20, 30];
  test('campo distante: fase da diretividade = deslocamento da fonte', () => {
    const a = predictFarField(phasedAtCenter, config, 2000, directions, calc);
    const b = predictFarField(moved, config, 2000, directions, calc);
    const plain = predictFarField(reference, config, 2000, directions, calc);
    directions.forEach((_, i) => expect(Math.abs(a[i] - b[i])).toBeLessThan(0.05));
    expect(Math.max(...directions.map((_, i) => Math.abs(plain[i] - b[i])))).toBeGreaterThan(0.5);
  });
  test('soma exata (predictTone) a 300 m concorda com o deslocamento', () => {
    const venue = { name: 'x', temperatureC: 20, humidityPct: 50, listenerHeightM: 1.2, stageFrontX: 0, audience: [{ startX: 1, startY: 0, endX: 2, endY: 0 }] } as const;
    const points = directions.map((a) => ({
      x: 300 * Math.cos((a * Math.PI) / 180),
      y: 19 - 300 * Math.sin((a * Math.PI) / 180),
    }));
    const a = predictTone(phasedAtCenter, config, { ...venue, audience: [...venue.audience] }, 2000, points, false, calc);
    const b = predictTone(moved, config, { ...venue, audience: [...venue.audience] }, 2000, points, false, calc);
    points.forEach((_, i) => expect(Math.abs(a[i] - b[i])).toBeLessThan(0.1));
  });
});

describe('fase com passo grande e atraso', () => {
  test('passo ≤ 90° desembrulha; passo maior interpola o fasor', async () => {
    const { interpolatePhase } = await import('../src/directivity');
    expect(interpolatePhase(0.1, 0.5, 0.5)).toBeCloseTo(0.3, 12);
    const p = interpolatePhase(0, (170 * Math.PI) / 180, 0.5);
    expect(p).toBeCloseTo((85 * Math.PI) / 180, 12); // symmetric phasors: bisector
    const q = interpolatePhase(0, (170 * Math.PI) / 180, 0.25);
    expect(Math.atan2(Math.sin(q), Math.cos(q))).toBeCloseTo(Math.atan2(0.25 * Math.sin((170 * Math.PI) / 180), 0.75 + 0.25 * Math.cos((170 * Math.PI) / 180)), 12);
  });
  test('o atraso por ângulo vira −2π·f·τ exatamente, fora da grade de frequências', () => {
    const tau = 100; // µs at 10°
    const model = withDirectivity({
      plane: 'vertical',
      symmetric: true,
      freqHz: [1000, 2000],
      angleDeg: [0, 10],
      levelDb: [
        [0, 0],
        [0, 0],
      ],
      phaseDeg: [
        [0, 0],
        [0, 0],
      ],
      delayUs: [0, tau],
    });
    const f = 1414.2;
    const phase = directivitySampler(model, [10, 5])(f).phase!;
    expect(phase[0]).toBeCloseTo(-2 * Math.PI * f * tau * 1e-6, 12);
    expect(phase[1]).toBeCloseTo(-2 * Math.PI * f * (tau / 2) * 1e-6, 12);
  });
});
