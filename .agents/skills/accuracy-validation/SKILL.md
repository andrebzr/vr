---
name: accuracy-validation
description: Use to create, run or update reference cases that compare our SPL predictions against EASE Focus results or real field measurements (Smaart/REW), and to produce accuracy reports. Use after any change to packages/core.
---

# Validação de fidelidade

## Estrutura
```
packages/core/test/reference/
  cases/
    <id>/
      case.json        # configuração: modelo, nº caixas, trim, tilt, splays, venue, clima
      expected.json    # SPL esperado por ponto e banda
      source.md        # origem: "EASE Focus 3 vX", "medição Smaart dd/mm/aaaa", fotos, notas
  runReference.ts      # roda todos os casos e gera o relatório
  report/              # saída (gerada, não editar à mão)
```

## Formato expected.json
```json
{
  "origin": "ease-focus" | "measurement",
  "points": [
    { "x": 20.0, "y": 1.2,
      "bands": { "1000": 98.4, "2000": 97.9, "4000": 96.1 },
      "broadbandA": 101.2 }
  ]
}
```

## Tolerâncias
| Faixa | contra EASE Focus | contra medição |
|---|---|---|
| 250 Hz – 1 kHz | ≤ 1,5 dB | ≤ 3 dB |
| 1 kHz – 8 kHz | ≤ 1,0 dB | ≤ 2 dB |
| 8 kHz – 16 kHz | ≤ 2,0 dB | ≤ 3 dB |
| Banda larga | ≤ 0,5 dB | ≤ 1,5 dB |

Compare **formas** além de valores: diferença frente-fundo e inclinação da curva SPL×distância.

## Como rodar
`pnpm --filter core test:reference` → gera `report/index.md` com:
- tabela por caso: erro médio, erro máximo, banda pior
- gráfico (SVG) predição × referência por caso
- lista de casos fora da tolerância

## Regras
- Nunca ajustar `expected.json` para "passar" o teste. Referência só muda se a fonte mudar.
- Nunca colocar fatores de correção "mágicos" no motor para bater número. Se divergir,
  investigar a causa física (dado da caixa, fase, sub-fontes, absorção, geometria).
- Ao investigar divergência, testar uma hipótese por vez e anotar em `docs/DECISIONS.md`.
- Casos de medição real têm prioridade sobre casos de software.

## Matriz mínima de casos (criar conforme os dados chegarem)
- 4, 8, 12, 16 caixas; plateia plana 10–60 m; trim 8 m; splays variados (J, constante).
- Plateia com arquibancada inclinada.
- Clima: 20 °C/50 % e 32 °C/80 % (calor/umidade típicos de show no Brasil).
