# Painel ASL · VDLP · GEM

Abra `index.html` no navegador (duplo clique). Funciona sem internet: a biblioteca de gráficos (`d3.min.js`, versão 7.9.0) está nesta pasta. As fontes vêm do Google Fonts quando há internet; sem internet a página usa as fontes do sistema.

## Como usar

1. Clique em **Abrir arquivos JSON** (ou arraste os arquivos para a página, ou cole o JSON com Ctrl/⌘+V).
2. A página reconhece cada arquivo pela estrutura:
   - ASL: tem `morfossintaxe`, `semantica` etc. (na raiz ou dentro de `linguistic_analysis`)
   - VDLP: tem `dimensoes_espaco_mental`
   - GEM: tem `gem.aje` / `gem.ire`
3. **Painel**: números principais da ASL, as 15 dimensões da VDLP e o resumo do GEM.
4. **Análise visual**: radar, circumplexo e triângulo temporal da VDLP; grafo de 4 camadas, eventos no tempo, rede de clusters e mapa de calor do GEM; gráficos dos 8 domínios da ASL.

Clique numa dimensão, num evento, cluster, fluxo ou caminho para ver os detalhes (cálculo, evidências, componentes).

Os arquivos são lidos só no navegador; nada é enviado para fora.

## Exemplo

A pasta `exemplos/` tem três JSONs **fictícios**, feitos só para mostrar o painel. A página abre com eles carregados e mostra um aviso enquanto estiverem na tela. Ao abrir um arquivo seu, o exemplo sai.
