/**
 * Texto "quadradinho" sem justificar (pedido do cliente, 2026-12-31).
 *
 * Justificar estica os espaços entre as palavras; aqui o espaçamento fica
 * intacto. Em vez disso, escolhemos a LARGURA da caixa de texto em que a
 * quebra de linhas do navegador (gulosa: cabe a palavra, senão desce) deixa
 * as linhas com comprimentos mais parecidos. A margem direita fica quase
 * reta e a caixa vira um retângulo.
 *
 * Como: mede cada palavra (canvas, com a fonte real de cada trecho, negrito
 * incluído), simula a quebra para larguras de 100% até 72% da disponível e
 * fica com a de menor "serrilhado". Refaz quando a caixa muda de tamanho e
 * quando as fontes terminam de carregar. Sem JS, vale `text-wrap: pretty`
 * do CSS.
 */

export interface Word {
  /** Largura da palavra (px). */
  w: number;
  /** Largura do espaço que vem depois dela (px). */
  space: number;
}

/** Quebra gulosa, igual à do navegador: devolve a largura de cada linha. */
export function greedyLines(words: readonly Word[], width: number): number[] {
  const lines: number[] = [];
  let line = -1;
  let prevSpace = 0;
  for (const word of words) {
    if (line < 0) {
      line = word.w;
    } else if (line + prevSpace + word.w <= width) {
      line += prevSpace + word.w;
    } else {
      lines.push(line);
      line = word.w;
    }
    prevSpace = word.space;
  }
  if (line >= 0) lines.push(line);
  return lines;
}

/**
 * Serrilhado de um conjunto de linhas: soma dos quadrados da sobra de cada
 * linha em relação à mais longa (a última linha não conta, ela pode ser
 * curta; mas uma última linha muito curta, a "viúva", é penalizada).
 */
export function raggedness(lines: readonly number[]): number {
  if (lines.length < 2) return 0;
  const longest = Math.max(...lines);
  let score = 0;
  const last = lines.at(-1) ?? 0;
  for (const line of lines.slice(0, -1)) score += (longest - line) ** 2;
  if (last < longest * 0.4) score += (longest * 0.4 - last) ** 2 * 4;
  return score / (lines.length - 1);
}

/**
 * Largura (px) em que o texto fica mais retangular, entre `minRatio` e 100%
 * da largura disponível, sem aumentar o número de linhas em mais de uma.
 * Empate: fica com a mais larga (linhas mais longas leem melhor).
 */
export function tidyWidth(words: readonly Word[], available: number, minRatio = 0.72, step = 1): number {
  const baseLines = greedyLines(words, available).length;
  let best = available;
  let bestScore = raggedness(greedyLines(words, available));
  for (let w = available - step; w >= available * minRatio; w -= step) {
    const lines = greedyLines(words, w);
    if (lines.length > baseLines + 1) break;
    const score = raggedness(lines);
    if (score < bestScore - 0.01) {
      best = w;
      bestScore = score;
    }
  }
  return best;
}

let canvas: CanvasRenderingContext2D | null = null;

/** Mede as palavras de um elemento, trecho a trecho, com a fonte de cada um. */
function measureWords(el: HTMLElement): Word[] {
  canvas ??= document.createElement('canvas').getContext('2d');
  const ctx = canvas;
  if (!ctx) return [];
  const words: Word[] = [];
  let current = 0;
  let hasWord = false;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const css = getComputedStyle(node.parentElement ?? el);
    ctx.font = `${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
    const spaceW = ctx.measureText(' ').width;
    // Separa mantendo os espaços: ["O", " ", "cursinho", " ", ...].
    for (const piece of (node.textContent ?? '').split(/(\s+)/)) {
      if (!piece) continue;
      if (/^\s+$/.test(piece)) {
        if (hasWord) words.push({ w: current, space: spaceW });
        current = 0;
        hasWord = false;
      } else {
        // Uma palavra pode atravessar trechos ("conteúdo" em negrito + ".").
        current += ctx.measureText(piece).width;
        hasWord = true;
      }
    }
  }
  if (hasWord) words.push({ w: current, space: 0 });
  return words;
}

/**
 * Aplica a largura "quadradinha" a cada elemento. A largura disponível é a
 * do pai; refaz quando ela muda e quando as fontes carregam.
 */
export function initTidyRag(elements: Iterable<HTMLElement>): void {
  const els = [...elements];
  const apply = (el: HTMLElement): void => {
    const available = el.parentElement?.clientWidth ?? 0;
    if (!available) return;
    el.style.width = '';
    const words = measureWords(el);
    // +1 px de folga: arredondamentos do navegador não podem derrubar uma palavra.
    el.style.width = `${Math.ceil(tidyWidth(words, available - 1)) + 1}px`;
  };
  const all = (): void => els.forEach(apply);
  const ro = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const el = els.find((e) => e.parentElement === entry.target);
      if (el) apply(el);
    }
  });
  for (const el of els) if (el.parentElement) ro.observe(el.parentElement);
  void document.fonts.ready.then(all);
  all();
}
