import { Component, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { classeStatus, descreverQuando } from '../../servicos/apresentacao';
import { EnviosApi, StatusTrabalho, Trabalho } from '../../servicos/envios-api';
import { mensagemErro } from '../../servicos/erros';
import { Sessao } from '../../servicos/sessao';

interface Estatistica {
  valor: number;
  legenda: string;
  destaque: boolean;
}

interface ItemLista {
  id: string;
  titulo: string;
  detalhe: string;
  status: StatusTrabalho;
}

interface ItemFila {
  id: string;
  titulo: string;
  detalhe: string;
  espera: string;
}

@Component({
  selector: 'app-admin-painel',
  imports: [RouterLink],
  templateUrl: './admin-painel.html',
  styleUrl: './admin-painel.css',
})
export class AdminPainel implements OnInit {
  private sessao = inject(Sessao);
  private api = inject(EnviosApi);
  private ehNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  nome = this.sessao.primeiroNome;
  saudacao = this.calcularSaudacao();
  classe = classeStatus;

  carregando = signal(true);
  erro = signal('');
  aguardando = signal(0);
  estatisticas = signal<Estatistica[]>([]);
  recentes = signal<ItemLista[]>([]);
  fila = signal<ItemFila[]>([]);

  async ngOnInit() {
    if (!this.ehNavegador) return;
    await this.carregar();
  }

  async carregar() {
    this.carregando.set(true);
    this.erro.set('');

    try {
      const [todos, naFila] = await Promise.all([this.api.listar(), this.api.fila()]);
      const total = (status: StatusTrabalho) => todos.filter((t) => t.status === status).length;

      this.aguardando.set(naFila.length);
      this.estatisticas.set([
        { valor: todos.length, legenda: 'trabalhos enviados', destaque: false },
        { valor: total('Com o professor'), legenda: 'com os professores', destaque: false },
        { valor: total('Correção solicitada'), legenda: 'em correção', destaque: false },
        { valor: naFila.length, legenda: 'aguardando publicação', destaque: naFila.length > 0 },
        { valor: total('Publicado'), legenda: 'publicados', destaque: false },
        { valor: total('Reprovado'), legenda: 'reprovados', destaque: false },
      ]);

      this.recentes.set(
        todos.slice(0, 6).map((t) => ({
          id: t.id,
          titulo: t.titulo,
          detalhe: `${this.detalhe(t)} · ${this.quando(t)}`,
          status: t.status,
        })),
      );

      // Os mais antigos primeiro: são os que esperam há mais tempo
      this.fila.set(
        naFila.slice(0, 4).map((t) => ({
          id: t.id,
          titulo: t.titulo,
          detalhe: this.detalhe(t),
          espera: this.quando(t),
        })),
      );
    } catch (erro) {
      this.erro.set(mensagemErro(erro, 'Não foi possível carregar o resumo.'));
    } finally {
      this.carregando.set(false);
    }
  }

  private detalhe(t: Trabalho): string {
    return [t.autor, t.curso, t.turma].filter(Boolean).join(' · ');
  }

  private quando(t: Trabalho): string {
    return `${t.versao > 1 ? 'reenviado' : 'enviado'} ${descreverQuando(t.ultimoEnvioEm)}`;
  }

  private calcularSaudacao(): string {
    const hora = new Date().getHours();
    if (hora < 12) return 'Bom dia';
    if (hora < 18) return 'Boa tarde';
    return 'Boa noite';
  }
}