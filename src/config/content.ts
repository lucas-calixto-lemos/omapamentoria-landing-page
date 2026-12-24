/**
 * TODOS OS TEXTOS DO SITE, exatamente como no design do Canva.
 * Componentes não têm texto fixo: tudo vem daqui.
 *
 * `parts` permite destacar trechos (ex.: palavras em azul) sem HTML cru.
 */
export interface TextPart {
  text: string;
  accent?: boolean;
}

export const CONTENT = {
  meta: {
    title: 'O MAPA Mentoria | Estudar muito é diferente de saber para onde ir',
    description:
      'O MAPA transforma o que os seus resultados mostram em uma rota de estudos feita para você, acompanhada de perto, semana após semana.',
    lang: 'pt-BR',
  },

  a11y: {
    newTab: '(abre em nova aba)',
    skipToContent: 'Pular para o conteúdo',
  },

  brand: {
    logoAlt: 'O MAPA Mentoria',
    iconAlt: 'O MAPA Mentoria: início',
  },

  nav: {
    label: 'Navegação principal',
    openMenu: 'Abrir menu',
    closeMenu: 'Fechar menu',
    /** Setinha ao lado do logo no Hero (leitor de tela). */
    peek: 'Mostrar navegação',
    items: [
      { label: 'Início', action: 'navHome' },
      { label: 'O que é', action: 'navWhatIs' },
      { label: 'Como funciona', action: 'navHowItWorks' },
      { label: 'Quem somos', action: 'navAbout' },
      { label: 'Resultados', action: 'navResults' },
      { label: 'Contato', action: 'navContact' },
    ],
    cta: { label: 'Faça parte', action: 'navJoin' },
  },

  hero: {
    title: [
      { text: 'Estudar muito é diferente de ' },
      { text: 'saber para onde ir', accent: true },
      { text: '.' },
    ] satisfies TextPart[],
    lead: 'O MAPA transforma o que os seus resultados mostram em uma rota de estudos feita para você — acompanhada de perto, semana após semana.',
    primary: { label: 'Quero fazer a mentoria', action: 'heroPrimary' },
    secondary: { label: 'Como funciona', action: 'heroSecondary' },
    photoAlt:
      'Turma de estudantes da mentoria O MAPA, de camiseta azul-marinho, sorrindo e fazendo pose em sala de aula',
  },

  whatIs: {
    title: 'O que é uma mentoria?',
    subtitle: 'Qual a diferença para um cursinho?',
    scrollerLabel: 'Diferença entre mentoria e cursinho: role para o lado',
    previous: 'Bloco anterior',
    next: 'Próximo bloco',
    blocks: [
      'Um bom cursinho ensina. Uma mentoria ajuda a entender o que fazer com o que você aprendeu, e o que precisa mudar quando os resultados ainda não chegam.',
      // PENDENTE: o texto do 2º bloco está cortado no print do Canva
      // ("Olhamos seu… construímos,… do caminho.… parte import… tudo isso à su…").
      // Substitua pelo texto completo e adicione os blocos seguintes, se houver.
      '[Texto do 2º bloco pendente: aguardando o texto completo do design.]',
    ],
  },

  video: {
    label: 'Vídeo: um dia na mentoria O MAPA',
    cta: { label: 'Assistir vídeo completo', action: 'watchFullVideo' },
    pause: 'Pausar vídeo',
    play: 'Reproduzir vídeo',
  },
} as const;
