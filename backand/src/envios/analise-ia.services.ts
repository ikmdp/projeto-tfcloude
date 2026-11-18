import { Injectable } from '@nestjs/common';
import { createRequire } from 'module';
import { Readable } from 'stream';

const require = createRequire(import.meta.url);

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

export interface TrabalhoAcervoTexto {
  id: string;
  titulo: string;
  autor: string;
  ano: number;
  textoExtraido: string;
}

@Injectable()
export class AnaliseIaService {
  /** Converte o stream retornado pelo ArmazenamentoService em Buffer e extrai o texto do PDF. */
  async extrairTextoDeStream(stream: Readable): Promise<string> {
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const buffer = Buffer.concat(chunks);

    const mod = require('pdf-parse');
    let textoBruto = '';

    if (typeof mod.PDFParse === 'function') {
      const parser = new mod.PDFParse({ data: buffer });
      const dados = await parser.getText();
      textoBruto = dados?.text ?? '';
      if (typeof parser.destroy === 'function') await parser.destroy();
    } else {
      const parserFn = typeof mod === 'function' ? mod : mod.default;
      const dados = await parserFn(buffer);
      textoBruto = dados?.text ?? '';
    }

    return String(textoBruto).replace(/\s+/g, ' ').trim();
  }

  /** Verifica ortografia e gramática via LanguageTool API (gratuita, PT-BR, sem chave). */
  async verificarOrtografia(texto: string): Promise<ErroOrtografico[]> {
    const trecho = texto.slice(0, 15000);
    if (!trecho) return [];

    const params = new URLSearchParams();
    params.append('text', trecho);
    params.append('language', 'pt-BR');

    const resp = await fetch('https://api.languagetool.org/v2/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });

    if (!resp.ok) {
      return [];
    }

    const data = await resp.json();

    return (data.matches || []).slice(0, 20).map((m: any, idx: number) => {
      const errado = trecho.slice(m.offset, m.offset + m.length);
      const sugestao = m.replacements?.[0]?.value || '(revisar trecho)';
      return {
        id: `ort-${idx + 1}`,
        pagina: Math.max(1, Math.ceil((m.offset + 1) / 2500)),
        categoria: m.rule?.category?.name || 'Gramática',
        errado,
        correto: sugestao,
        contexto: m.context?.text || errado,
        explicacao: m.message,
      };
    });
  }

  private gerarShingles(texto: string, tamanho = 5): Set<string> {
    const palavras = texto
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .filter(Boolean);

    const set = new Set<string>();
    for (let i = 0; i <= palavras.length - tamanho; i++) {
      set.add(palavras.slice(i, i + tamanho).join(' '));
    }
    return set;
  }

  /** Compara com trabalhos já publicados no acervo (similaridade de Jaccard em 5-grams). */
  compararComAcervo(
    textoNovo: string,
    trabalhosAcervo: TrabalhoAcervoTexto[] = [],
  ): { percentual: number; fontes: TrechoPlagio[] } {
    const shinglesNovo = this.gerarShingles(textoNovo);
    if (shinglesNovo.size === 0) return { percentual: 0, fontes: [] };

    const fontes: TrechoPlagio[] = [];
    let maiorSimilaridade = 0;

    for (const trab of trabalhosAcervo) {
      if (!trab.textoExtraido) continue;
      const shinglesAntigo = this.gerarShingles(trab.textoExtraido);
      if (shinglesAntigo.size === 0) continue;

      let intersecao = 0;
      for (const s of shinglesNovo) {
        if (shinglesAntigo.has(s)) intersecao++;
      }

      const percentual = Math.round((intersecao / shinglesNovo.size) * 100);
      if (percentual >= 5) {
        maiorSimilaridade = Math.max(maiorSimilaridade, percentual);
        fontes.push({
          id: `plg-int-${trab.id}`,
          pagina: 1,
          percentual,
          tipo: 'Acervo TFCloud',
          fonte: `${trab.titulo} (${trab.autor}, ${trab.ano})`,
          trecho: 'Trechos sequenciais idênticos identificados na comparação com o acervo interno.',
        });
      }
    }

    return { percentual: maiorSimilaridade, fontes };
  }

  /** Detecta citações diretas longas entre aspas sem referência ABNT (AUTOR, ano). */
  verificarCitacoesSemFonte(texto: string): TrechoPlagio[] {
    const alertas: TrechoPlagio[] = [];
    const regexAspas = /[“"]([^”"]{120,500})[”"](?!\s*\([A-ZÁÉÍÓÚÂÊÔÃÕÇ]{2,})/g;
    let match: RegExpExecArray | null;
    let idx = 1;

    while ((match = regexAspas.exec(texto)) !== null && alertas.length < 5) {
      alertas.push({
        id: `plg-abnt-${idx++}`,
        pagina: Math.max(1, Math.ceil((match.index + 1) / 2500)),
        percentual: 8,
        tipo: 'Citação sem fonte ABNT',
        fonte: 'Trecho entre aspas sem referência (AUTOR, ano)',
        trecho: match[1].trim(),
      });
    }

    return alertas;
  }

  /** Executa a verificação completa de ortografia + originalidade. */
  async analisarTexto(
    texto: string,
    trabalhosAcervo: TrabalhoAcervoTexto[] = [],
  ): Promise<ResultadoAnaliseIA> {
    const [ortografia, interno] = await Promise.all([
      this.verificarOrtografia(texto),
      Promise.resolve(this.compararComAcervo(texto, trabalhosAcervo)),
    ]);

    const alertasAbnt = this.verificarCitacoesSemFonte(texto);
    const fontesPlagio = [...interno.fontes, ...alertasAbnt];
    const similaridadeTotal = Math.min(
      100,
      interno.percentual + alertasAbnt.reduce((acc, a) => acc + a.percentual, 0),
    );

    return {
      analisadoEm: new Date().toISOString(),
      similaridadePercentual: similaridadeTotal,
      ortografia,
      plagio: fontesPlagio,
    };
  }
}