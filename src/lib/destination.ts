/**
 * Traduz um destino de `config/links.ts` em elemento + atributos HTML.
 * Usado por TODO componente clicável (Button, NavLink), para que a regra de
 * segurança e o comportamento de botões pendentes existam em um só lugar.
 */
import { ACTIONS, type ActionId, type Destination } from '../config/links';

export type Resolved =
  | { tag: 'button'; attrs: { type: 'button'; 'data-pending': '' }; external: false }
  | {
      tag: 'a';
      attrs: { href: string; target?: '_blank'; rel?: 'noopener noreferrer' };
      external: boolean;
    };

// Lê como Destination (e não pelo valor literal de ACTIONS) para que o switch
// trate todos os tipos de destino, inclusive os ainda não usados.
const lookup = (action: ActionId): Destination => ACTIONS[action];

export function resolveAction(action: ActionId): Resolved {
  const dest = lookup(action);
  switch (dest.kind) {
    case 'pending':
      // <button type="button"> não tem ação padrão: sem navegação, sem salto.
      return { tag: 'button', attrs: { type: 'button', 'data-pending': '' }, external: false };
    case 'section':
      return { tag: 'a', attrs: { href: `#${dest.id}` }, external: false };
    case 'external':
      // noopener: a nova aba não controla esta página (tabnabbing).
      // noreferrer: não vaza a URL de origem para o site externo.
      return {
        tag: 'a',
        attrs: { href: dest.href, target: '_blank', rel: 'noopener noreferrer' },
        external: true,
      };
    case 'url':
      return { tag: 'a', attrs: { href: dest.href }, external: false };
  }
}
