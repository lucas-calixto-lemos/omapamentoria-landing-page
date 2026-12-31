/**
 * Dá vida a um <Bot /> já desenhado na página: rastro oposto ao movimento,
 * ondinhas, piscar, olhar, trocar de expressão, andar e nascer.
 *
 *   const bot = new Bot(svg, { x: 100, y: 200, radius: 40 });
 *   const stop = runBot(bot, svg);   // liga o loop (pausa fora da tela)
 *   bot.spawn();                     // nasce: bolinha cresce e abre os olhos
 *   bot.moveTo(400, 200);            // vai até lá
 *   bot.setExpression('feliz');
 *
 * Posições em px, relativas ao canto do elemento posicionado que contém o
 * SVG. O deslocamento usa só `transform`; o que é redesenhado a cada quadro é
 * o contorno do próprio bot (um SVG pequeno).
 */
import { clamp } from '../../lib/motion';
import {
  drawPose,
  eyeStates,
  restPose,
  type EyeState,
  type Expression,
  type Pose,
  type Pt,
} from './bot-shapes';

export type Curve = (t: number) => Pt;

/** Duração do nascimento (segundos): cresce, solta o rastro, abre os olhos. */
export const SPAWN_SECONDS = 1.5;

const smooth = (from: number, to: number, v: number): number => {
  const t = clamp((v - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Estado do nascimento em `age` segundos (função pura, com teste). */
export function spawnStage(age: number): { scale: number; tail: number; open: number } {
  const t = clamp(age / 0.8, 0, 1) - 1;
  // Passa de leve do tamanho final (~5%) e volta.
  const scale = 1 + 2.2 * t ** 3 + 1.2 * t ** 2;
  return { scale: Math.max(0, scale), tail: smooth(0.35, 1.1, age), open: smooth(0.95, SPAWN_SECONDS, age) };
}

/** Menor diferença entre dois ângulos. */
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Olho fechado: uma linha fina, não some. */
const CLOSED = 0.05;

export interface BotOptions {
  x?: number;
  y?: number;
  /** Raio do corpo em px. */
  radius?: number;
  expression?: Expression;
}

export class Bot {
  x: number;
  y: number;
  radius: number;
  private readonly parts;
  private readonly pose: Pose;
  private eyes: EyeState[];
  private target: Pt;
  private velocity: Pt = [0, 0];
  private gaze: Pt = [0, 0];
  private path: { curve: Curve; seconds: number; t: number } | null = null;
  private clock = 0;
  private age = Infinity;
  private nextBlink = 2.5;

  constructor(
    private readonly svg: SVGSVGElement,
    { x = 0, y = 0, radius = 40, expression = 'curioso' }: BotOptions = {},
  ) {
    const all = <T extends Element>(name: string): T[] => [...svg.querySelectorAll<T>(`[data-bot-${name}]`)];
    this.parts = {
      echo: all('echo')[0],
      body: all('body')[0],
      face: all('face')[0],
      eyes: all('eye').map((el) => ({
        shapes: [...el.querySelectorAll('[data-bot-eye-shape]')],
        pupil: el.querySelector('[data-bot-pupil]'),
      })),
    };
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.target = [x, y];
    this.pose = restPose(expression);
    this.eyes = eyeStates(expression);
    this.draw();
  }

  /** Está seguindo um caminho? */
  get traveling(): boolean {
    return this.path !== null;
  }

  /** Coloca no lugar, sem animação. */
  place(x: number, y: number): void {
    this.path = null;
    this.target = [x, y];
    [this.x, this.y] = [x, y];
    this.velocity = [0, 0];
    this.draw();
  }

  /** Vai direto até o ponto (bom para seguir algo, como o mouse). */
  moveTo(x: number, y: number): void {
    this.path = null;
    this.target = [x, y];
  }

  /** Percorre uma curva (t de 0 a 1), saindo e chegando devagar. */
  follow(curve: Curve, seconds: number): void {
    this.path = { curve, seconds, t: 0 };
  }

  /** Olha para um ponto. */
  lookAt(x: number, y: number): void {
    const dx = x - this.x;
    const dy = y - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, dist / (this.radius * 2.5)) / dist;
    this.gaze = [dx * k, dy * k];
  }

  /** Volta ao olhar próprio da expressão. */
  lookAhead(): void {
    this.gaze = [0, 0];
  }

  setExpression(name: Expression): void {
    this.eyes = eyeStates(name);
  }

  /** Nasce no lugar em que está. */
  spawn(): void {
    this.age = 0;
    this.nextBlink = SPAWN_SECONDS + 1;
    this.draw();
  }

  /** Avança `dt` segundos. Quem chama é o loop (runBot). */
  tick(dt: number): void {
    dt = Math.min(dt, 1 / 30);
    this.clock += dt;
    this.age += dt;
    const ease = (rate: number): number => 1 - Math.exp(-dt * rate);
    const { pose, velocity: v, radius } = this;

    if (this.path) {
      this.path.t = Math.min(1, this.path.t + dt / this.path.seconds);
      this.target = this.path.curve(smooth(0, 1, this.path.t));
      if (this.path.t === 1) this.path = null;
    }
    // Mola: dá peso ao movimento e um leve atraso.
    v[0] += ((this.target[0] - this.x) * 26 - v[0] * 8.4) * dt;
    v[1] += ((this.target[1] - this.y) * 26 - v[1] * 8.4) * dt;
    this.x += v[0] * dt;
    this.y += v[1] * dt;

    const pace = Math.hypot(v[0], v[1]) / radius;
    pose.speed += (Math.min(1, pace / 7) - pose.speed) * ease(9);
    if (pace > 0.35) pose.angle += wrap(Math.atan2(-v[1], -v[0]) - pose.angle) * ease(15);
    // A sombra do rastro atrasa um pouco nas curvas, sem se soltar do corpo.
    const lag = wrap(pose.angle - pose.echoAngle) * (1 - ease(9));
    pose.echoAngle = pose.angle - clamp(lag, -0.16, 0.16);
    pose.phase += dt * (3.7 + pose.speed * 6.9);

    pose.lean[0] += (clamp((v[0] / radius / 7) * 9, -4, 4) - pose.lean[0]) * ease(8);
    pose.lean[1] += (clamp((v[1] / radius / 7) * 12, -14, 14) - pose.lean[1]) * ease(8);
    pose.look[0] += (this.gaze[0] - pose.look[0]) * ease(12);
    pose.look[1] += (this.gaze[1] - pose.look[1]) * ease(12);
    this.morphEyes(ease(13));

    this.nextBlink -= dt;
    if (this.nextBlink < 0) this.nextBlink = 2.4 + Math.random() * 3.2;
    const blink = this.nextBlink < 0.16 ? Math.abs(this.nextBlink / 0.08 - 1) : 1;
    pose.open = Math.max(CLOSED, blink * spawnStage(this.age).open);
    this.draw();
  }

  private morphEyes(k: number): void {
    const mix = (a: number, b: number): number => a + (b - a) * k;
    this.pose.eyes.forEach((now, i) => {
      const goal = this.eyes[i];
      if (!goal) return;
      now.points.forEach((p, j) => {
        const g = goal.points[j] ?? p;
        p[0] = mix(p[0], g[0]);
        p[1] = mix(p[1], g[1]);
      });
      for (const key of ['x', 'y', 'tilt', 'px', 'py', 'pr'] as const) now[key] = mix(now[key], goal[key]);
    });
  }

  private draw(): void {
    const { pose, parts, radius, svg } = this;
    const { scale, tail, open } = spawnStage(this.age);
    if (this.age === 0) pose.open = Math.max(CLOSED, open);
    pose.tail = tail;
    const bob = Math.sin(this.clock * 1.9) * 0.05 * radius * (1 - pose.speed);
    // O corpo ocupa 100 das 150 unidades entre o centro e a borda do quadro.
    const size = radius * 3;
    svg.style.width = svg.style.height = `${size}px`;
    const tx = (this.x - size / 2).toFixed(2);
    const ty = (this.y + bob - size / 2).toFixed(2);
    svg.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale.toFixed(3)})`;

    const art = drawPose(pose);
    parts.echo?.setAttribute('d', art.echo.d);
    parts.echo?.setAttribute('transform', art.echo.transform);
    parts.body?.setAttribute('d', art.body.d);
    parts.body?.setAttribute('transform', art.body.transform);
    parts.face?.setAttribute('transform', art.face);
    art.eyes.forEach((eye, i) => {
      const el = parts.eyes[i];
      el?.shapes.forEach((s) => s.setAttribute('d', eye.d));
      el?.pupil?.setAttribute('cx', eye.cx);
      el?.pupil?.setAttribute('cy', eye.cy);
      el?.pupil?.setAttribute('r', eye.r);
    });
  }
}

/** Liga o loop do bot enquanto `area` estiver na tela. `onTick` recebe os
 *  segundos passados (para coreografias). Devolve a função que desliga. */
export function runBot(bot: Bot, area: Element, onTick?: (dt: number) => void): () => void {
  let raf = 0;
  let last = 0;
  const frame = (now: number): void => {
    const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 0;
    last = now;
    onTick?.(dt);
    bot.tick(dt);
    raf = requestAnimationFrame(frame);
  };
  const io = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(raf);
    last = 0;
    if (entry?.isIntersecting) raf = requestAnimationFrame(frame);
  });
  io.observe(area);
  return () => {
    io.disconnect();
    cancelAnimationFrame(raf);
  };
}
