import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CursosService } from '../cursos/cursos.service.js';
import { EmailService } from '../email/email.service.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { UsuariosService } from '../usuarios/usuarios.service.js';
import { CriarAlunoDto } from './dto/criar-aluno.dto.js';

const CONVITE_HORAS = 48;

export type Situacao = 'ativo' | 'convite pendente' | 'convite expirado';

export function paraAluno(u: Usuario) {
  let situacao: Situacao;
  if (u.ativadoEm) situacao = 'ativo';
  else if (u.tokenExpira && u.tokenExpira.getTime() > Date.now()) situacao = 'convite pendente';
  else situacao = 'convite expirado';

  return {
    id: u.id,
    nome: u.nome,
    email: u.email,
    curso: u.curso,
    turma: u.turma,
    turno: u.turno,
    situacao,
    cadastradoEm: u.criadoEm,
  };
}

@Injectable()
export class AlunosService {
  constructor(
    @InjectRepository(Usuario) private readonly repo: Repository<Usuario>,
    private readonly usuarios: UsuariosService,
    private readonly email: EmailService,
    private readonly cursos: CursosService,
    private readonly config: ConfigService,
  ) {}

  async listar() {
    const lista = await this.repo.find({
      where: { papel: 'aluno', ativo: true },
      order: { nome: 'ASC' },
    });
    return lista.map(paraAluno);
  }

  /** Lista enxuta para escolher os autores de um trabalho. */
  async opcoes() {
    const lista = await this.repo.find({
      where: { papel: 'aluno', ativo: true },
      order: { nome: 'ASC' },
    });
    return lista.map((a) => ({ id: a.id, nome: a.nome, curso: a.curso, turma: a.turma }));
  }

  async cadastrar(dto: CriarAlunoDto) {
    const emailAdmin = (this.config.get<string>('ADMIN_EMAIL') ?? 'admin@gmail.com')
      .trim()
      .toLowerCase();
    if (dto.email === emailAdmin) {
      throw new BadRequestException('Este e-mail é da coordenação e não pode ser cadastrado como aluno(a).');
    }

    const curso = await this.cursos.resolver(dto.curso);
    let usuario = await this.usuarios.buscarPorEmail(dto.email);

    if (usuario) {
      if (usuario.papel === 'admin') {
        throw new BadRequestException(
          'Este e-mail é da coordenação e não pode ser cadastrado como aluno(a).',
        );
      }
      if (usuario.ativo && usuario.papel === 'aluno') {
        throw new ConflictException('Este e-mail já está cadastrado como aluno(a).');
      }
      if (usuario.ativo && usuario.papel === 'professor') {
        throw new ConflictException('Este e-mail pertence a um professor(a) cadastrado(a).');
      }

      // Era visitante, ou uma conta removida. Vira aluno e a senha antiga é apagada:
      // quem se cadastrou antes com este e-mail não ganha acesso, só o dono do e-mail
      // consegue criar uma senha nova pelo link.
      const novaVersao = usuario.sessaoVersao + 1;
      const dados = {
        nome: dto.nome,
        papel: 'aluno' as const,
        curso,
        turma: dto.turma,
        turno: dto.turno,
        ativo: true,
        ativadoEm: null,
        tokenExpira: null,
        sessaoVersao: novaVersao,
      };
      await this.repo.update(usuario.id, { ...dados, senhaHash: null, tokenHash: null });
      Object.assign(usuario, dados);
    } else {
      try {
        usuario = await this.repo.save(
          this.repo.create({
            nome: dto.nome,
            email: dto.email,
            papel: 'aluno',
            curso,
            turma: dto.turma,
            turno: dto.turno,
            senhaHash: null,
            ativo: true,
            ativadoEm: null,
            tokenHash: null,
            tokenExpira: null,
          }),
        );
      } catch (erro) {
        const codigo = String((erro as { code?: string }).code ?? '');
        if (codigo.startsWith('SQLITE_CONSTRAINT')) {
          throw new ConflictException('Este e-mail já está cadastrado.');
        }
        throw erro;
      }
    }

    return this.enviarConvite(usuario);
  }

  async reenviarConvite(id: string) {
    const usuario = await this.repo.findOne({ where: { id, papel: 'aluno', ativo: true } });
    if (!usuario) throw new NotFoundException('Aluno(a) não encontrado(a).');
    if (usuario.ativadoEm) {
      throw new BadRequestException('Este aluno(a) já criou a senha e ativou a conta.');
    }

    return this.enviarConvite(usuario);
  }

  /** Devolve nome e e-mail, para o registro de atividades. */
  async remover(id: string) {
    const usuario = await this.repo.findOne({ where: { id, papel: 'aluno', ativo: true } });
    if (!usuario) throw new NotFoundException('Aluno(a) não encontrado(a).');

    // Perde o acesso na hora: as sessões abertas deixam de valer
    await this.repo.update(id, {
      ativo: false,
      tokenHash: null,
      tokenExpira: null,
      sessaoVersao: usuario.sessaoVersao + 1,
    });

    return { nome: usuario.nome, email: usuario.email };
  }

  private async enviarConvite(usuario: Usuario) {
    const { token, expira } = await this.usuarios.emitirToken(usuario, CONVITE_HORAS);
    usuario.tokenExpira = expira;

    const enviado = await this.email.enviarConvite(
      usuario.email,
      usuario.nome,
      this.email.link('/ativar-conta', token),
      'aluno(a)',
    );

    return {
      aluno: paraAluno(usuario),
      convite: enviado ? ('enviado' as const) : ('nao_enviado' as const),
    };
  }
}