/**
 * Corrente de aprovados: anda o tempo todo da direita para a esquerda, em
 * loop, sem emenda visível.
 *
 * Como funciona: a lista original (a única que o leitor de tela lê) é
 * copiada como "eco" (aria-hidden + inert) quantas vezes for preciso para
 * cobrir a tela + uma volta. A trilha anda exatamente a largura de UMA lista;
 * nesse ponto a 1ª cópia está onde a original começou, e a animação recomeça
 * sem salto. Com mais aprovados em config/approved.ts, nada muda aqui.
 *
 * - Velocidade constante em px/s (não depende de quantos cards existem).
 * - Pausa com o mouse em cima ou com foco de teclado (WCAG 2.2.2) e fora da
 *   tela (economia).
 * - Movimento reduzido, ou sem JS: sem animação; a faixa vira uma rolagem
 *   lateral comum (CSS de Aprovados.astro).
 * - Só `transform` (Web Animations API): nada de reflow por frame.
 */
import { watchReducedMotion } from '../../lib/motion';

/** Velocidade da corrente, em px por segundo. */
export const MARQUEE_SPEED = 40;

/** Quantas listas (original + cópias) cobrem a tela com folga de uma volta. */
export function groupsNeeded(groupWidth: number, viewportWidth: number): number {
  if (groupWidth <= 0) return 1;
  return Math.ceil(viewportWidth / groupWidth) + 1;
}

/** Duração de uma volta (ms): a largura de uma lista na velocidade fixa. */
export function loopDuration(groupWidth: number, speed = MARQUEE_SPEED): number {
  return (groupWidth / speed) * 1000;
}

export function initMarquee(strip: HTMLElement): void {
  const track = strip.querySelector<HTMLElement>('[data-marquee-track]');
  const group = track?.querySelector<HTMLElement>('[data-marquee-group]');
  if (!track || !group) return;

  let animation: Animation | null = null;
  let hovered = false;
  let focused = false;
  let visible = true;
  let lastWidth = 0;

  const sync = (): void => {
    if (!animation) return;
    if (hovered || focused || !visible) animation.pause();
    else animation.play();
  };

  const clearEchoes = (): void => {
    track.querySelectorAll('[data-marquee-echo]').forEach((el) => el.remove());
  };

  const stop = (): void => {
    animation?.cancel();
    animation = null;
    clearEchoes();
    delete strip.dataset['marquee'];
  };

  const start = (): void => {
    const width = group.offsetWidth;
    if (width === 0) return;
    const progress = animation ? Number(animation.currentTime ?? 0) / loopDuration(lastWidth) : 0;
    animation?.cancel();
    clearEchoes();
    lastWidth = width;

    for (let i = 1; i < groupsNeeded(width, strip.clientWidth); i++) {
      const echo = group.cloneNode(true) as HTMLElement;
      echo.removeAttribute('data-marquee-group');
      echo.setAttribute('data-marquee-echo', '');
      echo.setAttribute('aria-hidden', 'true');
      echo.inert = true;
      track.append(echo);
    }

    const duration = loopDuration(width);
    animation = track.animate(
      [{ transform: 'translate3d(0, 0, 0)' }, { transform: `translate3d(${-width}px, 0, 0)` }],
      {
        duration,
        iterations: Infinity,
        easing: 'linear',
      },
    );
    // Mantém o ponto da volta ao recalcular (resize, fontes carregando).
    animation.currentTime = (progress % 1) * duration;
    strip.dataset['marquee'] = 'on';
    sync();
  };

  let reduced = false;
  watchReducedMotion((r) => {
    reduced = r;
    if (r) stop();
    else start();
  });

  // Recalcula quando a largura da lista ou da tela muda (fontes, resize).
  new ResizeObserver(() => {
    if (!reduced && group.offsetWidth !== lastWidth) start();
  }).observe(group);
  let stripWidth = strip.clientWidth;
  new ResizeObserver(() => {
    if (reduced || strip.clientWidth === stripWidth) return;
    stripWidth = strip.clientWidth;
    start();
  }).observe(strip);

  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  strip.addEventListener('pointerenter', (e) => {
    if (fine.matches && e.pointerType !== 'touch') {
      hovered = true;
      sync();
    }
  });
  strip.addEventListener('pointerleave', () => {
    hovered = false;
    sync();
  });
  strip.addEventListener('focusin', () => {
    focused = true;
    sync();
  });
  strip.addEventListener('focusout', () => {
    focused = false;
    sync();
  });
  new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true;
    sync();
  }).observe(strip);
}
