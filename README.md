# O MAPA Mentoria: landing page

Site estático feito com **Astro 7 + TypeScript + CSS com tokens**, sem framework de UI nem biblioteca de animação.
Nesta etapa a página tem três seções: **Hero**, **O que é** e **Vídeo**. A estrutura já está pronta para receber as próximas.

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

## Estrutura

```
src/
├─ config/                 ← O QUE MUDA COM FREQUÊNCIA FICA AQUI
│  ├─ content.ts           todos os textos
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
│  ├─ Button.astro         botão ÚNICO do site (efeito de inversão deslizante)
│  ├─ NavLink.astro        link de texto do menu
│  ├─ Nav.astro + nav.ts   navegação fixa que aparece/recolhe + menu mobile
│  ├─ Section.astro        invólucro de TODA seção (id + véu de escurecimento)
│  ├─ HorizontalScroller.astro + horizontal-scroller.ts + horizontal-scroll-logic.ts
│  ├─ brand/MapMosaic.astro   mosaico de fundo (arte do cliente vetorizada em mosaic-art.ts)
│  ├─ map3d/               mapa 3D (CSS 3D): Map3D.astro, MapPanel.astro (recursivo),
│  │                       map-art.ts (geometria da arte), map3d.ts (abrir, mouse)
│  └─ living-line/         curvas "vivas" em canvas: geometry.ts (puro), scenes.ts
│                          (onde ficam em cada seção), living-line.ts (desenho)
├─ sections/               uma pasta por seção, isolada
│  ├─ hero/                Hero.astro + hero.motion.ts (scroll + parallax de mouse)
│  ├─ ponte-mapa/          MapBridge.astro: o mapa 3D na divisa Hero / seção 2
│  ├─ o-que-e/             OQueE.astro
│  └─ video/               VideoSection.astro + video.ts
├─ assets/                 imagens/vídeo JÁ PROCESSADOS (o Astro gera AVIF/WebP)
├─ layouts/Base.astro      <head>, fonte, skip-link
└─ pages/index.astro       a página = lista ordenada de seções
tests/unit/                regras puras (scroll horizontal, destaque, links, segurança, profundidade,
                           parallax de mouse, curvas vivas, mapa 3D)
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
   - Fundo **opaco** e `z-index: var(--z-section)`: o Hero desliza por trás das seções seguintes (parallax).
   - O véu que escurece quando o vídeo está em destaque já vem do `<Section>`. Não precisa de código.

4. **Página:** importe e posicione em `src/pages/index.astro`.
5. **Links:** em `src/config/links.ts`, troque o `PENDING` do item de menu por `{ kind: 'section', id: SECTION_IDS.comoFunciona }`. Atualize a lista esperada em `tests/unit/links.test.ts`.
6. **Comportamento (se houver):** `src/sections/como-funciona/algo.ts`, chamado por um `<script>` no componente. Lógica de decisão em função pura + teste em `tests/unit/`.
7. Rode `npm run check:all`.

---

## Botões sem função (pendentes)

Ficam em `src/config/links.ts` como `PENDING`. Eles renderizam `<button type="button">` com visual e hover completos. O clique não navega, não pula para o topo e não gera erro.

| Onde      | Botão                  | Chave           |
| --------- | ---------------------- | --------------- |
| Hero      | Quero fazer a mentoria | `heroPrimary`   |
| Hero      | Como funciona          | `heroSecondary` |
| Navegação | Como funciona          | `navHowItWorks` |
| Navegação | Quem somos             | `navAbout`      |
| Navegação | Resultados             | `navResults`    |
| Navegação | Contato                | `navContact`    |
| Navegação | Faça parte             | `navJoin`       |

Já definidos: "Assistir vídeo completo" (Instagram, nova aba), "Início" e o ícone (topo), "O que é" (seção 2).

Para definir um destino, troque `PENDING` por `{ kind: 'external', href: 'https://...' }` ou `{ kind: 'section', id: ... }`.

---

## Decisões importantes (e por quê)

- **Astro, site estático:** a página envia pouco JavaScript, não há servidor para atacar e a hospedagem é barata e simples.
- **Escala `--dpx`:** o design tem 1366 px. No desktop tudo é medido em "px do design" e acompanha a largura da tela, preservando as proporções do print. Tablet e celular redefinem os tokens.
- **Roda do mouse suavizada, sem biblioteca** (`lib/smooth-scroll.ts`, pedido do cliente): cada clique da roda move um alvo e a página desliza até ele (~0,3 s). Teclado, barra, âncoras, toque e movimento reduzido continuam nativos. A roda já usada pelo retângulo da seção 2 é respeitada. Todos os efeitos leem a posição num único `requestAnimationFrame`.
- **Profundidade do Hero com duas camadas:** o cenário fica fixo na moldura e os estudantes (recortados) sobem ao rolar. A camada dos estudantes continua abaixo da moldura (`FOOTROOM`). Um teste garante que a subida máxima é sempre menor que essa sobra, para nunca abrir vão.
- **Destaque do vídeo:** o vídeo entra "em destaque" ao ocupar 80% do espaço que pode ocupar na tela e sai abaixo de 55%. A diferença evita piscar.
- **Botão com cortina por `clip-path`:** a camada invertida é revelada da esquerda para a direita. O texto inverte exatamente onde a cortina passa.
- **Vídeo:** o original era HEVC com 48,6 MB, formato que vários navegadores não tocam. Agora há AV1 (~6 MB, 1600 px) com H.264 de fallback e uma versão 960 px para celular. O vídeo só baixa perto da tela e pausa fora dela. Tem botão de pausa (WCAG 2.2.2).
- **Mapa 3D em CSS 3D, sem three.js:** são só planos dobrados. Transforms 3D do navegador resolvem sem dependência nova, com nitidez de vetor. Os 4 painéis são encadeados (cada um gira na emenda com o anterior), então uma variável (`--fold`) abre o mapa como sanfona. As cores da arte são variáveis CSS, com seis paletas (`palette`): `vivid` (em uso: claro, azuis fortes, avenidas vermelhas), `mid` (azul médio), `navy` (escuro), `brand` (azuis claros), `classic` (verde/terra/amarelo da referência do cliente) e `warm` (creme/laranja/vermelho).
- **Curvas vivas em canvas:** a borda muda a cada quadro (ondulações lentas). Em SVG isso pediria filtros caros. Sem brilho nem partícula: ao abrir, os arcos surgem traçados; ao rolar para baixo, os arcos da seção seguinte surgem e os anteriores continuam; só rolar de volta para cima os recolhe. Na Hero ficam só as duas ondas ao lado do mapa, cortadas na divisa com a seção 2 (no alto, a setinha ao lado do logo abre a navegação). Como tudo é função do scroll, voltar desfaz o caminho. Para levar a linha a novas seções, acrescente uma cena em `living-line/scenes.ts`. Parada, a linha anima a ~30 quadros/s, para poupar bateria.
- **Ponte do mapa:** cada seção isola o seu empilhamento, então o mapa não pode morar dentro do Hero e passar por cima da seção 2. Ele fica numa faixa de altura zero entre as duas (`sections/ponte-mapa`), e as duas reservam metade de `--map-h`.
- **Mosaico do cliente em vetor:** os PNGs enviados (cinza e azul, mesma geometria; originais em `scripts/media/mosaic/`) foram vetorizados por `scripts/media/vectorize_mosaic.py` em `src/components/brand/mosaic-art.ts` (~18 KB, nítido em qualquer tela). A colocação reproduz a print de referência: a imagem foi encaixada nos pixels da print (99% de correspondência) e aparece girada −39,75°, sem esmaecer, cortada à esquerda. Cinza no Hero; o azul da seção 2 usa a mesma grade, alinhada na página (é a continuação do cinza). Os dois rolam sem fim na diagonal das colunas (~28 px/s): a arte se repete a cada 202,67 px na vertical, então uma faixa de 5 linhas é repetida e só um `transform` anda (GPU, sem redesenhar). Pausam juntos fora da tela e param com movimento reduzido (`mosaic-layout.ts`).
- **Fonte:** Poppins local (pacote `@fontsource`), servida pela API de fontes do Astro, com fallback de métricas ajustadas (sem "pulo" de layout). Nada é carregado do Google.

---

## Mídia (foto e vídeo)

Ver [`scripts/media/README.md`](scripts/media/README.md). Resumo:

- **Foto:** `photo_pipeline.py` recorta os estudantes com BiRefNet (rembg) e preenche o cenário com LaMa. Tudo roda localmente. Gera `src/assets/hero/{students.png, scene.png, geometry.json}`. Depois, `remove_person.py` lê `students.png` e grava `students-hero.png` (o arquivo usado na página) sem o estudante de braço cortado do canto superior esquerdo, com a máscara em `scripts/media/masks/` (gerada localmente com SAM). Hoje o fundo do Hero é um painel de cor sólida; `scene.png` fica guardado caso se queira voltar ao cenário.
- **Vídeo:** `npm run media:video -- "<vídeo original>"` (precisa de ffmpeg).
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
