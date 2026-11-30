# Histórico de alterações

## Não lançado

- Resultados compara a banda selecionada com a banda larga e permite selecionar ouvintes e exportar os pontos em CSV. O relatório inclui projeto, montagem, níveis RMS e pico e validação de referência no PDF.

- Sistema exibe cartões por modelo. Array reúne a edição por caixa, a massa acumulada e os dados de suspensão. Projeto guarda local e data no arquivo e permite reabrir os projetos recentes.

- Mapas permite alternar entre SPL RMS e SPL pico, com fator de crista ajustável (6 dB por padrão). O painel Array apresenta os dois níveis máximos de banda larga em campo distante referidos a 1 m.

- A vista lateral exibe o campo de SPL calculado no Worker. A barra de status resume os níveis na plateia e a profundidade coberta a −6 dB.

- Mapas reúne os controles de montagem, quantidade, trava do bumper, otimização e edição das zonas de splay nas colunas laterais.

- VR210FULL v6: a diretividade passa a usar a fase total do GLL (com o atraso de cada resposta), e as polares de referência são calculadas a 100 m, como no EASE. Validação: 5/5 casos.
- Motor 0.5.0: a diretividade vertical da VR210FULL passa a ter passo de 1° e 241 frequências, lidos do VR210FULL_v2.gll (modelo v5). O motor aceita diretividade com fase (interpolação complexa). A fase deste arquivo ainda não é usada, porque a leitura dela não foi confirmada.
- Motor 0.4.0: VR210FULL v4; excitação "SPL máximo (EASE)", "Tensão" e "Relativo"; fontes "Compatível EASE" e "Realista"; montagem "Suspenso" e "Empilhado no chão"; trava da altura do bumper; eixos das caixas e linha do piso na vista lateral; tela "Validação" e linha "Motor validado" no relatório.

- A estrutura visual do Audio Predict reúne os controles existentes em um console escuro, com navegação por área, painéis recolhíveis e tipografia local. Os campos numéricos aceitam vírgula ou ponto e permitem ajustar o passo pelo teclado.
