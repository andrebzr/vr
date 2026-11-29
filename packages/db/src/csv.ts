import type { BandData, PolarPoint } from '@lap/core';

function table(text: string) {
  const rows = text
    .trim()
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/);
  const delimiter = rows[0].includes(';') ? ';' : ',';
  const split = (row: string) =>
    row.split(delimiter).map((cell) => cell.trim());
  const header = split(rows[0]);
  const body = rows.slice(1).map((row, i) => {
    const cells = split(row);
    if (cells.length !== header.length)
      throw new Error(
        `Linha ${i + 2}, coluna ${Math.min(cells.length, header.length) + 1}: quantidade de campos incorreta.`,
      );
    return cells.map((cell, j) => {
      const value = Number(delimiter === ';' ? cell.replace(',', '.') : cell);
      if (!cell || !Number.isFinite(value))
        throw new Error(`Linha ${i + 2}, coluna ${j + 1}: número inválido.`);
      return value;
    });
  });
  if (!body.length) throw new Error('Linha 2, coluna 1: faltam dados.');
  return { header, body };
}
export function importOnAxisResponse(csv: string) {
  const { header, body } = table(csv);
  if (header.join(',') !== 'freqHz,nivelDb,faseRad')
    throw new Error('Linha 1: esperado freqHz,nivelDb,faseRad.');
  return body.map(([freqHz, levelDb, phaseRad], i) => {
    if (freqHz <= 0 || (i > 0 && freqHz <= body[i-1][0]))
      throw new Error(`Linha ${i+2}, coluna 1: frequência inválida.`);
    return {freqHz, levelDb, phaseRad};
  });
}
export function importMeasurements(
  polarCsv: string,
  responseCsv: string,
): BandData[] {
  const polar = table(polarCsv),
    response = table(responseCsv);
  if (
    !['freqHz,levelDb', 'freqHz,levelDb,phaseDeg'].includes(
      response.header.join(','),
    )
  )
    throw new Error('Linha 1, coluna 1: esperado freqHz,levelDb[,phaseDeg].');
  const frequencies = polar.header.slice(1).map(Number);
  if (
    !frequencies.length ||
    frequencies.some((f, i) => !(f > 0) || frequencies.indexOf(f) !== i)
  )
    throw new Error('Linha 1, coluna 2: frequências inválidas.');
  const angles = polar.body.map((row) => row[0]);
  angles.forEach((angle, i) => {
    if (
      angle < -180 ||
      angle > 180 ||
      (i > 0 && (angle <= angles[i - 1] || angle - angles[i - 1] > 10))
    )
      throw new Error(`Linha ${i + 2}, coluna 1: sequência angular inválida.`);
  });
  const axis = angles.indexOf(0);
  if (axis < 0) throw new Error('Linha 2, coluna 1: falta a medição em 0°.');
  return frequencies
    .map((freqHz, k) => {
      const matches = response.body.filter((row) => row[0] === freqHz);
      if (matches.length !== 1)
        throw new Error(
          `Linha 1, coluna ${k + 2}: falta uma resposta única em ${freqHz} Hz.`,
        );
      const [, responseDb, phaseDeg] = matches[0];
      const verticalPolar: PolarPoint[] = angles.map((angleDeg, i) => ({
        angleDeg,
        levelDb: polar.body[i][k + 1] - polar.body[axis][k + 1],
      }));
      return { freqHz, responseDb, phaseDeg, verticalPolar };
    })
    .sort((a, b) => a.freqHz - b.freqHz);
}
