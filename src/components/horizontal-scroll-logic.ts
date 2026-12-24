/**
 * Regras PURAS (sem DOM) do scroll horizontal com a roda do mouse.
 * Separadas do componente para serem testadas em unit tests.
 *
 * Princípio: a roda só é "capturada" enquanto o conteúdo ainda pode andar
 * naquela direção. No início/fim, o evento passa adiante e a página rola:
 * o usuário nunca fica preso.
 */

/** Folga para arredondamentos de subpixel do scrollLeft. */
export const EDGE_EPSILON = 1;

export interface WheelDecision {
  /** true = impedir o scroll da página e mover o conteúdo. */
  consume: boolean;
  /** Novo alvo de scrollLeft (px). */
  target: number;
}

/**
 * @param delta   deslocamento vertical da roda, já normalizado em px (+ = para baixo)
 * @param target  alvo atual da animação (não o scrollLeft momentâneo: assim
 *                giros rápidos acumulam em vez de "brigar" com a animação)
 * @param max     scrollWidth - clientWidth
 */
export function resolveWheel(delta: number, target: number, max: number): WheelDecision {
  if (max <= EDGE_EPSILON || delta === 0) return { consume: false, target };
  if (delta > 0 && target >= max - EDGE_EPSILON) return { consume: false, target: max };
  if (delta < 0 && target <= EDGE_EPSILON) return { consume: false, target: 0 };
  return { consume: true, target: Math.min(max, Math.max(0, target + delta)) };
}

/** Converte `deltaMode` (pixels / linhas / páginas) para pixels. */
export function normalizeWheelDelta(delta: number, deltaMode: number, pageSize: number): number {
  if (deltaMode === 1) return delta * 16; // DOM_DELTA_LINE (Firefox com mouse)
  if (deltaMode === 2) return delta * pageSize; // DOM_DELTA_PAGE
  return delta;
}

/** Posição do "puxador" (px) a partir do scroll. */
export function thumbOffset(scrollLeft: number, max: number, travel: number): number {
  if (max <= 0) return 0;
  return (Math.min(max, Math.max(0, scrollLeft)) / max) * travel;
}

/** Scroll correspondente a arrastar o puxador `dx` px. */
export function scrollFromDrag(startScroll: number, dx: number, max: number, travel: number): number {
  if (travel <= 0) return startScroll;
  return Math.min(max, Math.max(0, startScroll + (dx * max) / travel));
}
