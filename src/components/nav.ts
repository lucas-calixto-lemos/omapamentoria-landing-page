/**
 * Comportamento da navegação:
 * 1. Aparece quando o Hero sai inteiro da tela e
 *    recolhe quando ele volta. IntersectionObserver em vez de ouvir o scroll:
 *    o navegador avisa só na troca de estado, sem custo por frame.
 * 2. A setinha ao lado do logo no Hero ([data-nav-peek]) mostra a barra
 *    mesmo com o Hero na tela. Como a barra cobre o topo do Hero, ela volta
 *    a se esconder com Esc, clique fora dela ou ao rolar um pouco.
 * 3. Menu em tela cheia (<dialog>) no tablet/celular.
 */
import { SECTION_IDS } from '../config/sections';
import { onScrollFrame } from '../lib/motion';

/** Rolagem (px) que recolhe a barra aberta pela setinha. */
const PEEK_SCROLL_CLOSE = 40;

export function initNav(): void {
  const nav = document.querySelector<HTMLElement>('[data-nav]');
  const hero = document.getElementById(SECTION_IDS.inicio);
  if (!nav || !hero) return;

  let heroOut = false;
  let peeking = false;
  let peekY = 0;
  const peekButtons = document.querySelectorAll<HTMLButtonElement>('[data-nav-peek]');
  const render = (): void => {
    nav.dataset['visible'] = String(heroOut || peeking);
    // O Hero esconde o próprio "Faça parte" enquanto a barra (que tem o
    // mesmo botão) está aberta por cima dele.
    document.documentElement.toggleAttribute('data-nav-peeking', peeking);
    peekButtons.forEach((b) => b.setAttribute('aria-expanded', String(peeking)));
  };
  const setPeek = (on: boolean): void => {
    peeking = on;
    peekY = window.scrollY;
    render();
  };

  peekButtons.forEach((b) => b.addEventListener('click', () => setPeek(!peeking)));
  document.addEventListener('keydown', (e) => {
    if (peeking && e.key === 'Escape') setPeek(false);
  });
  document.addEventListener('pointerdown', (e) => {
    const t = e.target as Element;
    if (peeking && !nav.contains(t) && !t.closest('[data-nav-peek]')) setPeek(false);
  });
  onScrollFrame(({ scrollY }) => {
    if (peeking && Math.abs(scrollY - peekY) > PEEK_SCROLL_CLOSE) setPeek(false);
  });

  new IntersectionObserver(
    ([entry]) => {
      if (!entry) return;
      heroOut = !entry.isIntersecting;
      render();
    },
    // -1px no topo: com o Hero encostado na borda da tela, ele já conta como
    // "fora" (o IntersectionObserver considera bordas encostadas como visíveis).
    { threshold: 0, rootMargin: '-1px 0px 0px 0px' },
  ).observe(hero);

  const menu = nav.querySelector<HTMLDialogElement>('dialog');
  const open = nav.querySelector<HTMLButtonElement>('[data-menu-open]');
  if (!menu || !open) return;

  open.addEventListener('click', () => menu.showModal());
  menu.querySelector('[data-menu-close]')?.addEventListener('click', () => menu.close());
  // Escolher um destino fecha o menu (a âncora rola até a seção).
  menu.addEventListener('click', (e) => {
    if ((e.target as Element).closest('a')) menu.close();
  });
  // Se a tela crescer para desktop com o menu aberto, fecha.
  window.matchMedia('(min-width: 1024px)').addEventListener('change', (mq) => {
    if (mq.matches && menu.open) menu.close();
  });
}
