import { Component, EventEmitter, Input, Output, signal } from '@angular/core';

export interface ErroOrtografico {
  id: string;
  pagina: number;
  categoria: string;
  errado: string;
  correto: string;
  contexto: string;
  explicacao: string;
}

export interface TrechoPlagio {
  id: string;
  pagina: number;
  percentual: number;
  tipo: string;
  fonte: string;
  trecho: string;
}

export interface ResultadoAnaliseIA {
  analisadoEm: string;
  similaridadePercentual: number;
  ortografia: ErroOrtografico[];
  plagio: TrechoPlagio[];
}

@Component({
  selector: 'app-revisao-ia',
  standalone: true,
  templateUrl: './revisao-ia.html',
  styleUrl: './revisao-ia.css',
})
export class RevisaoIaComponent {
  @Input({ required: true }) analise!: ResultadoAnaliseIA | null;
  @Input() carregando = false;

  @Output() solicitarReanalise = new EventEmitter<void>();
  @Output() incluirNoComentario = new EventEmitter<string>();

  abaAtiva = signal<'ortografia' | 'plagio'>('ortografia');
  incluidos = signal<Record<string, boolean>>({});

  get totalOrtografia(): number {
    return this.analise?.ortografia?.length ?? 0;
  }

  get totalPlagio(): number {
    return this.analise?.plagio?.length ?? 0;
  }

  get originalidadePercentual(): number {
    const sim = this.analise?.similaridadePercentual ?? 0;
    return Math.max(0, 100 - sim);
  }

  incluirErro(erro: ErroOrtografico): void {
    const texto = `• [Ortografia - Pág. ${erro.pagina}] Alterar "${erro.errado}" para "${erro.correto}" (${erro.explicacao}).`;
    this.marcarIncluido(erro.id);
    this.incluirNoComentario.emit(texto);
  }

  incluirPlagio(plagio: TrechoPlagio): void {
    const texto = `• [Originalidade - Pág. ${plagio.pagina}] Revisar trecho com ${plagio.percentual}% de similaridade (${plagio.fonte}) e inserir a citação conforme ABNT.`;
    this.marcarIncluido(plagio.id);
    this.incluirNoComentario.emit(texto);
  }

  incluirTodos(): void {
    if (!this.analise) return;
    const linhas: string[] = [];

    for (const e of this.analise.ortografia) {
      if (!this.incluidos()[e.id]) {
        linhas.push(`• [Ortografia - Pág. ${e.pagina}] Alterar "${e.errado}" para "${e.correto}".`);
        this.marcarIncluido(e.id);
      }
    }

    for (const p of this.analise.plagio) {
      if (!this.incluidos()[p.id]) {
        linhas.push(
          `• [Originalidade - Pág. ${p.pagina}] Revisar similaridade de ${p.percentual}% com "${p.fonte}".`,
        );
        this.marcarIncluido(p.id);
      }
    }

    if (linhas.length > 0) {
      this.incluirNoComentario.emit(linhas.join('\n'));
    }
  }

  private marcarIncluido(id: string): void {
    this.incluidos.update((atual) => ({ ...atual, [id]: true }));
  }
}