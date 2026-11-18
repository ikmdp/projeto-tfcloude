import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Conversa } from '../conversa/conversa';
import { ResultadoAnaliseIA, RevisaoIaComponent } from '../revisao-ia/revisao-ia';
import { classeStatus, descreverQuando } from '../servicos/apresentacao';
import { ContadorFila } from '../servicos/contador-fila';
import { DecisaoTrabalho, EnviosApi, Trabalho } from '../servicos/envios-api';
import { mensagemErro } from '../servicos/erros';

type Aba = 'publicacao' | 'professores';

const OBRIGATORIOS: DecisaoTrabalho[] = ['correcao', 'reprovar'];

@Component({
  selector: 'app-avaliacao',
  imports: [FormsModule, Conversa, RevisaoIaComponent],
  templateUrl: './avaliacao.html',
  styleUrl: './avaliacao.css',
})
export class Avaliacao implements OnInit {
  private api = inject(EnviosApi);
  private contador = inject(ContadorFila);
  private ehNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  classe = classeStatus;

  aba = signal<Aba>('publicacao');
  publicacao = signal<Trabalho[]>([]);
  comProfessor = signal<Trabalho[]>([]);
  lista = computed(() => (this.aba() === 'publicacao' ? this.publicacao() : this.comProfessor()));

  carregando = signal(true);
  erro = signal('');
  aviso = signal('');
  baixandoId = signal<string | null>(null);
  conversaId = signal<string | null>(null);
  analisandoId = signal<string | null>(null);
  analisesExtras = signal<Record<string, ResultadoAnaliseIA | null>>({});

  // Painel de decisão
  painelId = signal<string | null>(null);
  painelAcao = signal<DecisaoTrabalho>('publicar');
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
      const [fila, comProfessor] = await Promise.all([
        this.api.fila(),
        this.api.listar('Com o professor'),
      ]);
      this.publicacao.set(fila);
      // Os mais antigos primeiro, como na fila de publicação
      this.comProfessor.set([...comProfessor].reverse());
    } catch (erro) {
      this.erro.set(mensagemErro(erro, 'Não foi possível carregar a fila.'));
    } finally {
      this.carregando.set(false);
    }
  }

  trocarAba(aba: Aba) {
    this.aba.set(aba);
    this.aviso.set('');
    this.conversaId.set(null);
    this.cancelarPainel();
  }

  detalhe(t: Trabalho): string {
    return [t.autor, t.curso, t.turma, t.turno].filter(Boolean).join(' · ');
  }

  responsaveis(t: Trabalho): string {
    return `Orientador(a): ${t.orientador} · Enviado por: ${t.criadoPor}`;
  }

  espera(t: Trabalho): string {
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

  // ---------- Revisão automática por IA ----------
  obterAnaliseIa(t: Trabalho): ResultadoAnaliseIA | null {
    if (t.id in this.analisesExtras()) {
      return this.analisesExtras()[t.id];
    }
    return t.analiseIa ?? null;
  }

  async reanalisarIa(t: Trabalho) {
    if (this.analisandoId()) return;
    this.analisandoId.set(t.id);
    this.erroPainel.set('');

    try {
      const atualizado = await this.api.analisarIa(t.id);
      this.analisesExtras.update((mapa) => ({
        ...mapa,
        [t.id]: atualizado.analiseIa ?? null,
      }));
    } catch (erro) {
      this.erroPainel.set(mensagemErro(erro, 'Não foi possível executar a revisão por IA.'));
    } finally {
      this.analisandoId.set(null);
    }
  }

  incluirComentarioIa(texto: string) {
    this.painelAcao.set('correcao');
    this.erroPainel.set('');
    const atual = this.comentario.trim();
    this.comentario = atual ? `${atual}\n${texto}` : texto;
  }

  // ---------- Decisão ----------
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
        return 'O que precisa ser corrigido?';
      case 'reprovar':
        return 'Motivo da reprovação';
      default:
        return 'Comentário (opcional)';
    }
  }

  dicaPainel(): string {
    switch (this.painelAcao()) {
      case 'publicar':
        return 'Publicar coloca o trabalho no acervo e confirma que o aluno foi aprovado.';
      case 'aprovar':
        return 'O trabalho segue para a fila de publicação da coordenação.';
      case 'correcao':
        return 'O trabalho volta para o aluno corrigir e reenviar. O comentário é obrigatório.';
      default:
        return 'A reprovação é definitiva. O comentário é obrigatório.';
    }
  }

  textoBotao(): string {
    switch (this.painelAcao()) {
      case 'publicar':
        return 'Publicar no acervo';
      case 'aprovar':
        return 'Aprovar';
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
      void this.contador.atualizar();
    } catch (erro) {
      this.erroPainel.set(mensagemErro(erro));
    } finally {
      this.enviando.set(false);
    }
  }

  private mensagemFinal(t: Trabalho, acao: DecisaoTrabalho): string {
    switch (acao) {
      case 'publicar':
        return `"${t.titulo}" foi publicado no acervo. O aluno está aprovado.`;
      case 'aprovar':
        return `"${t.titulo}" foi aprovado e segue para a fila de publicação.`;
      case 'correcao':
        return `"${t.titulo}" foi devolvido para correção.`;
      default:
        return `"${t.titulo}" foi reprovado.`;
    }
  }
}