import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Auth } from '../servicos/auth';
import { mensagemErro } from '../servicos/erros';
import { Sessao, rotaInicial } from '../servicos/sessao';
import { Logo } from '../logo/logo';

@Component({
  selector: 'app-redefinir-senha',
  imports: [FormsModule, RouterLink, Logo],
  templateUrl: './redefinir-senha.html',
  styleUrl: './redefinir-senha.css',
})
export class RedefinirSenha {
  private rota = inject(ActivatedRoute);
  private router = inject(Router);
  private auth = inject(Auth);
  private sessao = inject(Sessao);

  /** true na rota /ativar-conta (primeiro acesso); false em /redefinir-senha. */
  readonly ativacao = this.rota.snapshot.data['ativacao'] === true;

  private readonly token = this.rota.snapshot.queryParamMap.get('token') ?? '';
  readonly tokenValido = /^[a-f0-9]{64}$/.test(this.token);

  senha = '';
  confirmarSenha = '';
  mostrarSenha = false;
  mostrarConfirmar = false;
  tentouEnviar = false;
  tocadoSenha = false;
  tocadoConfirmar = false;

  concluido = signal(false);
  enviando = signal(false);
  erroServidor = signal('');
  destino = '/login';

  get senhaValida(): boolean {
    return this.senha.length >= 8 && this.senha.length <= 72;
  }

  get senhasIguais(): boolean {
    return this.senha === this.confirmarSenha;
  }

  get erroSenha(): string {
    const mostrar = this.tocadoSenha || this.tentouEnviar;
    return mostrar && !this.senhaValida ? 'A senha precisa ter de 8 a 72 caracteres.' : '';
  }

  get erroConfirmar(): string {
    const mostrar = this.tocadoConfirmar || this.tentouEnviar || this.confirmarSenha.length > 0;
    return mostrar && !this.senhasIguais ? 'As duas senhas precisam ser correspondentes.' : '';
  }

  alternarSenha() {
    this.mostrarSenha = !this.mostrarSenha;
  }

  alternarConfirmar() {
    this.mostrarConfirmar = !this.mostrarConfirmar;
  }

  async salvar() {
    this.tentouEnviar = true;
    if (!this.senhaValida || !this.senhasIguais || this.enviando()) return;

    this.erroServidor.set('');
    this.enviando.set(true);

    try {
      const usuario = await this.auth.definirSenha(this.token, this.senha);
      this.destino = rotaInicial(this.sessao.usuario?.papel ?? usuario.papel);
      this.concluido.set(true);

      // Tira o código do endereço da página
      void this.router.navigate([], {
        queryParams: { token: null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    } catch (erro) {
      this.erroServidor.set(mensagemErro(erro));
    } finally {
      this.enviando.set(false);
    }
  }
}