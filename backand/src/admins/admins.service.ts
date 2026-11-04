import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EmailService } from '../email/email.service.js';
import { PADRAO_ADMIN, ehDoDominio, nomeAdmin, semPrefixoAdmin } from '../usuarios/emails.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { UsuariosService } from '../usuarios/usuarios.service.js';
import { CriarAdminDto } from './dto/criar-admin.dto.js';

const CONVITE_HORAS = 48;
const MAX_NOME = 60; // sem o "Adm - "

export type Situacao = 'ativo' | 'convite pendente' | 'convite expirado';

export function paraAdmin(u: Usuario) {
  let situacao: Situacao;
  if (u.ativadoEm) situacao = 'ativo';
  else if (u.tokenExpira && u.tokenExpira.getTime() > Date.now()) situacao = 'convite pendente';
  else situacao = 'convite expirado';

  return {
    id: u.id,
    nome: u.nome,
    email: u.email,
    chefe: u.chefe,
    situacao,
    cadastradoEm: u.criadoEm,
  };
}

@Injectable()
export class AdminsService {
  constructor(
    @InjectRepository(Usuario) private readonly repo: Repository<Usuario>,
    private readonly usuarios: UsuariosService,
    private readonly email: EmailService,
  ) {}

  /** O chefe primeiro, depois os outros em ordem alfabética. */
  async listar() {
    const lista = await this.repo.find({
      where: { papel: 'admin', ativo: true },
      order: { chefe: 'DESC', nome: 'ASC' },
    });
    return lista.map(paraAdmin);
  }

  async cadastrar(dto: CriarAdminDto) {
    const nome = nomeAdmin(dto.nome);
    const semPrefixo = semPrefixoAdmin(nome);

    if (semPrefixo.length < 3) {
      throw new BadRequestException('O nome precisa ter pelo menos 3 letras.');
    }
    if (semPrefixo.length > MAX_NOME) {
      throw new BadRequestException(`O nome pode ter no máximo ${MAX_NOME} caracteres.`);
    }
    if (!PADRAO_ADMIN.test(dto.email)) {
      throw new BadRequestException('O e-mail da coordenação segue o padrão nome.admin@gmail.com.');
    }
    if (ehDoDominio(dto.email, this.usuarios.dominio)) {
      throw new BadRequestException(
        `O domínio @${this.usuarios.dominio} é reservado para os alunos.`,
      );
    }

    let usuario = await this.usuarios.buscarPorEmail(dto.email);

    if (usuario) {
      if (usuario.ativo && usuario.papel === 'admin') {
        throw new ConflictException('Este e-mail já está cadastrado como administrador(a).');
      }
      if (usuario.ativo && usuario.papel !== 'visualizador') {
        throw new ConflictException('Este e-mail já está em uso por outro perfil.');
      }

      // Era visitante, ou administrador removido. A senha antiga é apagada:
      // só o dono do e-mail cria uma nova pelo link.
      const novaVersao = usuario.sessaoVersao + 1;
      const dados = {
        nome,
        papel: 'admin' as const,
        chefe: false,
        emailPessoal: null,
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
            nome,
            email: dto.email,
            emailPessoal: null,
            papel: 'admin',
            chefe: false,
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
    const usuario = await this.repo.findOne({ where: { id, papel: 'admin', ativo: true } });
    if (!usuario) throw new NotFoundException('Administrador(a) não encontrado(a).');
    if (usuario.ativadoEm) {
      throw new BadRequestException('Este administrador(a) já criou a senha e ativou a conta.');
    }

    return this.enviarConvite(usuario);
  }

  /** Devolve nome e e-mail, para o registro de atividades. */
  async remover(id: string) {
    const usuario = await this.repo.findOne({ where: { id, papel: 'admin', ativo: true } });
    if (!usuario) throw new NotFoundException('Administrador(a) não encontrado(a).');
    if (usuario.chefe) {
      throw new BadRequestException('A conta do chefe da coordenação não pode ser removida.');
    }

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
      semPrefixoAdmin(usuario.nome),
      this.email.link('/ativar-conta', token),
      'administrador(a) da coordenação',
    );

    return {
      admin: paraAdmin(usuario),
      convite: enviado ? ('enviado' as const) : ('nao_enviado' as const),
    };
  }
}