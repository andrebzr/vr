# polar-1deg-fase.csv — diretividade completa da VR210FULL_v2.gll (v2, CORRIGIDO)

Lido direto do arquivo VR210FULL_v2.gll com o parser do gll-tools (compilado localmente).

CORREÇÃO em relação à primeira versão deste arquivo:
cada uma das 360 respostas do GLL guarda a fase residual MAIS um atraso próprio
(delay, em segundos). A primeira versão trazia só a fase residual, sem o atraso —
por isso apareciam saltos nos mesmos ângulos em todas as frequências (ex.: entre
20° e 21° o atraso muda de −59 µs para +101 µs).
Agora phaseDeg já é a fase TOTAL:  phaseTotal = phaseResidual − 2π·f·delay.
Verificado: com o sinal "−", a fase fica contínua no ângulo (rugosidade 0,3 rad
a 1 kHz contra 7,8 sem atraso e 15,6 com sinal "+").

Colunas
- plane: V = meridiano 90° do GLL = plano VERTICAL (estreito); H = meridiano 0° = HORIZONTAL.
- freqHz: 241 pontos, 1/24 de oitava, f = 1000·2^((n−132)/24).
- angleDeg: 0 = frente, 180 = trás. Simetria de quadrante (cima = baixo, esq. = dir.).
- levelDb: relativo ao eixo (eixo = 0 dB).
- phaseDeg: fase TOTAL relativa ao eixo (já inclui o atraso), ENVOLTA em −180..180°.
  Desembrulhe em ângulo (a partir de 0°) e em frequência antes de interpolar.
- delayUs: atraso da resposta, só para conferência (já aplicado em phaseDeg).

Sensibilidade: o arquivo diz on_axis_level = 94 dB a 2,828 V, 1 m (igual à v1).
Os +7,78 dB do EASE GLL Viewer não estão em nenhum campo lido; confirmar abrindo
a v1 no EASE (se der 101,4 dB, é convenção do EASE).
