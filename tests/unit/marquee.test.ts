import { describe, expect, it } from 'vitest';
import { groupsNeeded, loopDuration, MARQUEE_SPEED } from '../../src/sections/aprovados/marquee';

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
});
