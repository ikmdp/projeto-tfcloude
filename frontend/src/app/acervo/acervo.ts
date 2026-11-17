import { Component, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AcervoApi, TrabalhoAcervo } from '../servicos/acervo-api';
import { mensagemErro } from '../servicos/erros';
import { Sessao } from '../servicos/sessao';

@Component({
  selector: 'app-acervo',
  imports: [FormsModule],
  templateUrl: './acervo.html',
  styleUrl: './acervo.css',
})
export class Acervo implements OnInit {
  private api = inject(AcervoApi);
  private sessao = inject(Sessao);
  private ehNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  /** Visitante vê "Consultar acervo"; aluno e professor, "Consultar trabalhos anteriores". */
  readonly titulo =
    this.sessao.usuario?.papel === 'aluno' || this.sessao.usuario?.papel === 'professor'
      ? 'Consultar trabalhos anteriores'
      : 'Consultar acervo';

  opcoes = signal<string[]>(['Todos']);
  cursoAtual = signal('Todos');
  resultados = signal<TrabalhoAcervo[]>([]);
  carregando = signal(false);
  erro = signal('');
  baixandoId = signal<string | null>(null);

  consulta = ''; // o que está digitado no campo
  private termo = ''; // o que foi realmente buscado
  private pedido = 0; // evita que uma resposta lenta apague uma mais nova

  async ngOnInit() {
    if (!this.ehNavegador) return;

    // Os filtros de curso são um detalhe: se falharem, a pesquisa continua funcionando
    this.api
      .cursos()
      .then((cursos) => this.opcoes.set(['Todos', ...cursos]))
      .catch(() => undefined);

    await this.carregar();
  }

  buscar() {
    this.termo = this.consulta;
    void this.carregar();
  }

  /** Apagou o texto: a lista volta ao normal sem precisar clicar em Buscar. */
  aoDigitar() {
    if (!this.consulta.trim() && this.termo) {
      this.termo = '';
      void this.carregar();
    }
  }

  escolherCurso(curso: string) {
    this.cursoAtual.set(curso);
    void this.carregar();
  }

  limpar() {
    this.consulta = '';
    this.termo = '';
    this.cursoAtual.set('Todos');
    void this.carregar();
  }

  async carregar() {
    const meu = ++this.pedido;
    this.carregando.set(true);
    this.erro.set('');

    try {
      const lista = await this.api.listar(this.termo, this.cursoAtual());
      if (meu === this.pedido) this.resultados.set(lista);
    } catch (erro) {
      if (meu === this.pedido) {
        this.resultados.set([]);
        this.erro.set(mensagemErro(erro, 'Não foi possível carregar o acervo.'));
      }
    } finally {
      if (meu === this.pedido) this.carregando.set(false);
    }
  }

  async baixar(trabalho: TrabalhoAcervo) {
    if (this.baixandoId()) return;

    this.baixandoId.set(trabalho.id);
    try {
      await this.api.baixar(trabalho.id, trabalho.titulo);
    } catch {
      this.erro.set('Não foi possível baixar o arquivo. Tente novamente.');
    } finally {
      this.baixandoId.set(null);
    }
  }

  formatarTamanho(bytes: number): string {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
  }
}