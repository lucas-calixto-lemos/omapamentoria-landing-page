/**
 * "O que é" em modos (2026-12-31): toggle Mentoria | Cursinho.
 *
 * - Abas acessíveis (WAI-ARIA tabs): setas ←/→, Home/End; o painel fechado
 *   fica `inert` (fora do Tab e do leitor de tela).
 * - A pílula branca do toggle desliza até a outra opção e, no meio do
 *   caminho, estica um pouco (e achata de leve) antes de assentar no tamanho
 *   final, como nos controles da Apple. Web Animations API: começa de onde a
 *   pílula estiver, mesmo se clicarem no meio de uma troca.
 * - Os painéis trocam de largura e de margem só com CSS (data-mode na raiz);
 *   aqui só muda o atributo.
 * - Só o vídeo do painel aberto toca, do início, em loop: some num fade para
 *   o fundo perto do fim e reaparece no 1º quadro (a emenda entre a cena
 *   final e o close inicial não aparece). Baixa perto da tela e pausa fora.
 * - Botão de pausa (WCAG 2.2.2). Com "reduzir movimento": sem autoplay
 *   (mostra a cena final), sem a animação da pílula.
 */
import { prefersReducedMotion } from '../../lib/motion';

export const LOOP_FADE_S = 0.6;
/** Pílula: duração e curva (rápida no começo, assentamento macio). */
const THUMB_MS = 560;
const THUMB_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';

export function initModes(root: HTMLElement): void {
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const thumb = root.querySelector<HTMLElement>('[data-modes-thumb]');
  const toggle = root.querySelector<HTMLButtonElement>('[data-loop-toggle]');
  const [first] = tabs;
  const tablist = first?.parentElement;
  if (!first || !tablist || !thumb || !toggle) return;
  const reduced = prefersReducedMotion();
  const panels = new Map<HTMLButtonElement, HTMLElement | null>(
    tabs.map((t) => [t, document.getElementById(t.getAttribute('aria-controls') ?? '')]),
  );
  const videoOf = (tab: HTMLButtonElement): HTMLVideoElement | null =>
    panels.get(tab)?.querySelector<HTMLVideoElement>('[data-loop-video]') ?? null;
  const labels = { play: toggle.dataset['labelPlay'] ?? '', pause: toggle.dataset['labelPause'] ?? '' };

  root.style.setProperty('--loop-fade', `${LOOP_FADE_S}s`);
  if (reduced) {
    for (const t of tabs) {
      const v = videoOf(t);
      if (v?.dataset['posterEnd']) v.poster = v.dataset['posterEnd'];
    }
  }

  let active = tabs.find((t) => t.getAttribute('aria-selected') === 'true') ?? first;
  let visible = false;
  let userPaused = reduced;
  let playing = false;
  let frame = 0;

  // ---------- Pílula
  const thumbRect = (tab: HTMLElement): { left: number; width: number } => ({
    left: tab.offsetLeft,
    width: tab.offsetWidth,
  });
  const placeThumb = (tab: HTMLElement): void => {
    const r = thumbRect(tab);
    thumb.style.left = `${r.left}px`;
    thumb.style.width = `${r.width}px`;
  };
  const moveThumb = (from: HTMLElement, to: HTMLElement): void => {
    const start = { left: thumb.offsetLeft, width: thumb.offsetWidth };
    const end = thumbRect(to);
    placeThumb(to);
    if (reduced || from === to) return;
    // No meio: cobre um pouco mais que o caminho (estica) e achata 6%.
    const minLeft = Math.min(start.left, end.left);
    const maxRight = Math.max(start.left + start.width, end.left + end.width);
    const span = maxRight - minLeft;
    const stretch = Math.max(start.width, end.width) + (span - Math.max(start.width, end.width)) * 0.55;
    // A pílula esticada já pende para o destino (60% do caminho).
    const midLeft = minLeft + (span - stretch) * (end.left > start.left ? 0.6 : 0.4);
    thumb.getAnimations().forEach((a) => a.cancel());
    thumb.animate(
      [
        { left: `${start.left}px`, width: `${start.width}px`, transform: 'scaleY(1)' },
        { left: `${midLeft}px`, width: `${stretch}px`, transform: 'scaleY(0.94)', offset: 0.45 },
        { left: `${end.left}px`, width: `${end.width}px`, transform: 'scaleY(1)' },
      ],
      { duration: THUMB_MS, easing: THUMB_EASE },
    );
  };

  // ---------- Vídeo do painel aberto
  const sync = (): void => {
    toggle.dataset['state'] = playing ? 'playing' : 'paused';
    toggle.setAttribute('aria-label', playing ? labels.pause : labels.play);
  };
  const setFade = (out: boolean): void => {
    panels.get(active)?.toggleAttribute('data-loop-out', out);
  };
  const tick = (): void => {
    const v = videoOf(active);
    if (!playing || !v) return;
    if (v.duration - v.currentTime <= LOOP_FADE_S) setFade(true);
    frame = requestAnimationFrame(tick);
  };
  const play = (): void => {
    const v = videoOf(active);
    if (!v) return;
    playing = true;
    sync();
    v.play().catch(() => {
      playing = false;
      sync();
    });
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(tick);
  };
  const pause = (): void => {
    playing = false;
    for (const t of tabs) videoOf(t)?.pause();
    cancelAnimationFrame(frame);
    sync();
  };
  for (const t of tabs) {
    const v = videoOf(t);
    v?.addEventListener('ended', () => {
      if (t !== active) return;
      v.addEventListener(
        'seeked',
        () => {
          setFade(false);
          if (playing) play();
        },
        { once: true },
      );
      v.currentTime = 0;
    });
  }

  // ---------- Troca de modo
  const select = (tab: HTMLButtonElement, focus = false): void => {
    if (tab === active) return;
    const prev = active;
    pause();
    panels.get(prev)?.removeAttribute('data-loop-out');
    const prevVideo = videoOf(prev);
    if (prevVideo) prevVideo.currentTime = 0;
    active = tab;
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      panels.get(t)?.querySelector<HTMLElement>('[data-mode-content]')?.toggleAttribute('inert', !on);
      panels.get(t)?.toggleAttribute('data-open', on);
    }
    root.dataset['mode'] = tab.dataset['mode'] ?? '';
    moveThumb(prev, tab);
    if (focus) tab.focus();
    // O vídeo novo começa do 1º quadro, junto com a abertura do painel.
    const v = videoOf(tab);
    if (v) v.currentTime = 0;
    if (visible && !userPaused) play();
  };

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', (e) => {
      const n = tabs.length;
      const to =
        e.key === 'ArrowRight'
          ? tabs[(i + 1) % n]
          : e.key === 'ArrowLeft'
            ? tabs[(i - 1 + n) % n]
            : e.key === 'Home'
              ? tabs[0]
              : e.key === 'End'
                ? tabs[n - 1]
                : undefined;
      if (!to) return;
      e.preventDefault();
      select(to, true);
    });
  });

  // A coluna fechada também abre o modo dela ao clique (atalho para o mouse;
  // pelo teclado, o caminho é o toggle).
  for (const t of tabs) {
    panels.get(t)?.addEventListener('click', () => {
      if (t !== active) select(t);
    });
  }

  // ---------- Visibilidade e pausa
  new IntersectionObserver(
    ([entry], obs) => {
      if (entry?.isIntersecting) {
        for (const t of tabs) {
          const v = videoOf(t);
          if (v) v.preload = 'auto';
        }
        obs.disconnect();
      }
    },
    { rootMargin: '100% 0px' },
  ).observe(root);

  new IntersectionObserver(
    ([entry]) => {
      visible = !!entry?.isIntersecting;
      if (visible && !userPaused) play();
      else if (!visible && playing) pause();
    },
    { threshold: 0.15 },
  ).observe(root);

  toggle.addEventListener('click', () => {
    userPaused = playing;
    if (playing) pause();
    else play();
  });

  // A pílula acompanha o tamanho dos rótulos (fonte carregando, zoom).
  new ResizeObserver(() => placeThumb(active)).observe(tablist);
  placeThumb(active);
  root.setAttribute('data-ready', '');
  sync();
}
