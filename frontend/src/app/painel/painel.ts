import { Component, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Sessao } from '../servicos/sessao';
import { ResumoTrabalho, Trabalhos, classeStatus } from '../servicos/trabalhos';
import { descreverQuando } from '../servicos/formatacao';
import { mensagemErro } from '../servicos/erros';

interface Estatistica {
  valor: number;
  legenda: string;
}

@Component({
  selector: 'app-painel',
  imports: [RouterLink],
  templateUrl: './painel.html',
  styleUrl: './painel.css',
})
export class Painel implements OnInit {
  private sessao = inject(Sessao);
  private trabalhos = inject(Trabalhos);
  private ehNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  readonly classeStatus = classeStatus;
  readonly descreverQuando = descreverQuando;

  nome = '';
  saudacao = '';
  carregando = true;
  erro = '';

  estatisticas: Estatistica[] = [];
  /** Orientandos esperando a avaliação deste professor. */
  paraAvaliar: ResumoTrabalho[] = [];
  /** Trabalhos enviados por este professor que a coordenação devolveu. */
  paraCorrigir: ResumoTrabalho[] = [];
  /** Todos os trabalhos em que o professor participa. */
  recentes: ResumoTrabalho[] = [];

  async ngOnInit() {
    this.nome = this.sessao.primeiroNome;
    this.saudacao = this.calcularSaudacao();
    if (!this.ehNavegador) return;

    try {
      this.montar(await this.trabalhos.meus());
    } catch (erro) {
      this.erro = mensagemErro(erro, 'Não foi possível carregar os trabalhos.');
    } finally {
      this.carregando = false;
    }
  }

  private montar(lista: ResumoTrabalho[]) {
    const eu = this.sessao.usuario;
    const meuId = eu?.id ?? '';
    const meuNome = eu?.nome ?? '';

    this.paraAvaliar = lista
      .filter((t) => t.orientadorId === meuId && t.status === 'Com o professor')
      .sort((a, b) => new Date(a.ultimoEnvioEm).getTime() - new Date(b.ultimoEnvioEm).getTime());

    this.paraCorrigir = lista.filter(
      (t) => t.status === 'Correção solicitada' && t.criadoPor === meuNome,
    );

    const orientandos = lista.filter((t) => t.orientadorId === meuId);
    const publicados = lista.filter((t) => t.status === 'Publicado').length;
    const devolvidos = orientandos.filter((t) => t.status === 'Correção solicitada').length;

    this.estatisticas = [
      { valor: this.paraAvaliar.length, legenda: 'aguardando sua avaliação' },
      { valor: devolvidos, legenda: 'devolvidos para correção' },
      { valor: publicados, legenda: 'trabalhos no acervo' },
    ];

    this.recentes = lista.slice(0, 8);
  }

  private calcularSaudacao(): string {
    const hora = new Date().getHours();
    if (hora < 12) return 'Bom dia';
    if (hora < 18) return 'Boa tarde';
    return 'Boa noite';
  }
}
