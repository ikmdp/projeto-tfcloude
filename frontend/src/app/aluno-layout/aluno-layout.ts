import { Component, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Sessao } from '../servicos/sessao';

type Icone = 'pasta' | 'enviar' | 'livro' | 'turmas';

interface ItemMenu {
  rotulo: string;
  rota: string;
  icone: Icone;
  /** Só fica ativo na rota exata (necessário quando a rota é um prefixo de outra). */
  exato: boolean;
}

const MENU_PROFESSOR: ItemMenu[] = [
  { rotulo: 'Trabalhos', rota: '/painel', icone: 'pasta', exato: false },
  { rotulo: 'Enviar', rota: '/enviar', icone: 'enviar', exato: false },
  { rotulo: 'Acervo', rota: '/acervo', icone: 'livro', exato: false },
  { rotulo: 'Turmas', rota: '/turmas', icone: 'turmas', exato: false },
];

const MENU_ALUNO: ItemMenu[] = [
  { rotulo: 'Meus trabalhos', rota: '/aluno', icone: 'pasta', exato: true },
  { rotulo: 'Enviar', rota: '/aluno/enviar', icone: 'enviar', exato: false },
  { rotulo: 'Acervo', rota: '/aluno/acervo', icone: 'livro', exato: false },
];

const MENU_VISITANTE: ItemMenu[] = [
  { rotulo: 'Acervo', rota: '/consulta', icone: 'livro', exato: false },
];

@Component({
  selector: 'app-aluno-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './aluno-layout.html',
  styleUrl: './aluno-layout.css',
})
export class AlunoLayout implements OnInit {
  private sessao = inject(Sessao);
  private router = inject(Router);
  private ehNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  readonly usuario = this.sessao.usuario;
  readonly papel = this.usuario?.papel;
  readonly nome = String(this.sessao.primeiroNome ?? '');
  readonly nomeCompleto = this.usuario?.nome ?? '';
  readonly emailCadastrado = this.usuario?.email ?? '';
  readonly inicial = (this.nome.trim().charAt(0) || '?').toUpperCase();

  readonly rotuloPapel =
    this.papel === 'professor' ? 'Professor' : this.papel === 'aluno' ? 'Aluno' : 'Visitante';

  readonly itens: ItemMenu[] =
    this.papel === 'professor' ? MENU_PROFESSOR : this.papel === 'aluno' ? MENU_ALUNO : MENU_VISITANTE;

  // Estado do modal "Personalizar Perfil"
  perfilAberto = signal(false);
  fotoPerfil = signal<string | null>(null);
  erroCampoBloqueado = signal('');
  avisoFoto = signal('');

  private get chaveFoto(): string {
    return `tfcloud_foto_${this.usuario?.id ?? 'anonimo'}`;
  }

  ngOnInit() {
    if (!this.ehNavegador) return;
    try {
      const salva = localStorage.getItem(this.chaveFoto);
      if (salva) this.fotoPerfil.set(salva);
    } catch {
      // Ignora caso o armazenamento local esteja indisponível.
    }
  }

  abrirPerfil() {
    this.erroCampoBloqueado.set('');
    this.avisoFoto.set('');
    this.perfilAberto.set(true);
  }

  fecharPerfil() {
    this.perfilAberto.set(false);
    this.erroCampoBloqueado.set('');
    this.avisoFoto.set('');
  }

  aoTentarAlterarDado(campo: 'nome' | 'email', evento?: Event) {
    if (evento) {
      evento.preventDefault();
      const alvo = evento.target as HTMLInputElement | null;
      if (alvo) {
        alvo.value = campo === 'nome' ? this.nomeCompleto : this.emailCadastrado;
      }
    }
    const rotulo = campo === 'nome' ? 'o nome cadastrado' : 'o e-mail cadastrado';
    this.erroCampoBloqueado.set(
      `Não é possível alterar ${rotulo} por aqui, pois esses dados estão vinculados ao painel administrativo. Solicite a alteração diretamente à coordenação.`,
    );
  }

  aoSelecionarFoto(evento: Event) {
    const input = evento.target as HTMLInputElement;
    const arquivo = input.files?.[0];
    if (!arquivo) return;

    this.avisoFoto.set('');
    this.erroCampoBloqueado.set('');

    if (!arquivo.type.startsWith('image/')) {
      this.erroCampoBloqueado.set('Selecione um arquivo de imagem válido (JPG, PNG ou WebP).');
      input.value = '';
      return;
    }

    if (arquivo.size > 2 * 1024 * 1024) {
      this.erroCampoBloqueado.set('A imagem deve ter no máximo 2 MB.');
      input.value = '';
      return;
    }

    const leitor = new FileReader();
    leitor.onload = () => {
      const base64 = String(leitor.result ?? '');
      this.fotoPerfil.set(base64);
      this.avisoFoto.set('Foto de perfil atualizada com sucesso.');
      if (this.ehNavegador) {
        try {
          localStorage.setItem(this.chaveFoto, base64);
        } catch {
          // Ignora se exceder cota do navegador.
        }
      }
    };
    leitor.readAsDataURL(arquivo);
    input.value = '';
  }

  removerFoto() {
    this.fotoPerfil.set(null);
    this.avisoFoto.set('Foto removida. Voltando para a inicial do seu nome.');
    if (this.ehNavegador) {
      try {
        localStorage.removeItem(this.chaveFoto);
      } catch {
        // Ignora.
      }
    }
  }

  sair() {
    this.sessao.sair();
    void this.router.navigateByUrl('/login');
  }
}