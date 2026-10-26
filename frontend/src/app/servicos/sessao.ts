import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type Papel = 'visualizador' | 'aluno' | 'professor' | 'admin';

export interface UsuarioLogado {
  id: string;
  nome: string;
  email: string;
  papel: Papel;
  curso: string | null;
  turma: string | null;
  turno: string | null;
}

const CHAVE_TOKEN = 'tfcloud_token';
const CHAVE_USUARIO = 'tfcloud_usuario';

/** Tela inicial de cada perfil. */
export function rotaInicial(papel: Papel): string {
  switch (papel) {
    case 'admin':
      return '/admin';
    case 'professor':
      return '/painel';
    case 'aluno':
      return '/aluno';
    default:
      return '/consulta';
  }
}

@Injectable({ providedIn: 'root' })
export class Sessao {
  private readonly ehNavegador = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly atual = signal<UsuarioLogado | null>(null);
  private tokenAtual: string | null = null;

  constructor() {
    this.restaurar();
  }

  get token(): string | null {
    return this.tokenAtual;
  }

  get usuario(): UsuarioLogado | null {
    return this.atual();
  }

  get primeiroNome(): string {
    const nome = this.atual()?.nome.trim() ?? '';
    return nome.split(/\s+/)[0] ?? '';
  }

  get ehAdmin(): boolean {
    return this.atual()?.papel === 'admin';
  }

  get ehProfessor(): boolean {
    return this.atual()?.papel === 'professor';
  }

  /** Guarda o login. "lembrar" decide se a sessão sobrevive ao fechar o navegador. */
  iniciar(token: string, usuario: UsuarioLogado, lembrar: boolean) {
    this.limpar();
    this.tokenAtual = token;
    this.atual.set(usuario);

    if (!this.ehNavegador) return;
    try {
      const armazem = lembrar ? localStorage : sessionStorage;
      armazem.setItem(CHAVE_TOKEN, token);
      armazem.setItem(CHAVE_USUARIO, JSON.stringify(usuario));
    } catch {
      // Armazenamento bloqueado: o login vale só até recarregar a página.
    }
  }

  /** Atualiza os dados de quem está logado (usado depois de conferir com o servidor). */
  atualizarUsuario(usuario: UsuarioLogado) {
    this.atual.set(usuario);
    if (!this.ehNavegador) return;

    try {
      const armazem = localStorage.getItem(CHAVE_TOKEN) ? localStorage : sessionStorage;
      armazem.setItem(CHAVE_USUARIO, JSON.stringify(usuario));
    } catch {
      // Ignora.
    }
  }

  limpar() {
    this.tokenAtual = null;
    this.atual.set(null);
    if (!this.ehNavegador) return;

    try {
      for (const armazem of [localStorage, sessionStorage]) {
        armazem.removeItem(CHAVE_TOKEN);
        armazem.removeItem(CHAVE_USUARIO);
      }
    } catch {
      // Ignora.
    }
  }

  sair() {
    this.limpar();
  }

  private restaurar() {
    if (!this.ehNavegador) return;

    try {
      for (const armazem of [localStorage, sessionStorage]) {
        const token = armazem.getItem(CHAVE_TOKEN);
        const texto = armazem.getItem(CHAVE_USUARIO);
        if (!token || !texto) continue;

        const usuario = JSON.parse(texto) as UsuarioLogado;
        if (typeof usuario?.id !== 'string' || typeof usuario?.papel !== 'string') continue;

        this.tokenAtual = token;
        this.atual.set(usuario);
        return;
      }
    } catch {
      // Dados corrompidos: começa deslogado.
    }
  }
}