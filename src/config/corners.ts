/**
 * TESTE do cliente (2026-12-31): o site inteiro sem cantos arredondados
 * (botões, cards, toggle, painel da foto, painéis do "O que é", divisor...).
 * `true` liga o teste; `false` volta tudo aos raios de antes. Nenhum raio foi
 * apagado: a regra em styles/square.css só sobrepõe os valores enquanto o
 * atributo data-square estiver no <html>.
 */
// Desligado (2026-12-31): o cliente viu o teste e preferiu os botões em
// pílula (raio máximo) e todos os retângulos com o mesmo raio, --panel-radius
// (tokens.css). Os dois padrões estão nos tokens --button-radius e
// --panel-radius.
export const SQUARE_CORNERS = false;
