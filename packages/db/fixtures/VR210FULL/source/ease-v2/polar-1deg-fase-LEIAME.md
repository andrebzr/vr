# polar-1deg-fase.csv — diretividade completa da VR210FULL_v2.gll

Origem: lido direto do arquivo VR210FULL_v2.gll com o parser do gll-tools
(código aberto, compilado localmente), sem passar por gráfico nem pelo navegador.

- Fonte: "HF" (única fonte da caixa), posição (0; 0; −0,158) m, apontada para +x.
- Balão: simetria de quadrante (cima = baixo, esquerda = direita), passo de 1°.
- plane = V: meridiano 90° do GLL = plano VERTICAL (estreito, ~10° a 8 kHz).
- plane = H: meridiano 0° do GLL = plano HORIZONTAL (largo).
- angleDeg: ângulo fora do eixo, 0 = frente, 180 = trás. Pela simetria, vale
  igual para cima e para baixo (V) e para esquerda e direita (H).
- freqHz: 241 pontos em 1/24 de oitava, f = 1000·2^((n−132)/24).
- levelDb e phaseDeg: RELATIVOS ao eixo (no eixo = 0 dB e 0°).
  Fase ENVOLTA em −180..180° (desembrulhe ao interpolar em ângulo/frequência).
- Conferido: V, 8 kHz, 5° = −7,71 dB (igual à extração anterior).

Observação importante sobre a sensibilidade:
- O próprio arquivo v2 diz: on_axis_level = 94 dB a 2,828 V, 1 m (igual à v1).
  Os dados acústicos da v2 são idênticos aos da v1.
- Os +7,78 dB (= 10·log10 6) aparecem no EASE GLL Viewer, mas não estão em
  nenhum campo que o parser lê (sem filtros, ganhos ou transformadores).
  Ou o EASE aplica uma convenção própria, ou há um bloco que o parser ainda
  não decodifica. Confirmar abrindo a v1 no EASE GLL Viewer: se também der
  101,4 dB, é convenção do EASE.
