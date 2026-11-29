import 'fake-indexeddb/auto';
import { expect, test } from 'vitest';
import { Library } from '../src/index';
import { generic } from '../../core/test/fixtures/generic';
import { importMeasurements } from '../src/csv';

test('salva versões e exclui o modelo', async () => {
  const db = new Library('test-versions');
  try {
    const first = await db.saveModel(JSON.parse(JSON.stringify(generic)));
    expect(
      (await db.saveModel({ ...first, notes: 'segunda versão' })).version,
    ).toBe(2);
    await expect(db.saveModel(first)).rejects.toThrow();
    await db.speakerModels.delete(first.id);
    expect(await db.speakerModels.get(first.id)).toBeUndefined();
  } finally {
    await db.delete();
  }
});
test('normaliza a polar no eixo e localiza erro numérico', () => {
  const response = 'freqHz,levelDb\n1000,2';
  expect(
    importMeasurements('angle,1000\n-5,1\n0,3\n5,1', response)[0]
      .verticalPolar[0].levelDb,
  ).toBe(-2);
  expect(() => importMeasurements('angle,1000\n0,x', response)).toThrow(
    'Linha 2, coluna 2',
  );
});
