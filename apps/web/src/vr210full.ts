import { draftFrom } from './manualModel';

export const vr210Id = 'vraudio-vr210full';
export const legacyVr210Id = 'c9970222-45ab-47f0-97e7-70c88fba690d';
export function vr210Draft() {
  const draft = draftFrom();
  draft.id = legacyVr210Id;
  draft.manufacturer = 'VRAUDIO';
  draft.model = 'VR210FULL';
  draft.splay = '0; 1; 2; 3; 4; 5; 6; 7; 8';
  draft.fields.maxBoxesPerArray = '20';
  draft.notes =
    'VR210FULL.gll, versão 1,00. Main Frame permite selecionar de 1 a 20 caixas. A carga admissível do bumper precisa de confirmação independente.';
  return draft;
}

// Transcrição da configuração aberta, conforme extracao-gll/01-mapa.md.
export const vr210Reference = [
  [
    'Sistema',
    'VRAUDIO VR210FULL · GLL 1,00 · Main Frame / Frame · 1 a 20 caixas selecionáveis',
  ],
  ['Ângulos disponíveis', '0° a 8°, em passos de 1°'],
  [
    'Configuração exibida',
    '8 caixas a 0 dB. Ângulos do topo para baixo: 0°, 0°, 0°, 0°, 2°, 4°, 6° e 8°.',
  ],
  [
    'Ganhos disponíveis',
    '0 a −12 dB em passos de 1 dB, depois −15, −18, −24, −30, −60, −90, −120 e −150 dB.',
  ],
  [
    'Entradas',
    '2 entradas. Input HF exibida sem filtro, com ganho de 0 dB e atraso de 0 ms.',
  ],
  [
    'Visualização',
    '1.000 Hz a 1/24 de oitava. Larguras disponíveis: 1/24, 1/12, 1/6, 1/3 e 1 oitava.',
  ],
  ['Faixa do seletor', '22,4 Hz a 22,4 kHz, conforme informado pelo usuário.'],
  [
    'Cálculo do balão',
    '100 m, resolução de 10°, 20 °C, umidade de 60% e pressão de 101,3 kPa. Atenuação do ar ligada. Sinal IEC 60268-1 (Program).',
  ],
  [
    'Sensibilidade média do array',
    '116,2 dB SPL a 2,83 V RMS e 1 m (Rated Log/Log).',
  ],
  ['SPL máximo do array', '149,8 dB SPL a 1 m (soma, tensão RMS de 1 minuto).'],
  ['Espectro do sinal de entrada', '109,1 dB SPL (soma).'],
  ['Tensão máxima e aplicada', '41,6 dBV (soma, RMS de 1 minuto).'],
  [
    'Transferência no eixo',
    '299,819 ms com meridiano e paralelo a 0°, referência de 2,83 V RMS.',
  ],
  ['Presets', 'O GLL não define presets de configuração.'],
] as const;
