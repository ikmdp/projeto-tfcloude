import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { CursosService } from '../cursos/cursos.service.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { AnaliseIaService } from './analise-ia.services.js';
import { ArmazenamentoService } from './armazenamento.service.js';
import { Comentario } from './comentario.entity.js';
import type { Decisao, StatusEnvio, TipoComentario, TipoEvento } from './constantes.js';
import { ConsultaAcervoDto } from './dto/consulta-acervo.dto.js';
import { CriarEnvioDto } from './dto/criar-envio.dto.js';
import { DadosEnvioDto } from './dto/dados-envio.dto.js';
import { DecisaoDto } from './dto/decisao.dto.js';
import { EditarEnvioDto } from './dto/editar-envio.dto.js';
import { Envio } from './envio.entity.js';

// Etapas em que o trabalho ainda está em andamento (aceitam comentários)
const ETAPAS_ATIVAS: StatusEnvio[] = [
  'Com o professor',
  'Correção solicitada',
  'Aguardando publicação',
];

const DESTINO: Record<
  Decisao,
  { status: StatusEnvio; evento: TipoEvento; comentario: TipoComentario }
> = {
  aprovar: { status: 'Aguardando publicação', evento: 'aprovado', comentario: 'comentario' },
  correcao: { status: 'Correção solicitada', evento: 'correcao', comentario: 'correcao' },
  reprovar: { status: 'Reprovado', evento: 'reprovado', comentario: 'reprovacao' },
  publicar: { status: 'Publicado', evento: 'publicado', comentario: 'comentario' },
};

/** Tira acentos e maiúsculas: "José" e "jose" contam como iguais. */
function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** "Ana", "Ana e Bruno" ou "Ana, Bruno e Carla". */
function juntarAlunos(nomes: string[]): string {
  if (nomes.length <= 2) return nomes.join(' e ');
  return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`;
}

/** Limpa o nome que a pessoa deu ao arquivo, para exibir e baixar. */
function nomeSeguro(original: string): string {
  let nome = original;

  // Alguns navegadores mandam o nome em outra codificação e os acentos quebram
  if (/^[\u0000-\u00ff]*$/.test(original)) {
    const convertido = Buffer.from(original, 'latin1').toString('utf8');
    if (!convertido.includes('\uFFFD')) nome = convertido;
  }

  nome = nome
    .replace(/[\u0000-\u001f\u007f"\\/:*?<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!nome) nome = 'trabalho.pdf';
  if (!nome.toLowerCase().endsWith('.pdf')) nome = `${nome}.pdf`;
  return nome.slice(-150);
}

function paraResumo(e: Envio) {
  return {
    id: e.id,
    titulo: e.titulo,
    alunos: e.alunosNomes,
    alunoIds: e.alunoIds,
    autor: juntarAlunos(e.alunosNomes),
    turma: e.turma,
    turno: e.turno,
    curso: e.curso,
    orientadorId: e.orientadorId,
    orientador: e.orientadorNome,
    criadoPor: e.criadoPorNome,
    criadoPorId: e.criadoPorId,
    palavrasChave: e.palavrasChave,
    status: e.status,
    versao: e.versao,
    arquivo: { nome: e.arquivoNome, tamanho: e.arquivoTamanho },
    enviadoEm: e.enviadoEm,
    ultimoEnvioEm: e.ultimoEnvioEm,
    publicadoEm: e.publicadoEm,
    atualizadoEm: e.atualizadoEm,
    analiseIa: e.analiseIa ?? null,
  };
}

function paraComentario(c: Comentario) {
  return {
    id: c.id,
    autor: c.autorNome,
    papel: c.autorPapel,
    tipo: c.tipo,
    texto: c.texto,
    em: c.criadoEm,
  };
}

/** O que o acervo mostra: sem comentários, histórico nem quem enviou. */
function paraAcervo(e: Envio) {
  return {
    id: e.id,
    titulo: e.titulo,
    alunos: e.alunosNomes,
    autor: juntarAlunos(e.alunosNomes),
    curso: e.curso,
    turma: e.turma,
    turno: e.turno,
    orientador: e.orientadorNome,
    palavrasChave: e.palavrasChave,
    ano: new Date(e.publicadoEm ?? e.enviadoEm).getFullYear(),
    tamanho: e.arquivoTamanho,
  };
}

@Injectable()
export class EnviosService {
  constructor(
    @InjectRepository(Envio) private readonly repo: Repository<Envio>,
    @InjectRepository(Comentario) private readonly comentarios: Repository<Comentario>,
    @InjectRepository(Usuario) private readonly usuarios: Repository<Usuario>,
    private readonly arquivos: ArmazenamentoService,
    private readonly cursos: CursosService,
    private readonly ia: AnaliseIaService,
  ) {}

  // ---------- Quem pode o quê ----------

  /** Autor, quem enviou ou professor orientador. */
  private relacionado(usuario: Usuario, envio: Envio): boolean {
    return (
      envio.criadoPorId === usuario.id ||
      envio.orientadorId === usuario.id ||
      envio.alunoIds.includes(usuario.id)
    );
  }

  private podeVer(usuario: Usuario, envio: Envio): boolean {
    if (usuario.papel === 'admin') return true;
    if (usuario.papel === 'visualizador') return false;
    return this.relacionado(usuario, envio);
  }

  /** Corrige quem enviou, os alunos autores e a coordenação. O orientador só comenta e decide. */
  private podeReenviar(usuario: Usuario, envio: Envio): boolean {
    if (usuario.papel === 'admin') return true;
    if (usuario.papel === 'visualizador') return false;
    return envio.criadoPorId === usuario.id || envio.alunoIds.includes(usuario.id);
  }

  // ---------- Envio e correção ----------

  async criar(usuario: Usuario, dto: CriarEnvioDto, arquivo?: Express.Multer.File) {
    if (!arquivo) throw new BadRequestException('Anexe o arquivo do trabalho em PDF.');

    const orientador = await this.buscarProfessor(dto.orientadorId);
    const autores = await this.resolverAutores(usuario, dto.alunoIds ?? []);
    const base = autores[0];
    const salvo = await this.arquivos.salvar(arquivo);
    const agora = new Date();

    // Quem não é aluno já avaliou o trabalho: ele vai direto para a coordenação publicar
    const status: StatusEnvio =
      usuario.papel === 'aluno' ? 'Com o professor' : 'Aguardando publicação';

    try {
      const criado = await this.repo.save(
        this.repo.create({
          titulo: dto.titulo,
          alunoIds: autores.map((a) => a.id),
          alunosNomes: autores.map((a) => a.nome),
          turma: base.turma ?? '',
          turno: base.turno ?? '',
          curso: base.curso ?? '',
          palavrasChave: this.limparPalavras(dto.palavrasChave),
          orientadorId: orientador.id,
          orientadorNome: orientador.nome,
          criadoPorId: usuario.id,
          criadoPorNome: usuario.nome,
          criadoPorPapel: usuario.papel,
          status,
          versao: 1,
          historico: [{ tipo: 'enviado', em: agora.toISOString(), por: usuario.nome }],
          arquivoChave: salvo.chave,
          arquivoNome: nomeSeguro(arquivo.originalname),
          arquivoTamanho: salvo.tamanho,
          arquivoHash: salvo.hash,
          ultimoEnvioEm: agora,
          publicadoEm: null,
          revisao: 0,
        }),
      );

      await this.executarAnaliseSilenciosa(criado.id);
      return await this.detalhe(usuario, criado.id);
    } catch (erro) {
      // Não deixa PDF solto no disco se o registro não foi criado
      await this.arquivos.remover(salvo.chave);
      throw erro;
    }
  }

  /** Corrige o trabalho devolvido e reenvia. */
  async reenviar(usuario: Usuario, id: string, dto: DadosEnvioDto, arquivo?: Express.Multer.File) {
    if (!arquivo) throw new BadRequestException('Anexe a versão corrigida do trabalho em PDF.');

    const atual = await this.obterOuFalhar(id);
    if (!this.podeReenviar(usuario, atual)) throw new NotFoundException('Trabalho não encontrado.');
    if (atual.status !== 'Correção solicitada') {
      throw new ConflictException('Este trabalho não está esperando correções.');
    }

    const orientador = await this.escolherOrientador(dto.orientadorId, atual);
    const novo = await this.arquivos.salvar(arquivo);
    let chaveAntiga = '';

    try {
      await this.modificar(id, (e) => {
        if (e.status !== 'Correção solicitada') {
          throw new ConflictException('Este trabalho não está esperando correções.');
        }

        chaveAntiga = e.arquivoChave;
        e.titulo = dto.titulo;
        e.palavrasChave = this.limparPalavras(dto.palavrasChave);
        e.orientadorId = orientador.id;
        e.orientadorNome = orientador.nome;
        e.arquivoChave = novo.chave;
        e.arquivoNome = nomeSeguro(arquivo.originalname);
        e.arquivoTamanho = novo.tamanho;
        e.arquivoHash = novo.hash;
        e.versao += 1;
        e.status = usuario.papel === 'aluno' ? 'Com o professor' : 'Aguardando publicação';
        e.ultimoEnvioEm = new Date();
        this.registrar(e, 'reenviado', usuario.nome);
      });
    } catch (erro) {
      await this.arquivos.remover(novo.chave);
      throw erro;
    }

    // O PDF antigo só some depois que o novo foi aceito
    await this.arquivos.remover(chaveAntiga);
    await this.executarAnaliseSilenciosa(id);
    return this.detalhe(usuario, id);
  }

  // ---------- Avaliação (professor e coordenação) ----------

  async decidir(usuario: Usuario, id: string, dto: DecisaoDto) {
    const atual = await this.obterOuFalhar(id);
    const ehAdmin = usuario.papel === 'admin';
    const ehOrientador = usuario.papel === 'professor' && atual.orientadorId === usuario.id;

    if (!ehAdmin && !ehOrientador) throw new NotFoundException('Trabalho não encontrado.');
    if (dto.decisao === 'publicar' && !ehAdmin) {
      throw new ForbiddenException('Só a coordenação publica trabalhos no acervo.');
    }

    const destino = DESTINO[dto.decisao];
    const abertos: StatusEnvio[] = ehAdmin
      ? ['Com o professor', 'Aguardando publicação']
      : ['Com o professor'];

    await this.modificar(id, (e) => {
      if (!abertos.includes(e.status)) {
        throw new ConflictException('Este trabalho não está nesta etapa de avaliação.');
      }
      if (dto.decisao === 'aprovar' && e.status !== 'Com o professor') {
        throw new ConflictException('Este trabalho já foi aprovado pelo professor.');
      }

      e.status = destino.status;
      if (dto.decisao === 'publicar') e.publicadoEm = new Date();
      this.registrar(e, destino.evento, usuario.nome);
    });

    if (dto.comentario) {
      await this.salvarComentario(id, usuario, destino.comentario, dto.comentario);
    }
    return this.detalhe(usuario, id);
  }

  async analisarIa(usuario: Usuario, id: string) {
    const envio = await this.obterOuFalhar(id);
    const ehAdmin = usuario.papel === 'admin';
    const ehOrientador = usuario.papel === 'professor' && envio.orientadorId === usuario.id;

    if (!ehAdmin && !ehOrientador) throw new NotFoundException('Trabalho não encontrado.');

    await this.executarAnaliseSilenciosa(id, true);
    return this.detalhe(usuario, id);
  }

  async comentar(usuario: Usuario, id: string, texto: string) {
    const envio = await this.obterOuFalhar(id);
    if (!this.podeVer(usuario, envio)) throw new NotFoundException('Trabalho não encontrado.');
    if (!ETAPAS_ATIVAS.includes(envio.status)) {
      throw new ConflictException('Este trabalho não aceita novos comentários.');
    }

    return paraComentario(await this.salvarComentario(id, usuario, 'comentario', texto));
  }

  // ---------- Gestão do acervo (coordenação) ----------

  async listar(status?: StatusEnvio) {
    const lista = await this.repo.find({
      where: status ? { status } : {},
      order: { ultimoEnvioEm: 'DESC' },
    });
    return lista.map(paraResumo);
  }

  /** Fila da coordenação: trabalhos aprovados pelo professor, do mais antigo ao mais novo. */
  async fila() {
    const lista = await this.repo.find({
      where: { status: 'Aguardando publicação' },
      order: { ultimoEnvioEm: 'ASC' },
    });
    return lista.map(paraResumo);
  }

  /** Corrige os dados de um trabalho que já está no acervo. */
  async editar(id: string, admin: Usuario, dto: EditarEnvioDto) {
    const atual = await this.obterOuFalhar(id);
    const curso = await this.cursos.resolver(dto.curso, atual.curso);
    const orientador = await this.escolherOrientador(dto.orientadorId, atual);
    const autores = await this.alunosParaEdicao(dto.alunoIds, atual);
    const palavras = this.limparPalavras(dto.palavrasChave);
    const turma = dto.turma;

    await this.modificar(id, (e) => {
      if (e.status !== 'Publicado') {
        throw new ConflictException('Só dá para editar trabalhos que estão no acervo.');
      }

      const ids = autores.map((a) => a.id);
      const mudou: string[] = [];
      if (dto.titulo !== e.titulo) mudou.push('título');
      if (ids.join('|') !== e.alunoIds.join('|')) mudou.push('alunos');
      if (turma !== e.turma) mudou.push('turma');
      if (dto.turno !== e.turno) mudou.push('turno');
      if (curso !== e.curso) mudou.push('curso');
      if (orientador.id !== e.orientadorId) mudou.push('orientador');
      if (palavras.join('|') !== e.palavrasChave.join('|')) mudou.push('palavras-chave');

      if (mudou.length === 0) throw new BadRequestException('Nenhuma alteração foi feita.');

      e.titulo = dto.titulo;
      e.alunoIds = ids;
      e.alunosNomes = autores.map((a) => a.nome);
      e.turma = turma;
      e.turno = dto.turno;
      e.curso = curso;
      e.orientadorId = orientador.id;
      e.orientadorNome = orientador.nome;
      e.palavrasChave = palavras;
      this.registrar(e, 'editado', admin.nome, `Alterou: ${mudou.join(', ')}`);
    });
    return this.detalhe(admin, id);
  }

  /** Tira um trabalho do acervo, com o motivo. O PDF continua guardado. */
  async removerDoAcervo(id: string, admin: Usuario, motivo: string) {
    await this.modificar(id, (e) => {
      if (e.status !== 'Publicado') {
        throw new ConflictException('Só dá para remover trabalhos que estão no acervo.');
      }
      e.status = 'Removido';
      this.registrar(e, 'removido', admin.nome);
    });
    await this.salvarComentario(id, admin, 'remocao', motivo);
    return this.detalhe(admin, id);
  }

  async restaurar(id: string, admin: Usuario) {
    await this.modificar(id, (e) => {
      if (e.status !== 'Removido') {
        throw new ConflictException('Este trabalho não foi removido do acervo.');
      }
      e.status = 'Publicado';
      this.registrar(e, 'restaurado', admin.nome);
    });
    return this.detalhe(admin, id);
  }

  // ---------- Consultas ----------

  /** Trabalhos em que a pessoa é autora, orientadora ou quem enviou. */
  async meus(usuario: Usuario, status?: StatusEnvio) {
    const todos = await this.repo.find({ order: { ultimoEnvioEm: 'DESC' } });
    return todos
      .filter((e) => this.relacionado(usuario, e) && (!status || e.status === status))
      .map(paraResumo);
  }

  async orientadores() {
    const lista = await this.usuarios.find({
      where: { papel: 'professor', ativo: true },
      order: { nome: 'ASC' },
    });
    return lista.map((p) => ({ id: p.id, nome: p.nome }));
  }

  async detalhe(usuario: Usuario, id: string) {
    const envio = await this.obterOuFalhar(id);
    if (!this.podeVer(usuario, envio)) throw new NotFoundException('Trabalho não encontrado.');

    const conversa = await this.comentarios.find({
      where: { envioId: id },
      order: { id: 'ASC' },
    });
    return {
      ...paraResumo(envio),
      historico: envio.historico,
      comentarios: conversa.map(paraComentario),
    };
  }

  /** Trabalhos publicados. A busca ignora acentos e maiúsculas. */
  async acervo(consulta: ConsultaAcervoDto) {
    const publicados = await this.repo.find({
      where: { status: 'Publicado' },
      order: { publicadoEm: 'DESC' },
    });
    const termos = normalizar(consulta.q ?? '')
      .split(/\s+/)
      .filter(Boolean);

    return publicados
      .filter((e) => {
        if (consulta.curso && e.curso !== consulta.curso) return false;
        if (termos.length === 0) return true;

        const texto = normalizar(
          [
            e.titulo,
            ...e.alunosNomes,
            e.curso,
            e.turma,
            e.orientadorNome,
            String(new Date(e.publicadoEm ?? e.enviadoEm).getFullYear()),
            ...e.palavrasChave,
          ].join(' '),
        );
        return termos.every((t) => texto.includes(t));
      })
      .map(paraAcervo);
  }

  /** Publicado: qualquer pessoa logada. Os demais: só a coordenação e quem participa do trabalho. */
  async abrirArquivo(usuario: Usuario, id: string) {
    const envio = await this.obterOuFalhar(id);
    if (envio.status !== 'Publicado' && !this.podeVer(usuario, envio)) {
      throw new NotFoundException('Trabalho não encontrado.');
    }

    const { stream, tamanho } = await this.arquivos.abrir(envio.arquivoChave);
    return { stream, tamanho, nome: envio.arquivoNome };
  }

  // ---------- Internos ----------

  private async executarAnaliseSilenciosa(id: string, lancarErro = false): Promise<void> {
    try {
      const envio = await this.obterOuFalhar(id);
      const { stream } = await this.arquivos.abrir(envio.arquivoChave);
      const texto = await this.ia.extrairTextoDeStream(stream);

      const publicados = await this.repo.find({ where: { status: 'Publicado' } });
      const acervo = publicados
        .filter((p) => p.id !== id && p.textoExtraido)
        .map((p) => ({
          id: p.id,
          titulo: p.titulo,
          autor: juntarAlunos(p.alunosNomes),
          ano: new Date(p.publicadoEm ?? p.enviadoEm).getFullYear(),
          textoExtraido: p.textoExtraido!,
        }));

      const analiseIa = await this.ia.analisarTexto(texto, acervo);
      await this.repo.update({ id }, { textoExtraido: texto, analiseIa });
    } catch (erro) {
      if (lancarErro) throw erro;
    }
  }

  private async obterOuFalhar(id: string): Promise<Envio> {
    const envio = await this.repo.findOne({ where: { id } });
    if (!envio) throw new NotFoundException('Trabalho não encontrado.');
    return envio;
  }

  /**
   * Altera um trabalho com segurança. Antes de gravar, "reserva a vez" pela revisão:
   * se outra pessoa mexeu no trabalho no meio do caminho, só uma das duas alterações passa.
   */
  private async modificar(id: string, aplicar: (envio: Envio) => void): Promise<Envio> {
    const envio = await this.obterOuFalhar(id);
    const antes = envio.revisao;

    aplicar(envio); // pode recusar com erro

    const reserva = await this.repo.update({ id, revisao: antes }, { revisao: antes + 1 });
    if (reserva.affected !== 1) {
      throw new ConflictException(
        'Este trabalho acabou de ser alterado por outra pessoa. Atualize a página e tente de novo.',
      );
    }

    envio.revisao = antes + 1;
    return this.repo.save(envio);
  }

  private registrar(envio: Envio, tipo: TipoEvento, por: string, resumo?: string) {
    envio.historico = [
      ...envio.historico,
      { tipo, em: new Date().toISOString(), por, ...(resumo ? { resumo } : {}) },
    ];
  }

  private salvarComentario(
    envioId: string,
    autor: Usuario,
    tipo: TipoComentario,
    texto: string,
  ): Promise<Comentario> {
    return this.comentarios.save(
      this.comentarios.create({
        envioId,
        autorId: autor.id,
        autorNome: autor.nome,
        autorPapel: autor.papel,
        tipo,
        texto,
      }),
    );
  }

  /** Tira repetições (ignorando acento e maiúscula), mantendo a ordem. */
  private limparPalavras(lista: string[]): string[] {
    const resultado: string[] = [];
    for (const palavra of lista) {
      if (!resultado.some((p) => normalizar(p) === normalizar(palavra))) resultado.push(palavra);
    }
    return resultado;
  }

  /**
   * Aluno: ele mesmo mais os colegas escolhidos. Professor ou coordenação: os alunos escolhidos.
   * Todos precisam ser alunos cadastrados e ativos.
   */
  private async resolverAutores(usuario: Usuario, ids: string[]): Promise<Usuario[]> {
    let unicos = [...new Set(ids)];

    if (usuario.papel === 'aluno') {
      unicos = [usuario.id, ...unicos.filter((i) => i !== usuario.id)];
    } else if (unicos.length === 0) {
      throw new BadRequestException('Selecione pelo menos um aluno autor do trabalho.');
    }
    if (unicos.length > 6) {
      throw new BadRequestException('O trabalho pode ter no máximo 6 alunos.');
    }

    const alunos = await this.usuarios.find({
      where: { id: In(unicos), papel: 'aluno', ativo: true },
    });
    if (alunos.length !== unicos.length) {
      throw new BadRequestException('Selecione apenas alunos cadastrados.');
    }

    const porId = new Map(alunos.map((a) => [a.id, a]));
    return unicos.map((id) => porId.get(id)!);
  }

  /** Na edição, quem já era autor continua valendo mesmo que a conta tenha sido removida depois. */
  private async alunosParaEdicao(ids: string[], atual: Envio): Promise<Usuario[]> {
    const unicos = [...new Set(ids)];
    const alunos = await this.usuarios.find({ where: { id: In(unicos), papel: 'aluno' } });

    const validos = alunos.filter((a) => a.ativo || atual.alunoIds.includes(a.id));
    if (validos.length !== unicos.length) {
      throw new BadRequestException('Selecione apenas alunos cadastrados.');
    }

    const porId = new Map(validos.map((a) => [a.id, a]));
    return unicos.map((id) => porId.get(id)!);
  }

  /** O orientador precisa ser um professor ativo. */
  private async buscarProfessor(id: string): Promise<{ id: string; nome: string }> {
    const professor = await this.usuarios.findOne({
      where: { id, papel: 'professor', ativo: true },
    });
    if (!professor) throw new BadRequestException('Selecione um professor orientador(a) cadastrado.');
    return { id: professor.id, nome: professor.nome };
  }

  /** Mantém o orientador que o trabalho já tinha, mesmo que ele tenha sido removido depois. */
  private async escolherOrientador(id: string, atual: Envio): Promise<{ id: string; nome: string }> {
    if (id === atual.orientadorId) {
      return { id: atual.orientadorId, nome: atual.orientadorNome };
    }
    return this.buscarProfessor(id);
  }
}