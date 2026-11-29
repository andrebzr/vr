import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { geometry } from '../../core/src/geometry';
import { polarDb, predict, predictTone } from '../../core/src/acoustics';
import { generic } from '../../core/test/fixtures/generic';
import type { Venue } from '../../core/src/types';
import { Library, projectSchema } from '../src/index';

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
  test('carrega o modelo v4 e os 241 pontos no eixo (VR210FULL_v2.gll)', () => {
    expect(model).toMatchObject(fixture);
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
      venue,
      array,
      model,
    });
    const restored = projectSchema.parse(await db.projects.get(project.id));
    expect(restored.model).toEqual(model);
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
      expect(model).toMatchObject(fixture);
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

test('atualiza a VR210FULL v3 de um banco versão 3 para a v4 sem duplicar', async () => {
  const name = 'vr210-upgrade-v3-v4';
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
    expect(models[0].version).toBe(4);
    expect(models[0].maxInputVoltageDbV).toHaveLength(241);
  } finally {
    legacy.close();
    await db.delete();
  }
});
