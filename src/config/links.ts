/**
 * DESTINOS DE TODOS OS BOTÕES E LINKS DO SITE, num único lugar.
 *
 * Para dar função a um botão pendente, troque `PENDING` por um destino:
 *   - outra seção da página:  { kind: 'section', id: SECTION_IDS.contato }
 *   - site externo (nova aba): { kind: 'external', href: 'https://...' }
 *   - mesmo site/URL comum:   { kind: 'url', href: '/obrigado' }
 *
 * Enquanto for `PENDING`, o componente <Button> renderiza um <button type="button">
 * sem ação: o clique não navega, não pula para o topo e não gera erro.
 */
import { SECTION_IDS, type SectionId } from './sections';

export const PENDING = { kind: 'pending' } as const;

export type Destination =
  | typeof PENDING
  | { kind: 'section'; id: SectionId }
  | { kind: 'external'; href: `https://${string}` }
  | { kind: 'url'; href: string };

export const ACTIONS = {
  // ---- Hero
  heroPrimary: PENDING, // "Fazer a mentoria" ← PENDENTE (vai abrir o WhatsApp: link https://wa.me/...)

  // ---- Navegação
  navHome: { kind: 'section', id: SECTION_IDS.inicio }, // logo
  navWhatIs: { kind: 'section', id: SECTION_IDS.oQueE }, // "O que é" (Cursinho ≠ Mentoria)
  navHowItWorks: PENDING, //  "Como funciona"    ← PENDENTE (seção ainda não existe)
  navPlatform: PENDING, //    "Plataforma"       ← PENDENTE
  navResults: PENDING, //     "Resultados"       ← PENDENTE
  navAbout: PENDING, //       "Quem somos"       ← PENDENTE
  meetMentors: PENDING, //    "Conhecer mentores" (seção O que é) ← PENDENTE
  navFaq: PENDING, //         "Dúvidas"          ← PENDENTE (seção ainda não existe)
  navStudentArea: PENDING, // "Área do aluno"    ← PENDENTE
  navJoin: PENDING, //        "Fazer a mentoria" ← PENDENTE

  // ---- Vídeo
  watchFullVideo: {
    kind: 'external',
    href: 'https://www.instagram.com/reel/DgoAs7kzTln/?utm_source=ig_web_copy_link&evlk=MzRlODBiNWFlZA==&avpt=MzRlODBiNWFlZA==',
  },
} as const satisfies Record<string, Destination>;

export type ActionId = keyof typeof ACTIONS;

/** Lista legível dos pendentes (usada nos testes e útil no console/README). */
export const pendingActions = (): ActionId[] =>
  (Object.keys(ACTIONS) as ActionId[]).filter((k) => ACTIONS[k].kind === 'pending');
