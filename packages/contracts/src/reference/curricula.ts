export const Curriculum = {
  NIGERIAN: 'NIGERIAN',
  BRITISH: 'BRITISH',
  IGCSE: 'IGCSE',
  MONTESSORI: 'MONTESSORI',
  AMERICAN: 'AMERICAN',
  IB: 'IB',
} as const;
export type Curriculum = (typeof Curriculum)[keyof typeof Curriculum];

export const CURRICULUM_LABELS: Record<Curriculum, string> = {
  NIGERIAN: 'Nigerian',
  BRITISH: 'British',
  IGCSE: 'IGCSE',
  MONTESSORI: 'Montessori',
  AMERICAN: 'American',
  IB: 'International Baccalaureate',
};
