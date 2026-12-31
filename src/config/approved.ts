/**
 * APROVADOS: a lista que alimenta os cards da página, na ordem em que aparecem.
 *
 * Para incluir alguém: acrescente uma linha aqui e a foto em
 * `src/assets/aprovados/<photo>.webp` (ver scripts/media/approved_photos.py).
 * Um teste garante que toda pessoa da lista tem foto.
 *
 * Nomes, cursos e instituições conferidos nas legendas dos posts do
 * @omapamentoria (dezembro de 2026). `exam` não aparece no card: fica guardado
 * para ordenar ou filtrar depois.
 */
export interface Approved {
  name: string;
  course: string;
  school: string;
  /** Nome do arquivo da foto, sem extensão. */
  photo: string;
  exam?: 'ENEM' | 'SSA' | 'FPS';
}

export const APPROVED: readonly Approved[] = [
  {
    name: 'Mariana Godoy Alves',
    course: 'Medicina',
    school: 'UPE',
    photo: 'mariana-godoy-alves',
    exam: 'SSA',
  },
  {
    name: 'Mariana Almeida Melo',
    course: 'Medicina',
    school: 'UPE',
    photo: 'mariana-almeida-melo',
    exam: 'SSA',
  },
  {
    name: 'Beatriz Caribé',
    course: 'Terapia Ocupacional',
    school: 'UPE',
    photo: 'beatriz-caribe',
    exam: 'SSA',
  },
  {
    name: 'Giulia Clericuzzi',
    course: 'Administração',
    school: 'UPE',
    photo: 'giulia-clericuzzi',
    exam: 'SSA',
  },
  {
    name: 'Maria Moura de Mendonça',
    course: 'Medicina',
    school: 'UNICAP',
    photo: 'maria-moura-de-mendonca',
  },
  { name: 'Sophia Aretakis', course: 'Direito', school: 'UNICAP', photo: 'sophia-aretakis' },
];
