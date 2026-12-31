import { describe, expect, it } from 'vitest';
import {
  easeRate,
  groupsNeeded,
  loopDuration,
  MARQUEE_SLOW,
  MARQUEE_SPEED,
} from '../../src/sections/aprovados/marquee';

describe('corrente de aprovados', () => {
  it('as listas cobrem a tela inteira mesmo no fim de uma volta (sem buraco)', () => {
    for (const [group, vw] of [
      [1200, 1440],
      [1200, 390],
      [300, 2560],
      [5000, 1440],
    ] as const) {
      const n = groupsNeeded(group, vw);
      // No pior momento a trilha andou uma lista inteira: sobra (n − 1) listas.
      expect((n - 1) * group).toBeGreaterThanOrEqual(vw);
    }
  });

  it('velocidade constante: a volta dura largura ÷ velocidade', () => {
    expect(loopDuration(1200)).toBeCloseTo((1200 / MARQUEE_SPEED) * 1000);
    expect(loopDuration(2400) / loopDuration(1200)).toBeCloseTo(2);
  });

  it('lista sem largura (ainda não medida) não cria cópias', () => {
    expect(groupsNeeded(0, 1440)).toBe(1);
  });

  it('câmera lenta: a velocidade muda aos poucos, sem pular, e chega ao alvo', () => {
    let rate = 1;
    const seen: number[] = [];
    for (let i = 0; i < 120; i++) {
      rate = easeRate(rate, MARQUEE_SLOW, 1 / 60);
      seen.push(rate);
    }
    // Primeiro quadro: só um pouco mais lento (sem tranco).
    expect(seen[0]).toBeGreaterThan(0.85);
    // Sempre diminuindo, até chegar exatamente ao alvo.
    expect(seen.every((v, i) => i === 0 || v <= seen[i - 1]!)).toBe(true);
    expect(seen.at(-1)).toBe(MARQUEE_SLOW);
  });

  it('o mesmo tempo dá o mesmo resultado em 30 ou 120 quadros por segundo', () => {
    let a = 1;
    let b = 1;
    for (let i = 0; i < 9; i++) a = easeRate(a, MARQUEE_SLOW, 1 / 30);
    for (let i = 0; i < 36; i++) b = easeRate(b, MARQUEE_SLOW, 1 / 120);
    expect(a).toBeCloseTo(b, 3);
  });
});
