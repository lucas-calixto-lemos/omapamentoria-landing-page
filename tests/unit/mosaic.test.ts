import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MOSAIC_BLUE, MOSAIC_GRAY, MOSAIC_PATHS } from '../../src/components/brand/mosaic-art';
import {
  BAND,
  BAND_TOP,
  LOOP_S,
  PERIOD,
  planeTransform,
  slice,
  MOSAIC_NAVY,
} from '../../src/components/brand/mosaic-layout';

describe('mosaico vetorizado', () => {
  it('uma geometria (5 tons) e duas paletas de fundo + 5 tons', () => {
    expect(MOSAIC_PATHS).toHaveLength(5);
    expect(MOSAIC_GRAY).toHaveLength(6);
    expect(MOSAIC_BLUE).toHaveLength(6);
    for (const d of MOSAIC_PATHS) expect(d).toMatch(/^M[\d.]+ [\d.]+L/);
  });

  it('o fundo azul do mosaico é o azul do logo', () => {
    expect(MOSAIC_BLUE[0]).toBe('#0080ff');
  });

  it('a paleta marinho tem fundo + 5 tons e o fundo é o marinho da marca', () => {
    expect(MOSAIC_NAVY).toHaveLength(6);
    expect(MOSAIC_NAVY[0]).toBe('#00162e');
  });
});

describe('mosaico: colocação e movimento', () => {
  it('no Hero da print (1366 × 777), reproduz a matriz medida na referência', () => {
    expect(slice({ width: 1366, height: 777 })).toEqual({ s: 1, ox: 0 });
  });

  it('o azul é a continuação do cinza: mesmo ponto da arte, mesma posição na página', () => {
    const hero = { width: 1366, height: 777 };
    const gray = planeTransform(hero, hero, 0);
    const blue = planeTransform(hero, { width: 1366, height: 300 }, 777);
    const nums = (css: string): [number, number, number, number, number, number] =>
      css.match(/-?[\d.]+/g)!.map(Number) as [number, number, number, number, number, number];
    const [a, b, c, d, tx, ty] = nums(gray.css);
    const [a2, b2, c2, d2, tx2, ty2] = nums(blue.css);
    expect([a2, b2, c2, d2]).toEqual([a, b, c, d]);
    // Ponto do plano azul em coordenadas do Hero = mesmo ponto do cinza.
    const shift = blue.start - gray.start; // em px da arte
    expect(tx2).toBeCloseTo(tx + c * shift, 3);
    expect(ty2 + 777).toBeCloseTo(ty + d * shift, 3);
  });

  it('a faixa repetida é um número inteiro de linhas da arte e cabe nela', () => {
    expect(BAND / PERIOD).toBeCloseTo(5, 9);
    expect(BAND_TOP + BAND).toBeLessThan(1080);
  });

  it('a animação CSS anda exatamente uma faixa e usa LOOP_S', () => {
    const css = readFileSync('src/components/brand/MapMosaic.astro', 'utf8');
    expect(css).toContain(`translateY(-${BAND.toFixed(2)}px)`);
    expect(css).toContain(`mosaic-flow ${LOOP_S}s linear infinite`);
  });
});
