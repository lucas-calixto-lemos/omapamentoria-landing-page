import { describe, expect, it } from 'vitest';
import geometry from '../../src/assets/hero/geometry.json';
import {
  DEPTH_MAX_RATIO,
  heroOffsets,
  MOUSE_PANEL,
  MOUSE_PEOPLE,
  PARALLAX_RATE,
  pointerTarget,
  STUDENTS_DROP_RATIO,
} from '../../src/sections/hero/hero.motion';

describe('profundidade do Hero', () => {
  it('a subida máxima dos estudantes é menor que a sobra abaixo da moldura (sem vão na base)', () => {
    const { frame, students } = geometry;
    const footroomRatio = (students.height - students.offsetTop - frame.height) / frame.height;
    expect(DEPTH_MAX_RATIO + STUDENTS_DROP_RATIO).toBeLessThan(footroomRatio);
  });

  it('estudantes sobem ao descer e voltam ao subir', () => {
    const down = heroOffsets(300, 800, 270);
    const top = heroOffsets(0, 800, 270);
    expect(down.depth).toBeLessThan(0);
    expect(top.depth).toBeCloseTo(0);
  });

  it('subida nunca passa do limite, mesmo rolando muito', () => {
    expect(heroOffsets(5000, 800, 270).depth).toBeGreaterThanOrEqual(-DEPTH_MAX_RATIO * 270 - 1e-9);
  });

  it('parallax do palco é sutil e proporcional', () => {
    expect(heroOffsets(400, 800, 270).stage).toBeCloseTo(400 * PARALLAX_RATE);
    expect(PARALLAX_RATE).toBeLessThan(0.5);
  });
});

describe('parallax de mouse do Hero', () => {
  it('somado à profundidade máxima, ainda não abre vão na base dos estudantes', () => {
    const { frame, students } = geometry;
    const footroomRatio = (students.height - students.offsetTop - frame.height) / frame.height;
    // MOUSE_PEOPLE está em px do design numa moldura de 380 px do design.
    expect(DEPTH_MAX_RATIO + STUDENTS_DROP_RATIO + MOUSE_PEOPLE.y / 380).toBeLessThan(footroomRatio);
  });

  it('ponteiro no centro não desloca; nas bordas fica em ±1', () => {
    expect(pointerTarget(500, 400, 1000, 800)).toEqual({ x: 0, y: 0 });
    expect(pointerTarget(0, 0, 1000, 800)).toEqual({ x: -1, y: -1 });
    expect(pointerTarget(1000, 800, 1000, 800)).toEqual({ x: 1, y: 1 });
    expect(pointerTarget(5000, -50, 1000, 800)).toEqual({ x: 1, y: -1 });
  });

  it('estudantes e painel andam em sentidos opostos (profundidade)', () => {
    expect(Math.sign(MOUSE_PEOPLE.x)).toBe(-Math.sign(MOUSE_PANEL.x));
    expect(Math.sign(MOUSE_PEOPLE.y)).toBe(-Math.sign(MOUSE_PANEL.y));
  });
});
