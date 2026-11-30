import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { geometry } from '../../core/src/geometry';
import { polarDb, predict, predictTone } from '../../core/src/acoustics';
import { generic } from '../../core/test/fixtures/generic';
import type { Venue } from '../../core/src/types';
import { Library, projectSchema } from '../src/index';
import { vr210Full } from '../src/vr210full';
import { importDirectivity } from '../src/csv';

const fixture = JSON.parse(
  readFileSync(
    new URL('../fixtures/VR210FULL/vr210-full.json', import.meta.url),
    'utf8',
  ),
);
const venue: Venue = {
  name: 'Plateia',
  temperatureC: 25,
  humidityPct: 60,
  listenerHeightM: 1.2,
  stageFrontX: 0,
  audience: [{ startX: 10, endX: 30, startY: 0, endY: 0 }],
};

async function loadVr210(db: Library) {
  const models = await db.speakerModels
    .where('model')
    .equals('VR210FULL')
    .toArray();
  expect(models).toHaveLength(1);
  return models[0];
}

describe('VR210FULL da biblioteca', () => {
  const db = new Library('vr210-new');
  let model: Awaited<ReturnType<typeof loadVr210>>;
  beforeAll(async () => {
    model = await loadVr210(db);
  });
  afterAll(async () => {
    await db.delete();
  });
  test('carrega o modelo v6 e os 241 pontos no eixo (VR210FULL_v2.gll)', () => {
    expect(model).toMatchObject({ ...fixture, version: 6 });
    const csv = readFileSync(
      new URL(
        '../fixtures/VR210FULL/source/vr210-onaxis-241pt-v2.csv',
        import.meta.url,
      ),
      'utf8',
    );
    const expectedCurve = csv
      .trim()
      .split(/\r?\n/)
      .slice(1)
      .map((row) => {
        const [freqHz, levelDb, phaseRad] = row.split(',').map(Number);
        return { freqHz, levelDb, phaseRad };
      });
    expect(expectedCurve).toHaveLength(241);
    expect(model.onAxisResponse).toEqual(expectedCurve);
  });
  const array = {
    modelId: fixture.id,
    boxCount: 8,
    trimHeightM: 8,
    positionX: 0,
    bumperTiltDeg: 0,
    splayDeg: [0, 0, 0, 2, 4, 6, 8],
  };
  test('preserva os dados no projeto', async () => {
    const project = await db.saveProject({
      id: '0a24218e-507b-4fdf-b805-4e54f44cd49e',
      name: 'VR210FULL',
      location: 'Auditório',
      date: '2026-11-30',
      venue,
      array,
      model,
    });
    const restored = projectSchema.parse(await db.projects.get(project.id));
    expect(restored.model).toEqual(model);
    expect(restored).toMatchObject({ location: 'Auditório', date: '2026-11-30', lastUsedAt: expect.any(Number) });
    expect(projectSchema.safeParse({ ...restored, date: undefined, location: undefined, lastUsedAt: undefined }).success).toBe(true);
  });
  test('posiciona os oito centros a partir do pivô do Main Frame', () => {
    const { boxes, weight } = geometry(model, array);
    expect(weight).toBe(300);
    expect(boxes[0].center.y).toBeCloseTo(8 - 0.1 - 0.158, 8);
    expect(boxes[0].center.y - boxes[1].center.y).toBeCloseTo(0.315, 8);
    expect(boxes.at(-1)?.angle).toBe(20);
    const straight = { ...array, splayDeg: Array(7).fill(0) };
    const straightBoxes = geometry(model, straight).boxes;
    for (const [index, box] of straightBoxes.entries()) {
      expect(box.center.x).toBeCloseTo(0, 8);
      expect(box.center.y - straightBoxes[0].top.y).toBeCloseTo(
        -0.158 - index * 0.315,
        8,
      );
    }
  });
  test('mantém o plano estreito na vertical', () => {
    const band = model.bands.find((b) => b.freqHz === 8000)!;
    for (const angle of [-5, 5]) {
      expect(polarDb(band.verticalPolar, angle)).toBeLessThan(-6);
      expect(polarDb(band.horizontalPolar!, angle)).toBeGreaterThan(-1);
    }
  });
  test('reproduz o SPL de uma caixa no eixo a 1 m e 10 m sem absorção', () => {
    const one = { ...array, boxCount: 1, splayDeg: [] };
    const y = geometry(model, one).boxes[0].center.y;
    const levels = predictTone(
      model,
      one,
      venue,
      1000,
      [
        { x: 1, y },
        { x: 10, y },
      ],
      false,
    );
    // v4: 101.35 dB @ 1 kHz, 2.83 V, 1 m (EASE GLL Viewer, VR210FULL_v2.gll).
    expect(Math.abs(levels[0] - 101.35)).toBeLessThanOrEqual(0.05);
    expect(Math.abs(levels[1] - 81.35)).toBeLessThanOrEqual(0.05);
  });
  test('calcula a banda de 8 kHz usando uma fonte por caixa', () => {
    const spl = predict(model, array, venue, 8000);
    expect(spl.length).toBeGreaterThan(1);
    expect(spl.every(Number.isFinite)).toBe(true);
    expect(spl).toEqual(predict(model, array, venue, 8000, undefined, 1));
  });
});

test.each([fixture.id, 'c9970222-45ab-47f0-97e7-70c88fba690d'])(
  'migra o banco v2 com identificador %s e preserva edições',
  async (id: string) => {
    const name = 'vr210-upgrade-' + id;
    const legacy = new Dexie(name);
    legacy
      .version(1)
      .stores({ speakerModels: 'id,manufacturer,model', projects: 'id,name' });
    legacy.version(2).stores({ modelDrafts: 'id' });
    const db = new Library(name);
    try {
      await legacy.table('speakerModels').add(generic);
      await legacy.table('speakerModels').add({
        ...generic,
        id,
        manufacturer: fixture.manufacturer,
        model: fixture.model,
        version: 2,
      });
      legacy.close();
      const model = await loadVr210(db);
      expect(model).toMatchObject({ ...fixture, version: 6 });
      expect(await db.speakerModels.get(generic.id)).toEqual(generic);
      const edited = await db.saveModel({
        ...model,
        notes: 'Observação local',
      });
      db.close();
      await db.open();
      expect(await loadVr210(db)).toEqual(edited);
    } finally {
      legacy.close();
      await db.delete();
    }
  },
);

test('atualiza a VR210FULL v3 de um banco versão 3 para a v6 sem duplicar', async () => {
  const name = 'vr210-upgrade-v3-v6';
  const legacy = new Dexie(name);
  legacy.version(1).stores({ speakerModels: 'id,manufacturer,model', projects: 'id,name' });
  legacy.version(2).stores({ modelDrafts: 'id' });
  legacy.version(3).stores({});
  const db = new Library(name);
  try {
    await legacy.table('speakerModels').add({ ...fixture, version: 3, sensitivityDb: 94 });
    legacy.close();
    const models = await db.speakerModels.where('model').equals('VR210FULL').toArray();
    expect(models).toHaveLength(1);
    expect(models[0].version).toBe(6);
    expect(models[0].directivity?.freqHz).toHaveLength(241);
    expect(models[0].maxInputVoltageDbV).toHaveLength(241);
  } finally {
    legacy.close();
    await db.delete();
  }
});

test('importa a diretividade vertical de 1° com fase (VR210FULL_v2.gll)', () => {
  const d = vr210Full().directivity!;
  expect(d.symmetric).toBe(true);
  expect(d.freqHz).toHaveLength(241);
  expect(d.angleDeg).toHaveLength(181);
  const f = d.freqHz.findIndex((v) => Math.abs(v - 8000) < 0.01);
  // Conferido no LEIAME: V, 8 kHz, 5° = −7,71 dB.
  expect(d.levelDb[f][5]).toBeCloseTo(-7.71, 2);
  expect(d.levelDb[f][0]).toBe(0);
  // Total phase (residual − 2π·f·delay), relative to the axis.
  expect(d.phaseDeg![f][0]).toBe(0);
  expect(d.phaseDeg).toHaveLength(241);
});
test('a diretividade compacta é igual à importada do CSV do GLL', () => {
  const csv = readFileSync(
    new URL('../fixtures/VR210FULL/source/ease-v2/polar-1deg-fase.csv', import.meta.url),
    'utf8',
  );
  const full = importDirectivity(csv);
  expect(full.phaseDeg).toHaveLength(241);
  const compact = vr210Full().directivity!;
  expect(compact.freqHz).toEqual(full.freqHz);
  expect(compact.angleDeg).toEqual(full.angleDeg);
  // JSON writes −0 as 0; compare values, not signed zeros.
  const z = (m: number[][] | undefined) => m?.map((row) => row.map((v) => v + 0));
  expect(z(compact.levelDb)).toEqual(z(full.levelDb));
  expect(z(compact.phaseDeg)).toEqual(z(full.phaseDeg));
  expect(importDirectivity(csv, { phase: false }).phaseDeg).toBeUndefined();
});
test('acrescenta a diretividade a uma VR210FULL editada que já está na versão 6', async () => {
  const name = 'vr210-edited-v6';
  const legacy = new Dexie(name);
  legacy.version(1).stores({ speakerModels: 'id,manufacturer,model', projects: 'id,name' });
  legacy.version(2).stores({ modelDrafts: 'id' });
  legacy.version(3).stores({});
  legacy.version(4).stores({});
  legacy.version(5).stores({});
  const db = new Library(name);
  try {
    await legacy.table('speakerModels').add({ ...vr210Full(), directivity: undefined, version: 6, notes: 'editado' });
    legacy.close();
    const [model] = await db.speakerModels.where('model').equals('VR210FULL').toArray();
    expect(model.notes).toBe('editado');
    expect(model.version).toBe(7);
    expect(model.directivity?.freqHz).toHaveLength(241);
  } finally {
    legacy.close();
    await db.delete();
  }
});
test('rejeita CSV de diretividade sem cabeçalho ou com número inválido', () => {
  expect(() => importDirectivity(['a,b', '1,2'].join('\n'))).toThrow(/Linha 1/);
  expect(() =>
    importDirectivity(
      ['plane,freqHz,angleDeg,levelDb,phaseDeg', 'V,1000,0,x,0', 'V,2000,0,0,0'].join('\n'),
    ),
  ).toThrow(/Linha 2, coluna 4/);
  expect(() =>
    importDirectivity(['plane,freqHz,angleDeg,levelDb,phaseDeg', 'H,1000,0,0,0', 'H,2000,0,0,0'].join('\n')),
  ).toThrow(/Plano vertical/);
  expect(() =>
    importDirectivity(
      ['plane,freqHz,angleDeg,levelDb,phaseDeg', 'V,1000,0,0,0', 'V,1000,1,0,0', 'V,2000,0,0,0'].join('\n'),
    ),
  ).toThrow(/Grade de ângulos/);
});

test('entre ângulos da grade, a fase segue a fase total do GLL mesmo com salto de atraso', async () => {
  const { directivitySampler } = await import('../../core/src/directivity');
  const rows = readFileSync(
    new URL('../fixtures/VR210FULL/source/ease-v2/polar-1deg-fase.csv', import.meta.url),
    'utf8',
  )
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((r) => r.split(','));
  const total = (f: number, a: number) =>
    Number(rows.find((r) => r[0] === 'V' && Math.abs(Number(r[1]) - f) < 0.01 && Number(r[2]) === a)![4]);
  const model = vr210Full();
  for (const [f, a] of [
    [4000, 28],
    [4000, 54],
    [2593.679, 54],
  ]) {
    const p0 = total(f, a),
      p1 = total(f, a + 1);
    const step = ((((p1 - p0 + 180) % 360) + 360) % 360) - 180;
    const expected = p0 + step / 2;
    const got = (directivitySampler(model, [a + 0.5])(f).phase![0] * 180) / Math.PI;
    const err = ((((got - expected + 180) % 360) + 360) % 360) - 180;
    expect(Math.abs(err), `${f} Hz, ${a + 0.5}°`).toBeLessThanOrEqual(5);
  }
});
