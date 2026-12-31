import { describe, expect, it } from 'vitest';
import { SPAWN_SECONDS, spawnStage } from '../../src/components/bot/bot';
import {
  EXPRESSIONS,
  bodyPath,
  drawPose,
  eyeStates,
  restPose,
  type Expression,
  type Pt,
} from '../../src/components/bot/bot-shapes';
import { heroBotLayout, introCurve, nextSpot, type Box } from '../../src/sections/hero/hero-bot';

const names = Object.keys(EXPRESSIONS) as Expression[];

describe('desenho do bot', () => {
  it('toda expressão tem dois olhos com a mesma quantidade de pontos (dá para interpolar)', () => {
    const counts = names.flatMap((n) => eyeStates(n).map((e) => e.points.length));
    expect(counts).toHaveLength(names.length * 2);
    expect(new Set(counts).size).toBe(1);
  });

  it('nenhum contorno sai com número inválido', () => {
    for (const n of names) expect(JSON.stringify(drawPose(restPose(n)))).not.toMatch(/NaN|Infinity/);
    expect(bodyPath({ speed: 1, phase: 2, tail: 0 })).not.toMatch(/NaN/);
  });

  it('o rastro estica com a velocidade', () => {
    const reach = (speed: number): number =>
      Math.max(...(bodyPath({ speed, phase: 0 }).match(/-?\d+\.\d/g) ?? []).map(Number));
    expect(reach(1)).toBeGreaterThan(reach(0) + 30);
  });
});

describe('nascimento', () => {
  it('começa do nada, de olhos fechados e sem rastro; termina completo', () => {
    expect(spawnStage(0)).toEqual({ scale: 0, tail: 0, open: 0 });
    expect(spawnStage(SPAWN_SECONDS)).toEqual({ scale: 1, tail: 1, open: 1 });
  });

  it('só abre os olhos depois de crescer, e cresce com sutileza', () => {
    expect(spawnStage(0.8)).toMatchObject({ scale: 1, open: 0 });
    for (let t = 0; t < 1; t += 0.02) expect(spawnStage(t).scale).toBeLessThan(1.06);
  });
});

describe('trajeto no Hero', () => {
  const title: Box = { left: 400, right: 966, top: 60, bottom: 210 };
  const actions: Box = { left: 540, right: 826, top: 290, bottom: 340 };
  const layout = heroBotLayout(1366, title, actions, 390);

  it('nasce à esquerda do título e passeia à direita, dentro da tela', () => {
    expect(layout.start[0] + layout.radius * 1.5).toBeLessThan(title.left);
    expect(layout.area.left - layout.radius).toBeGreaterThan(title.right);
    expect(layout.area.right + layout.radius).toBeLessThan(1366);
  });

  it('passa por baixo do botão, sem subir até ele', () => {
    const curve = introCurve(layout.start, layout.under, [layout.area.left, 120]);
    expect(curve(0)).toEqual(layout.start);
    expect(curve(1)).toEqual([layout.area.left, 120]);
    for (let t = 0; t <= 1; t += 0.01) {
      const [x, y] = curve(t);
      if (x > actions.left && x < actions.right) expect(y).toBeGreaterThan(actions.bottom);
    }
  });

  it('o passeio nunca sai da área e sempre anda um pouco', () => {
    let at: Pt = [layout.area.left, layout.area.top];
    for (let i = 0; i < 200; i++) {
      const to = nextSpot(layout.area, at, layout.radius);
      expect(to[0]).toBeGreaterThanOrEqual(layout.area.left);
      expect(to[0]).toBeLessThanOrEqual(layout.area.right);
      expect(to[1]).toBeGreaterThanOrEqual(layout.area.top);
      expect(to[1]).toBeLessThanOrEqual(layout.area.bottom);
      expect(Math.hypot(to[0] - at[0], to[1] - at[1])).toBeGreaterThan(0);
      at = to;
    }
  });

  it('no celular fica pequeno e cabe na margem', () => {
    const phone = heroBotLayout(
      412,
      { left: 70, right: 342, top: 24, bottom: 104 },
      { left: 60, right: 352, top: 200, bottom: 250 },
      282,
    );
    expect(phone.start[0] - phone.radius).toBeGreaterThan(0);
    expect(phone.area.left + phone.radius).toBeLessThanOrEqual(412);
  });
});
