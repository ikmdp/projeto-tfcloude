import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Conversa } from '../conversa/conversa';
import { classeStatus, descreverQuando } from '../servicos/apresentacao';
import { DecisaoTrabalho, EnviosApi, StatusTrabalho, Trabalho } from '../servicos/envios-api';
import { mensagemErro } from '../servicos/erros';
import { Sessao } from '../servicos/sessao';

type Aba = 'avaliar' | 'correcao' | 'andamento' | 'concluidos';

interface DefinicaoAba {
  id: Aba;
  rotulo: string;
}

const CONCLUIDOS: StatusTrabalho[] = ['Publicado', 'Reprovado', 'Removido'];
const COM_CONVERSA: StatusTrabalho[] = [
  'Com o professor',
  'Correção solicitada',
  'Aguardando publicação',
];
const OBRIGATORIOS: DecisaoTrabalho[] = ['correcao', 'reprovar'];

@Component({
  selector: 'app-trabalhos',
  imports: [FormsModule, RouterLink, Conversa],
  templateUrl: './trabalhos.html',
  styleUrls: ['../admin-acervo/admin-acervo.css', './trabalhos.css'],
})
export class Trabalhos implements OnInit {
  private api = inject(EnviosApi);
  private sessao = inject(Sessao);
  private ehNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  readonly usuario = this.sessao.usuario;
  readonly ehProfessor = this.usuario?.papel === 'professor';
  /** Prefixo das rotas: o aluno fica em /aluno, o professor na raiz. */
  readonly base = this.usuario?.papel === 'aluno' ? '/aluno' : '';
  classe = classeStatus;

  readonly abas: DefinicaoAba[] = this.ehProfessor
    ? [
        { id: 'avaliar', rotulo: 'Para avaliar' },
        { id: 'correcao', rotulo: 'Em correção' },
        { id: 'andamento', rotulo: 'Em andamento' },
        { id: 'concluidos', rotulo: 'Concluídos' },
      ]
    : [
        { id: 'correcao', rotulo: 'Em correção' },
        { id: 'andamento', rotulo: 'Em andamento' },
        { id: 'concluidos', rotulo: 'Concluídos' },
      ];

  todos = signal<Trabalho[]>([]);
  carregando = signal(true);
  erro = signal('');
  aviso = signal('');
  baixandoId = signal<string | null>(null);
  conversaId = signal<string | null>(null);

  private escolhida = signal<Aba | null>(null);

  grupos = computed<Record<Aba, Trabalho[]>>(() => {
    const todos = this.todos();
    return {
      avaliar: todos.filter((t) => this.podeAvaliar(t)),
      correcao: todos.filter((t) => t.status === 'Correção solicitada'),
      andamento: todos.filter(
        (t) =>
          (t.status === 'Com o professor' && !this.podeAvaliar(t)) ||
          t.status === 'Aguardando publicação',
      ),
      concluidos: todos.filter((t) => CONCLUIDOS.includes(t.status)),
    };
  });

  /** Enquanto a pessoa não escolhe, abre a primeira aba que tem trabalhos. */
  aba = computed<Aba>(
    () =>
      this.escolhida() ??
      this.abas.find((a) => this.grupos()[a.id].length > 0)?.id ??
      this.abas[0].id,
  );

  lista = computed(() => this.grupos()[this.aba()]);

  // Painel de avaliação (professor)
  painelId = signal<string | null>(null);
  painelAcao = signal<DecisaoTrabalho>('aprovar');
  erroPainel = signal('');
  enviando = signal(false);
  comentario = '';

  async ngOnInit() {
    if (!this.ehNavegador) return;
    await this.carregar();
  }

  async carregar() {
    this.carregando.set(true);
    this.erro.set('');

    try {
      this.todos.set(await this.api.meus());
    } catch (erro) {
      this.erro.set(mensagemErro(erro, 'Não foi possível carregar os trabalhos.'));
    } finally {
      this.carregando.set(false);
    }
  }

  escolher(aba: Aba) {
    this.escolhida.set(aba);
    this.aviso.set('');
    this.conversaId.set(null);
    this.cancelarPainel();
  }

  // ---------- O que cada pessoa pode fazer ----------
  podeAvaliar(t: Trabalho): boolean {
    return (
      this.ehProfessor && t.status === 'Com o professor' && t.orientadorId === this.usuario?.id
    );
  }

  podeCorrigir(t: Trabalho): boolean {
    const eu = this.usuario?.id;
    return (
      t.status === 'Correção solicitada' && !!eu && (t.alunoIds.includes(eu) || t.criadoPorId === eu)
    );
  }

  podeComentar(t: Trabalho): boolean {
    return COM_CONVERSA.includes(t.status);
  }

  // ---------- Textos ----------
  situacao(t: Trabalho): string {
    switch (t.status) {
      case 'Com o professor':
        return this.podeAvaliar(t)
          ? 'Aguardando a sua avaliação.'
          : 'Aguardando a avaliação do professor orientador.';
      case 'Correção solicitada':
        return this.podeCorrigir(t)
          ? 'Leia o comentário e reenvie o trabalho corrigido.'
          : 'Aguardando a correção do aluno.';
      case 'Aguardando publicação':
        return 'Aprovado pelo professor. Aguardando a publicação da coordenação.';
      case 'Publicado':
        return 'Publicado no acervo: o aluno foi aprovado.';
      case 'Reprovado':
        return 'Reprovado. O motivo está na conversa.';
      default:
        return 'Removido do acervo pela coordenação. O motivo está na conversa.';
    }
  }

  vazio(): { titulo: string; dica: string } {
    switch (this.aba()) {
      case 'avaliar':
        return {
          titulo: 'Nenhum trabalho esperando a sua avaliação.',
          dica: 'Quando um aluno seu enviar um trabalho, ele aparece aqui.',
        };
      case 'correcao':
        return {
          titulo: 'Nenhum trabalho em correção.',
          dica: this.ehProfessor
            ? 'Os trabalhos devolvidos para correção aparecem aqui.'
            : 'Quando o professor pedir uma correção, o trabalho aparece aqui.',
        };
      case 'andamento':
        return {
          titulo: 'Nenhum trabalho em andamento.',
          dica: 'Use "Enviar trabalho" para começar.',
        };
      default:
        return {
          titulo: 'Nenhum trabalho concluído.',
          dica: 'Os trabalhos publicados, reprovados ou removidos aparecem aqui.',
        };
    }
  }

  detalhe(t: Trabalho): string {
    return [t.autor, t.curso, t.turma, t.turno].filter(Boolean).join(' · ');
  }

  responsaveis(t: Trabalho): string {
    return `Orientador(a): ${t.orientador} · Enviado por: ${t.criadoPor}`;
  }

  quando(t: Trabalho): string {
    return `${t.versao > 1 ? 'reenviado' : 'enviado'} ${descreverQuando(t.ultimoEnvioEm)}`;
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

  // ---------- Avaliação (professor) ----------
  abrirPainel(t: Trabalho, acao: DecisaoTrabalho) {
    this.conversaId.set(null);
    this.painelId.set(t.id);
    this.painelAcao.set(acao);
    this.comentario = '';
    this.erroPainel.set('');
  }

  cancelarPainel() {
    this.painelId.set(null);
    this.comentario = '';
    this.erroPainel.set('');
  }

  tituloPainel(): string {
    switch (this.painelAcao()) {
      case 'correcao':
        return 'O que o aluno precisa corrigir?';
      case 'reprovar':
        return 'Motivo da reprovação';
      default:
        return 'Comentário (opcional)';
    }
  }

  dicaPainel(): string {
    switch (this.painelAcao()) {
      case 'aprovar':
        return 'O trabalho segue para a coordenação, que publica no acervo.';
      case 'correcao':
        return 'O trabalho volta para o aluno corrigir e reenviar. O comentário é obrigatório.';
      default:
        return 'A reprovação é definitiva. O comentário é obrigatório.';
    }
  }

  textoBotao(): string {
    switch (this.painelAcao()) {
      case 'aprovar':
        return 'Aprovar e enviar à coordenação';
      case 'correcao':
        return 'Devolver para correção';
      default:
        return 'Confirmar reprovação';
    }
  }

  async confirmar(t: Trabalho) {
    if (this.enviando()) return;

    const acao = this.painelAcao();
    const texto = this.comentario.trim();

    if (OBRIGATORIOS.includes(acao) && texto.length < 10) {
      this.erroPainel.set('Escreva o comentário (mínimo de 10 caracteres).');
      return;
    }
    if (texto && texto.length < 10) {
      this.erroPainel.set('O comentário precisa ter pelo menos 10 caracteres, ou deixe em branco.');
      return;
    }

    this.enviando.set(true);
    this.erroPainel.set('');

    try {
      await this.api.decidir(t.id, acao, texto || undefined);
      this.aviso.set(this.mensagemFinal(t, acao));
      this.cancelarPainel();
      await this.carregar();
    } catch (erro) {
      this.erroPainel.set(mensagemErro(erro));
    } finally {
      this.enviando.set(false);
    }
  }

  private mensagemFinal(t: Trabalho, acao: DecisaoTrabalho): string {
    switch (acao) {
      case 'aprovar':
        return `"${t.titulo}" foi aprovado e segue para a coordenação publicar.`;
      case 'correcao':
        return `"${t.titulo}" foi devolvido para correção.`;
      default:
        return `"${t.titulo}" foi reprovado.`;
    }
  }
}