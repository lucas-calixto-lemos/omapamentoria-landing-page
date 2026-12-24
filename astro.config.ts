import { defineConfig, fontProviders } from 'astro/config';
import type { Plugin } from 'vite';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { cspDirectives, renderHeadersFile, securityHeaders } from './src/config/security';

/** Variantes da Poppins usadas no design. Arquivos locais (pacote @fontsource):
 *  nada é buscado no Google Fonts, nem no build nem no navegador do visitante. */
const poppins = (weight: 400 | 700 | 800, style: 'normal' | 'italic' = 'normal') => ({
  weight,
  style,
  src: [`@fontsource/poppins/files/poppins-latin-${weight}-${style}.woff2`] as [string],
});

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
  // Defina quando houver domínio (usado em URLs canônicas/OG).
  // site: 'https://www.exemplo.com.br',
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
      name: 'Poppins',
      cssVariable: '--font-poppins',
      // Fallback com métricas ajustadas = o texto não "pula" quando a fonte chega.
      fallbacks: ['Arial', 'sans-serif'],
      options: {
        variants: [poppins(400), poppins(700), poppins(800, 'italic')],
      },
    },
  ],
  // Cabeçalhos de segurança só no `preview`: no `dev`, o Vite precisa de
  // scripts/estilos inline para o recarregamento automático.
  server: ({ command }) => (command === 'preview' ? { headers: securityHeaders } : {}),
  vite: { plugins: [devImagesNoCache] },
  integrations: [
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
