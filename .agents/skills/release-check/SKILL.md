---
name: release-check
description: Use before finishing any task, before a commit, or when asked to prepare a release/installer. Runs the full quality checklist for web and desktop builds.
---

# Checklist de entrega

## Toda tarefa
1. `pnpm lint` sem erros.
2. `pnpm typecheck` sem erros (sem `any` não justificado).
3. `pnpm test` passando.
4. Se mexeu em `packages/core`: `pnpm --filter core test:reference` dentro da tolerância.
5. Se mexeu em `apps/web`: `pnpm build` e prints atualizados em `docs/screenshots/`.
6. Atualizar `CHANGELOG.md` (seção "Não lançado") em pt-BR.
7. Resumo final para o usuário: o que mudou, como testar, riscos.

## Release
1. Tudo acima + testes e2e (Playwright) do fluxo Espaço → Sistema → Resultado.
2. Benchmark do motor (meta em docs/SPEC.md 5.4) sem regressão > 10 %.
3. `pnpm tauri build` para Windows (e macOS se disponível).
4. Abrir o instalador, criar projeto, otimizar, salvar, reabrir, exportar PDF.
5. Versão semântica atualizada em todos os package.json e no tauri.conf.json.
6. Notas de versão em pt-BR.
