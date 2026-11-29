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
