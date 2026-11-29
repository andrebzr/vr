---
name: ui-design-system
description: Use for any change in apps/web interface - screens, components, layout, colors, charts, interactions. Defines the visual identity and UX rules so the app is professional, consistent and easy to use.
---

# Design e usabilidade

## Princípio
Um técnico de PA precisa calcular um array em **menos de 1 minuto** sem ler manual.
Simples na frente, poderoso no "Avançado".

## Stack de UI
React + Tailwind CSS + shadcn/ui + Lucide icons. Gráficos: uPlot (rápido) ou Recharts.
Vista lateral: Canvas 2D (ou WebGL se precisar de desempenho).

## Tokens (em `apps/web/src/styles/tokens.css`, nunca valores soltos no código)
```
--bg: #000000;        /* preto VR Audio */        --panel: #0d0f12;     --panel-2: #15181d;
--border: #262a33;    --text: #e6e8eb;      --text-dim: #9aa1ad;
--accent: #00ccff;    /* ciano VR Audio */
--accent-hover: #33d6ff; --accent-dim: #00a3cc;
--ok: #2ecc71;        --warn: #f5b041;      --bad: #e74c3c;
--radius: 8px;        --space: 4px (escala 4/8/12/16/24/32)
Fonte UI: Inter. Números/ângulos: JetBrains Mono (tabular).
```
Mapa de SPL: escala perceptualmente uniforme (turbo ou viridis), com legenda em dB sempre visível.

## Marca VR Audio
- Logo: `apps/web/public/logo-vr-audio.png` (ciano sobre preto).
- Usar no topo da barra lateral, na tela inicial, na tela "Sobre" e no cabeçalho do relatório PDF.
- Cor de destaque única: ciano #00CCFF. Usar com moderação: botão principal, seleção,
  item ativo, curva principal do gráfico, raio de mira das caixas.
- Nunca colocar texto ciano pequeno sobre fundo claro (contraste ruim); no PDF (fundo branco)
  usar #0099cc para textos.
- Ícone do app desktop (Tauri) gerado a partir da logo: `pnpm tauri icon apps/web/public/logo-vr-audio.png`.

## Layout
- Barra lateral fina: Projeto, Espaço, Sistema, Resultado, Biblioteca, Configurações.
- Centro: vista lateral grande (zoom/pan, régua em m, grade opcional).
- Direita: painel recolhível com controles da etapa.
- Rodapé: métricas (desvio frente-fundo com cor ok/warn/bad, peso, altura, SPL médio).

## Fluxo assistente
1. **Espaço** — início/fim da plateia, trim, sentado/em pé. Editável no desenho e em campos.
2. **Sistema** — cards de caixa (foto, peso, ângulos) + quantidade.
3. **Resultado** — botão "Otimizar" grande; tabela de ângulos com +/−; gráfico SPL × distância.
Avançado (recolhido): bandas, curva-alvo, restrições, sub-fontes, clima, reflexões.

## Regras de UX
- Tudo em pt-BR, com unidades sempre visíveis (m, °, kg, dB).
- Recalcular em tempo real com debounce; mostrar indicador "calculando".
- Nunca bloquear a interface: cálculo sempre no Web Worker.
- Validação inline com mensagem clara ("O fim da plateia deve ser maior que o início").
- Desfazer/refazer (Ctrl+Z / Ctrl+Y) em toda edição.
- Atalhos: Ctrl+S, Ctrl+O, O (otimizar), F (enquadrar desenho).
- Tooltips explicando termos técnicos (splay, trim, bumper).
- Funcionar bem a partir de 1366×768; acessível (contraste AA, foco visível, teclado).
- Estados vazios com orientação ("Cadastre sua primeira caixa").

## Antes de entregar
- Prints de cada tela alterada em `docs/screenshots/` (Playwright).
- Conferir consistência com os tokens; nada de cor hardcoded.
