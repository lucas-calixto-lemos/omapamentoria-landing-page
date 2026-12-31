/**
 * "O que é", 3ª versão (2026-12-31): toggle Mentoria | Cursinho com troca de
 * vídeo grande ↔ miniatura.
 *
 * - Abas acessíveis (WAI-ARIA tabs): setas ←/→, Home/End; o texto do modo
 *   fechado fica `inert` e escondido do leitor de tela.
 * - Cada modo tem UM vídeo. O do modo aberto fica grande e toca em loop
 *   direto (atributo `loop`, sem fade, pedido do cliente); o do outro fica
 *   pequeno, no canto, parado na cena final. Ao trocar, o grande encolhe até
 *   o canto e o pequeno cresce até o lugar dele (só CSS: transform, pelo
 *   data-mode da raiz). Quando termina de crescer, o vídeo novo começa do
 *   1º quadro.
 * - Só baixa perto da tela e pausa fora dela. Botão de pausa (WCAG 2.2.2).
 *   Com "reduzir movimento": sem autoplay e sem as animações.
 */
import { prefersReducedMotion } from '../../lib/motion';
import { createPill } from './pill';

/** Tempo da troca grande ↔ miniatura (ms). O CSS usa o mesmo via --swap-ms. */
export const SWAP_MS = 820;

export function initSwap(root: HTMLElement): void {
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const thumb = root.querySelector<HTMLElement>('[data-modes-thumb]');
  const toggle = root.querySelector<HTMLButtonElement>('[data-loop-toggle]');
  const [first] = tabs;
  const tablist = first?.parentElement;
  if (!first || !tablist || !thumb || !toggle) return;
  const reduced = prefersReducedMotion();
  const labels = { play: toggle.dataset['labelPlay'] ?? '', pause: toggle.dataset['labelPause'] ?? '' };
  const keyOf = (tab: HTMLButtonElement): string => tab.dataset['mode'] ?? '';
  const videoOf = (tab: HTMLButtonElement): HTMLVideoElement | null =>
    root.querySelector<HTMLVideoElement>(`[data-swap-video="${keyOf(tab)}"]`);
  const textOf = (tab: HTMLButtonElement): HTMLElement | null =>
    document.getElementById(tab.getAttribute('aria-controls') ?? '');

  // Com miniatura (3ª versão), o vídeo de fora fica parado na cena final e o
  // novo só começa depois de crescer. Sem ela (4ª), o de fora só pausa
  // enquanto some e o novo começa já, aparecendo do 1º quadro.
  const mini = root.hasAttribute('data-swap-mini');
  root.style.setProperty('--swap-ms', `${SWAP_MS}ms`);
  const pill = createPill(thumb);

  let active = tabs.find((t) => t.getAttribute('aria-selected') === 'true') ?? first;
  let visible = false;
  let userPaused = reduced;
  let playing = false;
  let growTimer = 0;
  /** Durante a troca o vídeo novo ainda não toca (espera crescer). */
  let growing = false;

  const sync = (): void => {
    toggle.dataset['state'] = playing ? 'playing' : 'paused';
    toggle.setAttribute('aria-label', playing ? labels.pause : labels.play);
  };

  /** Miniatura: parada na cena final (resume o modo melhor que o close inicial). */
  const showEnd = (v: HTMLVideoElement): void => {
    v.pause();
    if (Number.isFinite(v.duration)) v.currentTime = Math.max(0, v.duration - 0.05);
    else v.addEventListener('loadedmetadata', () => showEnd(v), { once: true });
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
  };

  const pause = (): void => {
    playing = false;
    videoOf(active)?.pause();
    sync();
  };

  const select = (tab: HTMLButtonElement, focus = false): void => {
    if (tab === active) return;
    const prev = active;
    active = tab;
    window.clearTimeout(growTimer);
    growing = mini && !reduced;
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      const text = textOf(t);
      text?.toggleAttribute('inert', !on);
      text?.toggleAttribute('data-open', on);
    }
    root.dataset['mode'] = keyOf(tab);
    pill.move(tab, reduced);
    if (focus) tab.focus();

    const old = videoOf(prev);
    if (old && mini) showEnd(old);
    else old?.pause();
    // O vídeo novo cresce mostrando a cena final dele e, já no tamanho
    // grande, começa do 1º quadro.
    const v = videoOf(tab);
    if (!v) return;
    growTimer = window.setTimeout(
      () => {
        growing = false;
        v.currentTime = 0;
        if (visible && !userPaused) play();
        else sync();
      },
      mini && !reduced ? SWAP_MS : 0,
    );
  };

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', (e) => {
      const n = tabs.length;
      const keys: Record<string, HTMLButtonElement | undefined> = {
        ArrowRight: tabs[(i + 1) % n],
        ArrowLeft: tabs[(i - 1 + n) % n],
        Home: tabs[0],
        End: tabs[n - 1],
      };
      const to = keys[e.key];
      if (!to) return;
      e.preventDefault();
      select(to, true);
    });
  });

  // A miniatura também abre o modo dela (atalho para o mouse; pelo teclado,
  // o caminho é o toggle).
  for (const t of tabs) {
    videoOf(t)
      ?.closest<HTMLElement>('[data-swap-media]')
      ?.addEventListener('click', () => {
        if (t !== active) select(t);
      });
  }

  new IntersectionObserver(
    ([entry], obs) => {
      if (!entry?.isIntersecting) return;
      for (const t of tabs) {
        const v = videoOf(t);
        if (!v) continue;
        v.preload = 'auto';
        if (t !== active && mini) showEnd(v);
      }
      obs.disconnect();
    },
    { rootMargin: '100% 0px' },
  ).observe(root);

  new IntersectionObserver(
    ([entry]) => {
      visible = !!entry?.isIntersecting;
      if (visible && !userPaused && !growing) play();
      else if (!visible && playing) pause();
    },
    { threshold: 0.15 },
  ).observe(root);

  toggle.addEventListener('click', () => {
    userPaused = playing;
    if (playing) pause();
    else play();
  });

  new ResizeObserver(() => pill.place(active)).observe(tablist);
  pill.place(active);
  root.setAttribute('data-ready', '');
  sync();
}
