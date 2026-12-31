import { defineConfig, fontProviders } from 'astro/config';
import type { Plugin } from 'vite';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { cspDirectives, renderHeadersFile, securityHeaders } from './src/config/security';

/** Fonte do site: a gratuita mais próxima da Codec Pro do design (paga; o
 *  projeto não tem os arquivos dela). Escolhida comparando com o print do
 *  cliente. São duas fontes da MESMA família, com métricas idênticas, numa
 *  família só (cada uma cobre parte dos caracteres, via unicode-range):
 *  - Montserrat Alternates: minúsculas, números e sinais. Dá o "a" de um
 *    andar, o "O" circular e a largura da Codec Pro;
 *  - Montserrat: maiúsculas e "w", "y", "z". Na Alternates elas são
 *    enfeitadas (W, Q, F, Á, z cortado…), diferentes das letras retas da
 *    Codec Pro no print. O "a" fica com a Alternates de propósito.
 *  Para usar a Codec Pro quando houver arquivos e licença web, troque as
 *  variantes por um único `src` com os arquivos locais dela.
 *  Arquivos locais (pacotes @fontsource, licença OFL): nada é buscado no
 *  Google Fonts, nem no build nem no navegador do visitante. */
type BrandWeight = 400 | 500 | 600 | 700;

/** Qual fonte o site usa (2026-12-30: o cliente quis rever a Poppins, a
 *  primeira do projeto, por causa de "MAPA" em maiúsculas no título):
 *  - 'poppins': Poppins, a fonte do início do desenvolvimento;
 *  - 'montserrat': Montserrat Alternates + Montserrat (explicada acima), a
 *    mais parecida com a Codec Pro. Continua instalada e pronta.
 *  Troque aqui; o resto do site usa só a variável --font-brand. */
const BRAND_FONT: 'poppins' | 'montserrat' = 'poppins';
const CAPS_RANGE: [string, ...string[]] = [
  'U+0041-005A',
  'U+0077',
  'U+0079-007A',
  'U+00C0-00D6',
  'U+00D8-00DE',
  'U+00FD',
  'U+00FF',
];
const REST_RANGE: [string, ...string[]] = [
  'U+0000-0040',
  'U+005B-0076',
  'U+0078',
  'U+007B-00BF',
  'U+00D7',
  'U+00DF-00FC',
  'U+00FE',
  'U+0131',
  'U+0152-0153',
  'U+02BB-02BC',
  'U+02C6',
  'U+02DA',
  'U+02DC',
  'U+0304',
  'U+0308',
  'U+0329',
  'U+2000-206F',
  'U+20AC',
  'U+2122',
  'U+2191',
  'U+2193',
  'U+2212',
  'U+2215',
  'U+FEFF',
  'U+FFFD',
];
interface BrandVariant {
  weight: BrandWeight;
  style: 'normal';
  unicodeRange: [string, ...string[]];
  src: [string];
}
interface PlainVariant {
  weight: BrandWeight;
  style: 'normal';
  src: [string];
}
/** Poppins: um arquivo por peso, sem divisão de caracteres. */
const poppins = (weight: BrandWeight): PlainVariant => ({
  weight,
  style: 'normal' as const,
  src: [`@fontsource/poppins/files/poppins-latin-${weight}-normal.woff2`] as [string],
});
const montserrat = (weight: BrandWeight): [BrandVariant, BrandVariant] => [
  {
    weight,
    style: 'normal' as const,
    unicodeRange: REST_RANGE,
    src: [`@fontsource/montserrat-alternates/files/montserrat-alternates-latin-${weight}-normal.woff2`] as [
      string,
    ],
  },
  {
    weight,
    style: 'normal' as const,
    unicodeRange: CAPS_RANGE,
    src: [`@fontsource/montserrat/files/montserrat-latin-${weight}-normal.woff2`] as [string],
  },
];

/** Só no `dev`: o endpoint de imagens do Astro manda o navegador guardar cada
 *  imagem por 1 ano, e o endereço depende só do NOME do arquivo. Ao regerar
 *  uma imagem com o mesmo nome, o navegador continuava mostrando a antiga.
 *  Aqui o cabeçalho vira `no-cache` (revalida pelo ETag a cada carga). No
 *  build isso não acontece: lá o nome do arquivo leva o hash do conteúdo. */
const devImagesNoCache: Plugin = {
  name: 'dev-images-no-cache',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (req.url?.startsWith('/_image')) {
        const setHeader = res.setHeader.bind(res);
        res.setHeader = (name, value) =>
          setHeader(name, name.toLowerCase() === 'cache-control' ? 'no-cache' : value);
      }
      next();
    });
  },
};

export default defineConfig({
  // Endereço público e subpasta. Vêm do build de publicação (workflow
  // deploy.yml: GitHub Pages em https://lucas-calixto-lemos.github.io/omapamentoria-landing-page/).
  // Sem as variáveis (dev, testes, CI), o site fica na raiz. Quando houver
  // domínio próprio, defina SITE_URL com ele e tire SITE_BASE.
  ...(process.env['SITE_URL'] ? { site: process.env['SITE_URL'] } : {}),
  base: process.env['SITE_BASE'] || '/',
  devToolbar: { enabled: false },
  // Escopo de CSS por CLASSE: quando uma seção passa `class` para <Section>,
  // o Astro inclui a classe de escopo da seção. Com o padrão (atributo), os
  // estilos da seção não alcançariam o elemento raiz renderizado por <Section>.
  scopedStyleStrategy: 'class',
  // Sem Markdown no projeto: desliga o realce de código (Shiki usa estilo
  // inline, incompatível com a CSP).
  markdown: { syntaxHighlight: false },
  security: {
    csp: { directives: [...cspDirectives] },
  },
  fonts: [
    {
      provider: fontProviders.local(),
      name: 'O MAPA Sans',
      cssVariable: '--font-brand',
      // Fallback com métricas ajustadas = o texto não "pula" quando a fonte chega.
      fallbacks: ['Arial', 'sans-serif'],
      options: {
        variants:
          BRAND_FONT === 'poppins'
            ? [poppins(400), poppins(500), poppins(600), poppins(700)]
            : [...montserrat(400), ...montserrat(500), ...montserrat(600), ...montserrat(700)],
      },
    },
  ],
  // Cabeçalhos de segurança só no `preview`: no `dev`, o Vite precisa de
  // scripts/estilos inline para o recarregamento automático.
  server: ({ command }) => (command === 'preview' ? { headers: securityHeaders } : {}),
  vite: { plugins: [devImagesNoCache] },
  integrations: [
    {
      // Galeria do bot em /dev/bot, só no `dev` (não vai para o build).
      name: 'bot-gallery',
      hooks: {
        'astro:config:setup': ({ command, injectRoute }) => {
          if (command !== 'dev') return;
          injectRoute({ pattern: '/dev/bot', entrypoint: './src/components/bot/BotGallery.astro' });
        },
      },
    },
    {
      name: 'security-headers',
      hooks: {
        'astro:build:done': async ({ dir }) => {
          await writeFile(fileURLToPath(new URL('_headers', dir)), renderHeadersFile());
        },
      },
    },
  ],
});
