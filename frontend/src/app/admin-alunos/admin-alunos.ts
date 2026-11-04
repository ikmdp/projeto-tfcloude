import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Aluno, AlunosApi, EstadoConvite } from '../servicos/admin-api';
import { AcervoApi } from '../servicos/acervo-api';
import { classeSituacao, rotuloSituacao } from '../servicos/apresentacao';
import { mensagemErro } from '../servicos/erros';

const TURNOS = ['Manhã', 'Tarde', 'Noite', 'Integral'];

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

@Component({
  selector: 'app-admin-alunos',
  imports: [FormsModule],
  templateUrl: './admin-alunos.html',
  styleUrl: './admin-alunos.css',
})
export class AdminAlunos implements OnInit {
  private api = inject(AlunosApi);
  private acervoApi = inject(AcervoApi);
  private ehNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  readonly turnos = TURNOS;
  classe = classeSituacao;
  rotulo = rotuloSituacao;

  alunos = signal<Aluno[]>([]);
  cursos = signal<string[]>([]);
  busca = signal('');
  filtrados = computed(() => {
    const termos = normalizar(this.busca()).split(/\s+/).filter(Boolean);
    if (termos.length === 0) return this.alunos();

    return this.alunos().filter((a) => {
      const texto = normalizar(
        [a.nome, a.email, a.curso ?? '', a.turma ?? '', a.turno ?? ''].join(' '),
      );
      return termos.every((t) => texto.includes(t));
    });
  });

  carregando = signal(true);
  erroLista = signal('');
  erro = signal('');
  aviso = signal('');
  avisoAtencao = signal(false);
  linkConvite = signal('');
  copiado = signal(false);
  enviando = signal(false);
  reenviandoId = signal<string | null>(null);
  removendoId = signal<string | null>(null);

  novoNome = '';
  novoEmail = '';
  novoCurso = '';
  novaTurma = '';
  novoTurno = TURNOS[0];

  async ngOnInit() {
    if (!this.ehNavegador) return;

    try {
      const cursos = await this.acervoApi.cursos();
      this.cursos.set(cursos);
      this.novoCurso = cursos[0] ?? '';
    } catch {
      // A lista de cursos é necessária para cadastrar: o erro aparece ao tentar.
    }

    await this.carregar();
  }

  async carregar() {
    this.carregando.set(true);
    this.erroLista.set('');

    try {
      this.alunos.set(await this.api.listar());
    } catch (erro) {
      this.erroLista.set(mensagemErro(erro, 'Não foi possível carregar os alunos.'));
    } finally {
      this.carregando.set(false);
    }
  }

  async cadastrar() {
    if (this.enviando()) return;

    const nome = this.novoNome.trim().replace(/\s+/g, ' ');
    const turma = this.novaTurma.trim().replace(/\s+/g, ' ');
    const email = this.novoEmail.trim();

    if (nome.length < 3) return this.erro.set('Informe o nome do aluno(a) (mínimo de 3 letras).');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return this.erro.set('Digite um e-mail válido.');
    if (!this.novoCurso) return this.erro.set('Selecione o curso.');
    if (turma.length < 2) return this.erro.set('Informe a turma (ex: 3º A).');

    this.enviando.set(true);
    this.erro.set('');

    try {
      const resposta = await this.api.cadastrar({
        nome,
        email,
        curso: this.novoCurso,
        turma,
        turno: this.novoTurno,
      });
      this.mostrarConvite(
        resposta.aluno.nome,
        resposta.aluno.email,
        resposta.convite,
        true,
        resposta.linkConvite,
      );

      this.novoNome = '';
      this.novoEmail = '';
      this.novaTurma = '';
      await this.carregar();
    } catch (erro) {
      this.erro.set(mensagemErro(erro));
    } finally {
      this.enviando.set(false);
    }
  }

  async reenviar(aluno: Aluno) {
    if (this.reenviandoId()) return;

    this.reenviandoId.set(aluno.id);
    this.aviso.set('');
    this.linkConvite.set('');
    try {
      const resposta = await this.api.reenviarConvite(aluno.id);
      this.mostrarConvite(
        resposta.aluno.nome,
        resposta.aluno.email,
        resposta.convite,
        false,
        resposta.linkConvite,
      );
      await this.carregar();
    } catch (erro) {
      this.erroLista.set(mensagemErro(erro));
    } finally {
      this.reenviandoId.set(null);
    }
  }

  pedirRemocao(aluno: Aluno) {
    this.removendoId.set(aluno.id);
    this.aviso.set('');
    this.linkConvite.set('');
  }

  cancelarRemocao() {
    this.removendoId.set(null);
  }

  async confirmarRemocao(aluno: Aluno) {
    try {
      await this.api.remover(aluno.id);
      this.avisoAtencao.set(false);
      this.aviso.set(`${aluno.nome} foi removido(a) e perdeu o acesso.`);
      this.removendoId.set(null);
      await this.carregar();
    } catch (erro) {
      this.erroLista.set(mensagemErro(erro));
    }
  }

  detalhe(a: Aluno): string {
    return [a.curso, a.turma, a.turno].filter(Boolean).join(' · ');
  }

  async copiarLink() {
    try {
      await navigator.clipboard.writeText(this.linkConvite());
      this.copiado.set(true);
    } catch {
      // Sem permissão de área de transferência: o campo do link continua selecionável.
    }
  }

  private mostrarConvite(
    nome: string,
    email: string,
    estado: EstadoConvite,
    novo: boolean,
    link?: string,
  ) {
    this.linkConvite.set(link ?? '');
    this.copiado.set(false);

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
        `${nome} foi ${novo ? 'cadastrado(a)' : 'atualizado(a)'}, mas o e-mail não pôde ser enviado. ` +
          'Copie o link abaixo e envie ao aluno(a) por outro meio.',
      );
    }
  }
}