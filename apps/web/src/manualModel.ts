import {
  speakerModelSchema,
  type SpeakerModel,
  type BandData,
} from '@lap/core';

export const physicalFields = {
  heightM: 'Altura (m)',
  widthM: 'Largura (m)',
  depthM: 'Profundidade (m)',
  weightKg: 'Massa da caixa (kg)',
  maxBoxesPerArray: 'Máximo de caixas por array',
  hingeGapM: 'Folga da articulação (m)',
  acousticCenterOffsetM: 'Recuo do centro acústico (m)',
  sensitivityDb: 'Sensibilidade (dB SPL a 1 m)',
  maxSplDb: 'SPL máximo de pico (dB a 1 m)',
};
export type BandDraft = {
  frequency: string;
  response: string;
  phase: string;
  polar: string;
  horizontalPolar?: BandData['horizontalPolar'];
};
export const emptyBand = (): BandDraft => ({
  frequency: '',
  response: '',
  phase: '',
  polar: '',
});
const str = (n: number | undefined) => (n === undefined ? '' : String(n));
export function draftFrom(model?: SpeakerModel) {
  const fields = Object.fromEntries(
    Object.keys(physicalFields).map((k) => [
      k,
      str(model?.[k as keyof typeof physicalFields]),
    ]),
  );
  return {
    id: model?.id ?? crypto.randomUUID(),
    version: model?.version ?? 1,
    manufacturer: model?.manufacturer ?? '',
    model: model?.model ?? '',
    notes: model?.notes ?? '',
    fields,
    splay: model?.allowedSplayDeg.join('; ') ?? '',
    weight: str(model?.bumper.weightKg),
    load: str(model?.bumper.maxLoadKg),
    pickup: model?.bumper.pickupOffsetsM.join('; ') ?? '',
    tiltMin: str(model?.bumper.tiltRangeDeg[0]),
    tiltMax: str(model?.bumper.tiltRangeDeg[1]),
    bands: model?.bands.map((b) => ({
      frequency: str(b.freqHz),
      response: str(b.responseDb),
      phase: str(b.phaseDeg),
      polar: b.verticalPolar
        .map((p) => p.angleDeg + '; ' + p.levelDb)
        .join('\n'),
      horizontalPolar: b.horizontalPolar,
    })) ?? [emptyBand()],
  };
}
export type Draft = ReturnType<typeof draftFrom>;
function num(s: string, label: string) {
  const clean = s.trim().replace(',', '.');
  if (
    !clean ||
    !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(clean) ||
    !Number.isFinite(Number(clean))
  )
    throw Error('Informe um número válido em ' + label + '.');
  return Number(clean);
}
const list = (s: string, label: string) =>
  s.split(';').map((v) => num(v, label));
export function modelFrom(d: Draft, imported?: BandData[]) {
  const fields = Object.fromEntries(
    Object.entries(d.fields).map(([k, v]) => [
      k,
      num(v, physicalFields[k as keyof typeof physicalFields]),
    ]),
  );
  const bands =
    imported ??
    d.bands.map((b, i) => {
      const label = 'banda ' + (i + 1),
        freqHz = num(b.frequency, 'frequência da ' + label);
      const polar = b.polar
        .trim()
        .split(/\r?\n/)
        .map((line, n) => {
          const cells = line.split(';');
          if (cells.length !== 2)
            throw Error(
              'Polar da ' +
                label +
                ', linha ' +
                (n + 1) +
                ': use ângulo; nível.',
            );
          return {
            angleDeg: num(cells[0], label + ' / ângulo'),
            levelDb: num(cells[1], label + ' / nível'),
          };
        })
        .sort((a, b) => a.angleDeg - b.angleDeg);
      const axis = polar.find((p) => p.angleDeg === 0);
      if (!axis) throw Error('Inclua a medição em 0° na ' + label + '.');
      if (
        polar.some(
          (p, n) =>
            n > 0 &&
            (p.angleDeg === polar[n - 1].angleDeg ||
              p.angleDeg - polar[n - 1].angleDeg > 10),
        )
      )
        throw Error(
          'Revise a polar da ' +
            label +
            ': use ângulos únicos com intervalo máximo de 10°.',
        );
      return {
        freqHz,
        responseDb: num(b.response, 'resposta da ' + label),
        phaseDeg: b.phase.trim() ? num(b.phase, 'fase da ' + label) : undefined,
        horizontalPolar: b.horizontalPolar,
        verticalPolar: polar.map((p) => ({
          ...p,
          levelDb: p.levelDb - axis.levelDb,
        })),
      };
    });
  if (new Set(bands.map((b) => b.freqHz)).size !== bands.length)
    throw Error('Cada banda deve ter uma frequência diferente.');
  const data = {
    ...fields,
    id: d.id,
    version: d.version,
    manufacturer: d.manufacturer,
    model: d.model,
    notes: d.notes,
    allowedSplayDeg: [...new Set(list(d.splay, 'ângulos permitidos'))].sort(
      (a, b) => a - b,
    ),
    bumper: {
      weightKg: num(d.weight, 'massa do bumper'),
      maxLoadKg: num(d.load, 'carga máxima'),
      pickupOffsetsM: list(d.pickup, 'pontos de içamento'),
      tiltRangeDeg: [
        num(d.tiltMin, 'inclinação mínima'),
        num(d.tiltMax, 'inclinação máxima'),
      ],
    },
    bands: [...bands].sort((a, b) => a.freqHz - b.freqHz),
  };
  if (data.bumper.tiltRangeDeg[0] > data.bumper.tiltRangeDeg[1])
    throw Error('A inclinação mínima deve ser menor ou igual à máxima.');
  if (data.allowedSplayDeg.some((a) => a < 1 || a > 8))
    throw Error('Os ângulos entre caixas devem estar entre 1° e 8°.');
  const result = speakerModelSchema.safeParse(data);
  if (!result.success) {
    const path = result.error.issues[0].path;
    const field =
      physicalFields[path[0] as keyof typeof physicalFields] ??
      {
        bands: 'bandas e pontos polares',
        bumper: 'dados de suspensão',
        model: 'modelo',
        manufacturer: 'fabricante',
      }[String(path[0])];
    throw Error('Revise ' + (field ?? 'os campos do modelo') + '.');
  }
  return result.data;
}
