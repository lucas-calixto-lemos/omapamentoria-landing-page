import { describe, expect, it } from 'vitest';
import { greedyLines, raggedness, tidyWidth, type Word } from '../../src/lib/tidy-rag';

const words = (...ws: number[]): Word[] => ws.map((w, i) => ({ w, space: i === ws.length - 1 ? 0 : 5 }));

describe('tidy-rag', () => {
  it('quebra como o navegador: cabe a palavra, senão desce', () => {
    expect(greedyLines(words(40, 40, 40), 85)).toEqual([85, 40]);
    expect(greedyLines(words(40, 40, 40), 84)).toEqual([40, 40, 40]);
    // Palavra maior que a caixa fica sozinha na linha (não some).
    expect(greedyLines(words(200, 10), 100)).toEqual([200, 10]);
  });

  it('serrilhado: linhas iguais = 0; última linha curta não conta, viúva sim', () => {
    expect(raggedness([100, 100, 60])).toBe(0);
    expect(raggedness([100, 80, 60])).toBeGreaterThan(0);
    expect(raggedness([100, 100, 10])).toBeGreaterThan(raggedness([100, 100, 50]));
  });

  it('acha uma largura menor que deixa as linhas mais parecidas', () => {
    // A 100 px: [95, 50] + resto → muito serrilhado. Mais estreito equilibra.
    const ws = words(45, 45, 50, 30, 40, 45, 20, 50, 35, 40);
    const full = raggedness(greedyLines(ws, 100));
    const w = tidyWidth(ws, 100);
    expect(w).toBeLessThanOrEqual(100);
    expect(w).toBeGreaterThanOrEqual(72);
    expect(raggedness(greedyLines(ws, w))).toBeLessThanOrEqual(full);
  });

  it('não troca de largura sem ganho (empate fica com a mais larga)', () => {
    const ws = words(45, 45, 45, 45);
    expect(tidyWidth(ws, 95)).toBe(95);
  });
});
