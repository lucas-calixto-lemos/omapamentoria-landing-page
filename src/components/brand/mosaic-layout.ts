/**
 * Posição e movimento dos mosaicos (MapMosaic.astro).
 *
 * Geometria (medida na referência v2 do cliente, ver README): a arte de
 * 1920 × 1080 aparece girada −39,75°, com K = 1,128 px do design por px da
 * arte, cortada em x = 562 (px da arte), e ancorada no canto superior
 * esquerdo do Hero. O Hero da print tem 1366 × 777 px do design; como antes,
 * o mosaico cobre o Hero como `preserveAspectRatio="xMaxYMin slice"`.
 *
 * O da seção 2 usa a MESMA transformação, só deslocada pela distância
 * entre o topo do Hero e o topo da seção: é a continuação do cinza.
 */
import { prefersReducedMotion, watchReducedMotion } from '../../lib/motion';

/** Rotação −39,75° × escala K, como matriz [A, −B; B, A] (SVG: a b c d). */
export const A = 0.86786;
export const B = 0.72179;
export const K = Math.hypot(A, B);
/** Deslocamento da arte no Hero da print (px do design). */
export const E = -45.84;
export const F = 391.13;
export const CROP_X = 562;
export const DESIGN_W = 1366;
export const DESIGN_H = 777;

/** A arte se repete na vertical a cada 202,67 px (608 = 3 linhas). */
export const PERIOD = 608 / 3;
/** Faixa repetida: 5 linhas, começando em y = 30 (dentro da arte). */
export const BAND = 5 * PERIOD;
export const BAND_TOP = 30;
/** Cópias da faixa no plano: cobrem a área visível + uma volta. */
export const COPIES = 4;
/** Segundos por faixa: ~28 px do design por segundo (médio para lento). */
export const LOOP_S = 40;

export interface Box {
  width: number;
  height: number;
}

/** Escala e deslocamento do "slice" (xMaxYMin) do Hero de print no Hero real. */
export function slice(hero: Box): { s: number; ox: number } {
  const s = Math.max(hero.width / DESIGN_W, hero.height / DESIGN_H);
  return { s, ox: hero.width - DESIGN_W * s };
}

/** y da arte no ponto (x, y) em px do design do Hero de print. */
export function artY(x: number, y: number): number {
  return (B * (x - E) + A * (y - F)) / (K * K);
}

/**
 * Transform CSS do plano (cujo (0, 0) é o ponto (CROP_X, start) da arte) num
 * recipiente que começa `offsetY` px abaixo do topo do Hero e tem `box` de
 * tamanho. `start` é o início da faixa mais alta necessária.
 */
export function planeTransform(hero: Box, box: Box, offsetY: number): { css: string; start: number } {
  const { s, ox } = slice(hero);
  // Área do recipiente em px do design do Hero de print → menor y da arte.
  const toDesign = (x: number, y: number): [number, number] => [(x - ox) / s, (y + offsetY) / s];
  const ys = [
    [0, 0],
    [box.width, 0],
    [0, box.height],
    [box.width, box.height],
  ].map(([x, y]) => artY(...toDesign(x as number, y as number)));
  const ymin = Math.min(...ys);
  const start = BAND_TOP + Math.floor((ymin - BAND_TOP) / BAND) * BAND;
  const tx = ox + s * (A * CROP_X + B * start + E);
  const ty = s * (-B * CROP_X + A * start + F) - offsetY;
  const r = (v: number): string => v.toFixed(5);
  return {
    css: `matrix(${r(s * A)}, ${r(-s * B)}, ${r(s * B)}, ${r(s * A)}, ${r(tx)}, ${r(ty)})`,
    start,
  };
}

export function initMosaics(): void {
  const hero = document.getElementById('inicio');
  const mosaics = [...document.querySelectorAll<HTMLElement>('[data-mosaic]')];
  if (!hero || mosaics.length === 0) return;

  const layout = (): void => {
    const h = hero.getBoundingClientRect();
    for (const m of mosaics) {
      const plane = m.querySelector<HTMLElement>('[data-mosaic-plane]');
      if (!plane) continue;
      // O da seção 2 só aparece acima do retângulo branco (como na print).
      const clipTo = m.dataset['mosaic'] !== 'gray' ? document.querySelector('.what-is__box') : null;
      if (clipTo) {
        const top = m.parentElement?.getBoundingClientRect().top ?? 0;
        m.style.height = `${Math.max(0, clipTo.getBoundingClientRect().top - top)}px`;
      }
      const b = m.getBoundingClientRect();
      plane.style.transform = planeTransform(h, b, b.top - h.top).css;
      m.dataset['ready'] = '';
    }
  };

  layout();
  new ResizeObserver(layout).observe(document.body);
  window.addEventListener('resize', layout);
  void document.fonts.ready.then(layout);

  // Fora da tela, pausa. Os dois pausam e voltam JUNTOS: andam sincronizados,
  // e a continuidade entre eles depende disso.
  const visible = new Set<Element>();
  const sync = (): void => {
    const paused = visible.size === 0 || prefersReducedMotion();
    mosaics.forEach((m) => m.toggleAttribute('data-paused', paused));
  };
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
    sync();
  });
  mosaics.forEach((m) => io.observe(m));
  watchReducedMotion(sync);
}

/**
 * Paleta marinho (fundo + 5 tons) para a seção 2 institucional. Não vem de
 * um PNG do cliente: são os tons do mosaico azul trazidos para o marinho da
 * marca, com a mesma ordem (claro/escuro) e diferenças bem menores, para o
 * desenho ficar discreto.
 */
export const MOSAIC_NAVY = ['#00162e', '#031d39', '#001127', '#0d2d52', '#082543', '#000d1f'];
