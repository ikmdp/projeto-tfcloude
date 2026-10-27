import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '../config';
import { nomeDoCabecalho, salvarArquivo } from './download';

export type StatusTrabalho =
  | 'Com o professor'
  | 'Correção solicitada'
  | 'Aguardando publicação'
  | 'Publicado'
  | 'Reprovado'
  | 'Removido';

export type DecisaoProfessor = 'aprovar' | 'correcao' | 'reprovar';

export interface ResumoTrabalho {
  id: string;
  titulo: string;
  alunos: string[];
  alunoIds: string[];
  autor: string;
  turma: string;
  turno: string;
  curso: string;
  orientadorId: string;
  orientador: string;
  criadoPor: string;
  palavrasChave: string[];
  status: StatusTrabalho;
  versao: number;
  arquivo: { nome: string; tamanho: number };
  enviadoEm: string;
  ultimoEnvioEm: string;
  publicadoEm: string | null;
  atualizadoEm: string;
}

export interface ComentarioTrabalho {
  id: number;
  autor: string;
  papel: string;
  tipo: 'comentario' | 'correcao' | 'reprovacao' | 'remocao';
  texto: string;
  em: string;
}

export interface EventoTrabalho {
  tipo: string;
  em: string;
  por: string;
  resumo?: string;
}

export interface DetalheTrabalho extends ResumoTrabalho {
  historico: EventoTrabalho[];
  comentarios: ComentarioTrabalho[];
}

export interface Opcao {
  id: string;
  nome: string;
}

export interface OpcaoAluno extends Opcao {
  curso: string | null;
  turma: string | null;
}

export interface DadosTrabalho {
  titulo: string;
  orientadorId: string;
  palavrasChave: string[];
  /** Só no primeiro envio. Aluno: os colegas do grupo. Professor: todos os autores. */
  alunoIds?: string[];
  arquivo: File;
}

const ROTULOS_EVENTO: Record<string, string> = {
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
  return ROTULOS_EVENTO[tipo] ?? tipo;
}

/** Classe de cor usada nas etiquetas de situação. */
export function classeStatus(status: StatusTrabalho): string {
  switch (status) {
    case 'Com o professor':
      return 'analise';
    case 'Correção solicitada':
      return 'ajustes';
    case 'Aguardando publicação':
      return 'espera';
    case 'Publicado':
      return 'aprovado';
    case 'Reprovado':
      return 'reprovado';
    default:
      return 'removido';
  }
}

@Injectable({ providedIn: 'root' })
export class Trabalhos {
  private http = inject(HttpClient);

  /** Trabalhos em que a pessoa é autora, orientadora ou quem enviou. */
  meus(): Promise<ResumoTrabalho[]> {
    return firstValueFrom(this.http.get<ResumoTrabalho[]>(`${API_URL}/envios/meus`));
  }

  detalhe(id: string): Promise<DetalheTrabalho> {
    return firstValueFrom(this.http.get<DetalheTrabalho>(`${API_URL}/envios/${id}`));
  }

  orientadores(): Promise<Opcao[]> {
    return firstValueFrom(this.http.get<Opcao[]>(`${API_URL}/envios/orientadores`));
  }

  alunos(): Promise<OpcaoAluno[]> {
    return firstValueFrom(this.http.get<OpcaoAluno[]>(`${API_URL}/alunos/opcoes`));
  }

  criar(dados: DadosTrabalho): Promise<DetalheTrabalho> {
    return firstValueFrom(
      this.http.post<DetalheTrabalho>(`${API_URL}/envios`, this.formulario(dados)),
    );
  }

  reenviar(id: string, dados: DadosTrabalho): Promise<DetalheTrabalho> {
    return firstValueFrom(
      this.http.post<DetalheTrabalho>(`${API_URL}/envios/${id}/reenviar`, this.formulario(dados)),
    );
  }

  decidir(id: string, decisao: DecisaoProfessor, comentario?: string): Promise<DetalheTrabalho> {
    return firstValueFrom(
      this.http.post<DetalheTrabalho>(`${API_URL}/envios/${id}/decisao`, {
        decisao,
        ...(comentario ? { comentario } : {}),
      }),
    );
  }

  comentar(id: string, texto: string): Promise<ComentarioTrabalho> {
    return firstValueFrom(
      this.http.post<ComentarioTrabalho>(`${API_URL}/envios/${id}/comentarios`, { texto }),
    );
  }

  async baixar(id: string, nomePadrao: string): Promise<void> {
    const resposta = await firstValueFrom(
      this.http.get(`${API_URL}/envios/${id}/arquivo`, {
        responseType: 'blob',
        observe: 'response',
      }),
    );
    const nome = nomeDoCabecalho(resposta.headers.get('Content-Disposition'), `${nomePadrao}.pdf`);
    if (resposta.body) salvarArquivo(resposta.body, nome);
  }

  private formulario(dados: DadosTrabalho): FormData {
    const corpo = new FormData();
    // Os campos de texto vão antes do arquivo
    corpo.append('titulo', dados.titulo);
    corpo.append('orientadorId', dados.orientadorId);
    corpo.append('palavrasChave', JSON.stringify(dados.palavrasChave));
    // O reenvio não aceita este campo: os autores não mudam na correção
    if (dados.alunoIds) corpo.append('alunoIds', JSON.stringify(dados.alunoIds));
    corpo.append('arquivo', dados.arquivo, dados.arquivo.name);
    return corpo;
  }
}
