/**
 * Geometria pura das curvas "vivas" (sem DOM: testável).
 *
 * Cada curva é um arco de círculo amostrado em N pontos. Uma "cena" é um
 * conjunto de arcos ancorados num elemento da página. Ao rolar para baixo, os
 * arcos de cada cena nova SURGEM, traçados (`growth`), sem apagar os
 * anteriores. Como tudo é função do scroll, voltar desfaz o traçado.
 */

export interface Point {
  x: number;
  y: number;
}

/** Arco em coordenadas absolutas (px do documento). Ângulos em graus, no
 *  sentido da tela (0° = direita, 90° = para baixo). */
export interface Arc {
  cx: number;
  cy: number;
  r: number;
  from: number;
  to: number;
  /** Espessura do traço, em px. */
  width: number;
}

export const SAMPLES = 140;

export function sampleArc(arc: Arc, n = SAMPLES): Point[] {
  const pts: Point[] = [];
  const a0 = (arc.from * Math.PI) / 180;
  const a1 = (arc.to * Math.PI) / 180;
  for (let i = 0; i < n; i += 1) {
    const a = a0 + ((a1 - a0) * i) / (n - 1);
    pts.push({ x: arc.cx + arc.r * Math.cos(a), y: arc.cy + arc.r * Math.sin(a) });
  }
  return pts;
}

export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
export const smooth = (t: number): number => t * t * (3 - 2 * t);

/** Ruído suave e barato: soma de senos com frequências "irracionais".
 *  `seed` desloca as fases para cada canal ter o seu próprio padrão. */
export function wave(s: number, t: number, seed: number): number {
  return (
    Math.sin(s * 1.0 + t * 0.9 + seed * 1.7) * 0.5 +
    Math.sin(s * 2.31 - t * 0.63 + seed * 3.1) * 0.3 +
    Math.sin(s * 4.17 + t * 1.27 + seed * 5.3) * 0.2
  );
}

/** Comprimento acumulado ao longo da polilinha. */
export function cumulative(pts: Point[]): number[] {
  const acc = [0];
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1] as Point;
    const b = pts[i] as Point;
    acc.push((acc[i - 1] as number) + Math.hypot(b.x - a.x, b.y - a.y));
  }
  return acc;
}

/** Progresso da troca de cena a partir do scroll: 0 antes de `start`,
 *  1 depois de `end`, linear entre os dois. */
export function sceneProgress(scrollY: number, start: number, end: number): number {
  if (end <= start) return scrollY >= end ? 1 : 0;
  return clamp01((scrollY - start) / (end - start));
}

/** Quanto de um arco já foi traçado (0 → 1) para o progresso `p` da
 *  chegada da sua seção: começa e termina suave. */
export const growth = (p: number): number => smooth(clamp01(p));

/** Progresso da troca para o arco `k` de `count`: os arcos saem um pouco
 *  defasados, para não andarem em bloco. */
export function staggered(p: number, k: number, count: number, spread = 0.16): number {
  if (count <= 1) return p;
  const offset = (spread * k) / (count - 1);
  return clamp01((p - offset) / (1 - spread));
}
