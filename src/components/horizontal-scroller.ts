/**
 * Comportamento do retângulo com scroll horizontal (seção "O que é").
 *
 * - Roda do mouse (vertical) sobre o retângulo → conteúdo anda para o lado,
 *   com interpolação suave; nas pontas a página volta a rolar.
 * - Trackpad horizontal e toque: scroll nativo do navegador (já fluido).
 * - Puxador (barra cinza) arrastável; setas avançam um bloco.
 * - Teclado: a região é focável e rola com ← →; as setas são <button>.
 */
import { clamp, prefersReducedMotion } from '../lib/motion';
import { normalizeWheelDelta, resolveWheel, scrollFromDrag, thumbOffset } from './horizontal-scroll-logic';

/** Fração da distância restante percorrida por frame (0–1). Maior = mais rápido. */
const LERP = 0.16;
/** Movimento mínimo (px) para um toque no puxador virar arraste e não clique. */
const DRAG_THRESHOLD = 4;

export function initHorizontalScroller(root: HTMLElement): void {
  const parts = queryParts(root);
  if (parts) wire(root, parts);
}

interface Parts {
  viewport: HTMLElement;
  thumb: HTMLElement;
  track: HTMLElement;
}

function queryParts(root: HTMLElement): Parts | null {
  const viewport = root.querySelector<HTMLElement>('[data-hs-viewport]');
  const thumb = root.querySelector<HTMLElement>('[data-hs-thumb]');
  const track = root.querySelector<HTMLElement>('[data-hs-track]');
  return viewport && thumb && track ? { viewport, thumb, track } : null;
}

function wire(root: HTMLElement, { viewport, thumb, track }: Parts): void {
  let target = viewport.scrollLeft;
  let animating = false;
  let selfScrolling = false;

  const max = (): number => viewport.scrollWidth - viewport.clientWidth;
  const travel = (): number => track.clientWidth - thumb.offsetWidth;
  const coarse = window.matchMedia('(pointer: coarse)');

  function render(): void {
    thumb.style.transform = `translate3d(${thumbOffset(viewport.scrollLeft, max(), travel())}px,0,0)`;
    const m = max();
    root.dataset['atStart'] = String(viewport.scrollLeft <= 1);
    root.dataset['atEnd'] = String(viewport.scrollLeft >= m - 1);
    thumb.setAttribute('aria-valuenow', String(m > 0 ? Math.round((viewport.scrollLeft / m) * 100) : 0));
  }

  function step(): void {
    const current = viewport.scrollLeft;
    const diff = target - current;
    // Passo mínimo de 1 px: em telas DPR 1 o navegador arredonda o scrollLeft
    // para pixel inteiro; passos menores "travariam" alguns px antes do alvo.
    const stepPx = Math.sign(diff) * Math.max(Math.abs(diff) * LERP, 1);
    const next = Math.abs(diff) <= 1 ? target : current + stepPx;
    selfScrolling = true;
    viewport.scrollLeft = next;
    if (next !== target) requestAnimationFrame(step);
    else animating = false;
  }

  function animateTo(value: number): void {
    target = clamp(value, 0, max());
    if (prefersReducedMotion()) {
      selfScrolling = true;
      viewport.scrollLeft = target;
      return;
    }
    if (!animating) {
      animating = true;
      requestAnimationFrame(step);
    }
  }

  // ---- Roda do mouse: precisa de passive:false para poder segurar a página.
  viewport.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey) return; // pinça/zoom
      // Gesto predominantemente horizontal (trackpad, shift+roda): nativo.
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) return;
      const delta = normalizeWheelDelta(e.deltaY, e.deltaMode, viewport.clientWidth);
      const base = animating ? target : viewport.scrollLeft;
      const decision = resolveWheel(delta, base, max());
      if (!decision.consume) return;
      e.preventDefault();
      animateTo(decision.target);
    },
    { passive: false },
  );

  // ---- Qualquer scroll (nosso, nativo, toque, teclado) atualiza o puxador.
  viewport.addEventListener(
    'scroll',
    () => {
      if (!selfScrolling && !animating) target = viewport.scrollLeft;
      selfScrolling = false;
      render();
    },
    { passive: true },
  );

  // ---- Arrastar o puxador.
  let drag: { id: number; x: number; scroll: number; moved: boolean } | null = null;
  thumb.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    drag = { id: e.pointerId, x: e.clientX, scroll: viewport.scrollLeft, moved: false };
  });
  thumb.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < DRAG_THRESHOLD) return;
    if (!drag.moved) {
      drag.moved = true;
      // Captura só depois de virar arraste: um clique simples continua
      // chegando ao botão de seta.
      thumb.setPointerCapture(e.pointerId);
      root.dataset['dragging'] = 'true';
    }
    animating = false;
    target = scrollFromDrag(drag.scroll, dx, max(), travel());
    selfScrolling = true;
    viewport.scrollLeft = target;
  });
  const endDrag = (e: PointerEvent): void => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.moved) {
      // Impede que o fim do arraste dispare o clique de uma seta.
      thumb.addEventListener('click', (ev) => ev.stopPropagation(), { capture: true, once: true });
    }
    drag = null;
    delete root.dataset['dragging'];
  };
  thumb.addEventListener('pointerup', endDrag);
  thumb.addEventListener('pointercancel', endDrag);

  // ---- Setas: avançam um bloco.
  root.querySelectorAll<HTMLButtonElement>('[data-hs-step]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dir = Number(btn.dataset['hsStep']);
      const block = viewport.querySelector<HTMLElement>('[data-hs-item]');
      const gap = parseFloat(getComputedStyle(viewport.firstElementChild as Element).columnGap) || 0;
      const amount = (block?.offsetWidth ?? viewport.clientWidth) + gap;
      const base = animating ? target : viewport.scrollLeft;
      if (coarse.matches) {
        // No toque usamos scroll-snap; o scroll suave nativo respeita o snap.
        viewport.scrollBy({ left: dir * amount, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      } else {
        animateTo(base + dir * amount);
      }
    });
  });

  new ResizeObserver(() => {
    target = clamp(target, 0, max());
    render();
  }).observe(viewport);
  render();
}
