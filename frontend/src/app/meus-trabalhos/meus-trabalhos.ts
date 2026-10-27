import { Component, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Sessao } from '../servicos/sessao';
import { ResumoTrabalho, Trabalhos, classeStatus } from '../servicos/trabalhos';
import { descreverQuando } from '../servicos/apresentacao';
import { mensagemErro } from '../servicos/erros';

/** Início do aluno: acompanha os próprios trabalhos. */
@Component({
  selector: 'app-meus-trabalhos',
  imports: [RouterLink],
  templateUrl: './meus-trabalhos.html',
  styleUrl: './meus-trabalhos.css',
})
export class MeusTrabalhos implements OnInit {
  private sessao = inject(Sessao);
  private trabalhos = inject(Trabalhos);
  private ehNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  readonly classeStatus = classeStatus;
  readonly descreverQuando = descreverQuando;

  nome = this.sessao.primeiroNome;
  saudacao = this.calcularSaudacao();
  lista: ResumoTrabalho[] = [];
  carregando = true;
  erro = '';

  get emAndamento(): number {
    return this.lista.filter(
      (t) => t.status === 'Com o professor' || t.status === 'Aguardando publicação',
    ).length;
  }

  get correcoes(): ResumoTrabalho[] {
    return this.lista.filter((t) => t.status === 'Correção solicitada');
  }

  get publicados(): number {
    return this.lista.filter((t) => t.status === 'Publicado').length;
  }

  async ngOnInit() {
    if (!this.ehNavegador) return;
    try {
      this.lista = await this.trabalhos.meus();
    } catch (erro) {
      this.erro = mensagemErro(erro, 'Não foi possível carregar os seus trabalhos.');
    } finally {
      this.carregando = false;
    }
  }

  private calcularSaudacao(): string {
    const hora = new Date().getHours();
    if (hora < 12) return 'Bom dia';
    if (hora < 18) return 'Boa tarde';
    return 'Boa noite';
  }
}
