# Decisões de interface

## Estrutura visual do Audio Predict

A interface web e o desktop compartilham os componentes de React e os tokens de `apps/web/src/styles/tokens.css`. Fontes e ícones acompanham o aplicativo para uso offline. As abas da primeira etapa dão acesso aos fluxos existentes. A vista L/R representa a implantação geométrica do sistema.

### Contratos aprovados para as próximas etapas

- **Zona (m)**. Na tabela de splay, o limite entre caixas consecutivas é o ponto médio entre as interseções de seus raios de mira com a plateia. A zona da primeira caixa se estende até o fim da plateia, e a da última, até o início. Limitar as zonas às extremidades da plateia. Para um raio sem interseção, mostrar “fora da plateia” em amarelo.
- **Uniformidade (±dB)**. Exibir ±(SPL máximo − SPL mínimo)/2 sobre os pontos da plateia na métrica e na frequência selecionadas. Explicar a fórmula no tooltip e incluir o desvio máximo do alvo quando houver curva-alvo do otimizador.
- **Profundidade coberta**. Exibir o trecho da plateia (início–fim, em metros) dentro de 6 dB do máximo. A largura recebe “Em breve”. A separação L/R aparece como medida de implantação no painel do array.
- **Ângulos**. Oferecer os valores permitidos pelo modelo. Na VR210FULL, o Viewer lista de 0° a 8° em passos inteiros.
- **Dados da VR210FULL**. Preservar o cadastro parcial durante o trabalho de interface. A importação das fixtures versão 3 será uma etapa posterior.
- **Projetos**. Preservar a leitura e a escrita de arquivos `.lap.json` e a compatibilidade com projetos salvos.

# Decisões do motor

## 29/11/2026 — VR210FULL v4, excitação, modos de fonte e montagem

- **Dados v4 (VR210FULL_v2.gll, lidos no EASE GLL Viewer).** A sensibilidade é a da v1 + 7,78 dB, constante em frequência. A diretividade não mudou. O banco recebe a v4 pela migração Dexie 4, com o mesmo `id`, sem duplicar o modelo. Os projetos salvos continuam com o modelo embutido.
- **Excitação por banda.** O ganho fixo dá lugar a três modos. "SPL máximo (EASE)" aplica `Vmax(f)[dBV] − 20·log10(Vref)`, com `Vmax` interpolado em dB sobre log f na tabela de 1/24 de oitava. "Tensão" aplica `20·log10(V/Vref)`, com padrão de 2,83 V. "Relativo" subtrai a sensibilidade nominal. `Vref` é a tensão de medição do modelo (2,83 V quando falta). Sem tabela de tensão máxima, o modo SPL máximo dá erro. O motor não inventa esse dado.
- **Modos de fonte.** "Compatível EASE" usa uma fonte pontual por caixa, na posição acústica do GLL. "Realista" mantém o modelo anterior, com sub-fontes ao longo da face. Um balão medido do modelo `measured-point` continua com uma fonte por caixa, porque o balão já inclui a radiação da caixa inteira. Dividi-lo contaria essa diretividade duas vezes. Por isso, na VR210FULL, os dois modos dão o mesmo resultado.
- **Comparação com o EASE em campo distante.** O balão do EASE é de campo distante. A 100 m, um array de 8 caixas (2,2 m) ainda está em campo próximo acima de poucos kHz: 2L²/λ ≈ 450 m a 16 kHz. A soma exata a 100 m perdia até 2 dB a 16 kHz contra o EASE. Por isso a validação usa `predictFarField`, a soma coerente com fase de onda plana k·(s·û). A soma coerente do motor não mudou.
- **Montagem.** No modo "Suspenso", a caixa 1 pende do bumper e as demais descem. No modo "Empilhado no chão", a articulação frontal inferior da caixa 1 fica no piso (y = 0), as demais sobem e cada splay inclina a caixa mais para cima. No modo suspenso, a altura mínima do bumper é a extensão vertical real do array, contando os cantos traseiros, mais 0,5 m. Um array suspenso com caixa abaixo do piso dá erro no cálculo. O otimizador eleva o bumper de cada candidato até essa altura mínima.
- **Caso de referência em aberto: 8 caixas em J.** A geometria confere com o GLL: fonte a −0,158 m do pivô superior, próximo pivô a −0,315 m e posições iguais às do caso C da extração. A diferença a 16 kHz e na largura da polar a 4 kHz está sendo investigada sem fator de correção. Hipótese principal: a polar da caixa tem grade de 5°, e o GLL tem dados de 1°.
- **Revisão física (29/11/2026).**
  - No modo SPL máximo, a banda de 1/3 de oitava é a soma em potência das 8 faixas de 1/24 (+10·log10 8). A banda larga é a soma das bandas sem inclinação espectral adicional (`predictBroadband`). Com 1 caixa, ela dá 133,6 dB, como o EASE.
  - Os rótulos nominais do EASE (série de base 10 da IEC 61260) passam a ser convertidos para a frequência exata de 1/24 de oitava (`exact24thOctave`). Exemplos: 160 → 157,5 Hz e 12 500 → 12 699 Hz. A tabela de Vmax é interpolada nas frequências exatas.
  - O modo empilhado apoia no piso o canto mais baixo da pilha. O cálculo é em campo livre, sem fonte-imagem do piso.
  - O cálculo do campo distante usa uma fonte por caixa.
- **Caso J — investigação (accuracy-validator).** Não há bug no motor. Hipóteses testadas, uma de cada vez:
  - H1, interpolação ou resolução da polar: rejeitada. O limite com qualquer magnitude nas caixas 5–8 é 12,56 dB acima de 1 caixa, e o EASE dá 13,33.
  - H2, escolha da banda de 16 kHz: rejeitada.
  - H3, sinal, pivô e posição da fonte: a geometria confere com o GLL.
  - H4, campo distante contra soma exata a 100 m: o EASE se comporta como campo distante.
  - H5, profundidade do centro acústico: não há valor físico que ajuste todas as bandas.
  - H6, troca de planos: rejeitada.
  - **Causa provável:** a diretividade do GLL guarda fase por ângulo, e os nossos dados só têm magnitude. **Ação:** exportar do GLL o meridiano vertical em 1°, com fase, e interpolar a diretividade como valor complexo. Até lá, o caso J aparece como reprovado (4/5). O teste só impede que ele piore. Há outra observação: no 2 cx a 1 kHz o EASE soma +5,6 dB, mas no 8 cx soma +18,0 dB. Vale conferir esse valor do EASE.
- **Sensibilidade v2.** O CSV v2 é o v1 + 7,78 dB em todos os pontos, com fase idêntica. 7,78 dB é igual a 10·log10(6) e pode indicar mudança de referência. O desvio contra `01_sens_1cx.txt` é ≤ 0,3 dB. Vale confirmar a origem com o fabricante.
