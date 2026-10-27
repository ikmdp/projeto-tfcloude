import { Component, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EstadoConvite, Professor, ProfessoresApi } from '../../servicos/admin-api';
import { classeSituacao, rotuloSituacao } from '../../servicos/apresentacao';
import { mensagemErro } from '../../servicos/erros';

@Component({
  selector: 'app-admin-professores',
  imports: [FormsModule],
  templateUrl: './admin-professores.html',
  styleUrl: './admin-professores.css',
})
export class AdminProfessores implements OnInit {
  private api = inject(ProfessoresApi);
  private ehNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  classe = classeSituacao;
  rotulo = rotuloSituacao;

  lista = signal<Professor[]>([]);
  carregando = signal(true);
  erroLista = signal('');
  erro = signal('');
  aviso = signal('');
  avisoAtencao = signal(false);
  enviando = signal(false);
  reenviandoId = signal<string | null>(null);
  removendoId = signal<string | null>(null);

  novoNome = '';
  novoEmail = '';

  async ngOnInit() {
    if (!this.ehNavegador) return;
    await this.carregar();
  }

  async carregar() {
    this.carregando.set(true);
    this.erroLista.set('');

    try {
      this.lista.set(await this.api.listar());
    } catch (erro) {
      this.erroLista.set(mensagemErro(erro, 'Não foi possível carregar os professores.'));
    } finally {
      this.carregando.set(false);
    }
  }

  async adicionar() {
    if (this.enviando()) return;

    const nome = this.novoNome.trim().replace(/\s+/g, ' ');
    const email = this.novoEmail.trim();

    if (nome.length < 3) return this.erro.set('Informe o nome do professor(a) (mínimo de 3 letras).');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return this.erro.set('Digite um e-mail válido.');

    this.enviando.set(true);
    this.erro.set('');

    try {
      const resposta = await this.api.cadastrar(nome, email);
      this.mostrarConvite(resposta.professor.nome, resposta.professor.email, resposta.convite, true);

      this.novoNome = '';
      this.novoEmail = '';
      await this.carregar();
    } catch (erro) {
      this.erro.set(mensagemErro(erro));
    } finally {
      this.enviando.set(false);
    }
  }

  async reenviar(professor: Professor) {
    if (this.reenviandoId()) return;

    this.reenviandoId.set(professor.id);
    this.aviso.set('');
    try {
      const resposta = await this.api.reenviarConvite(professor.id);
      this.mostrarConvite(resposta.professor.nome, resposta.professor.email, resposta.convite, false);
      await this.carregar();
    } catch (erro) {
      this.erroLista.set(mensagemErro(erro));
    } finally {
      this.reenviandoId.set(null);
    }
  }

  pedirRemocao(professor: Professor) {
    this.removendoId.set(professor.id);
    this.aviso.set('');
  }

  cancelarRemocao() {
    this.removendoId.set(null);
  }

  async confirmarRemocao(professor: Professor) {
    try {
      await this.api.remover(professor.id);
      this.avisoAtencao.set(false);
      this.aviso.set(`${professor.nome} foi removido(a) e perdeu o acesso à área de professores.`);
      this.removendoId.set(null);
      await this.carregar();
    } catch (erro) {
      this.erroLista.set(mensagemErro(erro));
    }
  }

  private mostrarConvite(nome: string, email: string, estado: EstadoConvite, novo: boolean) {
    if (estado === 'enviado') {
      this.avisoAtencao.set(false);
      this.aviso.set(
        novo
          ? `${nome} foi cadastrado(a). O convite foi enviado para ${email}.`
          : `Convite reenviado para ${email}.`,
      );
    } else {
      this.avisoAtencao.set(true);
      this.aviso.set(
        `${nome} foi ${novo ? 'cadastrado(a)' : 'atualizado(a)'}, mas o e-mail do convite não pôde ser enviado. ` +
          'Confira a configuração de e-mail do servidor e use "Reenviar convite".',
      );
    }
  }
}