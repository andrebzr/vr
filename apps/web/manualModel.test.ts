import { describe, it, expect } from 'vitest';
import { generic } from '../../packages/core/test/fixtures/generic';
import { draftFrom, modelFrom } from './src/manualModel';
describe('cadastro manual', () => {
  it('preserva os dados físicos e acústicos do modelo existente', () => {
    const actual = modelFrom(draftFrom(generic));
    expect(JSON.stringify(actual.bands)).toBe(JSON.stringify(generic.bands));
    expect(actual.bumper).toEqual(generic.bumper);
  });
  it('converte vírgula decimal e normaliza a medição no eixo', () => {
    const d = draftFrom(generic);
    d.fields.heightM = '0,37';
    d.bands = [
      {
        frequency: '1000',
        response: '1,5',
        phase: '',
        polar: '-5; -2\n0; 1\n5; -2',
      },
    ];
    const m = modelFrom(d);
    expect(m.heightM).toBe(0.37);
    expect(m.bands[0].verticalPolar.map((p) => p.levelDb)).toEqual([-3, 0, -3]);
  });
  it('rejeita campos vazios e frequências repetidas', () => {
    expect(() => modelFrom(draftFrom())).toThrow();
    const d = draftFrom(generic);
    d.bands.push(d.bands[0]);
    expect(() => modelFrom(d)).toThrow('frequência diferente');
  });
});
