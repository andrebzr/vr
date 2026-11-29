import { describe, it, expect } from 'vitest';
import { generic } from '../../packages/core/test/fixtures/generic';
import { draftFrom, modelFrom } from './src/manualModel';
import { vr210Draft } from './src/vr210full';
describe('cadastro manual', () => {
  it('abre o cadastro do GLL sem preencher medidas de uma caixa com leituras do array', () => {
    const draft = vr210Draft();
    expect(draft.fields.maxBoxesPerArray).toBe('20');
    expect(draft.fields.sensitivityDb).toBe('');
    expect(draft.fields.maxSplDb).toBe('');
    expect(draft.bands[0].polar).toBe('');
    expect(() => modelFrom(draft)).toThrow();
    const demo = draftFrom(generic);
    demo.splay = draft.splay;
    expect(modelFrom(demo).allowedSplayDeg).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8,
    ]);
  });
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
