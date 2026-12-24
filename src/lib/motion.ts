/**
 * Utilitários de movimento compartilhados.
 *
 * Por que um loop único de scroll? Cada efeito (parallax, profundidade,
 * destaque do vídeo) precisa ler a posição da página. Um listener + um
 * requestAnimationFrame para todos evita leituras/escritas intercaladas no
 * DOM (layout thrashing), que é o que causa travadas no scroll.
 */

const REDUCED = '(prefers-reduced-motion: reduce)';

export function prefersReducedMotion(): boolean {
  return window.matchMedia(REDUCED).matches;
}

/** Chama `cb` agora e sempre que a preferência do sistema mudar. */
export function watchReducedMotion(cb: (reduced: boolean) => void): () => void {
  const mq = window.matchMedia(REDUCED);
  const handler = (): void => cb(mq.matches);
  handler();
  mq.addEventListener('change', handler);
  return () => mq.removeEventListener('change', handler);
}

export interface FrameInfo {
  scrollY: number;
  viewportHeight: number;
}

type FrameCallback = (info: FrameInfo) => void;

const subscribers = new Set<FrameCallback>();
let scheduled = false;
let listening = false;

function flush(): void {
  scheduled = false;
  const info: FrameInfo = { scrollY: window.scrollY, viewportHeight: window.innerHeight };
  subscribers.forEach((cb) => cb(info));
}

function schedule(): void {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(flush);
}

/** Inscreve `cb` para rodar no máximo uma vez por frame após scroll/resize. */
export function onScrollFrame(cb: FrameCallback): () => void {
  subscribers.add(cb);
  if (!listening) {
    listening = true;
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
  }
  schedule();
  return () => subscribers.delete(cb);
}

export const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));
