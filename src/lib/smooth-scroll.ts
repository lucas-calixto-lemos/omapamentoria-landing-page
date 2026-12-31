/**
 * Rolagem suave da roda do mouse (pedido do cliente: scroll "menos durão").
 *
 * Em vez de saltar ~100 px por clique da roda, a página desliza até o
 * destino com inércia: cada evento só move o ALVO, e um loop aproxima a
 * posição real do alvo a cada quadro (interpolação exponencial, independente
 * da taxa de quadros).
 *
 * O que continua nativo (de propósito):
 * - teclado, barra de rolagem, links de âncora e toque (celular);
 * - roda já tratada por outro componente (o retângulo da seção 2 chama
 *   preventDefault enquanto pode andar para o lado: aqui isso é respeitado);
 * - roda sobre qualquer área com rolagem própria que ainda possa rolar;
 * - zoom (Ctrl + roda), rolagem horizontal, menu aberto;
 * - "movimento reduzido" no sistema.
 *
 * Sem biblioteca: são ~100 linhas e não conflita com o loop de scroll do site
 * (os efeitos continuam lendo `scroll` normalmente, via onScrollFrame).
 */
import { clamp, prefersReducedMotion, watchReducedMotion } from './motion';

/** Rapidez da aproximação (1/s). ~7,5 → 90% do caminho em ~0,3 s. */
export const SMOOTHNESS = 7.5;
const LINE_PX = 16;

/** Converte o delta da roda para px, qualquer que seja a unidade do evento. */
export function wheelDeltaPx(deltaY: number, deltaMode: number, pageHeight: number): number {
  if (deltaMode === 1) return deltaY * LINE_PX;
  if (deltaMode === 2) return deltaY * pageHeight;
  return deltaY;
}

/** Um passo da aproximação: quanto andar de `current` até `target` em `dt` s. */
export function approach(current: number, target: number, dt: number, k = SMOOTHNESS): number {
  const next = current + (target - current) * (1 - Math.exp(-k * dt));
  return Math.abs(target - next) < 0.5 ? target : next;
}

/** O elemento (ou um ancestral) tem rolagem própria que ainda anda nessa direção? */
function scrollableAncestor(start: EventTarget | null, dy: number): boolean {
  let el = start instanceof Element ? start : null;
  while (el && el !== document.body && el !== document.documentElement) {
    const style = getComputedStyle(el);
    const canY = /(auto|scroll)/.test(style.overflowY) && el.scrollHeight > el.clientHeight + 1;
    if (canY) {
      const atTop = el.scrollTop <= 0;
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
      if ((dy < 0 && !atTop) || (dy > 0 && !atBottom)) return true;
    }
    el = el.parentElement;
  }
  return false;
}

export function initSmoothScroll(): void {
  let reduced = prefersReducedMotion();
  let target = window.scrollY;
  let current = window.scrollY;
  let raf = 0;
  let last = 0;
  let selfScroll = false;

  const maxScroll = (): number => document.documentElement.scrollHeight - window.innerHeight;

  const stop = (): void => {
    cancelAnimationFrame(raf);
    raf = 0;
    target = current = window.scrollY;
  };

  const frame = (now: number): void => {
    const dt = Math.min(0.05, (now - last) / 1000 || 1 / 60);
    last = now;
    current = approach(current, target, dt);
    selfScroll = true;
    // 'instant': o CSS tem scroll-behavior: smooth (para as âncoras); sem isto
    // cada passo viraria outra animação e as duas brigariam.
    window.scrollTo({ top: current, behavior: 'instant' });
    raf = current === target ? 0 : requestAnimationFrame(frame);
  };

  window.addEventListener(
    'wheel',
    (e) => {
      if (reduced || e.defaultPrevented || e.ctrlKey) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (document.querySelector('dialog[open]')) return;
      const dy = wheelDeltaPx(e.deltaY, e.deltaMode, window.innerHeight);
      if (scrollableAncestor(e.target, dy)) return;

      e.preventDefault();
      if (!raf) {
        // Recomeça de onde a página está (pode ter rolado por teclado etc.).
        target = current = window.scrollY;
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
      target = clamp(target + dy, 0, maxScroll());
    },
    { passive: false },
  );

  // Rolagem que não veio daqui (teclado, âncora, barra): sincroniza e cede.
  window.addEventListener(
    'scroll',
    () => {
      if (selfScroll) {
        selfScroll = false;
        return;
      }
      if (!raf) target = current = window.scrollY;
    },
    { passive: true },
  );
  // Qualquer interação que rola por conta própria interrompe a inércia.
  window.addEventListener('keydown', stop);
  window.addEventListener('pointerdown', stop);
  window.addEventListener('resize', () => {
    target = clamp(target, 0, maxScroll());
  });

  watchReducedMotion((r) => {
    reduced = r;
    if (r) stop();
  });
}
