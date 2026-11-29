import { expect, test } from 'vitest';
import { stepSplay, zoneText } from './src/SplayTable';

test('↑/↓ e roda andam só entre os ângulos permitidos', () => {
  const allowed = [0, 1, 2, 4, 8];
  expect(stepSplay(allowed, 2, 1)).toBe(4);
  expect(stepSplay(allowed, 4, -1)).toBe(2);
  expect(stepSplay(allowed, 8, 1)).toBe(8);
  expect(stepSplay(allowed, 0, -1)).toBe(0);
  expect(stepSplay(allowed, 3, 1)).toBe(2); // fora da lista: vai para o permitido mais próximo
});
test('tooltip da zona em metros (pt-BR)', () => {
  expect(zoneText({ fromM: 5, toM: 12.5, hitM: 9 })).toBe('Zona 5,00–12,50 m');
  expect(zoneText(null)).toBe('Fora da plateia');
});
