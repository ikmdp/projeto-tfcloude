import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AlunoOpcao, EnviosApi, Opcao } from '../servicos/envios-api';
import { mensagemErro } from '../servicos/erros';
import { Sessao, rotaInicial } from '../servicos/sessao';

type Campo = 'titulo' | 'alunos' | 'orientador' | 'palavras';

const TAMANHO_MAXIMO = 25 * 1024 * 1024; // 25 MB
const MAX_PALAVRAS = 8;
const MAX_ALUNOS = 6;

/** Tira acentos e maiúsculas: "José" e "jose" contam como iguais. */
function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

@Component({
  selector: 'app-enviar-tfc',
  imports: [FormsModule],
  templateUrl: './enviar-tfc.html',
  styleUrl: './enviar-tfc.css',
})
export class EnviarTfc implements OnInit {
  private router = inject(Router);
  private rota = inject(ActivatedRoute);
  private api = inject(EnviosApi);
  private sessao = inject(Sessao);
  private ehNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  readonly idCorrecao = this.rota.snapshot.paramMap.get('id');
  readonly modoCorrecao = this.idCorrecao !== null;
  readonly usuario = this.sessao.usuario;
  readonly ehAluno = this.usuario?.papel === 'aluno';
  readonly inicio = rotaInicial(this.usuario?.papel ?? 'aluno');
  /** O aluno já é um dos autores, então só escolhe os colegas. */
  readonly limite = this.ehAluno ? MAX_ALUNOS - 1 : MAX_ALUNOS;

  // Listas vindas do servidor
  orientadores = signal<Opcao[]>([]);
  private alunosBase = signal<AlunoOpcao[]>([]);
  escolhidos = signal<AlunoOpcao[]>([]);
  disponiveis = computed(() => {
    const usados = new Set(this.escolhidos().map((a) => a.id));
    const eu = this.usuario?.id;
    return this.alunosBase().filter((a) => !usados.has(a.id) && a.id !== eu);
  });

  carregandoListas = signal(true);
  erroCarga = signal('');
  enviando = signal(false);
  erroServidor = signal('');

  // Modo correção
  motivoCorrecao = signal('');
  autores = signal('');

  // Campos do formulário
  titulo = signal('');
  orientadorId = signal('');
  palavras = signal<string[]>([]);
  entradaPalavra = '';

  arquivo: File | null = null;
  erroArquivo = '';
  arrastando = false;

  tentouEnviar = false;
  tocados: Record<Campo, boolean> = {
    titulo: false,
    alunos: false,
    orientador: false,
    palavras: false,
  };

  async ngOnInit() {
    if (!this.ehNavegador) return;
    await this.carregar();
  }

  async carregar() {
    this.carregandoListas.set(true);
    this.erroCarga.set('');

    try {
      const [orientadores, alunos] = await Promise.all([
        this.api.orientadores(),
        this.modoCorrecao ? Promise.resolve<AlunoOpcao[]>([]) : this.api.alunosOpcoes(),
      ]);

      let lista = orientadores;

      if (this.idCorrecao) {
        const detalhe = await this.api.detalhe(this.idCorrecao);

        // Só dá para corrigir um trabalho que foi devolvido
        if (detalhe.status !== 'Correção solicitada') {
          await this.router.navigate([this.inicio]);
          return;
        }

        this.titulo.set(detalhe.titulo);
        this.palavras.set([...detalhe.palavrasChave]);
        this.autores.set(detalhe.autor);
        this.orientadorId.set(detalhe.orientadorId);

        const pedido = [...detalhe.comentarios].reverse().find((c) => c.tipo === 'correcao');
        this.motivoCorrecao.set(pedido?.texto ?? '');

        // Mantém na lista o orientador que o trabalho já tinha
        if (!lista.some((o) => o.id === detalhe.orientadorId)) {
          lista = [...lista, { id: detalhe.orientadorId, nome: detalhe.orientador }];
        }
      } else if (this.usuario && lista.some((o) => o.id === this.usuario?.id)) {
        // Por padrão, quem envia também orienta. Dá para escolher outro professor.
        this.orientadorId.set(this.usuario.id);
      }

      this.orientadores.set(lista);
      this.alunosBase.set(alunos);
    } catch (erro) {
      this.erroCarga.set(mensagemErro(erro, 'Não foi possível carregar o formulário.'));
    } finally {
      this.carregandoListas.set(false);
    }
  }

  // ---------- Alunos ----------
  adicionarAluno(id: string) {
    if (!id || this.escolhidos().length >= this.limite) return;

    const aluno = this.alunosBase().find((a) => a.id === id);
    if (!aluno) return;

    this.escolhidos.set([...this.escolhidos(), aluno]);
    this.marcar('alunos');
  }

  removerAluno(id: string) {
    this.escolhidos.set(this.escolhidos().filter((a) => a.id !== id));
  }

  // ---------- Regras ----------
  get tituloValido(): boolean {
    return this.titulo().trim().length >= 5;
  }

  get alunosValidos(): boolean {
    return this.ehAluno || this.modoCorrecao || this.escolhidos().length >= 1;
  }

  get orientadorValido(): boolean {
    return !!this.orientadorId();
  }

  get palavrasValidas(): boolean {
    return this.palavras().length >= 1;
  }

  get formularioValido(): boolean {
    return (
      !!this.arquivo &&
      this.tituloValido &&
      this.alunosValidos &&
      this.orientadorValido &&
      this.palavrasValidas
    );
  }

  // ---------- Mensagens ----------
  get erroTitulo(): string {
    if (!this.deveMostrar('titulo')) return '';
    return this.tituloValido ? '' : 'Informe o título do trabalho.';
  }

  get erroAlunos(): string {
    if (!this.deveMostrar('alunos')) return '';
    return this.alunosValidos ? '' : 'Selecione pelo menos um aluno autor do trabalho.';
  }

  get erroOrientador(): string {
    if (!this.deveMostrar('orientador')) return '';
    return this.orientadorValido ? '' : 'Selecione o professor orientador(a).';
  }

  get erroPalavras(): string {
    if (!this.deveMostrar('palavras')) return '';
    return this.palavrasValidas ? '' : 'Adicione pelo menos uma palavra-chave.';
  }

  get erroArquivoMostrado(): string {
    if (this.erroArquivo) return this.erroArquivo;
    if (this.tentouEnviar && !this.arquivo) {
      return this.modoCorrecao
        ? 'Anexe a versão corrigida do trabalho em PDF.'
        : 'Anexe o arquivo do trabalho em PDF.';
    }
    return '';
  }

  marcar(campo: Campo) {
    this.tocados[campo] = true;
  }

  private deveMostrar(campo: Campo): boolean {
    return this.tocados[campo] || this.tentouEnviar;
  }

  // ---------- Arquivo ----------
  escolher(evento: Event) {
    const input = evento.target as HTMLInputElement;
    this.receberArquivo(input.files?.[0]);
    input.value = ''; // permite escolher o mesmo arquivo de novo
  }

  aoArrastar(evento: DragEvent) {
    evento.preventDefault();
    this.arrastando = true;
  }

  aoSairDoArraste(evento: DragEvent) {
    evento.preventDefault();
    this.arrastando = false;
  }

  aoSoltar(evento: DragEvent) {
    evento.preventDefault();
    this.arrastando = false;
    this.receberArquivo(evento.dataTransfer?.files?.[0]);
  }

  removerArquivo() {
    this.arquivo = null;
    this.erroArquivo = '';
  }

  private receberArquivo(arquivo?: File) {
    if (!arquivo) return;

    const ehPdf =
      arquivo.type === 'application/pdf' || arquivo.name.toLowerCase().endsWith('.pdf');

    if (!ehPdf) {
      this.arquivo = null;
      this.erroArquivo = 'O arquivo precisa estar em PDF.';
      return;
    }

    if (arquivo.size > TAMANHO_MAXIMO) {
      this.arquivo = null;
      this.erroArquivo = 'O arquivo passa do limite de 25 MB.';
      return;
    }

    this.erroArquivo = '';
    this.arquivo = arquivo;
  }

  formatarTamanho(bytes: number): string {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
  }

  // ---------- Palavras-chave ----------
  aoTeclarPalavra(evento: KeyboardEvent) {
    if (evento.key === 'Enter' || evento.key === ',') {
      evento.preventDefault();
      this.adicionarPalavra();
    } else if (evento.key === 'Backspace' && !this.entradaPalavra && this.palavras().length) {
      this.palavras.set(this.palavras().slice(0, -1));
    }
  }

  aoSairDaPalavra() {
    this.adicionarPalavra();
    this.marcar('palavras');
  }

  adicionarPalavra() {
    const texto = this.entradaPalavra.trim().replace(/,+$/, '');
    this.entradaPalavra = '';
    if (!texto) return;

    const lista = this.palavras();
    const repetida = lista.some((p) => normalizar(p) === normalizar(texto));
    if (repetida || lista.length >= MAX_PALAVRAS) return;

    this.palavras.set([...lista, texto]);
  }

  removerPalavra(indice: number) {
    this.palavras.set(this.palavras().filter((_, i) => i !== indice));
  }

  // ---------- Envio ----------
  async enviar() {
    this.adicionarPalavra(); // aproveita o que foi digitado e não confirmado
    this.tentouEnviar = true;

    if (!this.formularioValido || !this.arquivo || this.enviando()) return;

    this.enviando.set(true);
    this.erroServidor.set('');

    try {
      const dados = this.montarDados(this.arquivo);

      if (this.idCorrecao) {
        await this.api.reenviar(this.idCorrecao, dados);
      } else {
        await this.api.criar(dados);
      }
      await this.router.navigate([this.inicio]);
    } catch (erro) {
      this.erroServidor.set(mensagemErro(erro));
    } finally {
      this.enviando.set(false);
    }
  }

  private montarDados(arquivo: File): FormData {
    const dados = new FormData();
    dados.append('titulo', this.titulo().trim().replace(/\s+/g, ' '));
    dados.append('orientadorId', this.orientadorId());
    dados.append('palavrasChave', JSON.stringify(this.palavras()));

    if (!this.modoCorrecao && this.escolhidos().length > 0) {
      dados.append('alunoIds', JSON.stringify(this.escolhidos().map((a) => a.id)));
    }

    dados.append('arquivo', arquivo, arquivo.name);
    return dados;
  }
}