import { Component, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Sessao } from '../servicos/sessao';
import {
  DecisaoProfessor,
  DetalheTrabalho,
  Trabalhos,
  classeStatus,
  rotuloEvento,
} from '../servicos/trabalhos';
import { descreverQuando, formatarDataHora } from '../servicos/formatacao';
import { mensagemErro } from '../servicos/erros';

const ROTULO_PAPEL: Record<string, string> = {
  aluno: 'Aluno',
  professor: 'Professor',
  admin: 'Coordenação',
};

@Component({
  selector: 'app-trabalho',
  imports: [FormsModule, RouterLink],
  templateUrl: './trabalho.html',
  styleUrl: './trabalho.css',
})
export class Trabalho implements OnInit {
  private rota = inject(ActivatedRoute);
  private router = inject(Router);
  private sessao = inject(Sessao);
  private trabalhos = inject(Trabalhos);
  private ehNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  readonly ehAluno = this.sessao.usuario?.papel === 'aluno';
  readonly base = this.ehAluno ? '/aluno' : '';
  readonly voltarPara = this.ehAluno ? '/aluno' : '/painel';
  readonly classeStatus = classeStatus;
  readonly rotuloEvento = rotuloEvento;
  readonly formatarDataHora = formatarDataHora;
  readonly descreverQuando = descreverQuando;

  trabalho: DetalheTrabalho | null = null;
  carregando = true;
  erro = '';
  aviso = '';

  // Conversa
  texto = '';
  erroTexto = '';
  enviandoTexto = false;

  // Decisão do professor orientador
  comentarioDecisao = '';
  erroDecisao = '';
  decidindo = false;

  historicoAberto = false;
  baixando = false;

  async ngOnInit() {
    if (!this.ehNavegador) return;
    const id = this.rota.snapshot.paramMap.get('id');
    if (!id) {
      await this.router.navigate([this.voltarPara]);
      return;
    }
    await this.carregar(id);
  }

  private async carregar(id: string) {
    this.carregando = true;
    this.erro = '';
    try {
      this.trabalho = await this.trabalhos.detalhe(id);
    } catch (erro) {
      this.trabalho = null;
      this.erro = mensagemErro(erro, 'Não foi possível abrir este trabalho.');
    } finally {
      this.carregando = false;
    }
  }

  // ---------- O que a pessoa pode fazer ----------

  /** O professor orientador avalia enquanto o trabalho está com ele. */
  get podeDecidir(): boolean {
    const t = this.trabalho;
    const eu = this.sessao.usuario;
    return !!t && !!eu && eu.papel === 'professor' && t.orientadorId === eu.id && t.status === 'Com o professor';
  }

  /** Autor ou quem enviou corrige o que foi devolvido. */
  get podeCorrigir(): boolean {
    const t = this.trabalho;
    const eu = this.sessao.usuario;
    if (!t || !eu || t.status !== 'Correção solicitada') return false;
    if (eu.papel === 'aluno') return t.alunoIds.includes(eu.id);
    return eu.papel === 'professor' && t.criadoPor === eu.nome;
  }

  get aceitaComentarios(): boolean {
    const s = this.trabalho?.status;
    return s === 'Com o professor' || s === 'Correção solicitada' || s === 'Aguardando publicação';
  }

  get mensagemEtapa(): string {
    switch (this.trabalho?.status) {
      case 'Com o professor':
        return this.podeDecidir
          ? 'Este trabalho aguarda a sua avaliação.'
          : 'O professor orientador está avaliando o trabalho.';
      case 'Correção solicitada':
        return 'Foi pedida uma correção. Leia a conversa abaixo e reenvie o PDF corrigido.';
      case 'Aguardando publicação':
        return 'Aprovado pelo professor. A coordenação vai publicar no acervo.';
      case 'Publicado':
        return 'Trabalho publicado no acervo.';
      case 'Reprovado':
        return 'Trabalho reprovado. Veja o motivo na conversa.';
      case 'Removido':
        return 'Trabalho retirado do acervo pela coordenação.';
      default:
        return '';
    }
  }

  rotuloPapel(papel: string): string {
    return ROTULO_PAPEL[papel] ?? papel;
  }

  rotuloTipo(tipo: string): string {
    switch (tipo) {
      case 'correcao':
        return 'Pediu correção';
      case 'reprovacao':
        return 'Reprovou';
      case 'remocao':
        return 'Removeu do acervo';
      default:
        return '';
    }
  }

  formatarTamanho(bytes: number): string {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
  }

  // ---------- Ações ----------

  async baixar() {
    if (!this.trabalho || this.baixando) return;
    this.baixando = true;
    this.aviso = '';
    try {
      await this.trabalhos.baixar(this.trabalho.id, this.trabalho.titulo);
    } catch {
      this.aviso = 'Não foi possível baixar o arquivo. Tente novamente.';
    } finally {
      this.baixando = false;
    }
  }

  async comentar() {
    if (!this.trabalho || this.enviandoTexto) return;

    const texto = this.texto.trim();
    if (texto.length < 2) {
      this.erroTexto = 'Escreva o comentário.';
      return;
    }

    this.enviandoTexto = true;
    this.erroTexto = '';
    try {
      const novo = await this.trabalhos.comentar(this.trabalho.id, texto);
      this.trabalho = { ...this.trabalho, comentarios: [...this.trabalho.comentarios, novo] };
      this.texto = '';
    } catch (erro) {
      this.erroTexto = mensagemErro(erro, 'Não foi possível enviar o comentário.');
    } finally {
      this.enviandoTexto = false;
    }
  }

  async decidir(decisao: DecisaoProfessor) {
    if (!this.trabalho || this.decidindo) return;

    const comentario = this.comentarioDecisao.trim();
    const obrigatorio = decisao !== 'aprovar';

    if (obrigatorio && comentario.length < 10) {
      this.erroDecisao =
        decisao === 'correcao'
          ? 'Descreva o que precisa ser corrigido (mínimo de 10 caracteres).'
          : 'Informe o motivo da reprovação (mínimo de 10 caracteres).';
      return;
    }
    if (!obrigatorio && comentario.length > 0 && comentario.length < 10) {
      this.erroDecisao = 'O comentário precisa ter pelo menos 10 caracteres, ou deixe o campo vazio.';
      return;
    }

    this.decidindo = true;
    this.erroDecisao = '';
    try {
      this.trabalho = await this.trabalhos.decidir(this.trabalho.id, decisao, comentario || undefined);
      this.comentarioDecisao = '';
      this.aviso =
        decisao === 'aprovar'
          ? 'Trabalho aprovado. Agora ele aguarda a publicação pela coordenação.'
          : decisao === 'correcao'
            ? 'Trabalho devolvido ao aluno para correção.'
            : 'Trabalho reprovado.';
    } catch (erro) {
      this.erroDecisao = mensagemErro(erro, 'Não foi possível registrar a decisão.');
    } finally {
      this.decidindo = false;
    }
  }
}
