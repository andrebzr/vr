# Especificação Técnica — Line Array Predictor

## 1. Escopo

### Versão 1 (MVP)
- Corte vertical 2D (vista lateral), um array suspenso (fly) com 1 a 24 caixas.
- Vista em perspectiva L/R para conferir a implantação de duas cópias do array. No modo L/R o usuário informa a distância positiva entre os centros dos arrays em metros. L e R são identificados do ponto de vista da plateia olhando o palco e ficam simétricos em relação ao centro do palco, separados ao longo do eixo transversal. Mostrar a cota entre os centros e atualizar a vista ao editar a distância. Salvar o modo e a distância no projeto. Projetos anteriores abrem no modo de array único. O SPL da vista lateral continua sendo calculado por array; a soma acústica de múltiplos arrays está prevista para versão futura.
- Ângulos entre caixas (splay) de **1° a 8°**, respeitando a lista de ângulos permitidos de cada modelo.
- Plateia definida por segmentos (piso plano, inclinado ou arquibancada).
- SPL por banda de 1/3 de oitava (100 Hz a 16 kHz) e banda larga.
- Otimizador automático de ângulos para cobertura uniforme.
- Banco de dados de caixas persistente, com import/export.
- Projetos salvos e relatório em PDF.

### Versões futuras
- Cobertura horizontal e mapa 3D (planta baixa).
- Subwoofers (arrays cardioides e end-fire).
- Vários arrays (L/R, outfill, delay) com alinhamento de tempo.
- Ground stack.
- Importação de balões de fabricante (formatos abertos tipo CLF/CSV).

---

## 2. Banco de dados de caixas

Cada modelo é salvo uma vez e fica disponível para todos os projetos.
Armazenamento: IndexedDB (Dexie). O mesmo esquema é usado para import/export em `.json`.

### 2.1 Esquema `SpeakerModel`
```ts
interface SpeakerModel {
  id: string;               // uuid
  manufacturer: string;
  model: string;
  version: number;          // incrementa ao editar
  notes?: string;

  // Física
  heightM: number;          // altura da face frontal da caixa
  depthM: number;
  widthM: number;
  weightKg: number;

  // Rigging
  allowedSplayDeg: number[];     // ex.: [1,2,3,4,5,6,7,8]
  maxBoxesPerArray: number;
  hingeGapM: number;             // folga entre caixas na frente (normalmente 0)
  bumper: {
    weightKg: number;
    maxLoadKg: number;
    pickupOffsetsM: number[];    // posições dos pontos de içamento (x relativo à frente)
    tiltRangeDeg: [number, number];
  };

  // Acústica
  acousticCenterOffsetM: number; // recuo do centro acústico atrás da face (m)
  sensitivityDb: number;         // dB SPL @1W/1m ou @1m em referência definida
  maxSplDb: number;              // SPL máximo de pico @1m
  bands: BandData[];             // uma entrada por banda de 1/3 de oitava
}

interface BandData {
  freqHz: number;                // centro da banda
  responseDb: number;            // resposta on-axis relativa (dB)
  verticalPolar: PolarPoint[];   // diretividade vertical de UMA caixa
  horizontalPolar?: PolarPoint[];// para versões futuras
  phaseDeg?: number;             // fase on-axis, opcional
}

interface PolarPoint { angleDeg: number; levelDb: number; } // 0° = eixo, +baixo
```

### 2.2 Importação dos dados do usuário
- Formulário de cadastro manual para os dados físicos e de rigging.
- Importação de polares por **CSV**: linhas = ângulos (−180 a 180, passo ≤ 5°), colunas = frequências.
- Importação de resposta de frequência por CSV (`freqHz,levelDb[,phaseDeg]`).
- Validação: ângulos ordenados, sem buracos > 10°, nível 0 dB no eixo (normalizar se necessário).
- Cada edição gera nova `version`; projetos guardam a versão usada.

### 2.3 Modelo de exemplo
`GENERIC-LA12`: caixa genérica de 0,35 m de altura, 30 kg, ângulos de 1 a 8°, polares sintéticas.
Usado **somente** em testes e demonstração.

---

## 3. Entrada do espaço (Venue)

```ts
interface Venue {
  name: string;
  temperatureC: number;          // padrão 20
  humidityPct: number;           // padrão 50
  audience: AudienceSegment[];   // em ordem da frente para o fundo
  listenerHeightM: number;       // 1.2 sentado / 1.7 em pé
  stageFrontX: number;           // posição da borda do palco
}

interface AudienceSegment {
  startX: number; startY: number;  // piso no início
  endX: number;   endY: number;    // piso no fim
  label?: string;                  // "Pista", "Arquibancada"
}
```
- **Início da plateia** = `audience[0].start`. **Fim da plateia** = último `end`.
- Pontos de cálculo: a cada 0,25 m (configurável) ao longo dos segmentos, na altura `piso + listenerHeightM`.

---

## 4. Geometria do array

### Entrada
```ts
interface ArrayConfig {
  modelId: string;
  boxCount: number;
  trimHeightM: number;      // altura da borda inferior do bumper
  positionX: number;        // normalmente 0
  bumperTiltDeg: number;    // mira da caixa 1 (positivo = para baixo)
  splayDeg: number[];       // length = boxCount - 1, ângulo entre caixa i e i+1
}
```

### Cálculo
Para a caixa `i` (0 = topo):
- Mira: `θ_i = bumperTilt + Σ_{k<i} splay_k` (rad)
- Vetor de mira: `a_i = (cos θ_i, −sin θ_i)`
- Vetor da face para baixo: `f_i = (−sin θ_i, −cos θ_i)`
- Canto superior frontal: `P_0 = (positionX, trimHeight)`; `P_{i+1} = P_i + (h + gap)·f_i`
- Centro da face: `C_i = P_i + (h/2)·f_i`
- Centro acústico: `A_i = C_i − acousticCenterOffset·a_i`

Saídas: posições, miras, altura total do array, ponto mais baixo, peso total (caixas + bumper),
verificação de carga máxima e do centro de gravidade em relação aos pontos de içamento.

---

## 5. Motor acústico

### 5.1 Sub-fontes
Cada caixa é dividida em `M` fontes pontuais coerentes, distribuídas uniformemente na face
(padrão `M = 8`; configurável 1–32). Isso representa corretamente o campo próximo e o
acoplamento entre caixas. A amplitude de cada sub-fonte é `1/M` da amplitude da caixa.

### 5.2 Pressão em um ponto R para a frequência f
```
p(R, f) = Σ_caixas Σ_subfontes  A0 · 10^(G(f)/20) · D(φ, f) · 10^(−α(f)·r/20) · e^(−j·k·r) / r
```
- `r` = distância da sub-fonte ao ponto; `k = 2πf/c`; `c = 331.3 + 0.606·T` m/s
- `φ` = ângulo entre a mira da caixa e a direção ao ponto (positivo para baixo)
- `D(φ, f)` = polar vertical interpolada (linear em dB no ângulo, log na frequência)
- `G(f)` = resposta on-axis da banda; `A0` derivado da sensibilidade/SPL máximo
- `α(f)` = absorção do ar em dB/m pela **ISO 9613-1** (temperatura e umidade do venue)
- `SPL = 20·log10(|p| / 20µPa)`

### 5.3 Bandas
- Para cada banda de 1/3 de oitava, calcular em **5 frequências** dentro da banda e fazer média
  de potência (evita artefatos de pente estreitos).
- Banda larga: soma de potência das bandas com ponderação selecionável (plana, A, ruído rosa).

### 5.4 Desempenho
- Rodar em Web Worker; usar `Float64Array`.
- Meta: 16 caixas × 8 sub-fontes × 400 pontos × 31 bandas × 5 freq em < 300 ms num notebook comum.

---

## 6. Métricas de uniformidade

- **Desvio frente-fundo**: `SPL_max − SPL_min` na plateia, na faixa escolhida (padrão 1–8 kHz).
- **RMS do erro** em relação a uma curva-alvo:
  - alvo plano (mesmo SPL em toda a plateia), ou
  - alvo com inclinação (ex.: −2 dB do início ao fim), configurável.
- **Equilíbrio espectral**: desvio entre bandas no mesmo ponto (mostra perda de agudos no fundo).
- Indicador visual: verde ≤ ±3 dB, amarelo ≤ ±6 dB, vermelho acima.

---

## 7. Otimizador (auto-splay, estilo EASE Focus)

### Entradas
Modelo, nº de caixas, trim, venue, faixa de frequência, curva-alvo, restrições:
ângulos permitidos, ângulos não decrescentes de cima para baixo (forma em "J", opcional),
peso máximo, inclinação do bumper dentro do intervalo.

### Algoritmo
1. **Chute geométrico**: a caixa do topo mira o fim da plateia; a última mira o início.
   Os ângulos intermediários dividem a plateia em trechos de "energia igual" (trechos mais
   longos no fundo, mais curtos na frente). Arredondar para os ângulos permitidos.
2. **Busca local discreta**: para cada splay, testar ±1 passo e aceitar a melhoria do custo;
   repetir até não haver melhoria. Ajustar o bumper em passos de 0,5°.
3. **Recozimento simulado (simulated annealing)** opcional para escapar de mínimos locais.
4. Custo = RMS do erro do alvo (seção 6) + penalidade de SPL fora da plateia (palco, teto)
   + penalidade por restrições violadas.

### Saída
Lista de ângulos por caixa, inclinação do bumper, trim, peso, ponto de içamento,
métricas antes/depois.

---

## 8. Interface (pt-BR)

1. **Biblioteca de caixas** — listar, cadastrar, editar, importar CSV/JSON, exportar, duplicar.
2. **Espaço** — editor de segmentos da plateia com tabela + arraste no desenho.
3. **Array** — escolher modelo, nº de caixas, trim, bumper, tabela de ângulos editável.
4. **Vista lateral** — desenho em escala com caixas, raios de mira, plateia e mapa de cor de SPL.
5. **Gráficos** — SPL × distância (por banda e banda larga), resposta de frequência em pontos escolhidos.
6. **Otimizar** — botão "Otimizar ângulos" com configuração do alvo.
7. **Relatório** — PDF com desenho, tabela de ângulos, peso, trim, métricas.
8. **Projetos** — salvar/abrir; arquivo `.lap.json` para levar entre web e desktop.

---

## 9. Validação

Testes obrigatórios no `core`:
- Fonte pontual única omnidirecional: −6 dB por dobro de distância (±0,1 dB).
- Duas fontes coerentes: posições de cancelamento batem com a teoria.
- Geometria: soma dos ângulos = mira da última caixa; altura do array correta.
- Absorção do ar: valores da ISO 9613-1 tabelados (20 °C, 50 %) a 1 kHz, 4 kHz, 8 kHz.
- Interpolação de polar: valores nos pontos medidos são exatos.
- Otimizador: com `GENERIC-LA12`, o desvio após otimizar é menor que o do array reto.
- **Comparação de referência**: o usuário fornece casos calculados no software do fabricante;
  guardar em `packages/core/test/fixtures/` e exigir diferença ≤ 2 dB na faixa 1–8 kHz.
