import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { PIN, PIN_PANEL, pinPercent, ROUTE } from '../../src/components/map3d/map-art';
import { TILT_MAX, tiltFromPointer } from '../../src/components/map3d/map3d';

describe('mapa 3D', () => {
  it('a rota termina embaixo do pin', () => {
    const coords = ROUTE.match(/-?\d+(\.\d+)?/g)!.map(Number);
    const [x, y] = coords.slice(-2) as [number, number];
    expect(x).toBe(PIN.x);
    expect(y).toBeGreaterThanOrEqual(PIN.y);
    expect(y - PIN.y).toBeLessThan(8);
  });

  it('a posição do pin no CSS bate com a geometria da arte', () => {
    const css = readFileSync('src/components/map3d/MapPanel.astro', 'utf8');
    const left = Number(/--pin-left:\s*([\d.]+)%/.exec(css)?.[1]);
    const top = Number(/--pin-top:\s*([\d.]+)%/.exec(css)?.[1]);
    expect(left).toBeCloseTo(pinPercent.left, 1);
    expect(top).toBeCloseTo(pinPercent.top, 1);
    expect(PIN_PANEL).toBe(2);
  });

  it('a inclinação pelo mouse é limitada e neutra no centro', () => {
    expect(tiltFromPointer(500, 400, 1000, 800)).toEqual({ x: -0, y: 0 });
    const corner = tiltFromPointer(99999, 99999, 1000, 800);
    expect(Math.abs(corner.x)).toBeLessThanOrEqual(TILT_MAX.x);
    expect(Math.abs(corner.y)).toBeLessThanOrEqual(TILT_MAX.y);
  });
});
