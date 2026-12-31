/**
 * Foco no hover: com o mouse sobre um botão "Fazer a mentoria" (Hero e
 * barra), o resto da página desfoca de leve e só ele fica nítido (pedido do
 * cliente; os outros botões e links não têm o efeito). Quem ganha o efeito é
 * marcado com `focusBlur` no <Button> (atributo data-focus-blur).
 * Esses botões também crescem mais que os outros (CSS do Button) e afastam
 * mais o que está em volta, nos dois eixos: o que está acima sobe, abaixo
 * desce, à esquerda/direita vai para o lado. O afastamento é feito aqui, junto
 * com o desfoque, porque só este script sabe quem está em volta.
 *
 * Como desfocar "tudo menos um elemento"? `filter` num ancestral desfocaria
 * o próprio elemento. Então desfocamos os IRMÃOS de cada nível do caminho do
 * elemento até o <body>: o vizinho do botão, os vizinhos do bloco dele, as
 * outras seções, a barra… O caminho fica nítido e todo o resto desfoca.
 *
 * Por que Web Animations e não transition no CSS? Esses elementos já têm
 * `transition` próprias, e uma `transition: filter` por cima apagaria as
 * outras. Animações não competem com transições. O afastamento usa a
 * propriedade `translate` (separada de `transform`): soma-se aos transforms que
 * os elementos já tenham, sem sobrescrever. Ao sair, a mesma animação volta do
 * ponto em que estava (sem salto, mesmo se o mouse sair no meio).
 *
 * Só com mouse/trackpad e sem movimento reduzido.
 */
import { watchReducedMotion } from './motion';

/** Elementos que ganham o foco. */
export const FOCUS_TARGETS = '[data-focus-blur]';
/** Desfoque do resto da página: bem sutil. */
export const FOCUS_BLUR_PX = 1.5;
/** Afastamento do que está em volta (px): maior que o dos outros botões
 *  (10 px, --btn-push), a pedido do cliente. */
export const FOCUS_PUSH_X = 16;
export const FOCUS_PUSH_Y = 12;
/** Um pouco mais lento que o afastamento dos outros botões (480 ms). */
export const FOCUS_BLUR_MS = 600;
const EASING = 'cubic-bezier(0.25, 1, 0.5, 1)';
/** Não desenham nada: não adianta animar. */
const SKIP = new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'TEMPLATE', 'NOSCRIPT']);

/** O mínimo de um nó que a função usa (deixa testar sem navegador). */
export interface TreeNode {
  parentElement: TreeNode | null;
  readonly children: ArrayLike<TreeNode>;
  tagName?: string;
}

/** Irmãos de cada nível do caminho de `target` até `root` (exclusive):
 *  tudo o que precisa desfocar para só o caminho ficar nítido. */
export function pathSiblings<T extends TreeNode>(target: T, root: T): T[] {
  const out: T[] = [];
  let node: T = target;
  while (node !== root && node.parentElement) {
    const parent = node.parentElement as T;
    for (const sib of Array.from(parent.children) as T[]) {
      if (sib !== node && !SKIP.has(sib.tagName ?? '')) out.push(sib);
    }
    node = parent;
  }
  return out;
}

export interface Rect {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** Para onde um elemento vizinho se afasta do botão: acima sobe, abaixo
 *  desce, ao lado vai para o lado; sobreposto (raro) fica parado. */
export function pushOffset(el: Rect, target: Rect): { x: number; y: number } {
  if (el.bottom <= target.top) return { x: 0, y: -FOCUS_PUSH_Y };
  if (el.top >= target.bottom) return { x: 0, y: FOCUS_PUSH_Y };
  if (el.right <= target.left) return { x: -FOCUS_PUSH_X, y: 0 };
  if (el.left >= target.right) return { x: FOCUS_PUSH_X, y: 0 };
  return { x: 0, y: 0 };
}

export function initFocusBlur(root: HTMLElement = document.body): void {
  const animations = new Map<Element, Animation>();
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  let enabled = true;
  let current: Element | null = null;

  const keyframes = (x: number, y: number): Keyframe[] => [
    { filter: 'blur(0px)', translate: '0px 0px' },
    { filter: `blur(${FOCUS_BLUR_PX}px)`, translate: `${x}px ${y}px` },
  ];

  /** forward: desfoca/afasta (com o deslocamento dado); senão, volta. */
  const run = (el: Element, forward: boolean, x = 0, y = 0): void => {
    let anim = animations.get(el);
    if (!anim) {
      if (!forward) return;
      anim = el.animate(keyframes(x, y), { duration: FOCUS_BLUR_MS, easing: EASING, fill: 'both' });
      anim.pause();
      anim.currentTime = 0;
      animations.set(el, anim);
      const a = anim;
      // Voltou ao início: remove a animação (o elemento fica como era).
      a.addEventListener('finish', () => {
        if (a.playbackRate < 0) {
          a.cancel();
          animations.delete(el);
        }
      });
    } else if (forward) {
      // Outro botão em foco: o mesmo elemento pode mudar de direção.
      (anim.effect as KeyframeEffect).setKeyframes(keyframes(x, y));
    }
    anim.playbackRate = forward ? 1 : -1;
    anim.play();
  };

  const focusOn = (target: Element | null): void => {
    if (target === current) return;
    current = target;
    const blur = new Set<Element>(target ? pathSiblings(target, root) : []);
    animations.forEach((_, el) => {
      if (!blur.has(el)) run(el, false);
    });
    if (!target) return;
    const t = target.getBoundingClientRect();
    blur.forEach((el) => {
      // Barra fixa no topo: só desfoca (subir a cortaria na borda da tela).
      const fixed = /^(sticky|fixed)$/.test(getComputedStyle(el).position);
      const { x, y } = fixed ? { x: 0, y: 0 } : pushOffset(el.getBoundingClientRect(), t);
      run(el, true, x, y);
    });
  };

  root.addEventListener('pointerover', (e) => {
    if (!enabled || !fine.matches || e.pointerType === 'touch') return;
    const target = (e.target as Element).closest(FOCUS_TARGETS);
    if (target) focusOn(target);
  });
  root.addEventListener('pointerout', (e) => {
    if (!current) return;
    const to = e.relatedTarget as Element | null;
    if (!to || !current.contains(to)) {
      const next = to?.closest(FOCUS_TARGETS) ?? null;
      focusOn(next);
    }
  });

  watchReducedMotion((reduced) => {
    enabled = !reduced;
    if (reduced) {
      current = null;
      animations.forEach((a) => a.cancel());
      animations.clear();
    }
  });
}
