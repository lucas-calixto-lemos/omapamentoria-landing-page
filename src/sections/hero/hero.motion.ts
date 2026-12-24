/**
 * Movimento do Hero ao rolar.
 *
 * 1. Parallax de saída: o palco (texto, botões, foto) desce a uma fração da
 *    velocidade do scroll. Visualmente ele "fica para trás" e entra por baixo
 *    da seção seguinte, que rola normalmente por cima.
 * 2. Profundidade: dentro do palco, a camada dos estudantes sobe em relação
 *    ao painel (o painel fica parado na moldura).
 * 3. Parallax de mouse (só com mouse/trackpad): estudantes e painel se
 *    deslocam poucos px em sentidos opostos, seguindo o ponteiro com atraso
 *    suave. Bem sutil, a pedido do cliente.
 *
 * Palco e estudantes são elementos diferentes, então os efeitos se somam; o
 * deslocamento de mouse entra no MESMO transform dos estudantes que a
 * profundidade (um único lugar escreve esse transform: `paint`).
 * Só `transform`: nada de reflow durante o scroll.
 */
import { clamp, onScrollFrame, watchReducedMotion } from '../../lib/motion';

/** Fração do scroll que o palco acompanha (0 = rola normal; 1 = fica fixo). */
export const PARALLAX_RATE = 0.28;
/** Subida dos estudantes por px rolado. */
export const DEPTH_RATE = 0.075;
/** Subida máxima dos estudantes, como fração da altura da moldura
 *  (34 px num quadro de 270 px no design). Precisa ser MENOR que a sobra
 *  da camada abaixo da moldura (FOOTROOM em photo_pipeline.py ≈ 29% da
 *  moldura); senão apareceria um vão na base. Há teste unitário disso. */
export const DEPTH_MAX_RATIO = 34 / 270;

/** Quanto os estudantes descem no painel (fração da moldura): mesmo valor de
 *  --students-drop em Hero.astro. Gasta parte da sobra abaixo da moldura. */
export const STUDENTS_DROP_RATIO = 0.045;

/** Deslocamento máximo pelo mouse, em px do design (estudantes / painel).
 *  Sentidos opostos dão a sensação de profundidade com pouco movimento. */
export const MOUSE_PEOPLE = { x: 9, y: 6 };
export const MOUSE_PANEL = { x: -3.5, y: -2.5 };
/** Quanto do caminho até o alvo o deslocamento anda por frame (atraso). */
const MOUSE_EASE = 0.075;

/** Posição do ponteiro → alvo normalizado em [-1, 1] nos dois eixos. */
export function pointerTarget(
  clientX: number,
  clientY: number,
  width: number,
  height: number,
): { x: number; y: number } {
  return {
    x: clamp((clientX / width) * 2 - 1, -1, 1),
    y: clamp((clientY / height) * 2 - 1, -1, 1),
  };
}

export function heroOffsets(
  scrollY: number,
  heroHeight: number,
  frameHeight: number,
): { stage: number; depth: number } {
  const y = clamp(scrollY, 0, heroHeight);
  return {
    stage: y * PARALLAX_RATE,
    depth: -Math.min(y * DEPTH_RATE, DEPTH_MAX_RATIO * frameHeight),
  };
}

export function initHeroMotion(hero: HTMLElement): void {
  const stage = hero.querySelector<HTMLElement>('[data-hero-stage]');
  const people = hero.querySelector<HTMLElement>('[data-hero-depth]');
  const frame = hero.querySelector<HTMLElement>('[data-hero-frame]');
  const panels = hero.querySelectorAll<HTMLElement>('[data-hero-panel]');
  if (!stage || !people || !frame) return;

  let heroHeight = 0;
  let frameHeight = 0;
  /** Escala "px do design" → px reais (a moldura tem 380 px do design). */
  let unit = 1;
  let enabled = true;
  let depth = 0;
  const mouse = { x: 0, y: 0 };
  const target = { x: 0, y: 0 };
  let mouseRaf = 0;

  // Medidas lidas só no resize, nunca a cada frame de scroll.
  const measure = (): void => {
    heroHeight = hero.offsetHeight;
    frameHeight = frame.offsetHeight;
    unit = frameHeight / 380;
  };
  measure();
  new ResizeObserver(measure).observe(hero);

  const paint = (): void => {
    const px = mouse.x * MOUSE_PEOPLE.x * unit;
    const py = mouse.y * MOUSE_PEOPLE.y * unit + depth;
    people.style.transform = `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0)`;
    const bx = (mouse.x * MOUSE_PANEL.x * unit).toFixed(2);
    const by = (mouse.y * MOUSE_PANEL.y * unit).toFixed(2);
    panels.forEach((el) => {
      el.style.transform = `translate3d(${bx}px, ${by}px, 0)`;
    });
  };

  // Loop do mouse: só roda enquanto o deslocamento ainda não chegou ao alvo.
  const step = (): void => {
    mouse.x += (target.x - mouse.x) * MOUSE_EASE;
    mouse.y += (target.y - mouse.y) * MOUSE_EASE;
    const done = Math.abs(target.x - mouse.x) < 0.002 && Math.abs(target.y - mouse.y) < 0.002;
    if (done) {
      mouse.x = target.x;
      mouse.y = target.y;
    }
    paint();
    mouseRaf = done ? 0 : requestAnimationFrame(step);
  };
  const kick = (): void => {
    if (!mouseRaf) mouseRaf = requestAnimationFrame(step);
  };

  // Só ponteiros finos (mouse/trackpad): no toque não há "passar o mouse".
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  window.addEventListener(
    'pointermove',
    (e) => {
      if (!enabled || !fine.matches || e.pointerType === 'touch') return;
      if (window.scrollY > heroHeight) return; // Hero fora da tela
      const t = pointerTarget(e.clientX, e.clientY, window.innerWidth, window.innerHeight);
      target.x = t.x;
      target.y = t.y;
      kick();
    },
    { passive: true },
  );
  // Ponteiro saiu da janela: volta devagar ao centro.
  document.documentElement.addEventListener('pointerleave', () => {
    target.x = 0;
    target.y = 0;
    kick();
  });

  watchReducedMotion((reduced) => {
    enabled = !reduced;
    if (reduced) {
      cancelAnimationFrame(mouseRaf);
      mouseRaf = 0;
      mouse.x = target.x = 0;
      mouse.y = target.y = 0;
      depth = 0;
      stage.style.transform = '';
      people.style.transform = '';
      panels.forEach((el) => {
        el.style.transform = '';
      });
    }
  });

  onScrollFrame(({ scrollY }) => {
    if (!enabled || scrollY > heroHeight * 1.2) return;
    const { stage: s, depth: d } = heroOffsets(scrollY, heroHeight, frameHeight);
    stage.style.transform = `translate3d(0, ${s.toFixed(2)}px, 0)`;
    depth = d;
    paint();
  });
}
