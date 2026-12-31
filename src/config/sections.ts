/**
 * Identificadores das seções (o `id` no HTML, usado por âncoras e pela navegação).
 * Uma seção nova ganha um id aqui ANTES de existir; assim a navegação e os
 * links podem apontar para ela sem strings soltas pelo código.
 */
export const SECTION_IDS = {
  inicio: 'inicio',
  aprovados: 'aprovados',
  oQueE: 'o-que-e',
  video: 'video',
  // Previstas no menu, ainda sem seção construída:
  comoFunciona: 'como-funciona',
  quemSomos: 'quem-somos',
  resultados: 'resultados',
  duvidas: 'duvidas',
  contato: 'contato',
} as const;

export type SectionId = (typeof SECTION_IDS)[keyof typeof SECTION_IDS];

/** Seções que já existem na página. Os testes garantem que nenhum link aponte
 *  para uma seção fora desta lista. Atualize ao criar uma seção nova. */
export const BUILT_SECTIONS: readonly SectionId[] = [
  SECTION_IDS.inicio,
  SECTION_IDS.aprovados,
  SECTION_IDS.oQueE, // Cursinho ≠ Mentoria (sections/cursinho-mentoria)
  // Fora da página por enquanto (ver index.astro):
  // SECTION_IDS.video,
];
