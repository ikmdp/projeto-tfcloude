import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { formatarDuracao } from '../../servicos/apresentacao';
import { LinhaTabela, Relatorio, RelatoriosApi } from '../../servicos/admin-api';
import { mensagemErro } from '../../servicos/erros';

interface Cartao {
  valor: string;
  legenda: string;
  dica: string;
}

interface Grupo {
  chave: string;
  titulo: string;
  coluna: string;
  linhas: LinhaTabela[];
  maximo: number;
  comTotal: boolean;
}

@Component({
  selector: 'app-admin-relatorios',
  imports: [],
  templateUrl: './admin-relatorios.html',
  styleUrl: './admin-relatorios.css',
})
export class AdminRelatorios implements OnInit {
  private api = inject(RelatoriosApi);
  private ehNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  relatorio = signal<Relatorio | null>(null);
  cartoes = signal<Cartao[]>([]);
  grupos = signal<Grupo[]>([]);
  temDados = computed(() => (this.relatorio()?.total.enviados ?? 0) > 0);

  carregando = signal(true);
  exportando = signal(false);
  erro = signal('');
  aviso = signal('');

  async ngOnInit() {
    if (!this.ehNavegador) return;
    await this.carregar();
  }

  async carregar() {
    this.carregando.set(true);
    this.erro.set('');

    try {
      const relatorio = await this.api.gerar();
      const { resumo } = relatorio;

      this.relatorio.set(relatorio);
      this.grupos.set([
        this.criarGrupo('Curso', 'Por curso', 'Curso', relatorio.porCurso, true),
        this.criarGrupo('Turno', 'Por turno', 'Turno', relatorio.porTurno, false),
        this.criarGrupo(
          'Professor orientador',
          'Por professor orientador',
          'Professor',
          relatorio.porProfessor,
          false,
        ),
        this.criarGrupo('Ano', 'Por ano de envio', 'Ano', relatorio.porAno, false),
      ]);

      this.cartoes.set([
        {
          valor: String(relatorio.total.enviados),
          legenda: 'trabalhos enviados',
          dica: 'todos os cursos e anos',
        },
        {
          valor: resumo.taxaAprovacao === null ? '—' : `${resumo.taxaAprovacao}%`,
          legenda: 'taxa de aprovação',
          dica: 'publicados entre as decisões finais',
        },
        {
          valor: resumo.tempoMedioMs === null ? '—' : formatarDuracao(resumo.tempoMedioMs),
          legenda: 'tempo médio de avaliação',
          dica: resumo.avaliacoes
            ? `baseado em ${resumo.avaliacoes} ${resumo.avaliacoes === 1 ? 'avaliação' : 'avaliações'}`
            : 'sem avaliações ainda',
        },
        {
          valor: resumo.maiorEsperaMs === null ? '—' : formatarDuracao(resumo.maiorEsperaMs),
          legenda: 'maior espera pela publicação',
          dica: resumo.naFila
            ? `${resumo.naFila} ${resumo.naFila === 1 ? 'trabalho aguarda' : 'trabalhos aguardam'} a coordenação`
            : 'nenhum trabalho esperando',
        },
      ]);
    } catch (erro) {
      this.erro.set(mensagemErro(erro, 'Não foi possível gerar os relatórios.'));
    } finally {
      this.carregando.set(false);
    }
  }

  /** Largura da barra, de 0 a 100, em relação à linha com mais envios do grupo. */
  largura(linha: LinhaTabela, grupo: Grupo): number {
    return grupo.maximo ? (linha.enviados / grupo.maximo) * 100 : 0;
  }

  async exportar(tipo: 'trabalhos' | 'resumo') {
    if (this.exportando()) return;

    this.exportando.set(true);
    this.erro.set('');
    try {
      const nome = await this.api.baixarCsv(tipo);
      this.aviso.set(`Arquivo ${nome} gerado.`);
    } catch (erro) {
      this.erro.set(mensagemErro(erro, 'Não foi possível exportar o arquivo.'));
    } finally {
      this.exportando.set(false);
    }
  }

  private criarGrupo(
    chave: string,
    titulo: string,
    coluna: string,
    linhas: LinhaTabela[],
    comTotal: boolean,
  ): Grupo {
    return {
      chave,
      titulo,
      coluna,
      linhas,
      comTotal,
      maximo: Math.max(0, ...linhas.map((l) => l.enviados)),
    };
  }
}