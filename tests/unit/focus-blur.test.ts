import { describe, expect, it } from 'vitest';
import { pathSiblings, type TreeNode } from '../../src/lib/focus-blur';

interface N extends TreeNode {
  name: string;
  parentElement: N | null;
  children: N[];
}
const node = (name: string, kids: N[] = [], tagName = 'DIV'): N => {
  const n: N = { name, parentElement: null, children: kids, tagName };
  kids.forEach((k) => (k.parentElement = n));
  return n;
};

describe('foco no hover (desfoque do resto da página)', () => {
  // body > [nav, main > [hero > [copy > [titulo, acoes > [botao, legenda]], foto], aprovados], script]
  const botao = node('botao');
  const legenda = node('legenda');
  const acoes = node('acoes', [botao, legenda]);
  const titulo = node('titulo');
  const copy = node('copy', [titulo, acoes]);
  const foto = node('foto');
  const hero = node('hero', [copy, foto]);
  const aprovados = node('aprovados');
  const main = node('main', [hero, aprovados]);
  const nav = node('nav');
  const script = node('script', [], 'SCRIPT');
  const body = node('body', [nav, main, script]);
  const names = pathSiblings(botao, body).map((n) => n.name);

  it('desfoca os irmãos de cada nível até o body', () => {
    expect(names.sort()).toEqual(['aprovados', 'foto', 'legenda', 'nav', 'titulo']);
  });

  it('nunca desfoca o próprio elemento nem os ancestrais dele (o caminho fica nítido)', () => {
    for (const n of ['botao', 'acoes', 'copy', 'hero', 'main', 'body']) expect(names).not.toContain(n);
  });

  it('ignora o que não desenha nada (script, style…)', () => {
    expect(names).not.toContain('script');
  });
});

describe('afastamento em volta de "Fazer a mentoria"', () => {
  const btn = { top: 100, bottom: 150, left: 400, right: 600 };
  it('acima sobe, abaixo desce, ao lado vai para o lado', async () => {
    const { pushOffset, FOCUS_PUSH_X, FOCUS_PUSH_Y } = await import('../../src/lib/focus-blur');
    expect(pushOffset({ top: 0, bottom: 90, left: 0, right: 1000 }, btn)).toEqual({ x: 0, y: -FOCUS_PUSH_Y });
    expect(pushOffset({ top: 200, bottom: 600, left: 0, right: 1000 }, btn)).toEqual({
      x: 0,
      y: FOCUS_PUSH_Y,
    });
    expect(pushOffset({ top: 110, bottom: 140, left: 620, right: 700 }, btn)).toEqual({
      x: FOCUS_PUSH_X,
      y: 0,
    });
    expect(pushOffset({ top: 110, bottom: 140, left: 100, right: 380 }, btn)).toEqual({
      x: -FOCUS_PUSH_X,
      y: 0,
    });
  });

  it('afasta mais que os outros botões (10 px)', async () => {
    const { FOCUS_PUSH_X, FOCUS_PUSH_Y } = await import('../../src/lib/focus-blur');
    expect(FOCUS_PUSH_X).toBeGreaterThan(10);
    expect(FOCUS_PUSH_Y).toBeGreaterThan(0);
  });
});
