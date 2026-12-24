import { describe, expect, it } from 'vitest';
import {
  normalizeWheelDelta,
  resolveWheel,
  scrollFromDrag,
  thumbOffset,
} from '../../src/components/horizontal-scroll-logic';

describe('resolveWheel: nunca prende o usuário', () => {
  const MAX = 400;

  it('rolar para baixo no meio do conteúdo move para o lado e segura a página', () => {
    expect(resolveWheel(100, 150, MAX)).toEqual({ consume: true, target: 250 });
  });

  it('rolar para cima no meio do conteúdo volta para a esquerda', () => {
    expect(resolveWheel(-100, 150, MAX)).toEqual({ consume: true, target: 50 });
  });

  it('no FIM, rolar para baixo libera a página', () => {
    expect(resolveWheel(100, MAX, MAX).consume).toBe(false);
  });

  it('no INÍCIO, rolar para cima libera a página', () => {
    expect(resolveWheel(-100, 0, MAX).consume).toBe(false);
  });

  it('tolera arredondamento de subpixel nas pontas', () => {
    expect(resolveWheel(50, MAX - 0.5, MAX).consume).toBe(false);
    expect(resolveWheel(-50, 0.4, MAX).consume).toBe(false);
  });

  it('o alvo nunca passa das pontas', () => {
    expect(resolveWheel(1000, 350, MAX).target).toBe(MAX);
    expect(resolveWheel(-1000, 50, MAX).target).toBe(0);
  });

  it('sem conteúdo excedente, a página rola normalmente', () => {
    expect(resolveWheel(100, 0, 0).consume).toBe(false);
  });

  it('giros sucessivos acabam liberando a página (sem loop infinito)', () => {
    let target = 0;
    let consumed = 0;
    for (let i = 0; i < 100; i++) {
      const d = resolveWheel(53, target, MAX);
      if (!d.consume) break;
      target = d.target;
      consumed++;
    }
    expect(target).toBe(MAX);
    expect(consumed).toBeLessThan(100);
  });
});

describe('normalizeWheelDelta', () => {
  it('converte linhas e páginas em pixels', () => {
    expect(normalizeWheelDelta(3, 1, 800)).toBe(48);
    expect(normalizeWheelDelta(1, 2, 800)).toBe(800);
    expect(normalizeWheelDelta(120, 0, 800)).toBe(120);
  });
});

describe('puxador', () => {
  it('posição acompanha o scroll proporcionalmente', () => {
    expect(thumbOffset(0, 400, 200)).toBe(0);
    expect(thumbOffset(200, 400, 200)).toBe(100);
    expect(thumbOffset(400, 400, 200)).toBe(200);
    expect(thumbOffset(999, 400, 200)).toBe(200);
  });

  it('arrastar converte deslocamento do puxador em scroll, limitado às pontas', () => {
    expect(scrollFromDrag(0, 100, 400, 200)).toBe(200);
    expect(scrollFromDrag(300, 500, 400, 200)).toBe(400);
    expect(scrollFromDrag(100, -500, 400, 200)).toBe(0);
  });
});
