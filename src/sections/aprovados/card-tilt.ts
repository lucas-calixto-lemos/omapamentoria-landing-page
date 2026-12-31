/**
 * Inclinação 3D do card de aprovado com o mouse em cima (pedido do cliente,
 * 2026-12-31): o ponto em que o mouse está vai levemente para trás, como se
 * o dedo apertasse o card ali.
 *
 * Um ouvinte só, na faixa (delegação): vale para os cards originais e para as
 * cópias da corrente. O script só escreve --rx/--ry no card; o CSS
 * (ApprovedCard.astro) monta o transform e suaviza com transition.
 *
 * A posição do mouse é medida no <li> do card, que não inclina nem cresce:
 * medir no próprio card faria a inclinação mudar a medida (tremido).
 *
 * Só com mouse e sem movimento reduzido.
 */
import { clamp, prefersReducedMotion } from '../../lib/motion';

/** Inclinação máxima, nas bordas do card (graus). */
export const TILT_MAX = 5;

/**
 * Inclinação para o mouse em (x, y), de 0 a 1 dentro do card.
 * rotateY positivo leva a borda direita para trás; rotateX negativo leva a
 * de baixo para trás. Assim, o lado em que o mouse está sempre recua.
 */
export function tiltFor(x: number, y: number, max = TILT_MAX): { rx: number; ry: number } {
  const dx = clamp(x, 0, 1) * 2 - 1;
  const dy = clamp(y, 0, 1) * 2 - 1;
  // `+ 0` troca -0 por 0 (mais limpo no CSS e nos testes).
  return { rx: -dy * max + 0, ry: dx * max + 0 };
}

export function initCardTilt(strip: HTMLElement): void {
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  let current: HTMLElement | null = null;

  const reset = (): void => {
    current?.style.removeProperty('--rx');
    current?.style.removeProperty('--ry');
    current = null;
  };

  strip.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || !fine.matches || prefersReducedMotion()) return reset();
    const card = (e.target as Element).closest<HTMLElement>('[data-approved-card]');
    if (card !== current) reset();
    const holder = card?.parentElement;
    if (!card || !holder) return;
    current = card;
    const box = holder.getBoundingClientRect();
    const { rx, ry } = tiltFor((e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
    card.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
    card.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
  });
  strip.addEventListener('pointerleave', reset);
}
