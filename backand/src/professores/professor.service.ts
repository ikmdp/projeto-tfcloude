import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EmailService } from '../email/email.service.js';
import { ehDoDominio } from '../usuarios/emails.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { UsuariosService } from '../usuarios/usuarios.service.js';
import { CriarProfessorDto } from './dto/criar-professor.dto.js';

const CONVITE_HORAS = 48;

export type Situacao = 'ativo' | 'convite pendente' | 'convite expirado';

export function paraProfessor(u: Usuario) {
  let situacao: Situacao;
  if (u.ativadoEm) situacao = 'ativo';
  else if (u.tokenExpira && u.tokenExpira.getTime() > Date.now()) situacao = 'convite pendente';
  else situacao = 'convite expirado';

  return { id: u.id, nome: u.nome, email: u.email, situacao, cadastradoEm: u.criadoEm };
}

@Injectable()
export class ProfessoresService {
  constructor(
    @InjectRepository(Usuario) private readonly repo: Repository<Usuario>,
    private readonly usuarios: UsuariosService,
    private readonly email: EmailService,
  ) {}

  async listar() {
    const lista = await this.repo.find({
      where: { papel: 'professor', ativo: true },
      order: { nome: 'ASC' },
    });
    return lista.map(paraProfessor);
  }

  async cadastrar(dto: CriarProfessorDto) {
    if (dto.email === this.usuarios.emailChefe) {
      throw new BadRequestException(
        'Este e-mail é da coordenação e não pode ser cadastrado como professor(a).',
      );
    }
    if (ehDoDominio(dto.email, this.usuarios.dominio)) {
      throw new BadRequestException(
        `O domínio @${this.usuarios.dominio} é reservado para os alunos. Use o e-mail do(a) professor(a).`,
      );
    }

    let usuario = await this.usuarios.buscarPorEmail(dto.email);

    if (usuario) {
      if (usuario.papel === 'admin') {
        throw new BadRequestException(
          'Este e-mail é da coordenação e não pode ser cadastrado como professor(a).',
        );
      }
      if (usuario.ativo && usuario.papel === 'professor') {
        throw new ConflictException('Este e-mail já está cadastrado como professor(a).');
      }
      if (usuario.ativo && usuario.papel === 'aluno') {
        throw new ConflictException('Este e-mail pertence a um aluno(a) cadastrado(a).');
      }

      // Era visitante, ou professor removido. Vira professor e a senha antiga é apagada:
      // quem se cadastrou antes com este e-mail não ganha acesso, só o dono do e-mail
      // consegue criar uma senha nova pelo link.
      const novaVersao = usuario.sessaoVersao + 1;
      const dados = {
        nome: dto.nome,
        papel: 'professor' as const,
        emailPessoal: null,
        chefe: false,
        curso: null,
        turma: null,
        turno: null,
        ativadoEm: null,
        ativo: true,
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
            emailPessoal: null,
            papel: 'professor',
            curso: null,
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
    const usuario = await this.repo.findOne({ where: { id, papel: 'professor', ativo: true } });
    if (!usuario) throw new NotFoundException('Professor(a) não encontrado(a).');
    if (usuario.ativadoEm) {
      throw new BadRequestException('Este professor(a) já criou a senha e ativou a conta.');
    }

    return this.enviarConvite(usuario);
  }

  async remover(id: string) {
    const usuario = await this.repo.findOne({ where: { id, papel: 'professor', ativo: true } });
    if (!usuario) throw new NotFoundException('Professor(a) não encontrado(a).');

    // Perde o acesso na hora: as sessões abertas deixam de valer
    await this.repo.update(id, {
      ativo: false,
      tokenHash: null,
      tokenExpira: null,
      sessaoVersao: usuario.sessaoVersao + 1,
    });

    return { nome: usuario.nome, email: usuario.email };
  }

  /**
   * Gera o link de criação de senha. Tenta enviar por e-mail, mas o link também volta na
   * resposta (só a coordenação recebe), para ser repassado por outro meio se o e-mail falhar.
   */
  private async enviarConvite(usuario: Usuario) {
    const { token, expira } = await this.usuarios.emitirToken(usuario, CONVITE_HORAS);
    usuario.tokenExpira = expira;

    const linkConvite = this.email.link('/ativar-conta', token);
    const enviado = await this.email.enviarConvite(usuario.email, usuario.nome, linkConvite);

    return {
      professor: paraProfessor(usuario),
      convite: enviado ? ('enviado' as const) : ('nao_enviado' as const),
      linkConvite,
    };
  }
}