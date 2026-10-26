import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '../config';
import { Sessao, UsuarioLogado } from './sessao';

interface RespostaSessao {
  token: string;
  usuario: UsuarioLogado;
}

@Injectable({ providedIn: 'root' })
export class Auth {
  private http = inject(HttpClient);
  private sessao = inject(Sessao);

  // Confere o login guardado com o servidor uma vez por carregamento da página
  private validacao: Promise<boolean> | null = null;

  async entrar(email: string, senha: string, lembrar: boolean): Promise<UsuarioLogado> {
    const resposta = await firstValueFrom(
      this.http.post<RespostaSessao>(`${API_URL}/auth/login`, {
        email: email.trim().toLowerCase(),
        senha,
        lembrar,
      }),
    );
    return this.guardar(resposta, lembrar);
  }

  /** Cadastro aberto: cria uma conta de visualizador. */
  async cadastrar(nome: string, email: string, senha: string): Promise<UsuarioLogado> {
    const resposta = await firstValueFrom(
      this.http.post<RespostaSessao>(`${API_URL}/auth/cadastro`, {
        nome,
        email: email.trim().toLowerCase(),
        senha,
      }),
    );
    return this.guardar(resposta, false);
  }

  /** Vale para o primeiro acesso (convite) e para a recuperação de senha. */
  async definirSenha(token: string, senha: string): Promise<UsuarioLogado> {
    const resposta = await firstValueFrom(
      this.http.post<RespostaSessao>(`${API_URL}/auth/definir-senha`, { token, senha }),
    );
    return this.guardar(resposta, false);
  }

  async esqueciSenha(email: string): Promise<void> {
    await firstValueFrom(
      this.http.post(`${API_URL}/auth/esqueci-senha`, { email: email.trim().toLowerCase() }),
    );
  }

  /** Há um login válido? Usado pelos guardas de rota. */
  validar(): Promise<boolean> {
    if (!this.sessao.token) return Promise.resolve(false);

    if (!this.validacao) {
      this.validacao = firstValueFrom(this.http.get<UsuarioLogado>(`${API_URL}/auth/eu`))
        .then((usuario) => {
          this.sessao.atualizarUsuario(usuario);
          return true;
        })
        .catch(() => {
          this.sessao.limpar();
          return false;
        });
    }
    return this.validacao;
  }

  sair() {
    this.sessao.limpar();
    this.validacao = null;
  }

  private guardar(resposta: RespostaSessao, lembrar: boolean): UsuarioLogado {
    this.sessao.iniciar(resposta.token, resposta.usuario, lembrar);
    this.validacao = Promise.resolve(true);
    return resposta.usuario;
  }
}