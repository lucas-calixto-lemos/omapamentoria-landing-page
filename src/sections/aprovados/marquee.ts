/**
 * Corrente de aprovados: anda o tempo todo da direita para a esquerda, em
 * loop, sem emenda visível.
 *
 * Como funciona: a lista original (a única que o leitor de tela lê) é
 * copiada como "eco" (aria-hidden) quantas vezes for preciso para
 * cobrir a tela + uma volta. A trilha anda exatamente a largura de UMA lista;
 * nesse ponto a 1ª cópia está onde a original começou, e a animação recomeça
 * sem salto. Com mais aprovados em config/approved.ts, nada muda aqui.
 *
 * - Velocidade constante em px/s (não depende de quantos cards existem).
 * - Com o mouse sobre um estudante, entra em câmera lenta (pedido do
 *   cliente, 2026-12-31: antes parava). A velocidade muda aos poucos, sem
 *   tranco, nos dois sentidos.
 * - Pausa com foco de teclado (WCAG 2.2.2) e fora da tela (economia).
 * - As cópias NÃO são `inert`: elementos inertes não recebem o mouse, e o
 *   hover dos cards (crescer, inclinar, brilho) precisa valer nelas também.
 *   Elas não têm nada clicável nem focável; `aria-hidden` basta.
 * - Movimento reduzido, ou sem JS: sem animação; a faixa vira uma rolagem
 *   lateral comum (CSS de Aprovados.astro).
 * - Só `transform` (Web Animations API): nada de reflow por frame.
 */
import { watchReducedMotion } from '../../lib/motion';

/** Velocidade da corrente, em px por segundo. */
export const MARQUEE_SPEED = 40;
/** Câmera lenta com o mouse sobre um estudante: fração da velocidade normal. */
export const MARQUEE_SLOW = 0.12;
/** Rapidez da troca de velocidade (por segundo): ~0,4 s até quase chegar. */
const RATE_EASE = 7;

/** Próximo passo da velocidade rumo ao alvo, depois de `dt` segundos
 *  (aproximação exponencial: suave e independente da taxa de quadros). */
export function easeRate(rate: number, target: number, dt: number): number {
  const next = target + (rate - target) * Math.exp(-RATE_EASE * dt);
  return Math.abs(next - target) < 0.002 ? target : next;
}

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
  let slow = false;
  let rate = 1;
  let raf = 0;
  let focused = false;
  let visible = true;
  let lastWidth = 0;

  const sync = (): void => {
    if (!animation) return;
    if (focused || !visible) animation.pause();
    else animation.play();
  };

  /** Leva a velocidade até a de agora (normal ou câmera lenta), quadro a
   *  quadro. `playbackRate` mantém o ponto da animação: não pula. */
  const steer = (): void => {
    cancelAnimationFrame(raf);
    let last = performance.now();
    const frame = (now: number): void => {
      rate = easeRate(rate, slow ? MARQUEE_SLOW : 1, (now - last) / 1000);
      last = now;
      if (animation) animation.playbackRate = rate;
      if (rate !== (slow ? MARQUEE_SLOW : 1)) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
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
    animation.playbackRate = rate;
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

  // Câmera lenta só com o mouse sobre um card (não no vão entre eles).
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  const setSlow = (next: boolean): void => {
    if (next === slow) return;
    slow = next;
    steer();
  };
  strip.addEventListener('pointerover', (e) => {
    if (!fine.matches || e.pointerType === 'touch') return;
    setSlow(!!(e.target as Element).closest('[data-approved-card]'));
  });
  strip.addEventListener('pointerleave', () => setSlow(false));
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
