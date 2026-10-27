import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Conversa } from '../../conversa/conversa';
import { AcervoApi } from '../../servicos/acervo-api';
import { AlunoOpcao, EnviosApi, Opcao, Trabalho } from '../../servicos/envios-api';
import { mensagemErro } from '../../servicos/erros';

type Aba = 'publicados' | 'removidos';

interface AlunoSelecionado {
  id: string;
  nome: string;
}

const MAX_PALAVRAS = 8;
const MAX_ALUNOS = 6;
const TURNOS = ['Manhã', 'Tarde', 'Noite', 'Integral'];

/** Tira acentos e maiúsculas: "Energía" e "energia" contam como iguais. */
function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

@Component({
  selector: 'app-admin-acervo',
  imports: [FormsModule, 
  //  Conversa
  ],
  templateUrl: './admin-acervo.html',
  styleUrl: './admin-acervo.css',
})
export class AdminAcervo implements OnInit {
  private api = inject(EnviosApi);
  private acervoApi = inject(AcervoApi);
  private ehNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  aba = signal<Aba>('publicados');
  publicados = signal<Trabalho[]>([]);
  removidos = signal<Trabalho[]>([]);
  consulta = signal('');
  cursoAtual = signal('Todos');
  opcoes = signal<string[]>(['Todos']);

  lista = computed(() => {
    const base = this.aba() === 'publicados' ? this.publicados() : this.removidos();
    const curso = this.cursoAtual();
    const termos = normalizar(this.consulta()).split(/\s+/).filter(Boolean);

    return base.filter((t) => {
      if (curso !== 'Todos' && t.curso !== curso) return false;
      if (termos.length === 0) return true;

      const texto = normalizar(
        [
          t.titulo,
          ...t.alunos,
          t.curso,
          t.turma,
          t.turno,
          t.orientador,
          t.criadoPor,
          ...t.palavrasChave,
        ].join(' '),
      );
      return termos.every((x) => texto.includes(x));
    });
  });

  carregando = signal(true);
  erro = signal('');
  aviso = signal('');
  baixandoId = signal<string | null>(null);
  conversaId = signal<string | null>(null);

  // ---------- Edição ----------
  editandoId = signal<string | null>(null);
  carregandoEdicao = signal(false);
  erroEdicao = signal('');
  salvando = signal(false);
  edTitulo = '';
  edTurma = '';
  edTurno = '';
  edCurso = '';
  edOrientadorId = '';
  edPalavras = '';
  edAlunos = signal<AlunoSelecionado[]>([]);

  cursosEdicao = signal<string[]>([]);
  turnosEdicao = signal<string[]>(TURNOS);
  orientadoresEdicao = signal<Opcao[]>([]);
  private alunosBase = signal<AlunoOpcao[]>([]);
  alunosDisponiveis = computed(() => {
    const escolhidos = new Set(this.edAlunos().map((a) => a.id));
    return this.alunosBase().filter((a) => !escolhidos.has(a.id));
  });
  private listasProntas = false;
  private cursosBase: string[] = [];
  private orientadoresBase: Opcao[] = [];

  // ---------- Remoção ----------
  removendoId = signal<string | null>(null);
  erroRemocao = signal('');
  removendo = signal(false);
  motivoRemocao = '';

  async ngOnInit() {
    if (!this.ehNavegador) return;

    // Os filtros de curso são um detalhe: se falharem, o resto continua funcionando
    this.acervoApi
      .cursos()
      .then((cursos) => this.opcoes.set(['Todos', ...cursos]))
      .catch(() => undefined);

    await this.carregar();
  }

  async carregar() {
    this.carregando.set(true);
    this.erro.set('');

    try {
      const [publicados, removidos] = await Promise.all([
        this.api.listar('Publicado'),
        this.api.listar('Removido'),
      ]);
      this.publicados.set(publicados);
      this.removidos.set(removidos);
    } catch (erro) {
      this.erro.set(mensagemErro(erro, 'Não foi possível carregar o acervo.'));
    } finally {
      this.carregando.set(false);
    }
  }

  trocarAba(aba: Aba) {
    this.aba.set(aba);
    this.aviso.set('');
    this.fecharPaineis();
  }

  detalhe(t: Trabalho): string {
    const ano = new Date(t.publicadoEm ?? t.enviadoEm).getFullYear();
    return [t.autor, t.curso, t.turma, t.turno, String(ano)].filter(Boolean).join(' · ');
  }

  responsaveis(t: Trabalho): string {
    return `Orientador(a): ${t.orientador} · Enviado por: ${t.criadoPor}`;
  }

  alternarConversa(id: string) {
    this.conversaId.set(this.conversaId() === id ? null : id);
  }

  async baixar(t: Trabalho) {
    if (this.baixandoId()) return;

    this.baixandoId.set(t.id);
    try {
      await this.api.baixar(t.id, t.titulo);
    } catch {
      this.erro.set('Não foi possível baixar o arquivo. Tente novamente.');
    } finally {
      this.baixandoId.set(null);
    }
  }

  // ---------- Editar ----------
  async iniciarEdicao(t: Trabalho) {
    this.fecharPaineis();
    this.editandoId.set(t.id);
    this.erroEdicao.set('');

    this.edTitulo = t.titulo;
    this.edTurma = t.turma;
    this.edTurno = t.turno;
    this.edCurso = t.curso;
    this.edOrientadorId = t.orientadorId;
    this.edPalavras = t.palavrasChave.join(', ');
    this.edAlunos.set(t.alunoIds.map((id, i) => ({ id, nome: t.alunos[i] ?? 'Aluno(a)' })));

    this.carregandoEdicao.set(true);
    try {
      if (!this.listasProntas) {
        const [orientadores, alunos, cursos] = await Promise.all([
          this.api.orientadores(),
          this.api.alunosOpcoes(),
          this.acervoApi.cursos(),
        ]);
        this.orientadoresBase = orientadores;
        this.alunosBase.set(alunos);
        this.cursosBase = cursos;
        this.listasProntas = true;
      }

      // Mantém nas listas o que o trabalho já tem, mesmo que tenha saído do cadastro
      this.cursosEdicao.set(
        this.cursosBase.includes(t.curso) ? this.cursosBase : [...this.cursosBase, t.curso],
      );
      this.orientadoresEdicao.set(
        this.orientadoresBase.some((o) => o.id === t.orientadorId)
          ? this.orientadoresBase
          : [...this.orientadoresBase, { id: t.orientadorId, nome: t.orientador }],
      );
      this.turnosEdicao.set(TURNOS.includes(t.turno) || !t.turno ? TURNOS : [...TURNOS, t.turno]);
    } catch (erro) {
      this.erroEdicao.set(mensagemErro(erro, 'Não foi possível carregar as listas.'));
    } finally {
      this.carregandoEdicao.set(false);
    }
  }

  cancelarEdicao() {
    this.editandoId.set(null);
    this.erroEdicao.set('');
  }

  adicionarAlunoEdicao(id: string) {
    if (!id || this.edAlunos().length >= MAX_ALUNOS) return;

    const aluno = this.alunosBase().find((a) => a.id === id);
    if (!aluno) return;

    this.edAlunos.set([...this.edAlunos(), { id: aluno.id, nome: aluno.nome }]);
    this.erroEdicao.set('');
  }

  removerAlunoEdicao(id: string) {
    this.edAlunos.set(this.edAlunos().filter((a) => a.id !== id));
  }

  async salvarEdicao() {
    const id = this.editandoId();
    if (!id || this.salvando()) return;

    const titulo = this.edTitulo.trim().replace(/\s+/g, ' ');
    const turma = this.edTurma.trim().replace(/\s+/g, ' ');
    const palavras = this.separarPalavras(this.edPalavras);

    if (titulo.length < 5) return this.erroEdicao.set('Informe o título do trabalho.');
    if (this.edAlunos().length === 0) return this.erroEdicao.set('Informe pelo menos um aluno.');
    if (turma.length < 2) return this.erroEdicao.set('Informe a turma (ex: 3º A).');
    if (!this.edOrientadorId) return this.erroEdicao.set('Selecione o professor orientador(a).');
    if (palavras.length === 0) return this.erroEdicao.set('Informe pelo menos uma palavra-chave.');

    this.salvando.set(true);
    this.erroEdicao.set('');

    try {
      await this.api.editar(id, {
        titulo,
        orientadorId: this.edOrientadorId,
        palavrasChave: palavras,
        alunoIds: this.edAlunos().map((a) => a.id),
        curso: this.edCurso,
        turma,
        turno: this.edTurno,
      });
      this.aviso.set(`"${titulo}" foi atualizado.`);
      this.cancelarEdicao();
      await this.carregar();
    } catch (erro) {
      this.erroEdicao.set(mensagemErro(erro));
    } finally {
      this.salvando.set(false);
    }
  }

  // ---------- Remover e restaurar ----------
  iniciarRemocao(t: Trabalho) {
    this.fecharPaineis();
    this.removendoId.set(t.id);
    this.motivoRemocao = '';
    this.erroRemocao.set('');
  }

  cancelarRemocao() {
    this.removendoId.set(null);
    this.motivoRemocao = '';
    this.erroRemocao.set('');
  }

  async confirmarRemocao(t: Trabalho) {
    const motivo = this.motivoRemocao.trim();
    if (motivo.length < 10) {
      this.erroRemocao.set('Informe o motivo da remoção (mínimo de 10 caracteres).');
      return;
    }
    if (this.removendo()) return;

    this.removendo.set(true);
    try {
      await this.api.remover(t.id, motivo);
      this.aviso.set(`"${t.titulo}" foi removido do acervo.`);
      this.cancelarRemocao();
      await this.carregar();
    } catch (erro) {
      this.erroRemocao.set(mensagemErro(erro));
    } finally {
      this.removendo.set(false);
    }
  }

  async restaurar(t: Trabalho) {
    try {
      await this.api.restaurar(t.id);
      this.aviso.set(`"${t.titulo}" voltou ao acervo.`);
      await this.carregar();
    } catch (erro) {
      this.erro.set(mensagemErro(erro));
    }
  }

  // ---------- Internos ----------
  private fecharPaineis() {
    this.cancelarEdicao();
    this.cancelarRemocao();
    this.conversaId.set(null);
  }

  /** "iot, sensores ; energia" vira ['iot', 'sensores', 'energia'], sem repetidas. */
  private separarPalavras(texto: string): string[] {
    const resultado: string[] = [];
    for (const parte of texto.split(/[,;]/)) {
      const palavra = parte.trim().replace(/\s+/g, ' ');
      if (!palavra) continue;
      if (resultado.some((p) => normalizar(p) === normalizar(palavra))) continue;
      resultado.push(palavra);
    }
    return resultado.slice(0, MAX_PALAVRAS);
  }
}