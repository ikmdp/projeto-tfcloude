export const TURNOS = ['Manhã', 'Tarde', 'Noite', 'Integral'] as const;

export const STATUS = [
  'Com o professor',
  'Correção solicitada',
  'Aguardando publicação',
  'Publicado',
  'Reprovado',
  'Removido',
] as const;
export type StatusEnvio = (typeof STATUS)[number];

export const DECISOES = ['aprovar', 'correcao', 'reprovar', 'publicar'] as const;
export type Decisao = (typeof DECISOES)[number];

export type TipoEvento =
  | 'enviado'
  | 'reenviado'
  | 'aprovado'
  | 'correcao'
  | 'reprovado'
  | 'publicado'
  | 'editado'
  | 'removido'
  | 'restaurado';

export type TipoComentario = 'comentario' | 'correcao' | 'reprovacao' | 'remocao';

export const TAMANHO_MAXIMO = 25 * 1024 * 1024; // 25 MB