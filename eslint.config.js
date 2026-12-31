// @ts-check
import js from '@eslint/js';
import astro from 'eslint-plugin-astro';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  // media-source/: materiais de origem fora do git (não fazem parte do site).
  { ignores: ['dist/', '.astro/', 'node_modules/', 'test-results/', 'playwright-report/', 'media-source/'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  ...astro.configs.recommended,
  // Regras de acessibilidade (alt, rótulos, foco...) dentro dos .astro.
  ...astro.configs['jsx-a11y-strict'],
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      // Proíbe injetar HTML cru: principal porta de XSS.
      'no-restricted-properties': [
        'error',
        { property: 'innerHTML', message: 'Use textContent ou componentes; innerHTML abre brecha de XSS.' },
        { property: 'outerHTML', message: 'Evite outerHTML (risco de XSS).' },
      ],
      'astro/no-set-html-directive': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    // Nos testes, um elemento ausente deve mesmo quebrar o teste.
    files: ['tests/**'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
);
