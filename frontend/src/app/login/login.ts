import { Component, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../servicos/auth';
import { mensagemErro } from '../servicos/erros';
import { rotaInicial } from '../servicos/sessao';
import { Logo } from '../logo/logo';

const CHAVE_EMAIL = 'tfcloud_email_lembrado';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink, Logo],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login implements OnInit {
  private ehNavegador = isPlatformBrowser(inject(PLATFORM_ID));
  private router = inject(Router);
  private auth = inject(Auth);

  email = '';
  senha = '';
  lembrar = false;
  mostrarSenha = false;

  erro = signal('');
  enviando = signal(false);

  ngOnInit() {
    if (!this.ehNavegador) return;

    try {
      const emailSalvo = localStorage.getItem(CHAVE_EMAIL);
      if (emailSalvo) {
        this.email = emailSalvo;
        this.lembrar = true;
      }
    } catch {
      // Armazenamento bloqueado (ex.: navegação anônima). Segue sem lembrar.
    }
  }

  alternarSenha() {
    this.mostrarSenha = !this.mostrarSenha;
  }

  async entrar() {
    if (this.enviando()) return;

    if (!this.email.trim() || !this.senha) {
      this.erro.set('Informe seu e-mail e sua senha.');
      return;
    }

    this.erro.set('');
    this.enviando.set(true);

    try {
      const usuario = await this.auth.entrar(this.email, this.senha, this.lembrar);
      this.salvarOuLimparEmail();
      await this.router.navigate([rotaInicial(usuario.papel)]);
    } catch (erro) {
      this.erro.set(mensagemErro(erro, 'E-mail ou senha incorretos.'));
    } finally {
      this.enviando.set(false);
    }
  }

  private salvarOuLimparEmail() {
    if (!this.ehNavegador) return;

    try {
      if (this.lembrar) {
        localStorage.setItem(CHAVE_EMAIL, this.email.trim());
      } else {
        localStorage.removeItem(CHAVE_EMAIL);
      }
    } catch {
      // Ignora se o navegador bloquear o armazenamento.
    }
  }
}