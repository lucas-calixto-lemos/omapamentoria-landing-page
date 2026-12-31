/**
 * Fade de entrada dos elementos na primeira vez que aparecem na tela (pedido
 * do cliente, 2026-12-31: "à medida que o usuário vai descobrindo o site").
 *
 * Como usar: `data-reveal` no elemento. Um número (data-reveal="1", "2"...)
 * atrasa a entrada em degraus de 90 ms, para blocos vizinhos entrarem em
 * sequência. O Hero não usa isto: ele entra só com CSS, na primeira pintura
 * (Hero.astro), sem esperar este script.
 *
 * Por que assim:
 * - Só esconde o que está ABAIXO da tela quando o script roda. O que já está
 *   à vista fica como está: nada pisca (aparece, some e volta).
 * - Sem JS, sem IntersectionObserver ou com "reduzir movimento": nada é
 *   escondido, o site aparece normal.
 * - Só opacidade e a propriedade `translate` (não mexe no layout nem briga
 *   com o `transform` que os componentes já usam). Uma vez só por elemento.
 */
import { prefersReducedMotion } from './motion';

/** Degrau do atraso entre blocos vizinhos (ms). */
const STEP_MS = 90;

export function initReveal(): void {
  if (prefersReducedMotion() || !('IntersectionObserver' in window)) return;
  const els = [...document.querySelectorAll<HTMLElement>('[data-reveal]')];
  if (!els.length) return;

  const reveal = (el: HTMLElement): void => {
    el.removeAttribute('data-reveal-pending');
    el.setAttribute('data-revealing', '');
    // Limpa ao terminar: o elemento volta a ser exatamente o que era.
    el.addEventListener('animationend', () => el.removeAttribute('data-revealing'), { once: true });
  };

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        io.unobserve(entry.target);
        reveal(entry.target as HTMLElement);
      }
    },
    // Entra quando já passou um pouco da borda de baixo (não no último pixel).
    { rootMargin: '0px 0px -8% 0px' },
  );

  const fold = window.innerHeight;
  for (const el of els) {
    if (el.getBoundingClientRect().top < fold) continue;
    const step = Number(el.dataset['reveal']) || 0;
    if (step) el.style.setProperty('--reveal-delay', `${step * STEP_MS}ms`);
    el.setAttribute('data-reveal-pending', '');
    io.observe(el);
  }
}
