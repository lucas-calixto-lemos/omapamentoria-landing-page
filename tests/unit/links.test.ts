import { describe, expect, it } from 'vitest';
import { ACTIONS, pendingActions, type ActionId } from '../../src/config/links';
import { BUILT_SECTIONS } from '../../src/config/sections';
import { resolveAction } from '../../src/lib/destination';

const ids = Object.keys(ACTIONS) as ActionId[];

describe('destinos dos botões (config/links.ts)', () => {
  it('pendentes viram <button type="button"> (clique não navega nem pula)', () => {
    for (const id of pendingActions()) {
      const r = resolveAction(id);
      expect(r.tag).toBe('button');
      expect(r.attrs).toMatchObject({ type: 'button' });
      expect('href' in r.attrs).toBe(false);
    }
  });

  it('links externos são HTTPS e abrem em nova aba com rel seguro', () => {
    for (const id of ids) {
      const dest = ACTIONS[id];
      if (dest.kind !== 'external') continue;
      expect(dest.href.startsWith('https://')).toBe(true);
      expect(resolveAction(id).attrs).toMatchObject({ target: '_blank', rel: 'noopener noreferrer' });
    }
  });

  it('âncoras só apontam para seções que já existem', () => {
    for (const id of ids) {
      const dest = ACTIONS[id];
      if (dest.kind === 'section') expect(BUILT_SECTIONS).toContain(dest.id);
    }
  });

  it('"Assistir vídeo completo" leva ao reel do Instagram', () => {
    const r = resolveAction('watchFullVideo');
    expect(r.tag).toBe('a');
    expect(r.tag === 'a' && r.attrs.href).toContain('instagram.com/reel/DgoAs7kzTln');
  });

  it('lista de pendentes é a esperada (atualize ao definir um destino)', () => {
    expect(pendingActions().sort()).toEqual(
      [
        'heroPrimary',
        'navAbout',
        'navFaq',
        'meetMentors',
        'navHowItWorks',
        'navJoin',
        'navPlatform',
        'navResults',
        'navStudentArea',
      ].sort(),
    );
  });
});
