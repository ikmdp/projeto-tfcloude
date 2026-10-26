import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '../config';
import { nomeDoCabecalho, salvarArquivo } from './download';

export interface TrabalhoAcervo {
  id: string;
  titulo: string;
  alunos: string[];
  autor: string;
  curso: string;
  turma: string;
  turno: string;
  orientador: string;
  palavrasChave: string[];
  ano: number;
  tamanho: number;
}

@Injectable({ providedIn: 'root' })
export class AcervoApi {
  private http = inject(HttpClient);

  listar(texto: string, curso: string): Promise<TrabalhoAcervo[]> {
    let params = new HttpParams();
    if (texto.trim()) params = params.set('q', texto.trim());
    if (curso && curso !== 'Todos') params = params.set('curso', curso);

    return firstValueFrom(this.http.get<TrabalhoAcervo[]>(`${API_URL}/acervo`, { params }));
  }

  /** Nomes dos cursos cadastrados pela coordenação. */
  async cursos(): Promise<string[]> {
    const lista = await firstValueFrom(
      this.http.get<{ id: string; nome: string }[]>(`${API_URL}/cursos`),
    );
    return lista.map((c) => c.nome);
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