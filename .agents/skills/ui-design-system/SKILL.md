---
name: ui-design-system
description: Use for any change in apps/web interface - screens, components, layout, colors, charts, 3D view, interactions. Defines the VR Audio Predict visual identity (based on docs/design/referencia-ui.png) and UX rules.
---

# VR Audio Predict — design e usabilidade

Referência visual obrigatória: `docs/design/referencia-ui.png`. Abra a imagem antes de
qualquer trabalho de interface e siga o layout, a densidade e o estilo dela.

## Princípio
Painel profissional estilo "console de engenharia": tudo importante visível numa tela,
sem precisar de manual. Um técnico de PA calcula um array em menos de 1 minuto.

## Regra de ouro dos dados
**Nenhum número falso na tela.** Todo valor exibido (SPL, cobertura, métricas, mapas) vem
do motor de cálculo. Se o motor ainda não calcula algo (3D, planta, subwoofers, vento),
o painel aparece com o selo "Em breve" e os controles desabilitados — nunca com dados
de exemplo. Se faltam dados da caixa, mostrar o motivo ("Faltam as polares desta caixa").

## Stack de UI
React + TypeScript + Tailwind CSS + shadcn/ui + Lucide icons.
Gráficos 2D: Canvas 2D próprio para mapas de cor; uPlot para curvas.
3D: three.js via @react-three/fiber + @react-three/drei.
Fonte: Inter (UI) e JetBrains Mono (números, tabular-nums).

## Tokens (`apps/web/src/styles/tokens.css` — nunca cores soltas no código)
```
--bg:            #080d13;   /* fundo geral */
--panel:         #10161d;   /* cartões/painéis */
--panel-header:  #0e243e;   /* faixa de título dos painéis */
--input:         #0b1118;   /* campos */
--kpi:           #181f27;   /* cartões de métrica */
--border:        #1f2a36;
--text:          #e6edf5;
--text-dim:      #8a98a8;
--accent:        #00ccff;   /* ciano VR Audio: ícones de painel, foco, curva principal */
--accent-strong: #1b6fe0;   /* azul: aba ativa, botão primário */
--nav-active:    #123a66;   /* fundo da aba ativa da barra superior */
--ok: #22c55e;  --warn: #f5b041;  --bad: #ef4444;
--radius: 6px;  espaçamento em múltiplos de 4px
```
Mapa de SPL: escala jet/turbo (azul → ciano → verde → amarelo → vermelho) como na
referência, com legenda vertical em dB sempre visível e faixa ajustável (padrão 30 dB).

## Marca
- Logo `apps/web/public/logo-vr-audio.png` no canto esquerdo da barra superior, seguida
  do nome **"Audio Predict"** e, após um divisor, "Predição Acústica • Line Array".
- Ícone do app desktop: `pnpm tauri icon apps/web/public/logo-vr-audio.png`.
- Relatório PDF: logo no cabeçalho; em fundo branco usar #0099cc para textos de destaque.

## Layout (1366×768 mínimo, ideal 1920×1080)
```
┌ Barra superior: logo | título | abas: Projeto Sistema Array Mapas Resultados Relatório | ? ⚙ ┐
├ Coluna esq. (≈300px) ┬ Área central ─────────────────────────┬ Coluna dir. (≈300px) ┤
│ Projeto              │ Abas: Cobertura 3D | Mapa 2D | Lateral │ Frequência / Métrica │
│ Recinto (Venue)      │ [visualização principal + legenda]     │ Array (Line Array)   │
│ Sistema              ├──────────────────┬─────────────────────┤  + tabela de splay   │
│ Condições de Cálculo │ Visão Lateral    │ Mapa 2D – Planta    │ Subwoofers           │
├──────────────────────┴──────────────────┴─────────────────────┴──────────────────────┤
│ Status (Predição concluída, tempo) | SPL médio | SPL máx | SPL mín | Uniformidade | Cobertura │
└──────────────────────────────────────────────────────────────────────────────────────┘
```
- Painéis com faixa de título (`--panel-header`), ícone ciano, título e seta para
  recolher/expandir. Colunas laterais recolhíveis para ampliar a área central.
- Campos numéricos com unidade à direita dentro do campo (m, °, %, °C, m/s, dB, ms) e
  setas ↑↓ (passo configurável; Shift = passo ×10).
- Aba "Mapas" é o painel principal (o da referência). As outras abas abrem telas cheias:
  Projeto (dados e arquivos), Sistema (biblioteca de caixas), Array (edição detalhada),
  Resultados (gráficos SPL×distância, resposta em frequência, tabelas), Relatório (PDF).

## Tabela de splay (coluna direita)
Colunas: # | Ângulo (°) | Cobertura (m). Ângulo editável só com valores permitidos do
modelo (setas e roda do mouse). Cobertura = trecho da plateia onde cai o eixo da caixa,
calculado pela geometria. Linha selecionada destaca a caixa no desenho e o raio no mapa.
Botão primário "Otimizar ângulos" acima da tabela.

## Barra de status
Indicador: ✓ "Predição concluída" + tempo de cálculo / ⟳ "Calculando…" / ⚠ motivo.
KPIs em cartões (`--kpi`): SPL médio, SPL máx, SPL mín, Uniformidade (±dB, cor
ok/warn/bad), Cobertura (L × P). Valores em JetBrains Mono.

## Regras de UX
- Tudo em pt-BR; decimal com vírgula na exibição, aceitar vírgula e ponto na entrada.
- Recalcular em tempo real com debounce (150 ms); cálculo sempre no Web Worker.
- Desfazer/refazer (Ctrl+Z / Ctrl+Y); atalhos Ctrl+S, Ctrl+O, O (otimizar), F (enquadrar).
- Tooltips para termos técnicos (splay, trim, tilt, bumper).
- Validação inline com mensagem clara; estados vazios com orientação.
- Contraste AA, foco visível, navegação por teclado.

## Antes de entregar
Prints com Playwright em `docs/screenshots/` (1920×1080 e 1366×768) e comparação lado a
lado com `docs/design/referencia-ui.png`, listando o que ainda difere.
