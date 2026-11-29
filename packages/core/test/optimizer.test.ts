import { describe, expect, test } from 'vitest';
import {
  aimViolation,
  BOTTOM_BOX_BEFORE_START_DEG,
  coverageZones,
  frontRowAngleDeg,
  metrics,
  optimize,
  TOP_BOX_ABOVE_END_DEG,
} from '../src/optimizer';
import { generic } from './fixtures/generic';
import { geometry, mountingError } from '../src/geometry';
import type { ArrayConfig, SpeakerModel, Venue } from '../src/types';
test('distingue variação pico a pico e erro em relação ao alvo', () => {
  expect(metrics([90, 92, 94], [0, 5, 10], 4).rms).toBe(0);
  expect(metrics([90, 92, 94], [0, 5, 10]).spread).toBe(4);
});
test('reserva a junção paralela para configuração manual', () => {
  const model: SpeakerModel = { ...generic, allowedSplayDeg: [0, 2] };
  const initial = {
    modelId: model.id,
    boxCount: 2,
    trimHeightM: 5,
    positionX: 0,
    bumperTiltDeg: 0,
    splayDeg: [0],
  };
  const venue: Venue = {
    name: 'Teste',
    temperatureC: 20,
    humidityPct: 50,
    listenerHeightM: 1.5,
    stageFrontX: 0,
    audience: [{ startX: 5, endX: 15, startY: 0, endY: 0 }],
  };
  expect(
    optimize(model, initial, venue, { coherent: false }).config
      .splayDeg,
  ).toEqual([2]);
});

describe('otimizador de um clique', { timeout: 60_000 }, () => {
  const venue: Venue = {
    name: 'Plateia 5–50 m',
    temperatureC: 20,
    humidityPct: 50,
    listenerHeightM: 1.2,
    stageFrontX: 0,
    audience: [{ startX: 5, endX: 50, startY: 0, endY: 0 }],
  };
  const initial: ArrayConfig = {
    modelId: generic.id,
    boxCount: 12,
    trimHeightM: 10,
    positionX: 0,
    bumperTiltDeg: 0,
    splayDeg: Array(11).fill(1),
  };
  const first = optimize(generic, initial, venue);
  test('converge num clique: o segundo clique não muda nada', () => {
    const second = optimize(generic, first.config, venue);
    expect(second.config).toEqual(first.config);
    expect(second.after.cost).toBeCloseTo(first.after.cost, 12);
  });
  test('é determinístico', () => {
    expect(optimize(generic, initial, venue).config).toEqual(first.config);
  });
  test('resultado em J, salto ≤ 3°, ângulos permitidos e mira dentro da plateia', () => {
    const s = first.config.splayDeg;
    s.forEach((v, i) => {
      expect(generic.allowedSplayDeg).toContain(v);
      if (i) {
        expect(v).toBeGreaterThanOrEqual(s[i - 1]);
        expect(v - s[i - 1]).toBeLessThanOrEqual(3);
      }
    });
    expect(first.after.aimViolationDeg).toBe(0);
    expect(mountingError(generic, first.config)).toBeNull();
  });
  test('12 caixas, plateia 5–50 m: desvio frente-fundo menor que o do array reto', () => {
    const straight = optimize(generic, { ...first.config, splayDeg: Array(11).fill(1) }, venue).before;
    expect(first.after.hf.spread).toBeLessThan(straight.hf.spread);
    expect(first.after.broadband.spread).toBeLessThan(straight.broadband.spread);
  });
});

test('zonas: a primeira caixa vai até o fim e a última até o início', () => {
  const venue: Venue = {
    name: 'Plateia',
    temperatureC: 20,
    humidityPct: 50,
    listenerHeightM: 1.2,
    stageFrontX: 0,
    audience: [{ startX: 5, endX: 50, startY: 0, endY: 0 }],
  };
  const config: ArrayConfig = {
    modelId: generic.id,
    boxCount: 4,
    trimHeightM: 10,
    positionX: 0,
    bumperTiltDeg: 12,
    splayDeg: [8, 8, 8],
  };
  const zones = coverageZones(generic, config, venue);
  expect(zones[0]?.toM).toBe(50);
  expect(zones[3]?.fromM).toBe(5);
  for (let i = 1; i < zones.length; i++) expect(zones[i]!.toM).toBeCloseTo(zones[i - 1]!.fromM, 9);
  // Aimed above the horizon: no hit on the audience.
  expect(coverageZones(generic, { ...config, bumperTiltDeg: -10, boxCount: 1, splayDeg: [] }, venue)[0]).toBeNull();
});

describe('regras e opções do otimizador', { timeout: 60_000 }, () => {
  const venue: Venue = {
    name: 'Plateia',
    temperatureC: 20,
    humidityPct: 50,
    listenerHeightM: 1.2,
    stageFrontX: 0,
    audience: [{ startX: 5, endX: 30, startY: 0, endY: 0 }],
  };
  const base: ArrayConfig = {
    modelId: generic.id,
    boxCount: 1,
    trimHeightM: 10,
    positionX: 0,
    bumperTiltDeg: 0,
    splayDeg: [],
  };
  test('mira: caixa acima do fim e abaixo do início medem a violação com sinal certo', () => {
    const center = geometry(generic, base).boxes[0].center;
    const toEnd = (Math.atan2(center.y - 1.2, 30 - center.x) * 180) / Math.PI;
    const toStart = (Math.atan2(center.y - 1.2, 5 - center.x) * 180) / Math.PI;
    // Aim is set by the tilt; the acoustic centre moves slightly with it, hence the tolerance.
    // The top box may aim up to 3° above the end: 5° above → 2° of violation, 2° above → none.
    expect(aimViolation(generic, { ...base, bumperTiltDeg: toEnd - 5 }, venue)).toBeCloseTo(5 - TOP_BOX_ABOVE_END_DEG, 0);
    expect(aimViolation(generic, { ...base, bumperTiltDeg: toEnd - 2 }, venue)).toBe(0);
    // Single box = top and bottom: 3° of allowance on each side.
    expect(aimViolation(generic, { ...base, bumperTiltDeg: toStart + 5 }, venue)).toBeCloseTo(5 - BOTTOM_BOX_BEFORE_START_DEG, 0);
    const strict = { topAboveEndDeg: 0, bottomBeforeStartDeg: 0 };
    expect(aimViolation(generic, { ...base, bumperTiltDeg: toStart + 5 }, venue, false, strict)).toBeCloseTo(5, 0);
    expect(aimViolation(generic, { ...base, bumperTiltDeg: toEnd - 5 }, venue, false, strict)).toBeCloseTo(5, 0);
    expect(aimViolation(generic, { ...base, bumperTiltDeg: (toEnd + toStart) / 2 }, venue)).toBe(0);
  });
  const eight: ArrayConfig = { ...base, boxCount: 8, splayDeg: Array(7).fill(1) };
  test('sem faixa de inclinação cadastrada, avisa; desligar a inclinação mantém a do usuário', () => {
    const noRange: SpeakerModel = { ...generic, bumper: { ...generic.bumper, tiltRangeDeg: null } };
    expect(optimize(noRange, eight, venue).warnings.join(' ')).toMatch(/inclinação do bumper não cadastrada/);
    expect(optimize(noRange, { ...eight, bumperTiltDeg: 3 }, venue, { optimizeTilt: false }).config.bumperTiltDeg).toBe(3);
  });
  test('ângulos livres aceitam fora do J; o alvo de inclinação muda o resultado', () => {
    const free = optimize(generic, eight, venue, { coherent: false });
    expect(free.after.aimViolationDeg).toBe(0); // not evaluated when not coherent
    const tilted = optimize(generic, eight, venue, { slope: -6 });
    expect(tilted.after.cost).toBeGreaterThan(0);
    expect(tilted.config).not.toEqual(optimize(generic, eight, venue).config);
  });
  test('empilhado no chão: J do topo para o piso e segundo clique igual', () => {
    const ground: ArrayConfig = { ...eight, mounting: 'ground', trimHeightM: 1 };
    const first = optimize(generic, ground, venue);
    const topDown = [...first.config.splayDeg].reverse();
    topDown.forEach((v, i) => i && expect(v).toBeGreaterThanOrEqual(topDown[i - 1]));
    expect(optimize(generic, first.config, venue).config).toEqual(first.config);
  });
});

test('ângulo das primeiras filas abaixo do array (dica de front fill acima de 45°)', () => {
  const config: ArrayConfig = {
    modelId: generic.id,
    boxCount: 1,
    trimHeightM: 10,
    positionX: 0,
    bumperTiltDeg: 0,
    splayDeg: [],
  };
  const at = (startX: number) =>
    frontRowAngleDeg(generic, config, {
      name: 'x',
      temperatureC: 20,
      humidityPct: 50,
      listenerHeightM: 1.2,
      stageFrontX: 0,
      audience: [{ startX, endX: 50, startY: 0, endY: 0 }],
    });
  const c = geometry(generic, config).boxes[0].center;
  expect(at(5)).toBeCloseTo((Math.atan2(c.y - 1.2, 5 - c.x) * 180) / Math.PI, 9);
  expect(at(5)).toBeGreaterThan(45);
  expect(at(12)).toBeLessThan(45);
});

test('empilhado no chão: a caixa de cima é a última; tolerância aplicada a ela', () => {
  const venue: Venue = {
    name: 'x',
    temperatureC: 20,
    humidityPct: 50,
    listenerHeightM: 1.2,
    stageFrontX: 0,
    audience: [{ startX: 5, endX: 30, startY: 0, endY: 0 }],
  };
  const stack: ArrayConfig = {
    modelId: generic.id,
    boxCount: 3,
    trimHeightM: 1,
    positionX: 0,
    bumperTiltDeg: 0,
    splayDeg: [0, 0],
    mounting: 'ground',
  };
  const top = geometry(generic, stack).boxes[2];
  const toEnd = (Math.atan2(top.center.y - 1.2, 30 - top.center.x) * 180) / Math.PI;
  // Splays tilt a ground stack upward: put the top box 2° above the end with the last splay.
  const aimed: ArrayConfig = { ...stack, bumperTiltDeg: 0, splayDeg: [0, -(toEnd - 2)] };
  const strict = { topAboveEndDeg: 0, bottomBeforeStartDeg: 0 };
  const lower = geometry(generic, aimed).boxes;
  const free = aimViolation(generic, aimed, venue, true);
  const tight = aimViolation(generic, aimed, venue, true, strict);
  expect(lower[2].angle).toBeCloseTo(toEnd - 2, 9);
  // Only the top box differs between the two rules: 2° (± its tiny centre shift).
  expect(tight - free).toBeCloseTo(2, 0);
});
