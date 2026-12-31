/**
 * O bot no Hero (só visual, por enquanto): nasce no espaço branco à esquerda
 * do título, espera uns segundos, desce numa curva por baixo do botão "Fazer a
 * mentoria" e sobe do lado direito, onde passeia de tempos em tempos.
 *
 * Fica ATRÁS do texto, do botão e da turma: nunca cobre leitura nem clique.
 * Com movimento reduzido, aparece parado do lado direito.
 * O visual e os movimentos do bot estão em components/bot/.
 */
import { Bot, SPAWN_SECONDS, runBot, type Curve } from '../../components/bot/bot';
import type { Expression, Pt } from '../../components/bot/bot-shapes';
import { clamp, prefersReducedMotion, watchReducedMotion } from '../../lib/motion';

/** Espera depois que a página carrega, antes de ele nascer (segundos). */
export const SPAWN_DELAY = 0.6;
/** Tempo parado à esquerda, já de olhos abertos, antes de descer. */
export const WAIT_LEFT = 2.6;
/** Pausa entre um passeio e outro, do lado direito: [mínima, máxima]. */
export const WANDER_PAUSE: Pt = [3.5, 6.5];
/** Velocidade do trajeto e dos passeios, em px/s e em raios/s. */
const INTRO_SPEED = 420;
const WANDER_SPEED = 1.7;
/** Expressões que se alternam do lado direito. */
const MOODS: Expression[] = ['atento', 'curioso', 'feliz', 'atento', 'desconfiado'];

/** Retângulo em px, relativo ao Hero. */
export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface HeroBotLayout {
  radius: number;
  start: Pt;
  /** Ponto mais baixo da curva, embaixo do botão. */
  under: Pt;
  /** Onde ele passeia, à direita do título (limites do centro do bot). */
  area: Box;
}

/** Lugares do bot para o tamanho atual do Hero.
 *  title/actions = título e linha do botão; heads = topo das cabeças. */
export function heroBotLayout(width: number, title: Box, actions: Box, heads: number): HeroBotLayout {
  const margin = Math.min(title.left, width - title.right);
  const radius = clamp(Math.min(margin * 0.27, Math.max(20, width * 0.028)), 12, 46);
  // Folgas até o texto e até a borda da tela (contam o rastro).
  const nearText = radius * 1.9;
  const nearEdge = radius * 1.6;
  const left = title.right + nearText;
  const right = width - nearEdge;
  const middle = (title.right + width) / 2;
  const fits = right > left;
  // Em telas estreitas o subtítulo é mais largo que o título: fica só na
  // altura do título, para não passar por trás do texto.
  const bottom = margin > 200 ? actions.bottom - radius : title.bottom - radius;
  const top = title.top + radius;
  return {
    radius,
    start: [title.left / 2, (title.top + title.bottom) / 2],
    under: [
      (actions.left + actions.right) / 2,
      Math.max((actions.bottom + heads) / 2, actions.bottom + radius * 0.9),
    ],
    area: {
      left: fits ? left : middle,
      right: fits ? right : middle,
      top: Math.min(top, bottom),
      bottom: Math.max(top, bottom),
    },
  };
}

const bezier =
  (a: Pt, b: Pt, c: Pt, d: Pt): Curve =>
  (t) => {
    const u = 1 - t;
    const at = (i: 0 | 1): number =>
      u ** 3 * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t ** 3 * d[i];
    return [at(0), at(1)];
  };

/** Curva em "U": desce, passa reto por baixo do botão e sobe do outro lado. */
export function introCurve(start: Pt, under: Pt, end: Pt): Curve {
  const flat = 0.5;
  const down = bezier(
    start,
    [start[0], start[1] + (under[1] - start[1]) * 0.85],
    [under[0] - (under[0] - start[0]) * flat, under[1]],
    under,
  );
  const up = bezier(
    under,
    [under[0] + (end[0] - under[0]) * flat, under[1]],
    [end[0], end[1] + (under[1] - end[1]) * 0.85],
    end,
  );
  return (t) => (t < 0.5 ? down(t * 2) : up(t * 2 - 1));
}

/** Próximo ponto do passeio: dentro da área, a uma distância curta e nunca
 *  colado no lugar atual. `rnd` devolve de 0 a 1. */
export function nextSpot(area: Box, from: Pt, radius: number, rnd: () => number = Math.random): Pt {
  const inside = (x: number, y: number): Pt => [
    clamp(x, area.left, area.right),
    clamp(y, area.top, area.bottom),
  ];
  let best = inside(...from);
  let bestMove = -1;
  for (let i = 0; i < 6; i++) {
    const angle = rnd() * 2 * Math.PI;
    const reach = radius * (2 + rnd() * 2.5);
    const spot = inside(from[0] + Math.cos(angle) * reach, from[1] + Math.sin(angle) * reach);
    const move = Math.hypot(spot[0] - from[0], spot[1] - from[1]);
    if (move > bestMove) [best, bestMove] = [spot, move];
    if (move >= radius * 1.8) break;
  }
  return best;
}

/** Arco leve entre dois pontos (o passeio não é uma linha reta). */
function strollCurve(from: Pt, to: Pt): Curve {
  const bend = 0.18;
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const mid = (k: number): Pt => [from[0] + dx * k - dy * bend, from[1] + dy * k + dx * bend];
  return bezier(from, mid(0.33), mid(0.67), to);
}

export function initHeroBot(hero: HTMLElement): void {
  const svg = hero.querySelector<SVGSVGElement>('[data-hero-bot]');
  const title = hero.querySelector<HTMLElement>('.hero__title');
  const actions = hero.querySelector<HTMLElement>('.hero__actions');
  const media = hero.querySelector<HTMLElement>('[data-hero-frame]');
  if (!svg || !title || !actions || !media) return;

  /** Lido só no início e quando o tamanho muda. */
  const measure = (): HeroBotLayout => {
    // offset* ignora o afastamento do hover (`translate`), diferente de getBoundingClientRect.
    const box = (el: HTMLElement): Box => ({
      left: el.offsetLeft,
      right: el.offsetLeft + el.offsetWidth,
      top: el.offsetTop,
      bottom: el.offsetTop + el.offsetHeight,
    });
    const heads = parseFloat(getComputedStyle(hero).getPropertyValue('--hero-heads')) || 0;
    return heroBotLayout(
      hero.clientWidth,
      box(title),
      box(actions),
      media.offsetTop - media.offsetHeight * heads,
    );
  };

  const begin = (): void => {
    let layout = measure();
    const restSpot = (): Pt => [
      (layout.area.left + layout.area.right) / 2,
      layout.area.top + (layout.area.bottom - layout.area.top) * 0.35,
    ];
    const bot = new Bot(svg, { x: layout.start[0], y: layout.start[1], radius: layout.radius });

    let stage: 'waiting' | 'left' | 'crossing' | 'right' = 'waiting';
    let timer = SPAWN_DELAY;
    let mood = 0;

    const settle = (): void => {
      stage = 'right';
      timer = WANDER_PAUSE[0];
    };

    const direct = (dt: number): void => {
      timer -= dt;
      if (stage === 'waiting' && timer <= 0) {
        svg.dataset['ready'] = '';
        bot.spawn();
        stage = 'left';
        timer = SPAWN_SECONDS + WAIT_LEFT;
      } else if (stage === 'left' && timer <= 0) {
        const end = restSpot();
        const curve = introCurve([bot.x, bot.y], layout.under, end);
        const length = Math.hypot(end[0] - bot.x, 0) + 2 * Math.abs(layout.under[1] - bot.y);
        bot.follow(curve, clamp(length / INTRO_SPEED, 2.4, 4.2));
        stage = 'crossing';
      } else if (stage === 'crossing' && !bot.traveling) {
        settle();
        bot.setExpression('feliz');
      } else if (stage === 'right' && timer <= 0 && !bot.traveling) {
        const from: Pt = [bot.x, bot.y];
        const to = nextSpot(layout.area, from, layout.radius);
        const move = Math.hypot(to[0] - from[0], to[1] - from[1]);
        bot.follow(strollCurve(from, to), Math.max(1.2, move / (layout.radius * WANDER_SPEED)));
        bot.setExpression(MOODS[mood++ % MOODS.length] ?? 'atento');
        timer = WANDER_PAUSE[0] + Math.random() * (WANDER_PAUSE[1] - WANDER_PAUSE[0]);
      }
    };

    let stop: (() => void) | null = null;
    watchReducedMotion((reduced) => {
      stop?.();
      stop = null;
      if (reduced) {
        svg.dataset['ready'] = '';
        settle();
        bot.setExpression('curioso');
        bot.place(...restSpot());
      } else {
        stop = runBot(bot, hero, direct);
      }
    });

    // Tela mudou de tamanho: refaz as medidas e reposiciona o bot.
    let size = `${hero.clientWidth}x${hero.clientHeight}`;
    new ResizeObserver(() => {
      const now = `${hero.clientWidth}x${hero.clientHeight}`;
      if (now === size) return;
      size = now;
      layout = measure();
      bot.radius = layout.radius;
      if (stage === 'crossing') settle();
      if (stage === 'right') bot.place(...restSpot());
      else bot.place(...layout.start);
    }).observe(hero);
  };

  // Depois da foto e da fonte: não disputa com o que importa, e as medidas já
  // são as finais.
  const ready = (): void => void document.fonts.ready.then(begin);
  if (document.readyState === 'complete' || prefersReducedMotion()) ready();
  else window.addEventListener('load', ready, { once: true });
}
