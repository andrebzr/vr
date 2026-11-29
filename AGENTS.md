# AGENTS.md — Line Array Predictor

Instruções para agentes de código (Codex) que trabalham neste repositório.
Leia também `docs/SPEC.md` (especificação técnica) e `docs/ROADMAP.md` (tarefas em ordem).

## Objetivo do projeto
Software de predição acústica para sistemas line array, no estilo EASE Focus:
- Banco de dados de modelos de caixas (salvo e reutilizável).
- Desenho do espaço (início e fim da plateia, alturas, inclinações).
- Cálculo de distribuição de SPL na plateia por frequência.
- Otimização automática dos ângulos entre caixas (1° a 8°) para cobertura uniforme.
- Roda como **app web** e como **app desktop** (Windows/macOS) a partir do mesmo código.

## Stack (não trocar sem pedir)
- Monorepo com **pnpm workspaces**.
- **TypeScript** estrito (`"strict": true`) em tudo.
- `packages/core` — motor acústico e geometria. TypeScript puro, **sem dependências de UI/DOM**.
- `packages/db` — persistência (Dexie/IndexedDB) + import/export JSON/CSV.
- `apps/web` — React 18 + Vite + Zustand + Canvas 2D (gráficos) + Recharts ou uPlot.
- `apps/desktop` — **Tauri 2** empacotando `apps/web`.
- Cálculos pesados rodam em **Web Worker** (via Comlink).
- Testes: **Vitest**. Lint: ESLint + Prettier.

## Estrutura
```
/AGENTS.md
/docs/SPEC.md
/docs/ROADMAP.md
/packages/core/src/
  units.ts          # conversões, constantes físicas
  geometry.ts       # posição/mira de cada caixa no array
  audience.ts       # discretização da plateia em pontos
  directivity.ts    # interpolação de polares por banda
  airAbsorption.ts  # ISO 9613-1
  spl.ts            # soma coerente das fontes
  metrics.ts        # uniformidade, cobertura
  optimizer.ts      # auto-splay
  types.ts
/packages/core/test/
/packages/db/src/
/apps/web/src/
/apps/desktop/src-tauri/
```

## Convenções
- Unidades SI internas: metros, graus na interface, **radianos nos cálculos**, Hz, dB.
- Sistema de coordenadas (corte 2D): `x` = distância horizontal a partir da linha do array (m, positivo para a plateia), `y` = altura acima do piso do palco (m).
- Ângulo de mira positivo = **apontando para baixo**.
- Funções do `core` devem ser **puras** e determinísticas (mesma entrada → mesma saída).
- Todo módulo do `core` precisa de testes. Nenhum PR sem `pnpm test` passando.
- Nomes de código em inglês; textos da interface em **português (pt-BR)**, preparados para i18n.
- Não inventar dados acústicos de fabricantes. Use apenas o modelo de exemplo `GENERIC-LA12` em testes.

## Comandos
```
pnpm install
pnpm dev            # web em modo desenvolvimento
pnpm test           # todos os testes
pnpm lint
pnpm build          # build web
pnpm tauri dev      # desktop (dentro de apps/desktop)
pnpm tauri build    # instalador desktop
```

## Definição de pronto (para cada tarefa)
1. Critérios de aceite da tarefa no ROADMAP atendidos.
2. Testes novos cobrindo o comportamento.
3. `pnpm lint && pnpm test && pnpm build` sem erros.
4. Sem `any` não justificado.

Skills do projeto ficam em `.agents/skills/`. Agentes especializados em `.codex/agents/`.
Para TODA tarefa:
Planeje e diga quais skills vai usar.
Implemente seguindo as skills relevantes:
motor de cálculo → `acoustic-engine`
interface → `ui-design-system` (ou delegue ao agente `ui_designer`)
dados de caixas → `speaker-data-import`
Peça ao `test_writer` testes para o que mudou.
Se mexeu em `packages/core`:
peça revisão ao `physics_reviewer`
peça ao `accuracy_validator` para rodar a suíte de referência
corrija tudo que for "crítico" ou "importante" antes de seguir
Peça revisão final ao `code_reviewer`.
Rode a skill `release-check`.
Registre decisões técnicas em `docs/DECISIONS.md`.
Regra de ouro: fidelidade do cálculo acima de tudo. Nunca aceite uma mudança que
piore a suíte de referência sem explicação física aprovada pelo `physics_reviewer`.
Quando o usuário corrigir algo recorrente, atualize este AGENTS.md para a correção persistir.