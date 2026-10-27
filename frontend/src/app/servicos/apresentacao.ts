/** "agora", "há 4 horas", "há 2 dias" ou a data, se for antiga. */
export function descreverQuando(iso: string): string {
  const minutos = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutos < 1) return 'agora';
  if (minutos < 60) return `há ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}`;

  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `há ${horas} ${horas === 1 ? 'hora' : 'horas'}`;

  const dias = Math.floor(horas / 24);
  if (dias <= 30) return `há ${dias} ${dias === 1 ? 'dia' : 'dias'}`;

  return `em ${new Date(iso).toLocaleDateString('pt-BR')}`;
}

export function formatarDataHora(iso: string): string {
  const data = new Date(iso);
  const dia = data.toLocaleDateString('pt-BR');
  const hora = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${dia} ${hora}`;
}

/** "12 min", "5 h" ou "2,5 dias". */
export function formatarDuracao(ms: number): string {
  const minutos = Math.round(ms / 60000);
  if (minutos < 1) return 'menos de 1 min';
  if (minutos < 60) return `${minutos} min`;

  const horas = ms / 3600000;
  if (horas < 24) return `${Math.round(horas)} h`;

  const dias = (horas / 24).toFixed(1);
  return `${dias.replace('.', ',')} ${dias === '1.0' ? 'dia' : 'dias'}`;
}

export function formatarTamanho(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

/** Classe da etiqueta colorida de cada situação do trabalho (estilos em styles.css). */
export function classeStatus(status: string): string {
  switch (status) {
    case 'Com o professor':
      return 'etq-professor';
    case 'Correção solicitada':
      return 'etq-correcao';
    case 'Aguardando publicação':
      return 'etq-publicacao';
    case 'Publicado':
      return 'etq-publicado';
    case 'Reprovado':
      return 'etq-reprovado';
    default:
      return 'etq-removido';
  }
}

/** Situação de uma conta convidada pela coordenação. */
export function classeSituacao(situacao: string): string {
  if (situacao === 'ativo') return 'etq-publicado';
  if (situacao === 'convite pendente') return 'etq-professor';
  return 'etq-reprovado';
}

export function rotuloSituacao(situacao: string): string {
  if (situacao === 'ativo') return 'Ativo';
  if (situacao === 'convite pendente') return 'Convite pendente';
  return 'Convite expirado';
}

const PAPEIS: Record<string, string> = {
  aluno: 'Aluno(a)',
  professor: 'Professor(a)',
  admin: 'Coordenação',
  visualizador: 'Visitante',
};

export function rotuloPapel(papel: string): string {
  return PAPEIS[papel] ?? papel;
}

const EVENTOS: Record<string, string> = {
  enviado: 'Enviado',
  reenviado: 'Reenviado com correções',
  aprovado: 'Aprovado pelo professor',
  correcao: 'Correção solicitada',
  reprovado: 'Reprovado',
  publicado: 'Publicado no acervo',
  editado: 'Dados editados',
  removido: 'Removido do acervo',
  restaurado: 'Restaurado ao acervo',
};

export function rotuloEvento(tipo: string): string {
  return EVENTOS[tipo] ?? tipo;
}

const TIPOS_COMENTARIO: Record<string, string> = {
  correcao: 'Correção solicitada',
  reprovacao: 'Reprovação',
  remocao: 'Remoção do acervo',
};

export function rotuloComentario(tipo: string): string {
  return TIPOS_COMENTARIO[tipo] ?? '';
}