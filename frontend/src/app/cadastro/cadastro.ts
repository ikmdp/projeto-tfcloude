import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../servicos/auth';
import { mensagemErro } from '../servicos/erros';
import { rotaInicial } from '../servicos/sessao';
import { Logo } from '../logo/logo';

type Campo = 'nome' | 'email' | 'senha' | 'confirmar';

@Component({
  selector: 'app-cadastro',
  imports: [FormsModule, RouterLink, Logo],
  templateUrl: './cadastro.html',
  styleUrl: './cadastro.css',
})
export class Cadastro {
  private router = inject(Router);
  private auth = inject(Auth);

  nome = '';
  email = '';
  senha = '';
  confirmarSenha = '';

  mostrarSenha = false;
  mostrarConfirmar = false;
  tentouEnviar = false;

  erroServidor = signal('');
  enviando = signal(false);

  tocados: Record<Campo, boolean> = {
    nome: false,
    email: false,
    senha: false,
    confirmar: false,
  };

  // ---------- Regras (verdadeiro = campo correto) ----------
  get nomeValido(): boolean {
    return this.nome.trim().length >= 3;
  }

  get emailValido(): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email.trim());
  }

  get senhaValida(): boolean {
    return this.senha.length >= 8 && this.senha.length <= 72;
  }

  get senhasIguais(): boolean {
    return this.senha === this.confirmarSenha;
  }

  get formularioValido(): boolean {
    return this.nomeValido && this.emailValido && this.senhaValida && this.senhasIguais;
  }

  // ---------- Mensagens (vazio = não mostrar nada) ----------
  get erroNome(): string {
    if (!this.deveMostrar('nome')) return '';
    return this.nomeValido ? '' : 'Informe seu nome completo.';
  }

  get erroEmail(): string {
    if (!this.deveMostrar('email')) return '';
    return this.emailValido ? '' : 'Digite um e-mail válido.';
  }

  get erroSenha(): string {
    if (!this.deveMostrar('senha')) return '';
    return this.senhaValida ? '' : 'A senha precisa ter de 8 a 72 caracteres.';
  }

  get erroConfirmar(): string {
    const jaDigitou = this.confirmarSenha.length > 0;
    if (!this.deveMostrar('confirmar') && !jaDigitou) return '';
    return this.senhasIguais ? '' : 'As duas senhas precisam ser correspondentes.';
  }

  // ---------- Ações ----------
  marcar(campo: Campo) {
    this.tocados[campo] = true;
  }

  private deveMostrar(campo: Campo): boolean {
    return this.tocados[campo] || this.tentouEnviar;
  }

  alternarSenha() {
    this.mostrarSenha = !this.mostrarSenha;
  }

  alternarConfirmar() {
    this.mostrarConfirmar = !this.mostrarConfirmar;
  }

  async criarConta() {
    this.tentouEnviar = true;
    if (!this.formularioValido || this.enviando()) return;

    this.erroServidor.set('');
    this.enviando.set(true);

    try {
      const usuario = await this.auth.cadastrar(this.nome.trim(), this.email, this.senha);
      await this.router.navigate([rotaInicial(usuario.papel)]);
    } catch (erro) {
      this.erroServidor.set(mensagemErro(erro));
    } finally {
      this.enviando.set(false);
    }
  }
}