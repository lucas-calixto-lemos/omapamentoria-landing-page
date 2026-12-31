/**
 * TODOS OS TEXTOS DO SITE, exatamente como no design do Canva.
 * Componentes não têm texto fixo: tudo vem daqui.
 *
 * `parts` permite destacar trechos (ex.: palavras em azul) sem HTML cru.
 */
export interface TextPart {
  text: string;
  accent?: boolean;
  /** Sinal no meio de um título (ex.: o "≠"), com estilo próprio. */
  sign?: boolean;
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
    items: [
      { label: 'O que é', action: 'navWhatIs' },
      { label: 'Como funciona', action: 'navHowItWorks' },
      { label: 'Plataforma', action: 'navPlatform' },
      { label: 'Resultados', action: 'navResults' },
      { label: 'Quem somos', action: 'navAbout' },
      { label: 'Dúvidas', action: 'navFaq' },
    ],
    studentArea: { label: 'Área do aluno', action: 'navStudentArea' },
    cta: { label: 'Fazer a mentoria', action: 'navJoin' },
  },

  hero: {
    // A 2ª parte (em azul) vai para a linha de baixo, como no print.
    // "MAPA" em maiúsculas, como o nome da marca (pedido do cliente, 2026-12-30).
    title: [{ text: 'O MAPA da sua ' }, { text: 'aprovação', accent: true }] satisfies TextPart[],
    lead: 'Uma mentoria que te acompanha individualmente',
    primary: { label: 'Fazer a mentoria', action: 'heroPrimary' },
    // Não é botão: legenda ao lado de "Fazer a mentoria", que diz o que ele
    // faz (abre a conversa no WhatsApp). Uma linha por item, como no print.
    primaryHint: ['Conversar pelo', 'Whatsapp'],
    photoAlt:
      'Turma de estudantes da mentoria O MAPA, de camiseta azul-marinho, sorrindo e fazendo pose em sala de aula',
  },

  // Não aparecem na tela (o print não tem título na faixa): servem ao leitor
  // de tela. Troque se o design ganhar um título visível.
  approved: {
    title: 'Nossos aprovados',
    stripLabel: 'Aprovados da mentoria',
  },

  // Seção "O que é" (2026-12-31): contraposição cursinho × mentoria, texto
  // do design do cliente. Os trechos com accent ficam em azul e negrito.
  compare: {
    title: [
      { text: 'Cursinho ' },
      { text: '≠', sign: true },
      { text: ' Mentoria', accent: true },
    ] satisfies TextPart[],
    // O "≠" é lido como "diferente de" pelo leitor de tela.
    titleLabel: 'Cursinho é diferente de mentoria',
    modesLabel: 'Comparar: mentoria ou cursinho',
    // 4ª versão (2026-12-31): "Mentoria ≠ Cursinho" em duas linhas e textos
    // mais curtos, cada um aberto pela ideia principal em azul.
    titleSplit: {
      first: 'Mentoria',
      sign: '≠',
      second: 'Cursinho',
      label: 'Mentoria é diferente de cursinho',
    },
    short: {
      mentoria: [
        { text: 'Acompanha você', accent: true },
        {
          text: '. No MAPA, dois mentores aprovados em Medicina olham para os seus resultados: um cuida do planejamento, o outro, dos simulados. Toda semana você se reúne com um deles, online, e ajusta a sua rota.',
        },
      ] satisfies TextPart[],
      cursinho: [
        { text: 'Ensina o conteúdo', accent: true },
        {
          text: '. Você assiste às aulas, recebe o material e segue um cronograma feito para a turma toda. Depois da aula, é com você decidir o que revisar e entender por que errou.',
        },
      ] satisfies TextPart[],
    },
    mentors: {
      label: 'Conhecer mentores',
      action: 'meetMentors',
      groupLabel: 'Alguns dos mentores do MAPA',
    },
    pause: 'Pausar animações',
    play: 'Reproduzir animações',
    columns: [
      {
        key: 'cursinho',
        name: 'Cursinho',
        text: [
          { text: 'O cursinho ' },
          { text: 'ensina o conteúdo', accent: true },
          { text: '. Você assiste às aulas, recebe o material e segue um cronograma ' },
          { text: 'feito para a turma toda', accent: true },
          {
            text: '. Depois da aula, é com você: decidir o que revisar, entender por que errou e encaixar tudo na sua semana.',
          },
        ] satisfies TextPart[],
        videoLabel:
          'Animação: um estudante numa sala de cursinho, entre muitos alunos, assistindo à aula no quadro.',
      },
      {
        key: 'mentoria',
        name: 'Mentoria',
        text: [
          { text: 'A mentoria ' },
          { text: 'acompanha você', accent: true },
          {
            text: '. Alguém que já passou pela prova olha para os seus resultados e ajuda a decidir o próximo passo. No MAPA, são ',
          },
          { text: 'dois mentores aprovados em Medicina', accent: true },
          {
            text: ': um cuida do planejamento, o outro, dos simulados. Toda semana você se reúne com um deles, online, e ajusta a rota até o dia da prova.',
          },
        ] satisfies TextPart[],
        videoLabel: 'Animação: um estudante estudando em casa, numa chamada de vídeo com o seu mentor.',
      },
    ],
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
