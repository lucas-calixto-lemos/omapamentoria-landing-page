# O MAPA Mentoria: landing page

Site estático feito com **Astro 7 + TypeScript + CSS com tokens**, sem framework de UI nem biblioteca de animação.
Nesta etapa a página tem duas seções: **Hero** e **Aprovados** (layout de 2026-12-30). **O que é** e **Vídeo** estão fora da página por enquanto, com o código guardado. A estrutura já está pronta para receber as próximas.

---

## Rodar

Requisitos: Node 22.23 ou mais recente (testado no 24).

```bash
npm install
npm run dev          # http://localhost:4321  (atualiza sozinho ao salvar)
```

| Comando             | O que faz                                                                    |
| ------------------- | ---------------------------------------------------------------------------- |
| `npm run dev`       | servidor de desenvolvimento com recarregamento automático                    |
| `npm run build`     | checagem de tipos (`astro check`) + build de produção em `dist/`             |
| `npm run preview`   | serve o `dist/` **com os cabeçalhos de segurança/CSP de produção**           |
| `npm run lint`      | ESLint (inclui regras de acessibilidade) + Prettier em modo verificação      |
| `npm run format`    | formata o código                                                             |
| `npm test`          | testes unitários (Vitest)                                                    |
| `npm run test:e2e`  | testes no navegador (Playwright) contra o build. Rode `npm run build` antes. |
| `npm run check:all` | lint + unit + build + e2e (o mesmo que a CI roda)                            |

Na primeira vez, instale o navegador dos testes com `npx playwright install chromium`.

---

## Publicação (GitHub Pages)

O site está em <https://lucas-calixto-lemos.github.io/omapamentoria-landing-page/>.

- **Como publicar:** é automático. Cada push na `main` roda `.github/workflows/deploy.yml`, que verifica (lint e testes), monta o site e publica. Também dá para rodar na mão, na aba **Actions** do GitHub → "Publicar no GitHub Pages" → **Run workflow**.
- **Subpasta:** no Pages o site fica em `/omapamentoria-landing-page/`. O workflow passa `SITE_URL` e `SITE_BASE` para o build, e o Astro ajusta todos os endereços. Sem essas variáveis (dev, testes, CI), o site fica na raiz. Arquivos de `public/` no HTML usam `import.meta.env.BASE_URL` (ver `Base.astro`).
- **Ativação (uma vez só):** em Settings → Pages → Source, escolher **GitHub Actions**.
- **Limite do Pages:** ele ignora o `_headers` gerado no build, então alguns cabeçalhos de segurança da tabela abaixo não valem lá. A CSP continua, porque o Astro também a coloca no próprio HTML. Para o site oficial, Netlify, Cloudflare Pages ou Vercel respeitam o `_headers`.
- **Domínio próprio:** defina `SITE_URL` com ele e tire `SITE_BASE` do workflow.

## Estrutura

```
src/
├─ config/                 ← O QUE MUDA COM FREQUÊNCIA FICA AQUI
│  ├─ content.ts           todos os textos
│  ├─ approved.ts          lista de aprovados (nome, curso, instituição, foto)
│  ├─ links.ts             destinos de TODOS os botões (pendentes = PENDING)
│  ├─ sections.ts          ids das seções (âncoras)
│  └─ security.ts          CSP e cabeçalhos HTTP (fonte única)
├─ styles/
│  ├─ tokens.css           cores, tipografia, espaçamentos, durações, z-index
│  └─ global.css           reset e regras globais
├─ lib/                    utilitários sem visual
│  ├─ motion.ts            loop único de scroll (rAF) + prefers-reduced-motion
│  ├─ spotlight.ts         "vídeo em destaque escurece o resto"
│  └─ destination.ts       traduz um destino de links.ts em <a>/<button>
├─ components/             peças reutilizáveis
│  ├─ Button.astro         botão ÚNICO do site (hover: cresce e afasta os vizinhos)
│  ├─ ApprovedCard.astro   card de aprovado (versões `framed` e `full`)
│  ├─ NavLink.astro        link de texto do menu
│  ├─ Nav.astro + nav.ts   barra fixa no topo (logo, links, Área do aluno, Fazer a mentoria) + menu mobile
│  ├─ Section.astro        invólucro de TODA seção (id + véu de escurecimento)
│  ├─ HorizontalScroller.astro + horizontal-scroller.ts + horizontal-scroll-logic.ts
│  ├─ bot/                 bot flutuante (fantasminha): desenho, expressões e movimento.
│  │                       Guia de uso em bot/README.md; galeria no dev em /dev/bot
│  ├─ brand/MapMosaic.astro   mosaico de fundo (arte do cliente vetorizada em mosaic-art.ts)
│  └─ map3d/               mapa 3D (CSS 3D): Map3D.astro, MapPanel.astro (recursivo),
│                          map-art.ts (geometria da arte), map3d.ts (abrir, mouse)
├─ sections/               uma pasta por seção, isolada
│  ├─ hero/                Hero.astro + hero.motion.ts (profundidade da foto + parallax de mouse)
│  │                       + hero-bot.ts (o bot nasce à esquerda e vai passear à direita)
│  ├─ ponte-mapa/          MapBridge.astro: o mapa 3D na divisa Hero / faixa de aprovados
│                          (FORA da página por enquanto; guardado para reposicionar)
│  ├─ aprovados/           Aprovados.astro + marquee.ts (corrente sem fim) + card-tilt.ts (inclinação 3D no hover)
│  │                       (VariantSwitch.astro está fora de uso desde 2026-12-31)
│  ├─ o-que-e/             OQueE.astro
│  └─ video/               VideoSection.astro + video.ts
├─ assets/                 imagens/vídeo JÁ PROCESSADOS (o Astro gera AVIF/WebP)
├─ layouts/Base.astro      <head>, fonte, skip-link
└─ pages/index.astro       a página = lista ordenada de seções
tests/unit/                regras puras (scroll horizontal, destaque, links, segurança, profundidade,
                           parallax de mouse, mapa 3D)
tests/e2e/                 comportamento no navegador real (desktop + celular + movimento reduzido)
scripts/media/             pipeline reproduzível da foto (Python) e do vídeo (ffmpeg)
```

**Regras do projeto (integridade conceitual):**

1. **Textos** só em `config/content.ts`. **Destinos** só em `config/links.ts`. **Valores visuais** só em `styles/tokens.css`.
2. Toda seção usa `<Section>` e fica em `src/sections/<nome>/`. Uma seção não importa nada de outra.
3. Tudo que é clicável usa `<Button>` ou `<NavLink>`, que resolvem o destino por `action`. Nunca escreva um `href` solto.
4. Comportamento em `.ts` ao lado do componente. Regras de decisão em funções **puras**, com teste unitário.
5. Animação só com `transform`/`opacity`. Leitura de scroll só via `onScrollFrame` (um listener para o site todo).

---

## Como criar uma nova seção (passo a passo)

Exemplo: "Como funciona".

1. **Id:** em `src/config/sections.ts` já existe `comoFunciona`. Para uma seção nova, adicione o id ali. Quando a seção estiver pronta, inclua o id em `BUILT_SECTIONS`.
2. **Textos:** adicione um bloco `comoFunciona: { ... }` em `src/config/content.ts`.
3. **Componente:** crie `src/sections/como-funciona/ComoFunciona.astro`:

   ```astro
   ---
   import Section from '../../components/Section.astro';
   import { CONTENT } from '../../config/content';
   import { SECTION_IDS } from '../../config/sections';
   ---

   <Section id={SECTION_IDS.comoFunciona} class="how">
     <h2>{CONTENT.comoFunciona.title}</h2>
   </Section>
   <style>
     .how {
       z-index: var(--z-section);
       background: var(--color-white);
       padding: calc(96 * var(--dpx)) var(--gutter);
     }
   </style>
   ```

   - Use só variáveis de `tokens.css`. Medidas do design em "px do design": `calc(N * var(--dpx))`.
   - Fundo **opaco** e `z-index: var(--z-section)`, para ficar sobre o fundo das seções anteriores.
   - O véu que escurece quando o vídeo está em destaque já vem do `<Section>`. Não precisa de código.

4. **Página:** importe e posicione em `src/pages/index.astro`.
5. **Links:** em `src/config/links.ts`, troque o `PENDING` do item de menu por `{ kind: 'section', id: SECTION_IDS.comoFunciona }`. Atualize a lista esperada em `tests/unit/links.test.ts`.
6. **Comportamento (se houver):** `src/sections/como-funciona/algo.ts`, chamado por um `<script>` no componente. Lógica de decisão em função pura + teste em `tests/unit/`.
7. Rode `npm run check:all`.

---

## Botões sem função (pendentes)

Ficam em `src/config/links.ts` como `PENDING`. Eles renderizam `<button type="button">` com visual e hover completos. O clique não navega, não pula para o topo e não gera erro.

| Onde      | Botão                                   | Chave            |
| --------- | --------------------------------------- | ---------------- |
| Hero      | Fazer a mentoria (vai abrir o WhatsApp) | `heroPrimary`    |
| Navegação | O que é                                 | `navWhatIs`      |
| Navegação | Como funciona                           | `navHowItWorks`  |
| Navegação | Plataforma                              | `navPlatform`    |
| Navegação | Resultados                              | `navResults`     |
| Navegação | Quem somos                              | `navAbout`       |
| Navegação | Área do aluno                           | `navStudentArea` |
| Navegação | Fazer a mentoria                        | `navJoin`        |

Já definidos: "Assistir vídeo completo" (Instagram, nova aba), "Início" e o ícone (topo), "O que é" (seção 2).

Para definir um destino, troque `PENDING` por `{ kind: 'external', href: 'https://...' }` ou `{ kind: 'section', id: ... }`.

---

## Decisões importantes (e por quê)

- **Astro, site estático:** a página envia pouco JavaScript, não há servidor para atacar e a hospedagem é barata e simples.
- **Escala `--dpx`:** o design tem 1366 px. No desktop tudo é medido em "px do design" e acompanha a largura da tela, preservando as proporções do print. Tablet e celular redefinem os tokens.
- **Roda do mouse suavizada, sem biblioteca** (`lib/smooth-scroll.ts`, pedido do cliente): cada clique da roda move um alvo e a página desliza até ele (~0,3 s). Teclado, barra, âncoras, toque e movimento reduzido continuam nativos. A roda já usada pelo retângulo da seção 2 é respeitada. Todos os efeitos leem a posição num único `requestAnimationFrame`.
- **Profundidade do Hero com duas camadas:** o cenário fica fixo na moldura e os estudantes (recortados) sobem ao rolar. A camada dos estudantes continua abaixo da moldura (`FOOTROOM`). Um teste garante que a subida máxima é sempre menor que essa sobra, para nunca abrir vão.
- **Destaque do vídeo:** o vídeo entra "em destaque" ao ocupar 80% do espaço que pode ocupar na tela e sai abaixo de 55%. A diferença evita piscar.
- **Hover de botões e links da barra:** o elemento cresce um pouco e os vizinhos se afastam (10 px; os de antes para a esquerda, os de depois para a direita), com o afastamento mais lento (480 ms). Os valores ficam nos tokens `--btn-*` e valem para os dois. Só `transform` (fluido, sem recalcular o layout). Nos botões, a regra é global em `Button.astro` e vale para qualquer irmão do botão. A antiga cortina de cores invertidas saiu a pedido do cliente (2026-12-30).
- **Vídeo:** o original era HEVC com 48,6 MB, formato que vários navegadores não tocam. Agora há AV1 (~6 MB, 1600 px) com H.264 de fallback e uma versão 960 px para celular. O vídeo só baixa perto da tela e pausa fora dela. Tem botão de pausa (WCAG 2.2.2).
- **Mapa 3D em CSS 3D, sem three.js:** são só planos dobrados. Transforms 3D do navegador resolvem sem dependência nova, com nitidez de vetor. Os 4 painéis são encadeados (cada um gira na emenda com o anterior), então uma variável (`--fold`) abre o mapa como sanfona. As cores da arte são variáveis CSS, com sete paletas (`palette`): `sober` (em uso: branco, cinzas-azulados e marinho, avenidas finas, pin no azul do logo), `vivid` (claro, azuis fortes, avenidas vermelhas), `mid` (azul médio), `navy` (escuro), `brand` (azuis claros), `classic` (verde/terra/amarelo da referência do cliente) e `warm` (creme/laranja/vermelho).
- **Sem curvas decorativas:** as curvas azuis em canvas ("linha viva") saíram a pedido do cliente em 2026-12-30. O código está no commit `75231bc` (`src/components/living-line/`), caso se queira voltar a elas.
- **Mosaico fora da página (temporário):** em 2026-12-30 o cliente pediu para tirar o mosaico (o cinza do Hero e o marinho de "O que é"). Só os usos foram comentados em `Hero.astro` e `OQueE.astro`; componente, arte vetorizada, script e testes continuam no projeto.
- **"O que é" e Vídeo fora da página (temporário):** em 2026-12-30 o cliente pediu só Hero + aprovados. Os usos foram comentados em `index.astro`, os ids em `BUILT_SECTIONS` (`config/sections.ts`) e o destino de `navWhatIs` voltou a `PENDING`; componentes, mídia e testes continuam no projeto. Nos testes no navegador, `WHAT_IS_ON_PAGE` e `VIDEO_ON_PAGE` desligam as checagens delas.
- **Mapa 3D fora da página (temporário):** em 2026-12-30 o cliente pediu para tirar o mapa por enquanto, guardando tudo para reposicioná-lo. Ele só saiu do `index.astro` (linhas comentadas); componente, ponte, paletas e testes continuam no projeto. Nos testes no navegador, `MAP_ON_PAGE` (em `tests/e2e/page.spec.ts`) desliga as checagens do mapa.
- **Ponte do mapa:** cada seção isola o seu empilhamento, então o mapa não pode morar dentro do Hero e passar por cima da seção seguinte. Ele fica numa faixa de altura zero entre as duas (`sections/ponte-mapa`), e as duas reservam metade de `--map-h`. Hoje a seção seguinte é a faixa de aprovados; "O que é uma mentoria?" vem depois dela. Enquanto o mapa está fora da página, a faixa de aprovados não reserva a metade dela: ao trazer o mapa de volta para ali, some `var(--map-h) / 2` ao padding do topo em `Aprovados.astro`.
- **Mosaico do cliente em vetor:** os PNGs enviados (cinza e azul, mesma geometria; originais em `scripts/media/mosaic/`) foram vetorizados por `scripts/media/vectorize_mosaic.py` em `src/components/brand/mosaic-art.ts` (~18 KB, nítido em qualquer tela). A colocação reproduz a print de referência: a imagem foi encaixada nos pixels da print (99% de correspondência) e aparece girada −39,75°, sem esmaecer, cortada à esquerda. Cinza no Hero; na seção 2 (hoje com fundo marinho) vai a mesma geometria em tons de marinho derivados do azul (`MOSAIC_NAVY`; o azul do cliente continua disponível como `variant="blue"`). Ela usa a mesma grade, alinhada na página (é a continuação do cinza). Os dois rolam sem fim na diagonal das colunas (~28 px/s): a arte se repete a cada 202,67 px na vertical, então uma faixa de 5 linhas é repetida e só um `transform` anda (GPU, sem redesenhar). Pausam juntos fora da tela e param com movimento reduzido (`mosaic-layout.ts`).
- **Layout de 2026-12-30 (nav, Hero, Aprovados):** medidas em px reais com `clamp`, nos tamanhos usuais de landing pages: container de 1280 px, barra de 80 px, links de 16 px, título do Hero de até 76 px, subtítulo de até 22 px, botões em pílula (54 px no Hero, 42 px na barra). As seções seguintes ainda usam a escala `--dpx` do Canva. A foto do Hero é montada por `--students-scale` e `--students-lift` (iguais às constantes de `hero.motion.ts`; um teste confere que a subida ao rolar nunca abre vão na base).
- **Foco no hover (`lib/focus-blur.ts`):** com o mouse sobre um botão "Fazer a mentoria" (Hero e barra; marcados com `focusBlur` no `<Button>`), o resto da página desfoca de leve (1,5 px, 600 ms) e só o elemento fica nítido. Esses botões também crescem mais (8%, contra 5% dos outros) e afastam mais o que está em volta, nos dois eixos (16 px para os lados, 12 px para cima e para baixo; a barra fixa não se move). O afastamento usa a propriedade `translate`, que se soma aos `transform` existentes. Como `filter` num ancestral desfocaria o próprio elemento, o script desfoca os irmãos de cada nível do caminho até o `<body>`. Usa Web Animations (não `transition`) para não apagar as transições que esses elementos já têm, e volta do ponto em que estava se o mouse sair no meio. Só com mouse e sem movimento reduzido.
- **Primeira tela do Hero: a borda corta a foto de propósito:** sem rolar, a borda de baixo da tela corta o painel na altura dos rostos da fileira da frente, para mostrar que há mais página (pedido do cliente). O tamanho da foto (`--hero-panel-w` em `tokens.css`) segue a altura da tela para o corte cair sempre no mesmo ponto: cabeças + 70% do painel (`--hero-fold-cut`), contando tudo acima da foto (`--hero-above-photo`). Limites: 1200 px, a largura da tela com espaço para os xis da esquerda, e nunca menos que 560 px. Em telas largas e baixas o limite é a largura e aparece mais do painel. No celular a foto segue a largura.
- **Retângulo do Hero mais largo que a foto:** o retângulo azul é desenhado com `--hero-panel-wide` (a largura base mais 16% da altura dele de cada lado, sem passar das margens da página). Altura, foto dos estudantes e o corte da primeira tela continuam calculados pela base (`--hero-panel-w`). No celular não há extensão.
- **"MAPA" da headline com as letras do logotipo: desligado** (o cliente testou em 2026-12-31 e preferiu a fonte do site; tudo continua no projeto, `LOGO_MAPA = true` em `Hero.astro` mostra de novo): o cliente só tem o logo em PNG, então `scripts/media/vectorize_mapa.py` vetoriza localmente a palavra a partir de `scripts/media/mapa/logo-preto.png` e gera `src/components/brand/mapa-wordmark.ts`. Na tela, o desenho tem a altura das maiúsculas da fonte do título e a cor dele; a palavra continua no HTML (oculta) para leitores de tela e buscadores.
- **Xis do Hero: fora da página por enquanto** (pedido do cliente, 2026-12-30). O código continua em `Hero.astro`: troque `SHOW_X` para `true` para voltar a 4ª versão, descrita a seguir.
- **Xis do Hero (4ª versão):** preenchem todo o espaço livre dos dois lados do painel, em grade (a dos 3 xis do print: passo 11,9 × 11,4 em `--x-unit`), do topo à base do painel; nada em cima nem embaixo. Cada bloco (`.hero__xfill`) é cortado em colunas e linhas inteiras com `round()` do CSS, então a quantidade de colunas acompanha o espaço de cada tela, sem xis cortados nem rolagem lateral (no celular sobra 1 coluna). O HTML tem 12 colunas de sobra por lado. Cada xis tem um tom só: em degraus, do azul do logo, colado na foto, ao azul-claro do fim de "aprovação", para fora (`hero__xt-0` a `4`). As versões anteriores estão comentadas em `Hero.astro`.
- **Giro dos xis:** de tempos em tempos um xis gira 45° rápido (~250 ms), fica como cruz ~1,2 s e gira mais 45°, voltando a ser xis. Um de cada vez, numa ordem fixa que alterna os lados, com intervalos desiguais, num ciclo de 36 s. Giram 14 xis escolhidos nas 3 colunas mais perto da foto (`SPIN_L`; o lado direito é o espelho de cima para baixo). Só CSS (`hero-x-spin` em `Hero.astro`); o giro fica num `<g>` em volta de cada `<use>`, senão o xis sai do lugar. Parado com movimento reduzido.
- **Xis decorativos do Hero:** a arte do cliente (PNG em `scripts/media/x/`) foi vetorizada por `scripts/media/vectorize_x.py` em `src/components/brand/x-art.ts` (forma simetrizada, 96,7% de correspondência com o original). Dois grupos (4 no canto de cima/esquerda, 3 no de baixo/direita) presos aos cantos do painel, nas posições do print, em unidades da altura do painel (`--hero-x-unit`). Como os xis de baixo passam do painel, a corrente de aprovados fica mais longe (`--hero-x-below`).
- **Bot fora da página por enquanto** (pedido do cliente, 2026-12-30): `SHOW_BOT` em `Hero.astro` (e `BOT_ON_PAGE` nos testes). Tudo continua no projeto; a galeria do dev (`/dev/bot`) segue funcionando.
- **Bot no Hero (`sections/hero/hero-bot.ts`):** a cada carregamento ele nasce à esquerda do título, espera ~2,5 s, desce em curva por baixo do botão e passeia à direita a cada 3,5 a 6,5 s. Fica atrás do texto, do botão e da turma (`z-index` negativo dentro da seção) e não recebe clique. As medidas saem do layout real, então vale para qualquer tela. Pausa fora da tela; com movimento reduzido fica parado à direita. É só visual por enquanto. Exceção à regra 5: além de `transform`, o contorno do SVG é redesenhado a cada quadro (é o que faz o rastro ondular).
- **Card de aprovado 3D (2026-12-31, referência do cliente):** variante `3d` de `ApprovedCard.astro`: um contorno arredondado só, sem degraus. **A base atrás da face (a espessura) está desligada** a pedido do cliente (`SHOW_BASE = false` no componente; a face ocupa o card todo). Com ela ligada, a base ocupa o card todo (azul escuro #004FA8 à esquerda até ciano #0098EE à direita) e a face fica dentro dela, encostada em cima, deixando 5 u à esquerda, 7 u à direita e 14 u embaixo (a espessura). Face em degradê de azuis puros, um pouco mais escuros que a referência a pedido do cliente (#00AEFF em cima/esquerda até #0074E8 embaixo/direita; contraste do texto no comentário do componente). Nome em branco; curso em azul-claro e instituição em branco, maior, na mesma linha. As versões `framed` e `full` continuam no componente (fora de uso).
- **Hover num estudante:** o card cresce 5% e inclina até 5°, devagar e suave (o ponto sob o mouse vai para trás; `card-tilt.ts` escreve `--rx`/`--ry` e uma transição de 650 ms leva o card até lá), e recebe um brilho largo, esfumado e bem transparente que atravessa o card (0,9 s). Sem sombra (o 3D é só de cor chapada). Os vizinhos se afastam como nos botões (`translate`, também entre a lista original e as cópias), e a corrente entra em câmera lenta. A faixa tem uma folga vertical (`--approved-room`, devolvida com margem negativa) para o card crescer sem ser cortado. Só com mouse e sem movimento reduzido.
- **Corrente de aprovados:** a lista original é a única que o leitor de tela lê. `marquee.ts` cria cópias decorativas (`aria-hidden`; não `inert`, para o hover dos cards valer nelas) só o necessário para cobrir a tela, e a trilha anda a largura de uma lista em velocidade fixa (40 px/s), recomeçando sem emenda. Com o mouse sobre um estudante entra em câmera lenta (12% da velocidade, com a troca suave nos dois sentidos); pausa com foco de teclado (WCAG 2.2.2) e fora da tela. Com movimento reduzido ou sem JS, a faixa vira uma rolagem lateral comum. Para incluir mais gente, basta `config/approved.ts`.
- **Grade de linhas finas (2026-12-31, referência do cliente, como no site da Stripe):** duas linhas verticais do fim da barra ao fim da página, por fora do painel da foto do Hero com um respiro (`--grid-gap`, até 20 px), e linhas horizontais de ponta a ponta embaixo da barra e em volta da faixa de cards. Como nas prints de referência, nenhum retângulo encosta numa linha (por isso não há linha na base do Hero). Cinza bem claro (`--color-grid-line`), sempre no fundo (imagem de fundo e `box-shadow` interna), sem mexer no layout e sem entrar na frente de nada. Regras em `src/styles/grid.css` (a da faixa, em `Aprovados.astro`). **São duas versões do design** (o cliente aprova uma no fim do projeto; nenhuma pode ser descartada): tudo o que é só da versão com grade fica atrás de `html[data-grid]` (classes `.grid-only` e `.grid-glass` em `grid.css`); sem o atributo, a página é a versão sem grade, intacta. Na versão com grade, a corrente de aprovados perde as pontas esmaecidas e os cards vão até a borda da tela. Um vidro fosco por fora das linhas verticais (glassmorphism: `backdrop-filter` com desfoque e um véu branco que some na borda; `.approved__glass`, sem pegar cliques) foi testado e desligado a pedido do cliente (`STRIP_GLASS = false` em `Aprovados.astro`). A faixa azul-marinho do Hero até as laterais, com o mesmo vidro, foi testada e desligada a pedido do cliente (`HERO_BLEED = false` em `Hero.astro`; o retângulo fica no tamanho de sempre). **Ligar/desligar:** no site publicado vale `GRID_ON` em `src/config/grid.ts` (hoje ligada). No `npm run dev`, clicar no "O" do logo da barra liga e desliga (`GridSwitch.astro`, que não entra no build); a escolha fica salva no navegador.
- **Zoom que acompanha as animações de "O que é" (2026-12-31, em teste):** no close do começo o vídeo fica um pouco menor (0,93×); conforme o desenho se fecha no centro, ele aproxima devagar (mentoria até 1,24×, cursinho até 1,08×, cuja cena final é mais larga). A curva foi medida quadro a quadro e suavizada (`npm`-free: `python -I scripts/media/zoom_curves.py <cursinho.mp4> <mentoria.mp4>` gera `zoom-curves.ts`); `zoom.ts` segue o tempo do vídeo com mais uma suavização por quadro e salta junto com o corte do loop. Textos maiores na mesma versão.
- **Fade de entrada (2026-12-31):** o Hero entra com fade só em CSS, na primeira pintura (título, subtítulo, botões e foto em sequência; `Hero.astro`). O resto entra na primeira vez que aparece na tela: basta pôr `data-reveal` no elemento (`data-reveal="2"` atrasa 2 × 90 ms), e `src/lib/reveal.ts` cuida do resto. Só esconde o que está abaixo da tela quando o script roda (nada pisca), usa opacidade e `translate` (sem mexer no layout) e não faz nada com "reduzir movimento" ou sem JS. **Toda seção nova deve marcar seus blocos com `data-reveal`.** Medido no build: abre em ~0,2 s numa conexão boa; em 4G lenta com CPU 4× mais lenta, primeira pintura em ~1 s e maior elemento em ~2 s.
- **"O que é", 4ª versão (em uso, 2026-12-31)** (`MentoriaSplit.astro`, mesmo `swap.ts` sem o modo miniatura): mais larga que a grade (até 1480 px), "Mentoria ≠ / Cursinho" à esquerda com os textos curtos (`compare.short`) e, só em Mentoria, "Conhecer mentores" (destino pendente: `meetMentors` em `config/links.ts`) com as fotinhas (**placeholders**, `config/mentors.ts` e `src/assets/mentores/`). A animação, grande, fica à direita e passa por baixo do toggle e um pouco do texto. Troca: o vídeo de fora some com leve recuo e o novo entra crescendo de leve, já do 1º quadro.
- **"O que é", 3ª versão (guardada, 2026-12-31): vídeo grande ↔ miniatura** (`MentoriaSwap.astro` + `swap.ts`; a pílula do toggle em `pill.ts`, compartilhada com a 2ª). Fundo branco, título "Cursinho ≠ Mentoria" à esquerda, nome do modo sobre o texto, o vídeo do modo aberto no meio e o do outro em miniatura no canto (parado na cena final); toggle embaixo. Sem divisor, sem borda esfumada e loop direto (atributo `loop`), a pedido do cliente. Na troca, o vídeo grande encolhe até o canto e a miniatura cresce até o lugar dele (só `transform`; o `multiply` fica na caixa do vídeo para um não tampar o outro quando se cruzam); o vídeo novo começa do 1º quadro ao terminar de crescer. Clicar na miniatura também troca.
- **"O que é", 2ª versão (guardada, 2026-12-31): toggle Mentoria | Cursinho** (`MentoriaModes.astro` + `modes.ts`). Fundo azul do MAPA e divisor com degrau preenchido no topo (`NotchDivider variant="fill"`, sem a linha cinza). O modo aberto é um painel branco até a lateral da tela (texto + animação); o outro vira uma coluna com margem e a cena final em miniatura (no celular, o nome na vertical). A troca só anima a largura dos painéis e a margem do da esquerda (a soma é constante: o conjunto desliza); o conteúdo tem sempre a largura do painel aberto e só é recortado, sem se reorganizar. A pílula do toggle estica e achata de leve no meio do caminho (Web Animations). Abas acessíveis (setas, Home/End, painel fechado `inert`). Raio dos cantos maior que o do resto do site, só aqui. **Texto "quadradinho"** (`src/lib/tidy-rag.ts`): sem justificar, mede as palavras e escolhe a largura da caixa em que a quebra de linhas deixa as linhas mais parecidas; sem JS, `text-wrap: pretty`.
- **1ª versão (guardada, fora da página): "O que é" = Cursinho ≠ Mentoria (2026-12-31, design do cliente):** `src/sections/cursinho-mentoria/`. Duas colunas (texto + animação). As animações tocam juntas como um GIF (`compare-loop.ts`): mesmo tamanho de arquivo em segundos (a de 9 s ganha o último quadro repetido até 10 s), realinhamento se uma escorregar, fade para o branco do fundo antes de recomeçar e fade de volta no primeiro quadro. Sem moldura: bordas esfumadas (`mask-image`) e `mix-blend-mode: multiply`, para parecerem parte do fundo. Só baixam perto da tela e pausam fora dela; botão de pausa discreto (WCAG 2.2.2); com "reduzir movimento" não tocam e mostram a cena final. O divisor com degrau no topo (`NotchDivider.astro`) está EM TESTE (`SHOW_DIVIDER` na seção). A versão antiga de "O que é" (`sections/o-que-e/`) continua guardada, fora da página.
- **Cards de aprovados: versão 3d escolhida.** O antigo atalho do "O" do logo que alternava as versões (`VariantSwitch.astro`) está fora de uso, guardado; o site usa a constante `VARIANT` de `Aprovados.astro`.
- **Fonte (em uso: Poppins):** a chave `BRAND_FONT` em `astro.config.ts` escolhe entre `poppins` (a fonte do início do projeto, de volta em 2026-12-30 para testar "MAPA" em maiúsculas) e `montserrat` (descrita a seguir, que continua instalada). O resto do site usa só a variável `--font-brand`.
- **Fonte `montserrat`:** Montserrat Alternates (minúsculas) + Montserrat (maiúsculas, "w", "y" e "z"), locais (pacotes `@fontsource`, licença OFL), numa família só via `unicode-range`: a combinação gratuita mais próxima da Codec Pro do design (paga, sem arquivos no projeto; ver `astro.config.ts` para trocar quando houver licença web), servida pela API de fontes do Astro, com fallback de métricas ajustadas (sem "pulo" de layout). Nada é carregado do Google.

---

## Mídia (foto e vídeo)

Ver [`scripts/media/README.md`](scripts/media/README.md). Resumo:

- **Foto:** `photo_pipeline.py` recorta os estudantes com BiRefNet (rembg) e preenche o cenário com LaMa. Tudo roda localmente. Gera `src/assets/hero/{students.png, scene.png, geometry.json}`. Depois, `remove_person.py` lê `students.png` e grava `students-hero.png` (o arquivo usado na página) sem o estudante de braço cortado do canto superior esquerdo, com a máscara em `scripts/media/masks/` (gerada localmente com SAM). Hoje o fundo do Hero é um painel de cor sólida; `scene.png` fica guardado caso se queira voltar ao cenário.
- **Aprovados:** `approved_photos.py` recorta a pessoa das artes "APROVADO(A)" do Instagram e grava com fundo transparente em `src/assets/aprovados/`. O fundo é a cor `--color-photo`.
- **Vídeo:** `npm run media:video -- "<vídeo original>"` (precisa de ffmpeg).
- **Animações Cursinho ≠ Mentoria:** `npm run media:loops -- "<animacao_cursinho.mp4>" "<animacao_mentoria.mp4>"` (precisa de ffmpeg) gera AV1 + H.264 em dois tamanhos e as capas (primeiro e último quadro) em `src/assets/cursinho-mentoria/`. Os originais ficam fora do projeto.
- Os **originais** (foto, vídeo, prints do Canva) ficam **fora do git**. Só as versões otimizadas são versionadas.

---

## Segurança

Pesquisa base: OWASP Top 10:2025, OWASP HTTP Headers Cheat Sheet e OWASP CSP Cheat Sheet.

**O que está protegido hoje:**

| Risco (OWASP)                           | Medida                                                                                                                                                                         |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| XSS / injeção (A05)                     | CSP sem `unsafe-inline`/`unsafe-eval`, com hashes gerados pelo Astro. Astro escapa o conteúdo. ESLint proíbe `innerHTML` e `set:html`.                                         |
| Configuração incorreta (A02)            | Cabeçalhos: CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, `CORP`, HSTS. Fonte única: `src/config/security.ts`. O build gera `dist/_headers`. |
| Clickjacking                            | `frame-ancestors 'none'` + `X-Frame-Options: DENY`.                                                                                                                            |
| Cadeia de dependências (A03)            | Poucas dependências, `package-lock.json`, `npm audit` na CI, Dependabot. `overrides` corrige falhas em subdependências do `svgo`.                                              |
| Links externos (tabnabbing / vazamento) | Todo link externo sai de `links.ts` com `rel="noopener noreferrer"`. Teste garante HTTPS.                                                                                      |
| Terceiros / privacidade                 | Nenhum script, fonte ou vídeo de terceiros. Fotos e vídeo sem metadados (EXIF/GPS, data, aparelho).                                                                            |
| Segredos                                | Nenhum segredo no projeto. `.env` no `.gitignore`. `.env.example` documenta. Variáveis `PUBLIC_*` vão para o navegador, então nunca coloque segredo nelas.                     |

**Hospedagem:** o arquivo `_headers` funciona em **Netlify** e **Cloudflare Pages**. Em outra hospedagem (Vercel, Nginx…), traduza `src/config/security.ts` para o formato dela. Teste com `npm run build && npm run preview`, que já serve os mesmos cabeçalhos. Depois do deploy, confira em securityheaders.com.

### Checklist para quando houver formulário ou coleta de dados

Isso mudará a natureza do projeto: passa a haver **dados pessoais** e, provavelmente, **servidor**.

**Técnico**

- Valide e sanitize **no servidor** (a validação no navegador é só conveniência). Use um schema, por exemplo `astro:actions` com Zod.
- Proteção contra spam e abuso: rate limit por IP + CAPTCHA que respeite a privacidade (ex.: Cloudflare Turnstile). Libere o domínio dele na CSP (`script-src`, `frame-src`, `connect-src`).
- CSRF: use Astro Actions/endpoints com checagem de `Origin`.
- Segredos (chaves de e-mail, CRM, planilha) só em variáveis de ambiente do servidor, sem prefixo `PUBLIC_`.
- Não registre dados pessoais em logs. Envie as respostas por HTTPS e com o mínimo necessário.
- Para rodar no servidor, adicione o adapter da hospedagem (`@astrojs/netlify`, `@astrojs/cloudflare`…) e marque só a rota do formulário como dinâmica. O resto continua estático.

**LGPD (Lei 13.709/2018)**

- **Base legal e finalidade** claras para cada dado ("usaremos seu WhatsApp só para falar sobre a mentoria").
- **Minimização:** peça só o necessário.
- **Menores de idade:** vestibulandos costumam ter menos de 18 anos. Dados de crianças e adolescentes exigem atenção especial (art. 14), em geral com **consentimento de um responsável**.
- **Política de Privacidade** publicada e linkada no formulário. Informe controlador, **encarregado (DPO)** e canal de contato, direitos do titular (acesso, correção, exclusão) e prazo de retenção.
- **Consentimento** explícito (checkbox desmarcado por padrão) quando a base legal for consentimento, com registro de data e hora.
- **Cookies/analytics/pixels:** se entrarem (Google Analytics, Meta Pixel…), exigem banner de consentimento **antes** de carregar e atualização da CSP.
- **Operadores** (CRM, e-mail, planilhas): contrato e transferência internacional avaliados.
- **Incidentes:** tenha um plano para comunicar a ANPD e os titulares.
- **Uso de imagem:** a foto do Hero e o vídeo mostram estudantes, muitos possivelmente menores. Mantenha a **autorização de uso de imagem** assinada pelos responsáveis.
