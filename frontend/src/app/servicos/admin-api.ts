import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '../config';
import { nomeDoCabecalho, salvarArquivo } from './download';

export type SituacaoConta = 'ativo' | 'convite pendente' | 'convite expirado';
export type EstadoConvite = 'enviado' | 'nao_enviado';

export interface ContaListada {
  id: string;
  nome: string;
  email: string;
  situacao: SituacaoConta;
  cadastradoEm: string;
}

export type Professor = ContaListada;

export interface Aluno extends ContaListada {
  curso: string | null;
  turma: string | null;
  turno: string | null;
}

export interface NovoAluno {
  nome: string;
  email: string;
  curso: string;
  turma: string;
  turno: string;
}

/** Resposta do cadastro e do reenvio de convite. O link só chega para a coordenação. */
export interface RespostaConviteProfessor {
  professor: Professor;
  convite: EstadoConvite;
  linkConvite?: string;
}

export interface RespostaConviteAluno {
  aluno: Aluno;
  convite: EstadoConvite;
  linkConvite?: string;
}

// ---------- Professores ----------

@Injectable({ providedIn: 'root' })
export class ProfessoresApi {
  private http = inject(HttpClient);

  listar(): Promise<Professor[]> {
    return firstValueFrom(this.http.get<Professor[]>(`${API_URL}/professores`));
  }

  cadastrar(nome: string, email: string) {
    return firstValueFrom(
      this.http.post<RespostaConviteProfessor>(`${API_URL}/professores`, {
        nome,
        email: email.trim().toLowerCase(),
      }),
    );
  }

  reenviarConvite(id: string) {
    return firstValueFrom(
      this.http.post<RespostaConviteProfessor>(
        `${API_URL}/professores/${id}/reenviar-convite`,
        {},
      ),
    );
  }

  async remover(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(`${API_URL}/professores/${id}`));
  }
}

// ---------- Alunos ----------

@Injectable({ providedIn: 'root' })
export class AlunosApi {
  private http = inject(HttpClient);

  listar(): Promise<Aluno[]> {
    return firstValueFrom(this.http.get<Aluno[]>(`${API_URL}/alunos`));
  }

  cadastrar(dados: NovoAluno) {
    return firstValueFrom(
      this.http.post<RespostaConviteAluno>(`${API_URL}/alunos`, {
        ...dados,
        email: dados.email.trim().toLowerCase(),
      }),
    );
  }

  reenviarConvite(id: string) {
    return firstValueFrom(
      this.http.post<RespostaConviteAluno>(`${API_URL}/alunos/${id}/reenviar-convite`, {}),
    );
  }

  async remover(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(`${API_URL}/alunos/${id}`));
  }
}

// ---------- Cursos ----------

export interface CursoUso {
  id: string;
  nome: string;
  trabalhos: number;
}

@Injectable({ providedIn: 'root' })
export class CursosApi {
  private http = inject(HttpClient);

  uso(): Promise<CursoUso[]> {
    return firstValueFrom(this.http.get<CursoUso[]>(`${API_URL}/cursos/uso`));
  }

  adicionar(nome: string): Promise<CursoUso> {
    return firstValueFrom(this.http.post<CursoUso>(`${API_URL}/cursos`, { nome }));
  }

  async remover(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(`${API_URL}/cursos/${id}`));
  }
}

// ---------- Registro de atividades ----------

export interface Atividade {
  id: number;
  em: string;
  por: string;
  acao: string;
  detalhe: string;
}

export interface PaginaAtividades {
  total: number;
  pagina: number;
  limite: number;
  itens: Atividade[];
  acoes: string[];
}

@Injectable({ providedIn: 'root' })
export class AtividadesApi {
  private http = inject(HttpClient);

  listar(q: string, acao: string, pagina: number, limite: number): Promise<PaginaAtividades> {
    let params = new HttpParams().set('pagina', pagina).set('limite', limite);
    if (q.trim()) params = params.set('q', q.trim());
    if (acao) params = params.set('acao', acao);

    return firstValueFrom(this.http.get<PaginaAtividades>(`${API_URL}/atividades`, { params }));
  }
}

// ---------- Relatórios ----------

export interface LinhaTabela {
  rotulo: string;
  enviados: number;
  publicados: number;
  reprovados: number;
  emAndamento: number;
  removidos: number;
}

export interface Relatorio {
  resumo: {
    taxaAprovacao: number | null;
    tempoMedioMs: number | null;
    avaliacoes: number;
    maiorEsperaMs: number | null;
    naFila: number;
  };
  porCurso: LinhaTabela[];
  porTurno: LinhaTabela[];
  porProfessor: LinhaTabela[];
  porAno: LinhaTabela[];
  total: LinhaTabela;
}

@Injectable({ providedIn: 'root' })
export class RelatoriosApi {
  private http = inject(HttpClient);

  gerar(): Promise<Relatorio> {
    return firstValueFrom(this.http.get<Relatorio>(`${API_URL}/relatorios`));
  }

  /** Baixa o CSV gerado pelo servidor e devolve o nome do arquivo. */
  async baixarCsv(tipo: 'trabalhos' | 'resumo'): Promise<string> {
    const resposta = await firstValueFrom(
      this.http.get(`${API_URL}/relatorios/${tipo}.csv`, {
        responseType: 'blob',
        observe: 'response',
      }),
    );

    const nome = nomeDoCabecalho(resposta.headers.get('Content-Disposition'), `${tipo}.csv`);
    if (resposta.body) salvarArquivo(resposta.body, nome);
    return nome;
  }
}