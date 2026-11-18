import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '../config';
import type { ResultadoAnaliseIA } from '../revisao-ia/revisao-ia';
import { nomeDoCabecalho, salvarArquivo } from './download';

export type StatusTrabalho =
  | 'Com o professor'
  | 'Correção solicitada'
  | 'Aguardando publicação'
  | 'Publicado'
  | 'Reprovado'
  | 'Removido';

export type DecisaoTrabalho = 'aprovar' | 'correcao' | 'reprovar' | 'publicar';

export interface Trabalho {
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
  criadoPorId: string;
  palavrasChave: string[];
  status: StatusTrabalho;
  versao: number;
  arquivo: { nome: string; tamanho: number };
  enviadoEm: string;
  ultimoEnvioEm: string;
  publicadoEm: string | null;
  atualizadoEm: string;
  analiseIa?: ResultadoAnaliseIA | null;
}

export interface EventoHistorico {
  tipo: string;
  em: string;
  por: string;
  resumo?: string;
}

export interface ComentarioTrabalho {
  id: number;
  autor: string;
  papel: string;
  tipo: string;
  texto: string;
  em: string;
}

export interface TrabalhoDetalhe extends Trabalho {
  historico: EventoHistorico[];
  comentarios: ComentarioTrabalho[];
}

export interface DadosEdicao {
  titulo: string;
  orientadorId: string;
  palavrasChave: string[];
  alunoIds: string[];
  curso: string;
  turma: string;
  turno: string;
}

export interface Opcao {
  id: string;
  nome: string;
}

export interface AlunoOpcao {
  id: string;
  nome: string;
  curso: string | null;
  turma: string | null;
}

@Injectable({ providedIn: 'root' })
export class EnviosApi {
  private http = inject(HttpClient);

  listar(status?: StatusTrabalho): Promise<Trabalho[]> {
    let params = new HttpParams();
    if (status) params = params.set('status', status);
    return firstValueFrom(this.http.get<Trabalho[]>(`${API_URL}/envios`, { params }));
  }

  /** Trabalhos aprovados pelo professor, esperando a coordenação publicar (os mais antigos primeiro). */
  fila(): Promise<Trabalho[]> {
    return firstValueFrom(this.http.get<Trabalho[]>(`${API_URL}/envios/fila`));
  }

  detalhe(id: string): Promise<TrabalhoDetalhe> {
    return firstValueFrom(this.http.get<TrabalhoDetalhe>(`${API_URL}/envios/${id}`));
  }

  decidir(id: string, decisao: DecisaoTrabalho, comentario?: string): Promise<TrabalhoDetalhe> {
    return firstValueFrom(
      this.http.post<TrabalhoDetalhe>(`${API_URL}/envios/${id}/decisao`, {
        decisao,
        ...(comentario ? { comentario } : {}),
      }),
    );
  }

  analisarIa(id: string): Promise<TrabalhoDetalhe> {
    return firstValueFrom(
      this.http.post<TrabalhoDetalhe>(`${API_URL}/envios/${id}/analisar-ia`, {}),
    );
  }

  comentar(id: string, texto: string): Promise<ComentarioTrabalho> {
    return firstValueFrom(
      this.http.post<ComentarioTrabalho>(`${API_URL}/envios/${id}/comentarios`, { texto }),
    );
  }

  editar(id: string, dados: DadosEdicao): Promise<TrabalhoDetalhe> {
    return firstValueFrom(this.http.patch<TrabalhoDetalhe>(`${API_URL}/envios/${id}`, dados));
  }

  remover(id: string, motivo: string): Promise<TrabalhoDetalhe> {
    return firstValueFrom(
      this.http.post<TrabalhoDetalhe>(`${API_URL}/envios/${id}/remover`, { motivo }),
    );
  }

  restaurar(id: string): Promise<TrabalhoDetalhe> {
    return firstValueFrom(this.http.post<TrabalhoDetalhe>(`${API_URL}/envios/${id}/restaurar`, {}));
  }

  orientadores(): Promise<Opcao[]> {
    return firstValueFrom(this.http.get<Opcao[]>(`${API_URL}/envios/orientadores`));
  }

  alunosOpcoes(): Promise<AlunoOpcao[]> {
    return firstValueFrom(this.http.get<AlunoOpcao[]>(`${API_URL}/alunos/opcoes`));
  }

  /** Trabalhos em que a pessoa é autora, orientadora ou quem enviou. */
  meus(): Promise<Trabalho[]> {
    return firstValueFrom(this.http.get<Trabalho[]>(`${API_URL}/envios/meus`));
  }

  /** Envia um trabalho novo (formulário com o PDF). */
  criar(dados: FormData): Promise<TrabalhoDetalhe> {
    return firstValueFrom(this.http.post<TrabalhoDetalhe>(`${API_URL}/envios`, dados));
  }

  /** Reenvia o trabalho corrigido (formulário com o PDF novo). */
  reenviar(id: string, dados: FormData): Promise<TrabalhoDetalhe> {
    return firstValueFrom(
      this.http.post<TrabalhoDetalhe>(`${API_URL}/envios/${id}/reenviar`, dados),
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
}