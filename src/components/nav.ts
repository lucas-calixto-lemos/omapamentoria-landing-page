/**
 * Comportamento da navegação:
 * 1. Marca o link da seção em que a pessoa está (aria-current="location").
 * 2. Menu em tela cheia (<dialog>) no tablet/celular.
 */

export function initNav(): void {
  const nav = document.querySelector<HTMLElement>('[data-nav]');
  if (!nav) return;

  markCurrentSection(nav);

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

/** Destaca o link da seção que ocupa o meio da tela. Só links de âncora
 *  (#id) participam; os pendentes (sem destino ainda) nunca ficam ativos. */
function markCurrentSection(nav: HTMLElement): void {
  const links = [...nav.querySelectorAll<HTMLAnchorElement>('a.nav-link[href^="#"]')];
  const byId = new Map<string, HTMLAnchorElement[]>();
  for (const a of links) {
    const id = decodeURIComponent(a.hash.slice(1));
    if (!id || !document.getElementById(id)) continue;
    byId.set(id, [...(byId.get(id) ?? []), a]);
  }
  if (byId.size === 0) return;

  const set = (id: string): void => {
    for (const [key, anchors] of byId) {
      anchors.forEach((a) =>
        key === id ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'),
      );
    }
  };
  // Faixa fina no meio da tela: a seção que a cruza é a atual.
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && set(e.target.id)),
    { rootMargin: '-45% 0px -54% 0px' },
  );
  byId.forEach((_, id) => io.observe(document.getElementById(id) as HTMLElement));
}
