/**
 * "Destaque" (spotlight): quando uma seção marcada com `data-spotlight` ocupa
 * a tela, as demais seções escurecem.
 *
 * Contrato com o CSS (ver components/Section.astro):
 *  - a seção-fonte tem `data-spotlight`;
 *  - todas as outras têm `data-dimmable` e um véu ::after;
 *  - este módulo liga/desliga `data-spotlight-active` no <html>.
 * Uma seção nova que use <Section> já escurece sozinha, sem código extra.
 */
import { onScrollFrame } from './motion';

/** Entra em destaque ao ocupar 80% do espaço possível; sai abaixo de 55%.
 *  A diferença (histerese) evita piscar quando o scroll para no limite. */
export const SPOTLIGHT_ENTER = 0.8;
export const SPOTLIGHT_EXIT = 0.55;

export interface Box {
  top: number;
  bottom: number;
}

/**
 * Fração do espaço que a seção PODE ocupar na tela que ela está ocupando.
 * Usar min(altura da seção, altura da tela) faz funcionar tanto para um vídeo
 * maior que a tela (desktop) quanto para um menor (celular, 16:9).
 */
export function coverage(box: Box, viewportHeight: number): number {
  const visible = Math.min(box.bottom, viewportHeight) - Math.max(box.top, 0);
  const possible = Math.min(box.bottom - box.top, viewportHeight);
  if (possible <= 0) return 0;
  return Math.max(0, visible) / possible;
}

export function nextSpotlightState(active: boolean, box: Box, viewportHeight: number): boolean {
  const c = coverage(box, viewportHeight);
  return active ? c >= SPOTLIGHT_EXIT : c >= SPOTLIGHT_ENTER;
}

export function initSpotlight(root: HTMLElement = document.documentElement): void {
  const sources = Array.from(document.querySelectorAll<HTMLElement>('[data-spotlight]'));
  if (sources.length === 0) return;
  const state = new Map<HTMLElement, boolean>(sources.map((s) => [s, false]));

  onScrollFrame(({ viewportHeight }) => {
    let any = false;
    for (const el of sources) {
      const r = el.getBoundingClientRect();
      const active = nextSpotlightState(state.get(el) ?? false, r, viewportHeight);
      state.set(el, active);
      any ||= active;
    }
    if (any) root.dataset['spotlightActive'] = '';
    else delete root.dataset['spotlightActive'];
  });
}
