/**
 * Onde as curvas ficam em cada parte da página.
 *
 * As cenas se somam: os arcos de uma cena continuam desenhados quando a
 * seguinte surge (só somem ao rolar de volta para cima). Posições relativas a um elemento âncora: `ox`/`oy` são frações da
 * largura/altura dele e `dx`/`dy`/`r`/`width` estão em px do design (--dpx).
 * `narrow` substitui campos em telas ≤ 1023 px, onde o layout muda.
 * `clipTo`: o arco é cortado na borda de baixo desse elemento (passa "por
 * trás" da seção seguinte, como na referência).
 *
 * Para levar a linha a uma nova seção no futuro: acrescente uma cena aqui
 * (a ordem é a ordem na página). Os arcos dela são traçados enquanto a
 * seção sobe pela tela.
 */
export interface ArcSpec {
  anchor: string;
  ox: number;
  oy: number;
  dx: number;
  dy: number;
  r: number;
  from: number;
  to: number;
  width: number;
  clipTo?: string;
  narrow?: Partial<Omit<ArcSpec, 'narrow' | 'clipTo'>>;
}

export interface Scene {
  /** Elemento cuja chegada ao topo da tela completa a troca PARA esta cena. */
  trigger: string;
  arcs: ArcSpec[];
  /** Variável CSS da cor dos arcos desta cena; sem ela, --color-line. */
  color?: string;
}

/*
 * Hero: medido na referência do cliente (print de 596 px = 1366 px do design,
 * fator 2,292), ajustando círculos aos pixels de cada traço.
 *
 * (Os dois arcos do alto, entre o logo e a foto, saíram a pedido do cliente:
 * no lugar há a setinha que abre a navegação.)
 * - Duas ondas ao lado do mapa, relativas ao CONTORNO VISÍVEL do mapa (na
 *   ref: x 22–287, y 255–432; no nosso, aberto: 2,4%–98,9% × 12,5%–98,1%
 *   da caixa de 640 × 420 px do design; raio e espessura × 1,15 desde que o
 *   mapa cresceu para 736 × 483), cortadas na divisa com a seção 2:
 *     grande:  centro (283,9; 364,6) r 77,4 esp. 8,4 → ox 0,978 oy 0,655 r 180 w 19,6
 *     pequena: centro (343,9; 333,0) r 34,8 esp. 5,3 → ox 1,197 oy 0,503 r 81 w 12,4
 */
const HERO_ARCS: ArcSpec[] = [
  {
    anchor: '[data-map3d]',
    ox: 0.978,
    oy: 0.655,
    dx: 0,
    dy: 0,
    r: 207,
    from: -120,
    to: 8,
    width: 22.5,
    clipTo: '#inicio',
    narrow: { ox: 0.8, oy: 0.6 },
  },
  {
    anchor: '[data-map3d]',
    ox: 1.197,
    oy: 0.503,
    dx: 0,
    dy: 0,
    r: 93,
    from: -84,
    to: 25,
    width: 14.3,
    clipTo: '#inicio',
    narrow: { ox: 0.97, oy: 0.45 },
  },
];

/*
 * Seção 2: a mesma linha vira ondas concêntricas sobre a quina superior
 * direita do retângulo branco. Em telas estreitas o título fica ACIMA do
 * retângulo; lá as ondas vão para o canto inferior direito dele (área vazia,
 * abaixo do texto).
 */
const box = (r: number, from: number, to: number, width: number, narrowR: number): ArcSpec => ({
  anchor: '.what-is__box',
  ox: 1,
  oy: 0,
  dx: -70,
  dy: -12,
  r,
  from,
  to,
  width,
  narrow: { oy: 1, dx: -36, dy: -18, r: narrowR },
});

const WHAT_IS_ARCS: ArcSpec[] = [
  box(205, 180, 258, 16, 170),
  box(160, 181, 262, 13, 132),
  box(115, 183, 266, 11, 96),
  box(70, 186, 270, 9, 60),
];

export const SCENES: Scene[] = [
  { trigger: '#inicio', arcs: HERO_ARCS },
  // Na seção 2 o fundo é o próprio azul do logo (--color-line): lá as
  // curvas ficam no azul-marinho do painel para continuarem visíveis.
  { trigger: '#o-que-e', arcs: WHAT_IS_ARCS, color: '--color-hero-panel' },
];
