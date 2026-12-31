/**
 * Comportamento do mapa 3D.
 *
 * - Abertura: ao carregar a página (ou quando o mapa entra na tela, se a
 *   página abriu já rolada), marca `.is-open`; o CSS faz a sanfona abrir, a
 *   rota se desenhar e o pin cair. Com movimento reduzido, já aparece aberto.
 * - Inclinação com o mouse: o mapa gira poucos graus seguindo o ponteiro,
 *   mostrando sutilmente outros lados (bordas e espessura).
 * - "Respiração": uma oscilação lentíssima, para o mapa nunca parecer congelado.
 *
 * O loop de animação só roda com o mapa visível na tela.
 */
import { prefersReducedMotion, watchReducedMotion } from '../../lib/motion';

/** Inclinação máxima pelo mouse, em graus. */
export const TILT_MAX = { x: 7, y: 11 };
/** Amplitude (graus) e período (s) da respiração. */
const BREATH = { amp: 1.1, period: 7 };
const EASE = 0.06;
/** Sem mouse mexendo, só a respiração anda: ~30 quadros/s bastam. */
const IDLE_FRAME_MS = 33;

/** Ponteiro (px) → inclinação alvo (graus). Ponteiro abaixo = mapa inclina
 *  para frente; à direita = gira para a direita. */
export function tiltFromPointer(
  clientX: number,
  clientY: number,
  width: number,
  height: number,
): { x: number; y: number } {
  const nx = Math.max(-1, Math.min(1, (clientX / width) * 2 - 1));
  const ny = Math.max(-1, Math.min(1, (clientY / height) * 2 - 1));
  return { x: -ny * TILT_MAX.x, y: nx * TILT_MAX.y };
}

export function initMap3D(root: HTMLElement): void {
  const tilt = root.querySelector<HTMLElement>('[data-map3d-tilt]');
  if (!tilt) return;

  let reduced = prefersReducedMotion();
  let visible = false;
  let raf = 0;
  const target = { x: 0, y: 0 };
  const current = { x: 0, y: 0 };
  const start = performance.now();

  const open = (): void => {
    if (root.classList.contains('is-open')) return;
    // Dois frames: garante que o estado fechado foi pintado antes de abrir
    // (senão a transição não acontece e o mapa "pula" aberto).
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('is-open')));
  };

  let lastPaint = 0;
  const frame = (now: number): void => {
    const settling = Math.abs(target.x - current.x) > 0.01 || Math.abs(target.y - current.y) > 0.01;
    if (!settling && now - lastPaint < IDLE_FRAME_MS) {
      raf = visible && !reduced ? requestAnimationFrame(frame) : 0;
      return;
    }
    lastPaint = now;
    current.x += (target.x - current.x) * EASE;
    current.y += (target.y - current.y) * EASE;
    const t = ((now - start) / 1000) * ((2 * Math.PI) / BREATH.period);
    const bx = Math.sin(t) * BREATH.amp;
    const by = Math.cos(t * 0.8) * BREATH.amp;
    tilt.style.transform = `rotateX(${(current.x + bx).toFixed(3)}deg) rotateY(${(current.y + by).toFixed(3)}deg)`;
    raf = visible && !reduced ? requestAnimationFrame(frame) : 0;
  };

  const run = (): void => {
    if (!raf && visible && !reduced) raf = requestAnimationFrame(frame);
  };

  new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false;
    if (visible) {
      open();
      run();
    }
  }).observe(root);

  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  window.addEventListener(
    'pointermove',
    (e) => {
      if (reduced || !fine.matches || e.pointerType === 'touch') return;
      const t = tiltFromPointer(e.clientX, e.clientY, window.innerWidth, window.innerHeight);
      target.x = t.x;
      target.y = t.y;
    },
    { passive: true },
  );
  document.documentElement.addEventListener('pointerleave', () => {
    target.x = 0;
    target.y = 0;
  });

  watchReducedMotion((r) => {
    reduced = r;
    if (r) {
      cancelAnimationFrame(raf);
      raf = 0;
      tilt.style.transform = '';
      root.classList.add('is-open');
    } else {
      run();
    }
  });
}
