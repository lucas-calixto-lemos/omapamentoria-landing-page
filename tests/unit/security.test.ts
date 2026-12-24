import { describe, expect, it } from 'vitest';
import { cspDirectives, renderHeadersFile, securityHeaders } from '../../src/config/security';

describe('política de segurança', () => {
  it('cabeçalhos essenciais (OWASP) presentes', () => {
    for (const h of [
      'Content-Security-Policy',
      'X-Content-Type-Options',
      'Referrer-Policy',
      'Permissions-Policy',
      'X-Frame-Options',
      'Strict-Transport-Security',
    ]) {
      expect(securityHeaders[h], h).toBeTruthy();
    }
    expect(securityHeaders['Content-Security-Policy']).toContain("frame-ancestors 'none'");
  });

  it('CSP não libera código inline nem curingas', () => {
    const all = [...cspDirectives, securityHeaders['Content-Security-Policy']].join(';');
    expect(all).not.toContain("'unsafe-inline'");
    expect(all).not.toContain("'unsafe-eval'");
    expect(all).not.toMatch(/\s\*(\s|;|$)/);
  });

  it('arquivo _headers aplica a todas as rotas', () => {
    expect(renderHeadersFile()).toMatch(/^\/\*$/m);
  });
});
