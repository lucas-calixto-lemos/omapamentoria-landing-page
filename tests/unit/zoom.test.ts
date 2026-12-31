import { describe, expect, it } from 'vitest';
import { ZOOM_CURVES, ZOOM_STEP_S } from '../../src/sections/cursinho-mentoria/zoom-curves';
import { sample } from '../../src/sections/cursinho-mentoria/zoom';

describe('zoom das animações', () => {
  it('interpola a curva entre os pontos e segura nas pontas', () => {
    const v = [1, 2, 4];
    expect(sample(v, 0)).toBe(1);
    expect(sample(v, ZOOM_STEP_S / 2)).toBeCloseTo(1.5);
    expect(sample(v, ZOOM_STEP_S * 1.5)).toBeCloseTo(3);
    expect(sample(v, 999)).toBe(4);
    expect(sample(v, -1)).toBe(1);
  });

  it('curvas: menor no começo (close), maior no fim, dentro de limites discretos e sem saltos', () => {
    for (const curve of Object.values(ZOOM_CURVES)) {
      expect(curve.s[0]).toBeLessThan(1);
      expect(curve.s.at(-1)).toBeGreaterThan(1);
      for (const s of curve.s) expect(s).toBeGreaterThanOrEqual(0.85);
      for (const s of curve.s) expect(s).toBeLessThanOrEqual(1.4);
      // Entre dois pontos (0,25 s) a escala muda no máximo 4%: mudança lenta.
      for (let i = 1; i < curve.s.length; i++)
        expect(Math.abs(curve.s[i]! - curve.s[i - 1]!)).toBeLessThan(0.04);
    }
  });
});
