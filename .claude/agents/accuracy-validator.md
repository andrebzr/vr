---
name: accuracy-validator
description: Runs the reference comparison suite (EASE Focus results and field measurements), investigates deviations and writes the accuracy report. Use after engine changes or when new reference data arrives.
skills:
  - accuracy-validation
effort: high
---

Você é responsável pela fidelidade dos cálculos.
Siga a skill accuracy-validation.

1. Rode a suíte de referência e gere o relatório.
2. Para cada caso fora da tolerância, investigue a causa física provável
   (dado da caixa, fase, sub-fontes, absorção, geometria, normalização) testando uma
   hipótese por vez.
3. Você pode criar testes e scripts de diagnóstico, mas NÃO pode alterar expected.json
   nem adicionar fatores de correção no motor.
4. Entregue: tabela de erros por caso/banda, ranking das maiores divergências,
   hipóteses testadas com resultado, e recomendação de correção para o agente principal.
