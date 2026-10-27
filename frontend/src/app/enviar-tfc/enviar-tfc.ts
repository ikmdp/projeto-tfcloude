import { Component, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Sessao } from '../servicos/sessao';
import { Opcao, OpcaoAluno, Trabalhos } from '../servicos/trabalhos';
import { mensagemErro } from '../servicos/erros';

type Campo = 'titulo' | 'alunos' | 'orientador' | 'palavras';

const TAMANHO_MAXIMO = 25 * 1024 * 1024; // 25 MB
const MAX_PALAVRAS = 8;
const MAX_ALUNOS = 6;

@Component({
  selector: 'app-enviar-tfc',
  imports: [FormsModule],
  templateUrl: './enviar-tfc.html',
  styleUrl: './enviar-tfc.css',
})
export class EnviarTfc implements OnInit {
  private router = inject(Router);
  private rota = inject(ActivatedRoute);
  private sessao = inject(Sessao);
  private trabalhos = inject(Trabalhos);
  private ehNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  // Preenchido só no modo "corrigir e reenviar"
  idCorrecao: string | null = this.rota.snapshot.paramMap.get('id');
  motivoCorrecao = '';
  versaoAtual = 1;
  arquivoAnterior = '';
  autoresFixos = '';

  /** Aluno envia o próprio trabalho; professor envia em nome dos alunos. */
  readonly ehAluno = this.sessao.usuario?.papel === 'aluno';
  /** Início das rotas da área de quem está logado. */
  private readonly base = this.ehAluno ? '/aluno' : '';
  readonly voltarPara = this.ehAluno ? '/aluno' : '/painel';

  carregando = true;
  enviando = false;
  erroGeral = '';

  orientadores: Opcao[] = [];
  alunosCadastrados: OpcaoAluno[] = [];

  titulo = '';
  orientadorId = '';
  escolhidos: OpcaoAluno[] = []; // colegas (aluno) ou autores (professor)
  novoAlunoId = '';
  entradaPalavra = '';
  palavras: string[] = [];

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

  get modoCorrecao(): boolean {
    return this.idCorrecao !== null;
  }

  get enviadoPor(): string {
    return this.sessao.usuario?.nome ?? '';
  }

  /** Quantos colegas ainda cabem no grupo. */
  get vagas(): number {
    return (this.ehAluno ? MAX_ALUNOS - 1 : MAX_ALUNOS) - this.escolhidos.length;
  }

  /** Alunos que ainda podem ser adicionados (sem repetir e sem incluir quem está enviando). */
  get disponiveis(): OpcaoAluno[] {
    const eu = this.sessao.usuario?.id;
    const usados = new Set(this.escolhidos.map((a) => a.id));
    return this.alunosCadastrados.filter((a) => a.id !== eu && !usados.has(a.id));
  }

  async ngOnInit() {
    if (!this.ehNavegador) return;

    try {
      const [orientadores, alunos] = await Promise.all([
        this.trabalhos.orientadores(),
        this.modoCorrecao ? Promise.resolve([]) : this.trabalhos.alunos(),
      ]);
      this.orientadores = orientadores;
      this.alunosCadastrados = alunos;

      if (this.idCorrecao) await this.carregarCorrecao(this.idCorrecao);
      else this.sugerirOrientador();
    } catch (erro) {
      this.erroGeral = mensagemErro(erro, 'Não foi possível carregar o formulário.');
    } finally {
      this.carregando = false;
    }
  }

  /** Por padrão, quem é professor e envia também orienta. Dá para escolher outro. */
  private sugerirOrientador() {
    const eu = this.sessao.usuario;
    if (eu && this.orientadores.some((o) => o.id === eu.id)) this.orientadorId = eu.id;
  }

  private async carregarCorrecao(id: string) {
    let trabalho;
    try {
      trabalho = await this.trabalhos.detalhe(id);
    } catch {
      await this.router.navigate([this.voltarPara]);
      return;
    }

    // Só dá para corrigir o que foi devolvido para correção
    if (trabalho.status !== 'Correção solicitada') {
      await this.router.navigate([this.voltarPara]);
      return;
    }

    this.titulo = trabalho.titulo;
    this.palavras = [...trabalho.palavrasChave];
    this.versaoAtual = trabalho.versao;
    this.arquivoAnterior = trabalho.arquivo.nome;
    this.autoresFixos = trabalho.autor;

    // Mantém o orientador que o trabalho já tinha, mesmo que tenha saído da lista
    this.orientadorId = trabalho.orientadorId;
    if (!this.orientadores.some((o) => o.id === trabalho.orientadorId)) {
      this.orientadores = [...this.orientadores, { id: trabalho.orientadorId, nome: trabalho.orientador }];
    }

    const pedido = [...trabalho.comentarios].reverse().find((c) => c.tipo === 'correcao');
    this.motivoCorrecao = pedido?.texto ?? '';
  }

  // ---------- Alunos ----------
  adicionarAluno() {
    const aluno = this.alunosCadastrados.find((a) => a.id === this.novoAlunoId);
    this.novoAlunoId = '';
    if (!aluno || this.vagas <= 0) return;
    this.escolhidos = [...this.escolhidos, aluno];
    this.marcar('alunos');
  }

  removerAluno(id: string) {
    this.escolhidos = this.escolhidos.filter((a) => a.id !== id);
  }

  // ---------- Regras ----------
  get tituloValido(): boolean {
    return this.titulo.trim().length >= 5;
  }

  /** Aluno: o grupo é opcional. Professor: precisa de pelo menos um aluno autor. */
  get alunosValidos(): boolean {
    return this.modoCorrecao || this.ehAluno || this.escolhidos.length >= 1;
  }

  get orientadorValido(): boolean {
    return this.orientadorId.length > 0;
  }

  get palavrasValidas(): boolean {
    return this.palavras.length >= 1;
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
    return this.tituloValido ? '' : 'Informe o título do trabalho (mínimo de 5 letras).';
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
    if (bytes < 1024 * 1024) {
      return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
  }

  // ---------- Palavras-chave ----------
  aoTeclarPalavra(evento: KeyboardEvent) {
    if (evento.key === 'Enter' || evento.key === ',') {
      evento.preventDefault();
      this.adicionarPalavra();
    } else if (evento.key === 'Backspace' && !this.entradaPalavra && this.palavras.length) {
      this.palavras.pop();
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

    const repetida = this.palavras.some((p) => p.toLowerCase() === texto.toLowerCase());
    if (repetida || this.palavras.length >= MAX_PALAVRAS) return;

    this.palavras.push(texto.slice(0, 40));
  }

  removerPalavra(indice: number) {
    this.palavras.splice(indice, 1);
  }

  // ---------- Envio ----------
  async enviar() {
    if (this.enviando) return;

    this.adicionarPalavra(); // aproveita o que foi digitado e não confirmado
    this.tentouEnviar = true;
    this.erroGeral = '';

    if (!this.formularioValido || !this.arquivo) return;

    this.enviando = true;
    try {
      const dados = {
        titulo: this.titulo.trim(),
        orientadorId: this.orientadorId,
        palavrasChave: [...this.palavras],
        arquivo: this.arquivo,
      };

      const salvo = this.idCorrecao
        ? await this.trabalhos.reenviar(this.idCorrecao, dados)
        : await this.trabalhos.criar({ ...dados, alunoIds: this.escolhidos.map((a) => a.id) });

      await this.router.navigate([`${this.base}/trabalho`, salvo.id]);
    } catch (erro) {
      this.erroGeral = mensagemErro(erro, 'Não foi possível enviar o trabalho. Tente novamente.');
    } finally {
      this.enviando = false;
    }
  }
}
