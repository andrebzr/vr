# Front-end VR Audio Predict — prompts para o Codex

Faça **um prompt por vez**, na ordem. Depois de cada um: confira na tela, faça commit.
Use `/new` entre as fases para começar com contexto limpo.

---

## F0 — Preparação
```
Leia AGENTS.md, a skill ui-design-system e abra a imagem
docs/design/referencia-ui.png. Descreva em detalhes o que você vê
na referência (layout, painéis, cores, componentes) e compare com
o front-end atual do apps/web. Liste quais telas e componentes
existem hoje, o que será reaproveitado e o que será refeito.
Proponha a lista de componentes e a ordem de implementação.
NÃO altere código ainda.
```

## F1 — Estrutura da aplicação
```
Use o agente ui_designer e a skill ui-design-system.
Implemente a estrutura base do VR Audio Predict igual à referência:
- tokens.css com as cores da skill, fontes Inter e JetBrains Mono
- barra superior: logo (public/logo-vr-audio.png), "Audio Predict",
  "Predição Acústica • Line Array", abas Projeto/Sistema/Array/
  Mapas/Resultados/Relatório, ícones de ajuda e configurações
- layout 3 colunas + barra de status inferior (ainda com "—" nos KPIs)
- componente Painel reutilizável (faixa de título, ícone ciano,
  recolher/expandir) e componente CampoNumerico (unidade, setas,
  vírgula/ponto)
- aba Mapas como tela inicial
Não altere packages/core nem packages/db. Gere prints em
docs/screenshots/ e compare com a referência.
```

## F2 — Coluna esquerda ligada ao estado
```
Use o agente ui_designer. Implemente os painéis da coluna esquerda
ligados ao estado do projeto (Zustand) e ao motor:
- Projeto: nome, local, data
- Recinto: tipo, largura, profundidade, altura, altura da plateia
  (ouvinte), inclinação da plateia, início e fim da plateia
- Sistema: modelo (da biblioteca do banco), quantidade, botão
  "Configurar Sistema…" que abre a aba Sistema. Subwoofer e
  Arranjo com selo "Em breve" e desabilitados.
- Condições de Cálculo: temperatura e umidade (usadas na absorção
  do ar). Terreno e Vento com selo "Em breve".
Toda mudança dispara recálculo (debounce 150 ms, Web Worker).
```

## F3 — Coluna direita: array e splay
```
Use o agente ui_designer. Implemente a coluna direita:
- Frequência / Métrica: métrica (SPL dB) e frequência (bandas de
  1/3 de oitava + banda larga)
- Array: quantidade, altura do trim, ângulo de apontamento (tilt)
- Botão primário "Otimizar ângulos" (chama o otimizador do core)
- Tabela de splay: # | Ângulo | Cobertura (m), conforme a skill;
  ângulos só com valores permitidos do modelo; linha selecionada
  destaca a caixa no desenho
- Subwoofers: painel com selo "Em breve"
```

## F4 — Visão lateral (seção) com dados reais
```
Use o agente ui_designer. Implemente a Visão Lateral em Canvas 2D
como na referência: eixo de altura e profundidade em metros, caixas
desenhadas em escala com a curvatura real, mapa de cor de SPL
calculado pelo motor no plano vertical (grade fina), perfil da
plateia, legenda em dB. Zoom, pan e "F" para enquadrar.
Aparece no painel inferior esquerdo e em tela cheia na aba
"Visão Lateral (Seção)" da área central.
Se faltarem dados da caixa, mostre o aviso no lugar do mapa.
```

## F5 — Barra de status e KPIs
```
Ligue a barra de status ao resultado do motor: estado (concluída/
calculando/erro com motivo), tempo de cálculo, SPL médio, máx, mín
na área da plateia, uniformidade (±dB com cor ok/warn/bad) e
cobertura. Valores em JetBrains Mono.
```

## F6 — Mapa 2D (planta) e Cobertura 3D
```
Use o agente ui_designer. Hoje o motor calcula só o corte vertical.
1. Mapa 2D – Planta: desenhe palco, plateia e posição dos arrays
   vistos de cima. O mapa de SPL só aparece quando o motor tiver
   cálculo horizontal; até lá, mostre a planta com o selo "Mapa de
   cobertura em breve".
2. Cobertura 3D: com @react-three/fiber, monte o recinto a partir
   dos parâmetros (piso, plateia inclinada, palco, paredes simples)
   e o line array com a curvatura real. Pinte a plateia com o SPL do
   corte vertical estendido na largura APENAS se o usuário ativar
   "Aproximação 2D", com aviso visível; caso contrário, sem cores.
Não invente dados de cobertura.
```

## F7 — Telas das outras abas
```
Use o agente ui_designer. Refaça no mesmo estilo:
- Sistema: biblioteca de caixas (cards, selo "Dados a confirmar",
  importar/exportar)
- Array: edição detalhada caixa a caixa
- Resultados: SPL × distância por banda, resposta em frequência no
  ponto clicado, tabela de pontos
- Projeto: salvar/abrir .vrp.json, recentes
- Relatório: prévia e exportar PDF com a logo
```

## F8 — Acabamento
```
Rode a skill release-check. Gere prints de todas as telas em
1920×1080 e 1366×768, compare com a referência e corrija
diferenças de espaçamento, alinhamento, cores e tipografia.
Teste o fluxo completo: criar projeto → recinto → sistema →
otimizar → salvar → reabrir → relatório.
```
