/**
 * Grade de linhas finas da página (referência do cliente, 2026-12-31: como
 * no site da Stripe). `GRID_ON` decide se ela aparece no site publicado. No
 * `npm run dev`, clicar no "O" do logo liga e desliga (GridSwitch.astro) e a
 * escolha fica salva no navegador.
 */
export const GRID_ON = true;

/** Chave do localStorage da escolha feita no dev ('on' | 'off'). */
export const GRID_KEY = 'omapa-grid';
