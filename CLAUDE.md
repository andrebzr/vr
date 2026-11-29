@AGENTS.md

## Notas para o Claude Code

Este repositório é usado tanto pelo Codex quanto pelo Claude Code. O `AGENTS.md` acima é a
fonte única das regras do projeto; não duplique regras aqui. Os arquivos do Codex
(`.agents/`, `.codex/`) continuam valendo e não devem ser apagados.

Equivalências:

| Codex                              | Claude Code                         |
| ---------------------------------- | ----------------------------------- |
| `.agents/skills/<nome>/SKILL.md`   | `.claude/skills/<nome>/SKILL.md`    |
| `.codex/agents/<nome>.toml`        | `.claude/agents/<nome>.md`          |
| agente `ui_designer`               | subagente `ui-designer`             |
| agente `test_writer`               | subagente `test-writer`             |
| agente `physics_reviewer`          | subagente `physics-reviewer`        |
| agente `accuracy_validator`        | subagente `accuracy-validator`      |
| agente `code_reviewer`             | subagente `code-reviewer`           |

Ao alterar uma skill ou um agente, atualize as duas cópias (Codex e Claude Code) para que
não divirjam.
