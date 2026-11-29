---
name: acoustic-engine
description: Use whenever creating or changing anything in packages/core (geometry, directivity, SPL summation, air absorption, reflections, optimizer, metrics). Defines the physics, conventions and accuracy rules of the line array prediction engine.
---

# Motor acústico — regras obrigatórias

O objetivo número 1 do projeto é **fidelidade**. Nunca troque precisão por velocidade sem
pedir. Toda mudança no motor precisa de teste e de comparação com os casos de referência.

## Convenções (nunca mudar)
- Unidades internas SI: m, kg, Hz, s, Pa. Graus só na interface; **radianos nos cálculos**.
- Corte 2D: `x` = distância horizontal a partir da linha do array (positivo para a plateia),
  `y` = altura acima do piso do palco.
- Ângulo positivo = **para baixo**. Splay = ângulo entre a caixa i e a i+1.
- Referência de pressão: 20 µPa. SPL = 20·log10(|p|/20e-6).
- Funções puras e determinísticas. Sem estado global. Sem `Math.random` sem semente.

## Física
1. **Geometria**: siga a seção 4 do docs/SPEC.md (canto frontal superior, vetor de mira
   `a=(cosθ,−sinθ)`, vetor da face `f=(−sinθ,−cosθ)`, articulação frontal, gap, offset do
   centro acústico).
2. **Soma coerente complexa** sempre (magnitude E fase). Nunca somar em potência entre caixas
   do mesmo array, exceto quando explicitamente pedido como modo "incoerente" de comparação.
3. **Velocidade do som**: `c = 331.3 + 0.606·T(°C)`. Número de onda `k = 2πf/c`.
4. **Absorção do ar**: ISO 9613-1 completa (temperatura, umidade relativa, pressão
   atmosférica). Não use tabelas aproximadas.
5. **Diretividade**: interpolação linear em dB no ângulo, logarítmica na frequência.
   Quando existir fase na diretividade, interpole a fase desembrulhada (unwrap).
6. **Sub-fontes**: o espaçamento entre sub-fontes deve ser ≤ λ/4 na maior frequência
   calculada da banda, ou usar o modelo de linha contínua (integração numérica) para HF.
   Nunca deixe aliasing espacial criar lóbulos falsos.
7. **Bandas**: 1/3 de oitava IEC 61260. Dentro da banda, amostrar ≥ 5 frequências
   (preferir 9 acima de 4 kHz) e fazer média de **potência**.
8. **Vias**: quando o modelo tiver várias vias, cada via é uma fonte com posição, diretividade,
   magnitude, fase e filtros próprios; soma coerente entre vias e caixas.
9. Precisão numérica: Float64 em tudo. Nada de Float32 no motor.

## Fluxo para qualquer mudança no motor
1. Escreva primeiro o teste (caso analítico ou referência) que a mudança deve satisfazer.
2. Implemente.
3. Rode `pnpm test` e a suíte de referência (skill `accuracy-validation`).
4. Se alguma referência piorar mais de 0,3 dB, **pare e explique** antes de continuar.
5. Registre a decisão física em `docs/DECISIONS.md` (data, o que mudou, por quê, fonte).

## Testes analíticos obrigatórios (manter sempre passando)
- Fonte pontual omni: −6,02 dB por dobro de distância (±0,05 dB) sem absorção.
- Duas fontes coerentes: nulos nas posições teóricas (±1 cm).
- Linha contínua longa: −3 dB por dobro de distância no campo próximo.
- ISO 9613-1: valores da tabela da norma (20 °C, 50 %, 101,325 kPa) em 1, 2, 4, 8 kHz (±2 %).
- Geometria: mira da última caixa = tilt do bumper + soma dos splays.

## Fontes aceitas para fórmulas
Normas ISO/IEC, artigos AES/JASA, livros de acústica. Cite a fonte em comentário no código.
Não copiar código ou algoritmo de software proprietário.
