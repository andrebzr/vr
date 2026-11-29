---
name: speaker-data-import
description: Use when adding or updating a loudspeaker model in the database, importing files exported from EASE GLL Viewer or measurement data (CSV/TXT), or extending the SpeakerModel schema.
---

# Importação de dados de caixas

## Fontes de dados (por ordem de preferência)
1. Medições originais do fabricante (dados que geraram o GLL).
2. Exportações do EASE GLL Viewer (`packages/db/fixtures/<modelo>/exports/`).
3. Dados digitados de prints/fichas técnicas (marcar como "manual" no campo `notes`).

## Fluxo
1. Leia `fixtures/<modelo>/01-mapa.md` … `06-pendencias.md` para entender o formato.
2. Escreva um parser por formato em `packages/db/src/importers/` com teste usando um
   arquivo real de exemplo.
3. Converta para `SpeakerModel` (unidades SI; ângulo positivo para baixo; 0 dB no eixo).
4. Valide com Zod. Gere relatório de importação: bandas encontradas, resolução angular,
   faixas faltando, conversões feitas.
5. Se o GLL tiver dados que o esquema não comporta (vias, fase, presets, CG), **amplie o
   esquema** com migração de versão do banco — nunca descarte dados.

## Checagens de sanidade (falhar a importação se violar)
- Polar no eixo = 0 dB (±0,1) após normalização.
- Ângulos cobrem −90° a +90° no mínimo, passo ≤ 5°.
- Resposta de frequência contínua (sem saltos > 12 dB entre bandas vizinhas sem justificativa).
- Fase desembrulhada sem descontinuidades.
- Peso e dimensões > 0; ângulos permitidos dentro de 0–15°.
- Simetria horizontal esperada (avisar se assimetria > 2 dB).

## Regras
- Nunca inventar dados faltantes. Marcar como ausente e mostrar aviso na interface.
- Guardar o arquivo original junto do modelo (rastreabilidade).
- Cada importação gera nova `version` do modelo.
