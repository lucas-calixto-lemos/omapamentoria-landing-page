/**
 * Desenho do bot (fantasminha 2D, flat): só geometria, sem DOM.
 * Unidade: raio do corpo = 100, centro em (0, 0).
 *
 * Design aprovado pelo cliente em 2026-12-30. Não mudar forma, olhos nem a
 * intensidade das ondas sem pedido.
 *
 * - Corpo: círculo exato na frente e três pontas arredondadas atrás, sempre
 *   do lado oposto ao movimento.
 * - Olhos: formas geométricas coladas (retângulo, círculo, meia-lua), com a
 *   pupila cortada pela pálpebra.
 */

export type Pt = [x: number, y: number];

/** Pontos por olho. Todas as formas têm a mesma quantidade, para uma virar a
 *  outra suavemente ao trocar de expressão. */
const EYE_POINTS = 48;

const around = (make: (cos: number, sin: number) => Pt): Pt[] =>
  Array.from({ length: EYE_POINTS }, (_, i) => {
    const a = (i / EYE_POINTS) * 2 * Math.PI - (3 * Math.PI) / 4;
    return make(Math.cos(a), Math.sin(a));
  });

const EYE_SHAPES = {
  retangulo: (w: number, h: number): Pt[] =>
    around((c, s) => {
      const k = Math.max(Math.abs(c), Math.abs(s));
      return [((c / k) * w) / 2, ((s / k) * h) / 2];
    }),
  circulo: (w: number, h: number): Pt[] => around((c, s) => [(c * w) / 2, (s * h) / 2]),
  /** Pálpebra reta em cima, redondo embaixo. */
  meiaLua: (w: number, h: number): Pt[] => {
    const lid = EYE_POINTS / 4;
    return Array.from({ length: EYE_POINTS }, (_, i): Pt => {
      if (i <= lid) return [-w / 2 + (w * i) / lid, -h / 2];
      const a = ((i - lid) / (EYE_POINTS - lid)) * Math.PI;
      return [(Math.cos(a) * w) / 2, -h / 2 + Math.sin(a) * h];
    });
  },
  /** Meia-lua de cabeça para baixo: bochecha reta embaixo (sorriso). */
  sorriso: (w: number, h: number): Pt[] => {
    const flipped = EYE_SHAPES.meiaLua(w, h).map(([x, y]): Pt => [-x, -y]);
    const half = EYE_POINTS / 2;
    return [...flipped.slice(half), ...flipped.slice(0, half)];
  },
};

interface EyeSpec {
  shape: keyof typeof EYE_SHAPES;
  w: number;
  h: number;
  x: number;
  y: number;
  /** Giro em graus. */
  tilt: number;
  /** Pupila: posição dentro do olho e raio. */
  px: number;
  py: number;
  pr: number;
}

const eye = (
  shape: EyeSpec['shape'],
  [w, h]: Pt,
  [x, y]: Pt,
  tilt: number,
  [px, py]: Pt,
  pr: number,
): EyeSpec => ({ shape, w, h, x, y, tilt, px, py, pr });

/** Expressões: [olho esquerdo, olho direito]. Para criar outra, copie uma
 *  linha: o bot passa de qualquer uma para qualquer outra sozinho. */
export const EXPRESSIONS = {
  curioso: [
    eye('retangulo', [66, 46], [-34, 2], 0, [6, -14], 21),
    eye('circulo', [74, 74], [31, 0], 0, [0, -20], 22),
  ],
  atento: [
    eye('circulo', [72, 72], [-33, 0], 0, [8, 6], 22),
    eye('retangulo', [66, 48], [32, 0], -6, [-6, 6], 21),
  ],
  desconfiado: [
    eye('meiaLua', [72, 40], [-35, 2], -13, [14, -6], 19),
    eye('retangulo', [68, 36], [33, 0], 0, [4, -8], 19),
  ],
  determinado: [
    eye('meiaLua', [72, 42], [-34, 0], 9, [8, -8], 20),
    eye('meiaLua', [72, 42], [34, 0], -9, [-8, -8], 20),
  ],
  preocupado: [
    eye('retangulo', [68, 42], [-35, 2], -14, [12, -8], 19),
    eye('meiaLua', [72, 42], [33, 2], 18, [-14, -8], 19),
  ],
  entediado: [
    eye('meiaLua', [72, 32], [-34, 2], 0, [6, -10], 18),
    eye('retangulo', [66, 28], [33, 0], 0, [6, -8], 18),
  ],
  surpreso: [
    eye('circulo', [74, 78], [-35, -2], 0, [0, 0], 15),
    eye('circulo', [70, 70], [35, 0], 0, [0, 0], 14),
  ],
  feliz: [
    eye('sorriso', [72, 42], [-35, 0], -5, [4, 4], 20),
    eye('sorriso', [72, 42], [35, 0], 5, [-4, 4], 20),
  ],
} satisfies Record<string, [EyeSpec, EyeSpec]>;

export type Expression = keyof typeof EXPRESSIONS;

/** Olho em números puros, para interpolar entre expressões. */
export interface EyeState {
  points: Pt[];
  x: number;
  y: number;
  tilt: number;
  px: number;
  py: number;
  pr: number;
}

export function eyeStates(name: Expression): EyeState[] {
  return EXPRESSIONS[name].map(({ shape, w, h, ...rest }) => ({ ...rest, points: EYE_SHAPES[shape](w, h) }));
}

const n1 = (n: number): string => n.toFixed(1);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Contorno do olho e centro da pupila.
 *  open: 1 = aberto, ~0 = fechado. look: direção do olhar, de -1 a 1. */
export function eyeGeometry(eye: EyeState, open: number, look: Pt): { d: string; cx: string; cy: string } {
  const a = (eye.tilt * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const place = (u: number, v: number): Pt => [eye.x + u * c - v * s, eye.y + u * s + v * c];
  const d = eye.points
    .map(([u, v]) =>
      place(u, v * open)
        .map(n1)
        .join(' '),
    )
    .join('L');
  const [cx, cy] = place(eye.px + look[0] * 15, eye.py + look[1] * 10);
  return { d: `M${d}Z`, cx: n1(cx), cy: n1(cy) };
}

export interface BodyShape {
  /** 0 = parado, 1 = velocidade máxima (o rastro estica). */
  speed: number;
  /** Fase da ondulação, em radianos. */
  phase: number;
  /** Rastro mais comprido (usado na sombra azul-clara). */
  extra?: number;
  /** 0 = bolinha lisa, 1 = com o rastro completo. */
  tail?: number;
}

/** Pontas e reentrâncias do rastro, com ele apontando para +x. */
const TAIL: Pt[] = [
  [107, -68],
  [85, -37],
  [117, -4],
  [87, 31],
  [100, 64],
];
/** Onde o círculo termina e as laterais do rastro começam (radianos). */
const SIDE_ANGLE = 1.27;

/** Contorno do corpo com o rastro apontando para +x; gire com `rotate()`. */
export function bodyPath({ speed, phase, extra = 0, tail = 1 }: BodyShape): string {
  const cx = 100 * Math.cos(SIDE_ANGLE);
  const cy = 100 * Math.sin(SIDE_ANGLE);
  const points = TAIL.map(([x, y], i): Pt => {
    const isTip = i % 2 === 0;
    const middle = 1 - Math.abs(i - 2) / 4;
    const px =
      x +
      extra +
      speed * (isTip ? 50 : 37) * (0.62 + 0.38 * middle) +
      Math.sin(phase + i * 1.7) * (6 + speed * 3);
    const py = y * (1 - speed * 0.16) + Math.sin(phase + i * 1.7 + 1.2) * (2.5 + speed * 4);
    return [lerp(Math.sqrt(1e4 - y * y), px, tail), lerp(y, py, tail)];
  });
  const first = points[0] as Pt;
  const last = points[points.length - 1] as Pt;
  const side = lerp(17, 34 + speed * 26, tail);
  const sx = cx + side * Math.sin(SIDE_ANGLE);
  const sy = cy - side * Math.cos(SIDE_ANGLE);

  const curve = (...v: number[]): string => `C${v.map(n1).join(' ')}`;
  let d = `M${n1(cx)} ${n1(cy)}A100 100 0 1 1 ${n1(cx)} ${n1(-cy)}`;
  d += curve(sx, -sy, first[0], first[1] - 17, first[0], first[1]);
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1] as Pt;
    const [x1, y1] = points[i] as Pt;
    const h = (y1 - y0) * 0.56;
    d += curve(x0, y0 + h, x1, y1 - h, x1, y1);
  }
  return `${d}${curve(last[0], last[1] + 17, sx, sy, cx, cy)}Z`;
}

/** Tudo o que muda de um quadro para o outro. */
export interface Pose {
  eyes: EyeState[];
  /** Direção do rastro e da sombra dele, em radianos. */
  angle: number;
  echoAngle: number;
  speed: number;
  phase: number;
  tail: number;
  open: number;
  look: Pt;
  /** Deslocamento extra do rosto (acompanha o movimento). */
  lean: Pt;
}

/** Bot parado, olhando para a direita (rastro à esquerda). */
export function restPose(expression: Expression): Pose {
  return {
    eyes: eyeStates(expression),
    angle: Math.PI,
    echoAngle: Math.PI,
    speed: 0,
    phase: 0.9,
    tail: 1,
    open: 1,
    look: [0, 0],
    lean: [0, 0],
  };
}

const degrees = (rad: number): string => n1((rad * 180) / Math.PI);

/** Pose → atributos do SVG. Usado no servidor (Bot.astro) e a cada quadro (bot.ts). */
export function drawPose(pose: Pose) {
  const { angle, echoAngle, speed, phase, tail, open, look, lean } = pose;
  return {
    echo: {
      d: bodyPath({ speed, phase: phase - 0.75, extra: 13 + speed * 10, tail }),
      transform: `rotate(${n1((echoAngle * 180) / Math.PI + 4)}) scale(.985)`,
    },
    body: { d: bodyPath({ speed, phase, tail }), transform: `rotate(${degrees(angle)})` },
    /* O rosto vai para o lado contrário do rastro. */
    face: `translate(${n1(-Math.cos(angle) * 11 + lean[0])} ${n1(-Math.sin(angle) * 6 - 4 + lean[1])})`,
    eyes: pose.eyes.map((e) => ({ ...eyeGeometry(e, open, look), r: n1(e.pr) })),
  };
}
