/**
 * Política de segurança HTTP do site: fonte ÚNICA usada em três lugares:
 *  - `astro.config.ts` → CSP em <meta> (com hashes de scripts/estilos gerados pelo Astro);
 *  - `astro.config.ts` → cabeçalhos do `astro preview` (testar localmente como em produção);
 *  - integração `security-headers` → gera `dist/_headers` (Netlify / Cloudflare Pages).
 *
 * Referências: OWASP HTTP Headers Cheat Sheet e OWASP CSP Cheat Sheet.
 * Ao adicionar um serviço externo (analytics, formulário, embed), libere o domínio
 * AQUI e só no diretivo necessário; nunca use `*` nem `'unsafe-inline'`.
 */

/**
 * Diretivas da CSP além de `script-src` e `style-src`, que o Astro calcula
 * sozinho com hashes. Tudo é servido pelo próprio domínio: fonte, imagens e vídeo.
 */
export const cspDirectives = [
  "default-src 'self'",
  "img-src 'self' data:",
  "media-src 'self'",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  'upgrade-insecure-requests',
] as const;

/**
 * `frame-ancestors` não funciona em <meta>, por isso vai como cabeçalho.
 * Navegadores aplicam as duas políticas (meta + cabeçalho) ao mesmo tempo.
 */
const headerCsp = "frame-ancestors 'none'; object-src 'none'; base-uri 'self'";

export const securityHeaders: Record<string, string> = {
  'Content-Security-Policy': headerCsp,
  // Redundante com frame-ancestors, mas cobre navegadores antigos (clickjacking).
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy':
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=(), browsing-topics=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  // Só tem efeito em HTTPS. Não incluímos `preload` porque é difícil de desfazer:
  // avalie quando o domínio definitivo estiver estável.
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
};

/** Arquivos com hash no nome podem ficar em cache "para sempre". */
export const immutableAssetPaths = ['/_astro/*'] as const;

/** Formato `_headers` (Netlify e Cloudflare Pages usam o mesmo). */
export function renderHeadersFile(): string {
  const global = Object.entries(securityHeaders)
    .map(([k, v]) => `  ${k}: ${v}`)
    .join('\n');
  const immutable = immutableAssetPaths
    .map((p) => `${p}\n  Cache-Control: public, max-age=31536000, immutable`)
    .join('\n\n');
  return `# Gerado por src/config/security.ts no build. Não edite à mão.\n/*\n${global}\n\n${immutable}\n`;
}
