/**
 * Pílula do toggle Mentoria | Cursinho: desliza até a opção escolhida e, no
 * meio do caminho, estica um pouco (e achata de leve) antes de assentar no
 * tamanho final, como nos controles da Apple. Web Animations API: começa de
 * onde a pílula estiver, mesmo se clicarem no meio de uma troca.
 */
const PILL_MS = 560;
const PILL_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';

export interface Pill {
  /** Põe a pílula sobre a opção, sem animar (início e redimensionamento). */
  place(tab: HTMLElement): void;
  /** Leva a pílula até a opção, com a animação (sem ela, se `instant`). */
  move(tab: HTMLElement, instant?: boolean): void;
}

export function createPill(thumb: HTMLElement): Pill {
  const place = (tab: HTMLElement): void => {
    thumb.style.left = `${tab.offsetLeft}px`;
    thumb.style.width = `${tab.offsetWidth}px`;
  };
  const move = (tab: HTMLElement, instant = false): void => {
    const start = { left: thumb.offsetLeft, width: thumb.offsetWidth };
    const end = { left: tab.offsetLeft, width: tab.offsetWidth };
    place(tab);
    if (instant || (start.left === end.left && start.width === end.width)) return;
    // No meio: cobre um pouco mais que o caminho (estica) e achata 6%; já
    // pende para o destino (60% do caminho).
    const minLeft = Math.min(start.left, end.left);
    const maxRight = Math.max(start.left + start.width, end.left + end.width);
    const span = maxRight - minLeft;
    const widest = Math.max(start.width, end.width);
    const stretch = widest + (span - widest) * 0.55;
    const midLeft = minLeft + (span - stretch) * (end.left > start.left ? 0.6 : 0.4);
    thumb.getAnimations().forEach((a) => a.cancel());
    thumb.animate(
      [
        { left: `${start.left}px`, width: `${start.width}px`, transform: 'scaleY(1)' },
        { left: `${midLeft}px`, width: `${stretch}px`, transform: 'scaleY(0.94)', offset: 0.45 },
        { left: `${end.left}px`, width: `${end.width}px`, transform: 'scaleY(1)' },
      ],
      { duration: PILL_MS, easing: PILL_EASE },
    );
  };
  return { place, move };
}
