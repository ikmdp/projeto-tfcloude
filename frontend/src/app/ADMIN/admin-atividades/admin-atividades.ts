import { Component, OnDestroy, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Atividade, AtividadesApi } from '../../servicos/admin-api';
import { formatarDataHora } from '../../servicos/apresentacao';
import { mensagemErro } from '../../servicos/erros';

const POR_PAGINA = 30;

@Component({
  selector: 'app-admin-atividades',
  imports: [FormsModule],
  templateUrl: './admin-atividades.html',
  styleUrl: './admin-atividades.css',
})
export class AdminAtividades implements OnInit, OnDestroy {
  private api = inject(AtividadesApi);
  private ehNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  itens = signal<Atividade[]>([]);
  total = signal(0);
  acoes = signal<string[]>([]);
  carregando = signal(false);
  erro = signal('');
  faltam = computed(() => Math.max(0, this.total() - this.itens().length));

  consulta = '';
  acaoAtual = '';
  quando = formatarDataHora;

  private pagina = 1;
  private pedido = 0;
  private temporizador: ReturnType<typeof setTimeout> | null = null;

  async ngOnInit() {
    if (!this.ehNavegador) return;
    await this.carregar(true);
  }

  ngOnDestroy() {
    if (this.temporizador) clearTimeout(this.temporizador);
  }

  /** Espera a pessoa parar de digitar antes de buscar. */
  aoDigitar() {
    if (this.temporizador) clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => void this.carregar(true), 300);
  }

  aoFiltrar() {
    void this.carregar(true);
  }

  async mostrarMais() {
    this.pagina += 1;
    await this.carregar(false);
  }

  async carregar(reiniciar: boolean) {
    if (reiniciar) this.pagina = 1;

    const meu = ++this.pedido;
    this.carregando.set(true);
    this.erro.set('');

    try {
      const resposta = await this.api.listar(this.consulta, this.acaoAtual, this.pagina, POR_PAGINA);
      if (meu !== this.pedido) return;

      this.itens.set(reiniciar ? resposta.itens : [...this.itens(), ...resposta.itens]);
      this.total.set(resposta.total);
      this.acoes.set(resposta.acoes);
    } catch (erro) {
      if (meu !== this.pedido) return;
      if (!reiniciar) this.pagina -= 1;
      this.erro.set(mensagemErro(erro, 'Não foi possível carregar o registro.'));
    } finally {
      if (meu === this.pedido) this.carregando.set(false);
    }
  }
}