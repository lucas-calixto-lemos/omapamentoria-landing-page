import { describe, expect, it } from 'vitest';
import { TILT_MAX, tiltFor } from '../../src/sections/aprovados/card-tilt';

describe('inclinação do card de aprovado', () => {
  it('mouse no centro: card reto', () => {
    expect(tiltFor(0.5, 0.5)).toEqual({ rx: 0, ry: 0 });
  });

  it('o lado em que o mouse está vai para trás', () => {
    // Direita: rotateY positivo leva a borda direita para trás.
    expect(tiltFor(1, 0.5).ry).toBe(TILT_MAX);
    expect(tiltFor(0, 0.5).ry).toBe(-TILT_MAX);
    // Embaixo: rotateX negativo leva a borda de baixo para trás.
    expect(tiltFor(0.5, 1).rx).toBe(-TILT_MAX);
    expect(tiltFor(0.5, 0).rx).toBe(TILT_MAX);
  });

  it('nunca passa do máximo, mesmo com o mouse fora do card (ele cresce no hover)', () => {
    const { rx, ry } = tiltFor(1.3, -0.4);
    expect(Math.abs(rx)).toBeLessThanOrEqual(TILT_MAX);
    expect(Math.abs(ry)).toBeLessThanOrEqual(TILT_MAX);
  });
});
