import { describe, expect, it } from 'vitest';
import {
  cumulative,
  sampleArc,
  sceneProgress,
  staggered,
  growth,
  wave,
} from '../../src/components/living-line/geometry';
import { SCENES } from '../../src/components/living-line/scenes';

describe('curvas vivas: geometria', () => {
  it('amostra o arco do ângulo inicial ao final, no raio certo', () => {
    const pts = sampleArc({ cx: 10, cy: 20, r: 100, from: 0, to: 90, width: 5 }, 11);
    expect(pts).toHaveLength(11);
    expect(pts[0]!.x).toBeCloseTo(110);
    expect(pts[0]!.y).toBeCloseTo(20);
    expect(pts[10]!.x).toBeCloseTo(10);
    expect(pts[10]!.y).toBeCloseTo(120);
    // Comprimento ≈ quarto de circunferência.
    expect(cumulative(pts).at(-1)!).toBeCloseTo((Math.PI * 100) / 2, 0);
  });

  it('arco de cena nova: surge do zero ao inteiro, sem voltar enquanto se rola para baixo', () => {
    expect(growth(0)).toBe(0);
    expect(growth(1)).toBe(1);
    expect(growth(-1)).toBe(0);
    expect(growth(2)).toBe(1);
    let prev = 0;
    for (let p = 0.01; p <= 1; p += 0.01) {
      const cur = growth(p);
      expect(cur).toBeGreaterThanOrEqual(prev);
      prev = cur;
    }
  });

  it('defasagem entre arcos preserva começo e fim da troca', () => {
    for (let k = 0; k < 3; k += 1) {
      expect(staggered(0, k, 3)).toBe(0);
      expect(staggered(1, k, 3)).toBe(1);
    }
    expect(staggered(0.3, 0, 3)).toBeGreaterThan(staggered(0.3, 2, 3));
  });

  it('progresso da troca segue o scroll e é limitado a [0, 1]', () => {
    expect(sceneProgress(0, 100, 300)).toBe(0);
    expect(sceneProgress(200, 100, 300)).toBe(0.5);
    expect(sceneProgress(900, 100, 300)).toBe(1);
  });

  it('o ruído da borda é suave e limitado (ondulação sutil)', () => {
    for (let s = 0; s < 50; s += 0.37) {
      expect(Math.abs(wave(s, 1.2, 3))).toBeLessThanOrEqual(1);
      expect(Math.abs(wave(s + 0.01, 1.2, 3) - wave(s, 1.2, 3))).toBeLessThan(0.1);
    }
  });

  it('toda cena tem ao menos um arco e a Hero vem primeiro', () => {
    expect(SCENES[0]?.trigger).toBe('#inicio');
    for (const s of SCENES) expect(s.arcs.length).toBeGreaterThan(0);
  });
});
