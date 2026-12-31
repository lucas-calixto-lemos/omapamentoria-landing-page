/**
 * Geometria da arte do mapa 3D (unidades do viewBox do SVG).
 * O mapa tem PANEL_COUNT painéis de PANEL_W × ART_H; cada painel mostra a
 * sua fatia da mesma arte.
 */
export const PANEL_W = 100;
export const PANEL_COUNT = 4;
export const ART_H = 280;
export const ART_W = PANEL_W * PANEL_COUNT;

/** Quarteirões: [x, y, largura, altura], desenhados entre as ruas. */
export const BLOCKS: readonly (readonly [number, number, number, number])[] = [
  [8, 8, 76, 34],
  [112, 8, 80, 34],
  [214, 8, 76, 34],
  [312, 8, 80, 34],
  [112, 66, 36, 44],
  [156, 66, 36, 44],
  [214, 66, 76, 24],
  [312, 66, 80, 44],
  [8, 66, 76, 44],
  [8, 132, 76, 58],
  [112, 132, 80, 26],
  [112, 166, 80, 24],
  [214, 132, 76, 58],
  [8, 212, 76, 60],
  [112, 212, 36, 60],
  [156, 212, 36, 60],
];

/** Ruas comuns e avenidas (centro do traço). */
export const ROADS = 'M 0 54 H 400 M 0 201 H 230 M 98 0 V 280 M 302 0 V 190';
export const AVENUES = 'M 0 120 H 400 M 205 0 V 280';

/** Rota: do ponto de partida, pelas ruas, até o pin. */
export const START = { x: 46, y: 241 };
export const ROUTE = 'M 46 241 L 98 241 L 98 120 L 205 120 L 205 104 L 262 104 L 262 92';

/** Pin: na ponta da rota. A posição dele no CSS (MapPanel.astro) deriva daqui:
 *  x 262 → 62% do 3º painel; y 88 → 31,43% da altura. Há teste unitário. */
export const PIN = { x: 262, y: 88 };
export const PIN_PANEL = Math.floor(PIN.x / PANEL_W);
export const pinPercent = {
  left: ((PIN.x - PIN_PANEL * PANEL_W) / PANEL_W) * 100,
  top: (PIN.y / ART_H) * 100,
};
