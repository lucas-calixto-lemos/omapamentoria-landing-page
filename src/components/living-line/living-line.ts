/**
 * Curvas "vivas": desenho e animação em <canvas>.
 *
 * Por que canvas: a borda da linha muda a cada frame (pequenas ondulações
 * que andam devagar). Em SVG isso exigiria filtros de distorção, caros de
 * animar; no canvas é só recalcular ~3 × 140 pontos por frame.
 *
 * Comportamento:
 * - Ao abrir/recarregar a página, cada arco SURGE: é traçado de uma ponta à
 *   outra (a ponta que avança afina, como um pincel) e depois fica parado,
 *   com a borda ondulando de leve. Sem brilho (pedido do cliente).
 * - Ao rolar para a seção seguinte, os arcos dela surgem, traçados, e os
 *   anteriores CONTINUAM onde estão. Só ao rolar de volta para cima os arcos
 *   se recolhem (tudo é função do scroll, então voltar desfaz o traçado).
 * - Arcos com `clipTo` são cortados na borda de baixo do elemento (passam
 *   "por trás" da seção seguinte, como na referência).
 * - O canvas cobre a tela (position: fixed) e não recebe cliques.
 * - Só anima enquanto alguma curva está visível; com movimento reduzido,
 *   aparece pronta e sem ondulação.
 */
import { onScrollFrame, prefersReducedMotion, watchReducedMotion } from '../../lib/motion';
import {
  cumulative,
  sampleArc,
  sceneProgress,
  staggered,
  growth,
  wave,
  type Arc,
  type Point,
} from './geometry';
import { SCENES, type ArcSpec } from './scenes';

/** Duração do traçado inicial de cada arco (s), atraso entre eles e início. */
const INTRO = { duration: 1.5, stagger: 0.28, delay: 0.25 };
const NARROW = '(max-width: 1023px)';
/** Com a linha parada (só a borda ondulando), basta ~30 quadros/s: a
 *  ondulação é lenta e isso poupa bateria e celulares fracos. */
const IDLE_FRAME_MS = 33;

interface Measured {
  /** Arcos de cada cena, em px do documento. */
  scenes: Point[][][];
  widths: number[][];
  /** Corte (y do documento, abaixo do qual não se desenha) de cada arco. */
  clips: (number | null)[][];
  /** Scroll em que cada troca de cena começa e termina. */
  ranges: [number, number][];
  dpx: number;
  /** Cor de cada cena (valor da variável CSS `Scene.color`), ou null. */
  colors: (string | null)[];
}

/** O que desenhar de um arco neste frame. */
interface Piece {
  pts: Point[];
  width: number;
  /** Trecho visível, em frações do comprimento [de, até]. */
  from: number;
  to: number;
  /** Ponta que está se mexendo (recebe o afinamento). */
  moving: 'head' | 'tail' | null;
  clip: number | null;
  /** Cor da cena (null = cor padrão do canvas, --color-line). */
  color: string | null;
}

const easeInOut = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function readDpx(): number {
  const probe = document.createElement('div');
  probe.className = 'living-line__probe';
  document.body.append(probe);
  const v = probe.getBoundingClientRect().width / 1000;
  probe.remove();
  return v || 1;
}

function resolveArc(spec: ArcSpec, narrow: boolean, dpx: number): Arc | null {
  const s = narrow && spec.narrow ? { ...spec, ...spec.narrow } : spec;
  const el = document.querySelector(s.anchor);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const top = r.top + window.scrollY;
  const left = r.left + window.scrollX;
  return {
    cx: left + r.width * s.ox + s.dx * dpx,
    cy: top + r.height * s.oy + s.dy * dpx,
    r: s.r * dpx,
    from: s.from,
    to: s.to,
    width: s.width * dpx,
  };
}

function measure(): Measured | null {
  const dpx = readDpx();
  const narrow = window.matchMedia(NARROW).matches;
  const scenes: Point[][][] = [];
  const widths: number[][] = [];
  const clips: (number | null)[][] = [];
  for (const scene of SCENES) {
    const arcs = scene.arcs.map((a) => resolveArc(a, narrow, dpx));
    if (arcs.some((a) => a === null)) return null;
    scenes.push(arcs.map((a) => sampleArc(a as Arc)));
    widths.push(arcs.map((a) => (a as Arc).width));
    clips.push(
      scene.arcs.map((a) => {
        const el = a.clipTo ? document.querySelector(a.clipTo) : null;
        return el ? el.getBoundingClientRect().bottom + window.scrollY : null;
      }),
    );
  }
  const vh = window.innerHeight;
  const ranges: [number, number][] = [];
  for (let i = 1; i < SCENES.length; i += 1) {
    const el = document.querySelector(SCENES[i]?.trigger ?? '');
    const top = el ? el.getBoundingClientRect().top + window.scrollY : 0;
    // Começa quando a seção seguinte aparece embaixo; termina quando o topo
    // dela chega a ~20% da tela.
    ranges.push([Math.max(0, top - vh * 0.95), Math.max(1, top - vh * 0.2)]);
  }
  const root = getComputedStyle(document.documentElement);
  const colors = SCENES.map((sc) => (sc.color ? root.getPropertyValue(sc.color).trim() || null : null));
  return { scenes, widths, clips, ranges, dpx, colors };
}

export function initLivingLine(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let m = measure();
  let reduced = prefersReducedMotion();
  let color = getComputedStyle(canvas).color || '#0080ff';
  let raf = 0;
  let dpr = 1;
  const t0 = performance.now();

  const resize = (): void => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    color = getComputedStyle(canvas).color || color;
    m = measure();
  };
  resize();

  /** O que desenhar (px do documento) para o scroll e o progresso da
   *  introdução de cada arco da primeira cena. As cenas se SOMAM: rolar para
   *  baixo traça os arcos da cena seguinte sem apagar os anteriores; só rolar
   *  de volta para cima os recolhe (pedido do cliente). */
  const plan = (scrollY: number, intro: number[]): Piece[] => {
    const pieces: Piece[] = [];
    if (!m) return pieces;
    m.scenes.forEach((arcs, i) => {
      // Cena 0: introdução ao abrir. Demais: progresso da chegada da seção.
      const range = i === 0 ? null : m?.ranges[i - 1];
      const p = range ? sceneProgress(scrollY, range[0], range[1]) : 1;
      arcs.forEach((pts, k) => {
        const drawn = range ? growth(staggered(p, k, arcs.length)) : (intro[k] ?? 1);
        if (drawn <= 0) return;
        pieces.push({
          pts,
          width: m?.widths[i]?.[k] as number,
          from: 0,
          to: drawn,
          moving: drawn < 1 ? 'head' : null,
          clip: m?.clips[i]?.[k] ?? null,
          color: m?.colors[i] ?? null,
        });
      });
    });
    return pieces;
  };

  /** Desenha o trecho [from, to] de um arco como fita de bordas onduladas. */
  const ribbon = (piece: Piece, time: number, seed: number): void => {
    const { pts, width } = piece;
    const n = pts.length;
    const acc = cumulative(pts);
    const total = acc[n - 1] ?? 0;
    const s0 = total * piece.from;
    const s1 = total * piece.to;
    if (s1 - s0 <= 0.5) return;

    const half = width / 2;
    const unit = m?.dpx ?? 1;
    const left: Point[] = [];
    const right: Point[] = [];

    const at = (s: number): { p: Point; nx: number; ny: number } => {
      // Ponto e normal na posição s (interpolando entre amostras).
      let i = 1;
      while (i < n - 1 && (acc[i] as number) < s) i += 1;
      const a = pts[i - 1] as Point;
      const b = pts[i] as Point;
      const sa = acc[i - 1] as number;
      const f = Math.min(1, Math.max(0, (s - sa) / ((acc[i] as number) - sa || 1)));
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      return {
        p: { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f },
        nx: -(b.y - a.y) / len,
        ny: (b.x - a.x) / len,
      };
    };

    const steps = Math.max(8, Math.ceil(((s1 - s0) / total) * n));
    for (let j = 0; j <= steps; j += 1) {
      const s = s0 + ((s1 - s0) * j) / steps;
      const { p, nx, ny } = at(s);

      // Respiração da espessura (lenta) + ondinhas na borda (curtas, andando).
      const breathe = 1 + 0.07 * wave(s / (60 * unit), time * 0.6, seed);
      // Afina na ponta que se mexe, como um pincel; pontas fixas arredondam.
      const dHead = s1 - s;
      const dTail = s - s0;
      const taperHead = piece.moving === 'head' ? Math.min(1, dHead / (width * 2.2) + 0.22) : 1;
      const taperTail = piece.moving === 'tail' ? Math.min(1, dTail / (width * 2.2) + 0.22) : 1;
      const capHead = piece.moving === 'head' ? 1 : Math.sqrt(Math.min(1, dHead / half + 0.04));
      const capTail = piece.moving === 'tail' ? 1 : Math.sqrt(Math.min(1, dTail / half + 0.04));
      const w = half * breathe * taperHead * taperTail * capHead * capTail;
      const rippleL = 0.65 * wave(s / 4.2, time * 1.3, seed + 11);
      const rippleR = 0.65 * wave(s / 3.7, -time * 1.1, seed + 23);
      const drift = 0.9 * wave(s / 90, time * 0.4, seed + 37);

      const cx = p.x + nx * drift;
      const cy = p.y + ny * drift;
      left.push({ x: cx + nx * (w + rippleL), y: cy + ny * (w + rippleL) });
      right.push({ x: cx - nx * (w + rippleR), y: cy - ny * (w + rippleR) });
    }

    ctx.save();
    if (piece.clip !== null) {
      // Corta na divisa: o arco passa "por trás" da seção seguinte.
      ctx.beginPath();
      ctx.rect(-1e5, -1e5, 2e5, piece.clip + 1e5);
      ctx.clip();
    }
    ctx.beginPath();
    left.forEach((q, i) => (i === 0 ? ctx.moveTo(q.x, q.y) : ctx.lineTo(q.x, q.y)));
    for (let i = right.length - 1; i >= 0; i -= 1) {
      const q = right[i] as Point;
      ctx.lineTo(q.x, q.y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  const draw = (now: number): { keep: boolean; busy: boolean } => {
    const time = reduced ? 0 : (now - t0) / 1000;
    const scrollY = window.scrollY;
    const vh = window.innerHeight;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    ctx.fillStyle = color;

    const count = m?.scenes[0]?.length ?? 0;
    const intro: number[] = [];
    let introRunning = false;
    for (let k = 0; k < count; k += 1) {
      const raw = reduced ? 1 : (time - INTRO.delay - k * INTRO.stagger) / INTRO.duration;
      if (raw < 1) introRunning = true;
      intro.push(easeInOut(Math.min(1, Math.max(0, raw))));
    }

    const pieces = plan(scrollY, intro);
    let anyVisible = false;
    let busy = introRunning;
    const onScreen = (y: number): boolean => y - scrollY > -80 && y - scrollY < vh + 80;

    ctx.save();
    ctx.translate(0, -scrollY);
    pieces.forEach((piece, k) => {
      if (!piece.pts.some((q) => onScreen(q.y))) return;
      anyVisible = true;
      if (piece.moving) busy = true;
      ctx.fillStyle = piece.color ?? color;
      ribbon(piece, time, k * 7.3);
    });
    ctx.restore();
    return { keep: anyVisible || introRunning, busy };
  };

  // Loop: 60 quadros/s enquanto algo se move (traçado, troca, scroll);
  // ~30 quando só a borda ondula.
  let lastDraw = 0;
  let busy = true;
  let dirty = true;
  const loop = (now: number): void => {
    let keep = true;
    if (dirty || busy || now - lastDraw >= IDLE_FRAME_MS) {
      const r = draw(now);
      keep = r.keep;
      busy = r.busy;
      lastDraw = now;
      dirty = false;
    }
    raf = keep && !reduced ? requestAnimationFrame(loop) : 0;
  };
  const kick = (): void => {
    dirty = true;
    if (reduced) {
      draw(performance.now());
      return;
    }
    if (!raf) raf = requestAnimationFrame(loop);
  };

  // Scroll pelo loop único do site (regra do projeto); com a linha visível,
  // o próprio loop de desenho já lê o scroll a cada quadro.
  onScrollFrame(kick);
  window.addEventListener('resize', () => {
    resize();
    kick();
  });
  // Fontes e imagens mudam a altura das seções: remede quando o layout muda.
  new ResizeObserver(() => {
    m = measure();
    kick();
  }).observe(document.body);
  void document.fonts.ready.then(() => {
    m = measure();
    kick();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) kick();
  });

  watchReducedMotion((r) => {
    reduced = r;
    kick();
  });
  kick();
}
