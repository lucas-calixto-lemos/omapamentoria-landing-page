import { describe, expect, it } from 'vitest';
import { approach, wheelDeltaPx } from '../../src/lib/smooth-scroll';

describe('rolagem suave da roda', () => {
  it('converte linhas e páginas para px', () => {
    expect(wheelDeltaPx(100, 0, 800)).toBe(100);
    expect(wheelDeltaPx(3, 1, 800)).toBe(48);
    expect(wheelDeltaPx(1, 2, 800)).toBe(800);
  });

  it('aproxima do alvo sem passar e chega em ~0,3 s (90%)', () => {
    let y = 0;
    for (let i = 0; i < 18; i += 1) y = approach(y, 1000, 1 / 60);
    expect(y).toBeGreaterThan(850);
    expect(y).toBeLessThan(1000);
    for (let i = 0; i < 200; i += 1) y = approach(y, 1000, 1 / 60);
    expect(y).toBe(1000);
  });

  it('não depende da taxa de quadros (30 vs 60 quadros/s)', () => {
    let a = 0;
    let b = 0;
    for (let i = 0; i < 30; i += 1) a = approach(a, 500, 1 / 60);
    for (let i = 0; i < 15; i += 1) b = approach(b, 500, 1 / 30);
    expect(Math.abs(a - b)).toBeLessThan(1);
  });
});
