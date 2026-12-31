import { defineConfig, devices } from '@playwright/test';

/**
 * Os testes rodam contra o BUILD de produção (`astro preview`), com os mesmos
 * cabeçalhos de segurança/CSP: um erro de CSP aparece aqui antes do deploy.
 */
const PORT = 4322;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  // O navegador de teste não tem GPU: o mapa 3D e o canvas das curvas são
  // renderizados por software. Muitos navegadores ao mesmo tempo disputam a
  // CPU e os testes de tempo ficam instáveis; 4 em paralelo é estável.
  workers: 4,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npx astro preview --port ${PORT}`,
    port: PORT,
    reuseExistingServer: !process.env['CI'],
  },
});
