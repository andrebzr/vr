import { describe, expect, test } from 'vitest';
import {
  absorption,
  excitationGainDb,
  powerSum,
  predictBands,
  predictBroadband,
  predictFarField,
  predictTone,
} from '../src/acoustics';
import {
  FLOOR_CLEARANCE_M,
  geometry,
  minimumTrimHeight,
  mountingError,
  withMinimumTrim,
} from '../src/geometry';
import { optimize } from '../src/optimizer';
import type { ArrayConfig, CalculationOptions, SpeakerModel, Venue } from '../src/types';
import { vr210Full } from '../../db/src/vr210full';
import { generic } from './fixtures/generic';

const model = vr210Full();
const ease: CalculationOptions = { excitation: 'voltage', voltageV: 2.83, sourceMode: 'ease' };
const venue: Venue = {
  name: 'Plateia',
  temperatureC: 20,
  humidityPct: 50,
  listenerHeightM: 1.2,
  stageFrontX: 0,
  audience: [{ startX: 5, startY: 0, endX: 40, endY: 0 }],
};
const array = (boxCount: number, extra: Partial<ArrayConfig> = {}): ArrayConfig => ({
  modelId: model.id,
  boxCount,
  trimHeightM: 12,
  positionX: 0,
  bumperTiltDeg: 0,
  splayDeg: Array(boxCount - 1).fill(0),
  ...extra,
});

describe('soma coerente no eixo (campo distante)', () => {
  const level = (n: number) => predictFarField(model, array(n), 1000, [0], ease)[0];
  test('2 caixas = +6,0 dB e 8 caixas = +18,0 dB sobre 1 caixa', () => {
    expect(Math.abs(level(2) - level(1) - 6.02)).toBeLessThanOrEqual(0.2);
    expect(Math.abs(level(8) - level(1) - 18.06)).toBeLessThanOrEqual(0.2);
  });
});

describe('montagem suspensa', () => {
  test('caixa abaixo do piso gera erro', () => {
    const low = array(8, { trimHeightM: 1 });
    expect(mountingError(model, low)).toMatch(/abaixo do piso/);
    expect(() => predictTone(model, low, venue, 1000, [{ x: 10, y: 1.2 }])).toThrow(
      /Altura mínima para 8 caixas/,
    );
  });
  test('bumper a 0 m com 8 caixas sobe até a altura mínima', () => {
    const { config, adjusted, minimumM } = withMinimumTrim(model, array(8, { trimHeightM: 0 }));
    expect(adjusted).toBe(true);
    expect(config.trimHeightM).toBe(minimumM);
    expect(minimumM).toBe(minimumTrimHeight(model, config));
    const lowest = geometry(model, config).lowestY;
    expect(lowest).toBeGreaterThanOrEqual(FLOOR_CLEARANCE_M - 1e-9);
    expect(lowest).toBeLessThan(FLOOR_CLEARANCE_M + 0.011);
    expect(mountingError(model, config)).toBeNull();
  });
  test('a altura mínima acompanha caixas e ângulos', () => {
    const straight = minimumTrimHeight(model, array(8));
    const curved = minimumTrimHeight(model, array(8, { splayDeg: [0, 0, 0, 2, 4, 6, 8] }));
    expect(minimumTrimHeight(model, array(12))).toBeGreaterThan(straight);
    expect(curved).toBeLessThan(straight);
  });
  test('o otimizador respeita a altura mínima', () => {
    const initial: ArrayConfig = {
      modelId: generic.id,
      boxCount: 8,
      trimHeightM: 0.5,
      positionX: 0,
      bumperTiltDeg: 0,
      splayDeg: Array(7).fill(1),
    };
    const { config } = optimize(generic, initial, venue, 1000, 4000, 0, false, () => {});
    expect(config.trimHeightM).toBeGreaterThanOrEqual(minimumTrimHeight(generic, config));
    expect(mountingError(generic, config)).toBeNull();
  });
});

describe('empilhado no chão', () => {
  test('primeira caixa no piso e as demais para cima, abrindo para cima', () => {
    const config = array(4, { mounting: 'ground', bumperTiltDeg: 0, splayDeg: [2, 2, 2] });
    const { boxes } = geometry(model, config);
    expect(boxes[0].bottom.y).toBeCloseTo(0, 12);
    for (let i = 1; i < boxes.length; i++) expect(boxes[i].center.y).toBeGreaterThan(boxes[i - 1].center.y);
    expect(boxes[3].angle).toBe(-6);
    expect(minimumTrimHeight(model, config)).toBe(0);
  });
  test('8 caixas a 10 m e 1,2 m somam mais que 1 caixa', () => {
    const point = [{ x: 10, y: 1.2 }];
    const one = predictTone(model, array(1, { mounting: 'ground' }), venue, 1000, point, false, ease)[0];
    const eight = predictTone(model, array(8, { mounting: 'ground' }), venue, 1000, point, false, ease)[0];
    expect(eight).toBeGreaterThan(one + 6);
  });
});

describe('excitação', () => {
  const ref = 20 * Math.log10(model.measurement!.voltageV);
  test('SPL máximo usa a tensão máxima por banda', () => {
    const v1k = model.maxInputVoltageDbV!.find((r) => r.freqHz === 1000)!.dBV;
    expect(excitationGainDb(model, { ...ease, excitation: 'maxSpl' }, 1000)).toBeCloseTo(v1k - ref, 9);
  });
  test('tensão e relativo', () => {
    expect(excitationGainDb(model, { ...ease, voltageV: 28.3 }, 1000)).toBeCloseTo(20 - (ref - 20 * Math.log10(2.83)), 9);
    expect(excitationGainDb(model, { ...ease, excitation: 'relative' }, 1000)).toBe(-model.sensitivityDb);
  });
  test('sem tabela de tensão máxima, o modo SPL máximo avisa', () => {
    expect(() => excitationGainDb(generic, { ...ease, excitation: 'maxSpl' }, 1000)).toThrow(/tensão máxima/);
  });
});

describe('campo distante e bandas', () => {
  const omni: SpeakerModel = {
    ...generic,
    heightM: 0.2,
    acousticCenterOffsetM: 0,
    bands: [{ freqHz: 1000, responseDb: 0, verticalPolar: [{ angleDeg: -180, levelDb: 0 }, { angleDeg: 180, levelDb: 0 }] }],
  };
  const pair: ArrayConfig = { modelId: generic.id, boxCount: 2, trimHeightM: 20, positionX: 0, bumperTiltDeg: 0, splayDeg: [0] };
  test('duas fontes coerentes: nulo em sen θ = λ/(2d), dos dois lados', () => {
    const f = 2000,
      c = 331.3 + 0.606 * 20,
      d = omni.heightM + omni.hingeGapM;
    const theta = (Math.asin(c / (2 * f * d)) * 180) / Math.PI;
    const [axis, down, up] = predictFarField(omni, pair, f, [0, theta, -theta], ease);
    expect(axis - down).toBeGreaterThan(40);
    expect(axis - up).toBeGreaterThan(40);
  });
  test('predictTone a 5 km converge para o campo distante (±0,05 dB)', () => {
    const r = 5000;
    const config = array(8, { trimHeightM: 30, splayDeg: [0, 0, 0, 2, 4, 6, 8] });
    const center = geometry(model, config).boxes[0].center;
    for (const f of [1000, 4000]) {
      const near = predictTone(model, config, venue, f, [{ x: center.x + r, y: center.y }], false, ease)[0];
      const far = predictFarField(model, config, f, [0], ease)[0];
      expect(Math.abs(near + 20 * Math.log10(r) - far)).toBeLessThanOrEqual(0.05);
    }
  });
  test('SPL máximo em 1/3 de oitava = soma das 8 faixas de 1/24 (±0,3 dB)', () => {
    const one = array(1);
    const max = { ...ease, excitation: 'maxSpl' as const };
    const point = [{ x: 100, y: geometry(model, one).boxes[0].center.y }];
    const band = predictBands(model, one, venue, [1000], point, 1, max)[0][0];
    const fine = Array.from({ length: 8 }, (_, i) => 1000 * 2 ** ((i - 3.5) / 24));
    const sum = powerSum(fine.map((f) => predictTone(model, one, venue, f, point, false, max)[0]));
    // predictBands includes air absorption at 100 m (~0.5 dB at 1 kHz); remove it for the comparison.
    expect(Math.abs(band + 100 * absorption(1000, 20, 50) - sum)).toBeLessThanOrEqual(0.3);
  });
  test('banda larga em SPL máximo de 1 caixa ≈ 133,6 dB do EASE (±0,5 dB)', () => {
    const one = array(1);
    const y = geometry(model, one).boxes[0].center.y;
    const dry = { ...venue, humidityPct: 100, temperatureC: 20 };
    const level = predictBroadband(model, one, dry, [{ x: 1, y }], { ...ease, excitation: 'maxSpl' })[0];
    expect(Math.abs(level - 133.6)).toBeLessThanOrEqual(0.5);
  });
  test('empilhado com inclinação para cima apoia o canto mais baixo no piso', () => {
    const { boxes, lowestY } = geometry(model, array(3, { mounting: 'ground', bumperTiltDeg: -5 }));
    expect(lowestY).toBeCloseTo(0, 9);
    expect(boxes.every((b) => !b.belowFloor)).toBe(true);
  });
});
