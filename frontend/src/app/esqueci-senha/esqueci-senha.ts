import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Auth } from '../servicos/auth';
import { mensagemErro } from '../servicos/erros';
import { Logo } from '../logo/logo';

@Component({
  selector: 'app-esqueci-senha',
  imports: [FormsModule, RouterLink, Logo],
  templateUrl: './esqueci-senha.html',
  styleUrl: './esqueci-senha.css',
})
export class EsqueciSenha {
  private auth = inject(Auth);

  email = '';
  tocado = false;

  enviado = signal(false);
  enviando = signal(false);
  erroServidor = signal('');

  get emailValido(): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email.trim());
  }

  get erroEmail(): string {
    return this.tocado && !this.emailValido ? 'Digite um e-mail válido.' : '';
  }

  marcar() {
    this.tocado = true;
  }

  async enviar() {
    this.tocado = true;
    if (!this.emailValido || this.enviando()) return;

    this.erroServidor.set('');
    this.enviando.set(true);

    try {
      await this.auth.esqueciSenha(this.email);
      this.enviado.set(true);
    } catch (erro) {
      this.erroServidor.set(mensagemErro(erro));
    } finally {
      this.enviando.set(false);
    }
  }
}