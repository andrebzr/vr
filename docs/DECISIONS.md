# Decisões de interface

Os campos de local e data do projeto são opcionais para permitir abrir arquivos antigos. Os recentes ficam no IndexedDB em ordem de abertura ou salvamento. Na tabela de Array, a massa acumulada soma as caixas na ordem das linhas e a massa total da montagem suspensa inclui o bumper.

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

## 29/11/2026 — Diretividade de 1° e fase (motor 0.5.0, VR210FULL v5)

- **Suporte.** `directivitySchema` guarda um plano vertical com frequências × ângulos, nível e fase opcional relativos ao eixo, e aceita simetria de quadrante. A interpolação é linear em dB e na fase desembrulhada localmente, tanto no ângulo quanto em log f (`directivity.ts`). A convenção é H = |H|·e^{+jφ}, com p ∝ H·e^{−jkr}. `predictFarField` soma +φ. `calculate()`, que usa e^{+jkr}, subtrai φ. Dois testes travam o sinal nos dois caminhos: uma fase sintética −k·d·sen θ equivale a deslocar a fonte de d.
- **Dados.** A VR210FULL v5 recebe o plano V do `polar-1deg-fase.csv` (GLL, 1°, 241 frequências) **só com o nível**. O arquivo compacto `vr210-directivity-v.json` é gerado por `packages/db/scripts/vr210-directivity.mjs`, e um teste confere que ele é igual ao CSV.
- **Por que a fase não entra.** Com +φ, o caso J sai de 3,15 a 6,3 kHz (+1,0 a +1,9 dB) e a suíte de referência piora. Com −φ, também piora. A investigação do accuracy-validator mostrou que a fase do arquivo tem degraus em ângulo fixo em todas as frequências: +160 µs entre 20° e 21°, −200 µs entre 28° e 29°. A 1 kHz, isso dá cerca de 6× o máximo físico para uma fonte de 0,5 m. O ajuste de um centro de fase dá d entre 0,65 e 2,9 m, um valor não físico que muda com a frequência. Remover esse termo seria ajuste de curva. Conclusão: a decodificação da fase pelo gll-tools não está verificada. Há um indício de que o EASE usa alguma fase: a 16 kHz, a magnitude sozinha não chega ao valor do EASE.
- **Resultado.** O caso J continua reprovado, agora em dois pontos: 16 kHz (−2,4 dB, antes −4,0) e a largura −6 dB da polar a 4 kHz. Todos os outros pontos ficam dentro da tolerância.
- **Hipótese em aberto, não adotada.** As polares do EASE parecem ter sido calculadas a 100 m da origem do frame, e não em campo distante. Com essa hipótese, todas as polares passariam. Só adotar depois de um export do EASE da mesma polar a 10 m ou a 1 km.
- **Dados que fecham a questão.** Duas medições resolvem: a sensibilidade de 2 caixas no EASE com splay de 2°, 4°, 6° e 8°, que permite inverter a fase de cada caixa, e uma conferência do bloco de fase no gll-tools.
- **Migração.** Uma VR210FULL editada que já esteja na versão 5 sem diretividade recebe a diretividade e mantém as edições.

## 29/11/2026 — Fase total e polares a 100 m (VR210FULL v6, 5/5 casos)

- **Fase corrigida na origem.** Cada resposta do GLL tem uma fase residual e um atraso próprio. O novo `polar-1deg-fase.csv` traz a fase total, `residual − 2π·f·delay`, que é contínua no ângulo. Era esse atraso que faltava e que produzia os degraus. A VR210FULL v6 usa essa fase com a convenção +φ, sem nenhuma transformação. Com isso, o caso J passa em todas as bandas: o pior desvio é +0,66 dB a 8 kHz, e a 16 kHz fica em −0,60 dB.
- **Polares a 100 m.** O usuário confirmou no EASE (Calculation Parameters → Distance 100 m) que o balão foi calculado a 100 m. As polares do caso J passam a ser calculadas com a soma exata a 100 m da origem do array (ponto de referência do frame: `positionX`, `trimHeightM`) e depois normalizadas. A sensibilidade continua referida a 1 m em campo distante.
- **Resultado.** Os 5 casos passam com as tolerâncias do `cases.json`. O teste voltou a ser estrito, sem desvios tolerados.
- **Interpolação da fase (revisão física).** O arquivo compacto guarda a fase residual (envolta) e um atraso τ por ângulo. Para cada um dos dois ângulos vizinhos da grade, a fase total é formada primeiro na frequência pedida: residual interpolada em log f, menos 2π·f·τ daquele ângulo. A conta é exata porque τ não depende de f. Só depois o resultado é interpolado no ângulo. τ nunca é interpolado sozinho, porque salta até ±200 µs entre ângulos vizinhos enquanto a fase total continua suave. Passos de fase de até 90° são desembrulhados localmente. Acima disso, o motor interpola o fasor (Re/Im). Acima de ~14 kHz a amostragem de 1° fica no limite.
- **Forma das polares.** Cada polar ganha um RMS ponto a ponto até −10 dB do pico, só informativo: 0,14, 0,78 e 1,28 dB a 1, 4 e 8 kHz. O `cases.json` só define tolerância para o pico e para a largura, e 1 dB fica como tolerância candidata até o EASE ou o arquivo de casos definirem uma.

## 29/11/2026 — Otimizador de um clique e edição junto ao desenho

- **Busca.** O otimizador parte de três chutes determinísticos:
  1. zonas geométricas de energia igual, com o topo mirando o fim e a base mirando o início;
  2. zonas lineares;
  3. splay constante.
  Cada chute é projetado nos ângulos permitidos (1° a 8°, SPEC §1). Depois vem a busca local: cada splay ±1 passo, a cauda inteira ±1 passo e o bumper ±0,5°. A busca se repete até uma passada inteira não melhorar nada, e fica o melhor dos três resultados. A altura do bumper fica fixa durante a busca, na maior altura mínima entre as formas extremas e nunca abaixo da do usuário. Por isso o segundo clique devolve o mesmo resultado.
- **Custo.** É a soma de três termos:
  - RMS em banda larga mais RMS em 1–8 kHz, no modo de excitação do projeto, contra o alvo frente–fundo;
  - 0,5 × o excesso médio acima de (média da plateia − 6 dB) em pontos do palco e de 3 a 9 m acima do fim da plateia;
  - com "Ângulos coerentes", 10 × os graus de mira fora da plateia.
- **Coerência (padrão ligada).** O splay nunca diminui de cima para baixo (num empilhamento, a ordem é do topo para o piso) e há no máximo 3° entre junções vizinhas. Essas duas regras são rígidas. A mira dentro da plateia é penalizada pelo custo.
- **Inclinação do bumper.** A VR210FULL não tem faixa de inclinação cadastrada. Por isso a busca usa −15° a +15° em passos de 0,5° e avisa para confirmar com o fabricante. É possível desligar isso em "Avançado".
- **Observação.** No caso de 12 VR210FULL com plateia de 5 a 50 m, as regras de coerência custam uniformidade. O ótimo livre (tilt 3°, salto de 1° para 7°, caixas de cima mirando acima do fim) dá 0,6 dB de RMS em 1–8 kHz, e o coerente dá 3,5 dB.
- **Zonas.** A tabela de splay mostra a zona de cada caixa, seguindo o contrato de "Zona (m)" acima (`coverageZones`).
- **Revisão física do otimizador (29/11/2026).**
  - **Vazamento.** Passa a ser medido em 1–8 kHz, com peso 1 e pontos de 2 a 10 m acima do fim da plateia. No grave o vazamento é quase omnidirecional e quase não depende do splay.
  - **Empilhamento no chão.** O chute inicial usa a mira da caixa do piso.
  - **Zonas.** Usam o segmento de plateia mais próximo.
  - **Bumper.** Aparece um aviso quando o bumper sobe.
  - **Ponto em aberto.** A regra "nenhuma caixa acima do fim" foi pedida pelo usuário e é a principal causa da perda de uniformidade (J e salto ≤ 3° custam só 0,15 dB). Em campo próximo, a seção de cima mira na média das suas miras, e o revisor sugere tolerar a caixa de cima até 2° a 3° acima do fim. A regra não foi alterada.
- **Tolerância da caixa de cima (decisão do usuário, 29/11/2026).** A caixa de cima pode mirar até 3° acima do fim da plateia (`TOP_BOX_ABOVE_END_DEG`), como sugeriu a revisão física. Todas as outras caixas continuam obrigadas a mirar dentro da plateia.
- **Tolerância da caixa da base (decisão do usuário, 29/11/2026).** A caixa da base pode mirar até 3° antes do início da plateia (`BOTTOM_BOX_BEFORE_START_DEG`). As duas tolerâncias (cima e base) podem ser alteradas em "Avançado". Quando as primeiras filas ficam mais de 45° abaixo da caixa da base (`FRONT_ROW_HINT_DEG`), o painel sugere front fills ou subir o início da cobertura.
- **Limite da dica de front fill.** Os 45° foram definidos pelo usuário e são uma heurística sem fonte citada. Seria fisicamente melhor basear a dica no ângulo das primeiras filas fora do eixo da caixa da base, ou na falta de nível em HF nessas filas (revisão física).

- **Controles de Mapas (2A).** As duas colunas editam o mesmo array no Zustand e passam pela mesma trava do bumper. Frequência e métrica pertencem à sessão de visualização. O projeto salvo mantém seu formato.

A escala lateral usa o SPL máximo na plateia como teto, com faixa inicial de 30 dB. A profundidade coberta soma as projeções horizontais dos intervalos acima de máximo − 6 dB, interpolando o cruzamento do limiar em dB e excluindo lacunas entre segmentos. O SPL médio é a média aritmética espacial dos níveis em dB.

Em 29/11/2026, adotamos para o quadro de referência a convenção dos casos do EASE GLL Viewer da VR210FULL. O nível RMS de banda larga no eixo do frame usa a tensão máxima de cada banda de 1/24 de oitava. O motor soma coerentemente as caixas em campo distante e soma a potência das bandas. A referência independe da plateia e da frequência do mapa. O pico estimado acrescenta ao RMS o fator de crista escolhido pelo usuário, inicialmente 6 dB.

A aba Resultados calcula a curva complementar somente para ouvintes em um worker. O CSV registra as distâncias acumuladas nos segmentos de plateia, alturas de escuta e o SPL da seleção. A prévia e a impressão usam o mesmo memorial e a mesma predição RMS.

Em 30/11/2026, o vídeo de apresentação passou a ser gerado em código com Remotion em `docs/video/`, fora do workspace pnpm e com dependências próprias. Mapas, curvas, métricas e progresso da otimização vêm de `docs/video/scripts/gen-data.ts`, que chama `packages/core` com o modelo sintético GENERIC-LA12. A plateia do vídeo tem piso de 6 a 35 m e arquibancada de 35 a 60 m (+6 m), porque o piso plano da demonstração levava todos os ângulos a 1°. A escala de cores fica fixa em 60–90 dB para comparar antes e depois.
