import { directivitySchema, type BandData, type Directivity, type PolarPoint } from '@lap/core';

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

/**
 * Imports the narrow (vertical) plane of a GLL directivity export:
 * `plane,freqHz,angleDeg,levelDb,phaseDeg` with level and wrapped phase relative to the axis,
 * angles 0..180 (quadrant symmetry). Rows of other planes are ignored.
 */
export function importDirectivity(
  csv: string,
  { source, phase = true }: { source?: string; phase?: boolean } = {},
): Directivity {
  const rows = csv.trim().replace(/^\uFEFF/, '').split(/\r?\n/);
  // Optional 6th column delayUs: informative, phaseDeg already includes the delay.
  const header = rows[0].trim();
  const columns = header === 'plane,freqHz,angleDeg,levelDb,phaseDeg,delayUs' ? 6 : 5;
  if (columns === 5 && header !== 'plane,freqHz,angleDeg,levelDb,phaseDeg')
    throw new Error('Linha 1: esperado plane,freqHz,angleDeg,levelDb,phaseDeg[,delayUs].');
  const byFreq = new Map<number, Map<number, [number, number]>>();
  const delays = new Map<number, number>();
  rows.slice(1).forEach((row, i) => {
    const cells = row.split(',').map((cell) => cell.trim());
    if (cells.length !== columns) throw new Error(`Linha ${i + 2}: quantidade de campos incorreta.`);
    if (cells[0] !== 'V') return;
    const [freqHz, angleDeg, levelDb, phaseDeg, delayUs = 0] = cells.slice(1).map(Number);
    [freqHz, angleDeg, levelDb, phaseDeg, delayUs].forEach((v, j) => {
      if (!Number.isFinite(v)) throw new Error(`Linha ${i + 2}, coluna ${j + 2}: número inválido.`);
    });
    if (freqHz <= 0) throw new Error(`Linha ${i + 2}, coluna 2: frequência inválida.`);
    if (angleDeg < 0 || angleDeg > 180) throw new Error(`Linha ${i + 2}, coluna 3: ângulo fora de 0..180.`);
    let angles = byFreq.get(freqHz);
    if (!angles) byFreq.set(freqHz, (angles = new Map()));
    if (angles.has(angleDeg)) throw new Error(`Linha ${i + 2}: ângulo ${angleDeg}° repetido em ${freqHz} Hz.`);
    const known = delays.get(angleDeg);
    if (known !== undefined && known !== delayUs)
      throw new Error(`Linha ${i + 2}, coluna 6: atraso diferente para o ângulo ${angleDeg}°.`);
    delays.set(angleDeg, delayUs);
    // Residual phase = total + 360·f·τ (the engine re-applies the delay term exactly).
    const residual = phaseDeg + 360 * freqHz * delayUs * 1e-6;
    angles.set(angleDeg, [levelDb, ((((residual + 180) % 360) + 360) % 360) - 180]);
  });
  const freqHz = [...byFreq.keys()].sort((a, b) => a - b);
  if (freqHz.length < 2) throw new Error('Plano vertical sem frequências suficientes.');
  const angleDeg = [...byFreq.get(freqHz[0])!.keys()].sort((a, b) => a - b);
  for (const f of freqHz)
    if (byFreq.get(f)!.size !== angleDeg.length)
      throw new Error(`Grade de ângulos diferente em ${f} Hz.`);
  const rowsFor = (pick: 0 | 1) =>
    freqHz.map((f) =>
      angleDeg.map((a) => {
        const value = byFreq.get(f)!.get(a);
        if (!value) throw new Error(`Falta o ângulo ${a}° em ${f} Hz.`);
        return value[pick];
      }),
    );
  return directivitySchema.parse({
    plane: 'vertical',
    symmetric: true,
    freqHz,
    angleDeg,
    levelDb: rowsFor(0),
    phaseDeg: phase ? rowsFor(1) : undefined,
    delayUs: phase && columns === 6 ? angleDeg.map((a) => delays.get(a)!) : undefined,
    source,
  });
}
