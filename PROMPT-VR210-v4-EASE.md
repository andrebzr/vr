# Prompt para o Claude Code — VR210FULL v4 + validação contra o EASE

Pré-requisito: o bug da soma (mais caixas não aumentam o SPL) já corrigido.

```
Use as skills speaker-data-import, acoustic-engine e accuracy-validation.

Contexto: os dados abaixo foram lidos do EASE GLL Viewer oficial (AFMG)
com o arquivo VR210FULL_v2.gll, que é a versão oficial da caixa.
Conclusões já verificadas:
- A diretividade da v2 é idêntica à v1 que já está no banco.
- A sensibilidade da v2 é a da v1 + 7,78 dB, constante em frequência
  (1 caixa, 2,83 V, 1 m: 101,4 dB a 1 kHz; plana em ~101,8 dB).
- SPL máximo do EASE: maxSPL(f) = sens(f) + Vmax(f)[dBV] − 20·log10(2,83),
  com Vmax(f) = tabela "Input Voltage" (sinal IEC 60268-1 Program,
  soma 41,6 dBV). Soma de banda larga = soma em potência das 241
  bandas de 1/24 de oitava = 133,6 dB para 1 caixa (RMS 1 min, 1 m).
- O EASE apresenta resultados de campo distante (balão a 100 m)
  referidos a 1 m.

TAREFAS
1. VR210FULL version 4: importe packages/db/fixtures/VR210FULL/
   vr210-full.json (v4) e a resposta no eixo
   source/vr210-onaxis-241pt-v2.csv. Atualize o modelo no banco
   (seed/migração), sem duplicar.
2. Excitação: substitua qualquer "ganho fixo de SPL máximo" por:
   - modo "SPL máximo (EASE)": tensão por banda = maxInputVoltageDbV(f);
   - modo "Tensão": V fixa em todas as bandas (padrão 2,83 V);
   - modo "Relativo".
   Banda larga = soma em potência das bandas.
3. Modo de fontes do motor:
   - "Compatível EASE": 1 fonte pontual por caixa, na posição
     acústica do GLL (é como o GLL está construído; gera lóbulos de
     grade acima de ~1 kHz, como o EASE mostra);
   - "Realista": o modelo atual com sub-fontes/linha contínua.
   Os testes de referência usam "Compatível EASE".
4. Testes de referência: leia packages/core/test/fixtures/reference/
   ease-gllviewer-v2/cases.json. Para cada caso, calcule no eixo a
   100 m, sem absorção do ar, e some 40,0 dB. Cumpra as tolerâncias
   do arquivo. Casos:
   - 1 caixa (sensibilidade por banda, Rated 101,2);
   - 2 caixas: 107,0 dB a 1 kHz;
   - 8 caixas a 0°: Rated 119,2, ~119,4 dB a 1 kHz;
   - 8 caixas em J (splays 0,0,0,2,4,6,8): ~115,8 dB a 1 kHz e
     forma das polares verticais em 1k/4k/8k;
   - SPL máximo de 1 caixa: 112,2 dB a 1 kHz e soma de 133,6 dB.
5. Se algum caso falhar, investigue a causa física (posição da fonte,
   pivô, sinal do ângulo, fase, normalização). Nunca altere o
   cases.json nem coloque fatores de correção.
6. Peça revisão ao physics-reviewer e rode o accuracy-validator.
7. lint, test, build, commit e push. Mostre a tabela final:
   caso | EASE | nosso | diferença.
```
