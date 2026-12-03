# Tools

Caixa de ferramentas estáticas publicada via GitHub Pages. As ferramentas executam seus cálculos e fluxos no navegador.

## Estrutura

- `index.html` — central de ferramentas
- `calculadora-credito/` — simulações e ofertas de crédito
- `calculadora-consorcio/` — comparações e planejamento patrimonial
- `templates/` — biblioteca e editor de mensagens comerciais
- `assets/tools.css` e `assets/tools-mark.svg` — identidade visual compartilhada

## Identidade visual

A navegação principal, a abertura das páginas, as cores e os controles básicos usam os tokens `--suite-*` e as classes `suite-*` de `assets/tools.css`. Ao criar outra ferramenta, reutilize a navegação e marque apenas a página ativa com `aria-current="page"`. Carregue a folha compartilhada após os estilos locais para manter os ajustes visuais por ferramenta.

As tabelas, os resultados, as abas e os formulários conservam a estrutura e o comportamento específicos de cada ferramenta. O Crédito mantém os temas Color, White e Black.

Para verificar localmente, rode `python3 -m http.server 8000` na raiz e abra `http://localhost:8000/`. Não é preciso instalar dependências para abrir o site.
