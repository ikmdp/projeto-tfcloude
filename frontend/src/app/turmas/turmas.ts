import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { classeStatus, descreverQuando } from '../servicos/apresentacao';
import { AlunoOpcao, EnviosApi, StatusTrabalho, Trabalho } from '../servicos/envios-api';
import { mensagemErro } from '../servicos/erros';

type Visao = 'turmas' | 'alunos';

interface Turma {
  chave: string;
  curso: string;
  turma: string;
  alunos: AlunoOpcao[];
  comTrabalho: number;
  concluidos: number;
}

interface LinhaAluno {
  aluno: AlunoOpcao;
  inicial: string;
  trabalhos: Trabalho[];
  rotulo: string;
  classe: string;
}

/** Como o status do trabalho aparece na coluna "Status do TCC". */
const ROTULO: Record<StatusTrabalho, string> = {
  'Com o professor': 'Em avaliação',
  'Correção solicitada': 'Em correção',
  'Aguardando publicação': 'Aprovado',
  Publicado: 'Concluído',
  Reprovado: 'Reprovado',
  Removido: 'Removido',
};

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

@Component({
  selector: 'app-turmas',
  imports: [FormsModule],
  templateUrl: './turmas.html',
  styleUrl: './turmas.css',
})
export class Turmas implements OnInit {
  private api = inject(EnviosApi);
  private ehNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  classe = classeStatus;

  visao = signal<Visao>('turmas');
  alunos = signal<AlunoOpcao[]>([]);
  trabalhos = signal<Trabalho[]>([]);
  carregando = signal(true);
  erro = signal('');

  busca = signal('');
  turmaFiltro = signal('');
  expandidoId = signal<string | null>(null);

  /** Trabalhos que a pessoa pode ver, agrupados pelo id de cada aluno autor. */
  private porAluno = computed(() => {
    const mapa = new Map<string, Trabalho[]>();
    for (const t of this.trabalhos()) {
      for (const id of t.alunoIds) {
        const lista = mapa.get(id) ?? [];
        lista.push(t);
        mapa.set(id, lista);
      }
    }
    for (const lista of mapa.values()) {
      lista.sort((a, b) => b.ultimoEnvioEm.localeCompare(a.ultimoEnvioEm));
    }
    return mapa;
  });

  turmas = computed<Turma[]>(() => {
    const mapa = new Map<string, Turma>();

    for (const a of this.alunos()) {
      const curso = a.curso ?? 'Sem curso';
      const turma = a.turma ?? 'Sem turma';
      const chave = `${curso}|${turma}`;
      const atual = mapa.get(chave) ?? { chave, curso, turma, alunos: [], comTrabalho: 0, concluidos: 0 };
      atual.alunos.push(a);

      const trabalhos = this.porAluno().get(a.id) ?? [];
      if (trabalhos.length > 0) atual.comTrabalho++;
      if (trabalhos.some((t) => t.status === 'Publicado')) atual.concluidos++;

      mapa.set(chave, atual);
    }

    return [...mapa.values()].sort(
      (x, y) =>
        x.curso.localeCompare(y.curso, 'pt-BR') || x.turma.localeCompare(y.turma, 'pt-BR'),
    );
  });

  linhas = computed<LinhaAluno[]>(() => {
    const termos = normalizar(this.busca()).split(/\s+/).filter(Boolean);
    const filtro = this.turmaFiltro();

    return this.alunos()
      .filter((a) => !filtro || `${a.curso ?? 'Sem curso'}|${a.turma ?? 'Sem turma'}` === filtro)
      .filter((a) => {
        if (termos.length === 0) return true;
        const texto = normalizar([a.nome, a.curso ?? '', a.turma ?? ''].join(' '));
        return termos.every((t) => texto.includes(t));
      })
      .map((a) => {
        const trabalhos = this.porAluno().get(a.id) ?? [];
        const principal = trabalhos[0];
        return {
          aluno: a,
          inicial: a.nome.trim().charAt(0).toUpperCase(),
          trabalhos,
          rotulo: principal ? ROTULO[principal.status] : 'Sem envio',
          classe: principal ? classeStatus(principal.status) : 'etq-removido',
        };
      });
  });

  async ngOnInit() {
    if (!this.ehNavegador) return;
    await this.carregar();
  }

  async carregar() {
    this.carregando.set(true);
    this.erro.set('');

    try {
      const [alunos, trabalhos] = await Promise.all([this.api.alunosOpcoes(), this.api.meus()]);
      this.alunos.set(alunos);
      this.trabalhos.set(trabalhos);
    } catch (erro) {
      this.erro.set(mensagemErro(erro, 'Não foi possível carregar as turmas e os alunos.'));
    } finally {
      this.carregando.set(false);
    }
  }

  trocarVisao(visao: Visao) {
    this.visao.set(visao);
    this.expandidoId.set(null);
  }

  verAlunos(turma: Turma) {
    this.turmaFiltro.set(turma.chave);
    this.busca.set('');
    this.trocarVisao('alunos');
  }

  alternar(id: string) {
    this.expandidoId.set(this.expandidoId() === id ? null : id);
  }

  limparFiltros() {
    this.busca.set('');
    this.turmaFiltro.set('');
  }

  rotuloStatus(status: StatusTrabalho): string {
    return ROTULO[status];
  }

  quando(t: Trabalho): string {
    return `${t.versao > 1 ? 'reenviado' : 'enviado'} ${descreverQuando(t.ultimoEnvioEm)}`;
  }

  rotuloTurma(t: Turma): string {
    return `${t.curso} · ${t.turma}`;
  }

  quantidade(n: number, singular: string, plural: string): string {
    return `${n} ${n === 1 ? singular : plural}`;
  }
}