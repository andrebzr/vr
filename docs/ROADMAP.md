# Roadmap — tarefas para o Codex

Execute **uma tarefa por vez**, nesta ordem. Cada bloco "Prompt" pode ser colado direto no Codex.
Depois de cada tarefa: revise, rode os testes e faça commit antes de seguir.

---

## Fase 0 — Base do projeto

### T0.1 Monorepo
**Prompt:**
> Leia AGENTS.md e docs/SPEC.md. Crie o monorepo pnpm com `packages/core`, `packages/db`,
> `apps/web` (React + Vite + TS) e `apps/desktop` (Tauri 2 apontando para apps/web).
> Configure TypeScript estrito, ESLint, Prettier e Vitest. Adicione scripts `dev`, `test`,
> `lint`, `build` na raiz.

**Aceite:** `pnpm dev` abre página "Line Array Predictor"; `pnpm test` roda; `pnpm tauri dev` abre a janela desktop.

### T0.2 Tipos do domínio
**Prompt:**
> Implemente em `packages/core/src/types.ts` todos os tipos da SPEC (SpeakerModel, BandData,
> PolarPoint, Venue, AudienceSegment, ArrayConfig) e um validador com Zod para cada um.
> Crie o modelo de teste `GENERIC-LA12` em `packages/core/test/fixtures/`.

**Aceite:** testes de validação passam e rejeitam dados inválidos.

---

## Fase 1 — Banco de dados de caixas

### T1.1 Persistência
**Prompt:**
> Em `packages/db`, implemente com Dexie as tabelas `speakerModels` e `projects`.
> CRUD completo, versionamento de modelos (seção 2.1 da SPEC) e export/import em JSON.

**Aceite:** testes com fake-indexeddb para criar, editar (versão incrementa), excluir e importar.

### T1.2 Importação CSV
**Prompt:**
> Implemente importação de polares verticais e resposta de frequência a partir de CSV,
> conforme seção 2.2 da SPEC, com validação e normalização para 0 dB no eixo.
> Mensagens de erro em pt-BR indicando linha/coluna.

**Aceite:** CSV de exemplo importa corretamente; CSV quebrado gera erro claro.

### T1.3 Tela "Biblioteca de caixas"
**Prompt:**
> Crie a tela Biblioteca de caixas em apps/web: lista, formulário de cadastro/edição
> (dados físicos, rigging, ângulos permitidos 1–8°), botão importar CSV/JSON, exportar,
> duplicar, excluir. Mostre a polar vertical importada num gráfico polar.

**Aceite:** cadastro persiste após recarregar a página (web) e reabrir o app (desktop).

---

## Fase 2 — Geometria

### T2.1 Geometria do array
**Prompt:**
> Implemente `packages/core/src/geometry.ts` conforme seção 4 da SPEC: posição, mira e
> centro acústico de cada caixa, altura total, peso total e verificação de carga.

**Aceite:** testes de geometria da seção 9 passam.

### T2.2 Plateia
**Prompt:**
> Implemente `audience.ts`: discretização dos segmentos em pontos de escuta (passo
> configurável, altura do ouvinte), retornando também a distância acumulada ao longo da plateia.

### T2.3 Vista lateral
**Prompt:**
> Crie a vista lateral em Canvas 2D: palco, plateia, caixas desenhadas em escala com raios
> de mira até a plateia, régua em metros, zoom e pan. Inclua os editores de Espaço e de Array
> (tabela de ângulos editável, só aceitando ângulos permitidos do modelo).

**Aceite:** alterar um ângulo atualiza o desenho instantaneamente.

### T2.4 Perspectiva L/R
Adicionar seletor de array único ou par L/R, campo de distância entre centros em metros e perspectiva geométrica com identificação dos lados e cota. O par usa a mesma configuração de caixas nos dois lados.

**Aceite:** com 12 m, os centros ficam a 6 m de cada lado do centro do palco; ao mudar para 8 m, ficam a 4 m. Rejeitar valores não positivos. Em T5.1, conferir a distância após salvar e reabrir o projeto.

---

## Fase 3 — Motor acústico

### T3.1 Absorção do ar e diretividade
**Prompt:**
> Implemente `airAbsorption.ts` (ISO 9613-1) e `directivity.ts` (interpolação linear em dB no
> ângulo e logarítmica na frequência), com os testes da seção 9.

### T3.2 Cálculo de SPL
**Prompt:**
> Implemente `spl.ts` conforme seção 5 da SPEC: sub-fontes por caixa, soma complexa coerente,
> 5 frequências por banda de 1/3 de oitava com média de potência, banda larga com ponderação.
> Use Float64Array e evite alocações no laço interno.

**Aceite:** testes de fonte pontual e duas fontes passam; benchmark da seção 5.4 dentro da meta.

### T3.3 Worker + gráficos
**Prompt:**
> Rode o cálculo num Web Worker com Comlink. Na interface: mapa de cor de SPL sobre a plateia
> na vista lateral, gráfico SPL × distância (seletor de banda + banda larga) e resposta de
> frequência ao clicar num ponto da plateia. Recalcular com debounce de 150 ms.

---

## Fase 4 — Uniformidade e otimizador

### T4.1 Métricas
**Prompt:**
> Implemente `metrics.ts` (seção 6 da SPEC) e exiba na interface: desvio frente-fundo,
> RMS do erro e indicador verde/amarelo/vermelho.

### T4.2 Otimizador
**Prompt:**
> Implemente `optimizer.ts` conforme seção 7 da SPEC: chute geométrico, busca local discreta
> nos ângulos permitidos, ajuste do bumper em 0,5°, simulated annealing opcional e restrições.
> Rode no Worker com progresso e botão cancelar.

**Aceite:** com GENERIC-LA12 (12 caixas, plateia de 10 a 60 m) o desvio na faixa 1–8 kHz
fica menor que no array reto e em ≤ ±3 dB.

### T4.3 Tela "Otimizar"
**Prompt:**
> Crie o painel Otimizar: faixa de frequência, curva-alvo (plana ou inclinação em dB),
> restrições, botão Otimizar, comparação antes/depois e botão Aplicar.

---

## Fase 5 — Projetos e relatório

### T5.1 Projetos
**Prompt:**
> Salvar/abrir projetos (venue + arrays + versão do modelo usado) no IndexedDB e como arquivo
> `.lap.json`. No desktop, usar diálogos nativos do Tauri para abrir/salvar arquivos.

### T5.2 Relatório PDF
**Prompt:**
> Gere relatório PDF (pt-BR) com: vista lateral, tabela de ângulos por caixa, trim, inclinação
> do bumper, peso total, ponto de içamento, métricas e gráfico SPL × distância.

---

## Fase 6 — Validação com dados reais

### T6.1 Casos de referência
**Prompt:**
> Crie a estrutura `packages/core/test/fixtures/reference/` e um teste que compara nossos
> resultados com casos de referência (JSON com configuração + SPL esperado por ponto/banda).
> Tolerância ≤ 2 dB em 1–8 kHz. Gere um relatório das diferenças.

*O usuário fornece os casos medidos ou calculados no software do fabricante.*

---

## Fase 7 — Futuro
- Cobertura horizontal e planta baixa 3D.
- Subwoofers e arrays cardioides.
- Vários arrays com delay e alinhamento.
- Ground stack.
- Importação de balões de fabricante.
