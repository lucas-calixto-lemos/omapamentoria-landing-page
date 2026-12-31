/**
 * Zoom que acompanha as animações de "O que é" (2026-12-31, ideia do
 * cliente, em teste): no close do começo o vídeo fica um pouco menor; à
 * medida que o desenho se fecha no centro e sobra branco, ele aproxima.
 *
 * A curva (escala e centro do desenho ao longo do tempo) foi medida quadro a
 * quadro e suavizada (scripts/media/zoom_curves.py → zoom-curves.ts). Aqui:
 * - lê o tempo do vídeo e interpola a curva;
 * - ainda passa por uma suavização exponencial a cada quadro, para não haver
 *   degrau nenhum (tem de ser quase imperceptível);
 * - quando o loop volta ao início (corte seco do close), salta junto, sem
 *   "desfazer" o zoom na frente da pessoa;
 * - só `transform` no próprio vídeo (a caixa dele já usa transform na troca
 *   de modo); só roda com a seção visível; nada com "reduzir movimento".
 */
import { prefersReducedMotion } from '../../lib/motion';
import { ZOOM_CURVES, ZOOM_STEP_S, type ZoomCurve } from './zoom-curves';

/** Quanto o zoom puxa o centro do desenho para o centro do quadro (0–1). */
const RECENTER = 0.7;
/** Tempo de resposta da suavização (s). */
const EASE_S = 0.35;

/** Valor da curva no tempo `t` (interpolação linear entre os pontos). */
export function sample(values: readonly number[], t: number): number {
  if (!values.length) return 1;
  const pos = Math.max(0, t) / ZOOM_STEP_S;
  const i = Math.min(values.length - 1, Math.floor(pos));
  const j = Math.min(values.length - 1, i + 1);
  const f = Math.min(1, pos - i);
  const a = values[i] ?? 1;
  const b = values[j] ?? a;
  return a + (b - a) * f;
}

interface Track {
  video: HTMLVideoElement;
  curve: ZoomCurve;
  s: number;
  x: number;
  y: number;
  last: number;
}

export function initZoom(root: HTMLElement): void {
  if (prefersReducedMotion()) return;
  const tracks: Track[] = [];
  for (const video of root.querySelectorAll<HTMLVideoElement>('[data-swap-video]')) {
    const key = video.dataset['swapVideo'];
    if (key !== 'cursinho' && key !== 'mentoria') continue;
    const curve = ZOOM_CURVES[key];
    tracks.push({ video, curve, s: sample(curve.s, 0), x: 0.5, y: 0.5, last: 0 });
  }
  if (!tracks.length) return;

  let frame = 0;
  let prev = 0;
  const step = (now: number): void => {
    const dt = prev ? Math.min(0.1, (now - prev) / 1000) : 0;
    prev = now;
    const k = 1 - Math.exp(-dt / EASE_S);
    for (const tr of tracks) {
      const t = tr.video.currentTime;
      const target = { s: sample(tr.curve.s, t), x: sample(tr.curve.x, t), y: sample(tr.curve.y, t) };
      // Voltou ao início (loop ou troca de modo): acompanha o corte, sem transição.
      const snap = t < tr.last - 0.5 || dt === 0;
      tr.last = t;
      tr.s = snap ? target.s : tr.s + (target.s - tr.s) * k;
      tr.x = snap ? target.x : tr.x + (target.x - tr.x) * k;
      tr.y = snap ? target.y : tr.y + (target.y - tr.y) * k;
      const tx = (0.5 - tr.x) * tr.s * RECENTER * 100;
      const ty = (0.5 - tr.y) * tr.s * RECENTER * 100;
      tr.video.style.transform = `translate(${tx.toFixed(2)}%, ${ty.toFixed(2)}%) scale(${tr.s.toFixed(4)})`;
    }
    frame = requestAnimationFrame(step);
  };

  new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    prev = 0;
    if (entry?.isIntersecting) frame = requestAnimationFrame(step);
  }).observe(root);
}
