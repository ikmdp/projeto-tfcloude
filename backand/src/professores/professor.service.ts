import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcryptjs from 'bcryptjs';
import { Repository } from 'typeorm';
import { Usuario } from '../usuarios/usuario.entity.js';
import { UsuariosService } from '../usuarios/usuarios.service.js';
import { CriarProfessorDto } from './dto/criar-professor.dto.js';

// Funciona tanto em módulo ES quanto em CommonJS
const bcrypt: typeof bcryptjs = (bcryptjs as any).default ?? bcryptjs;

export type Situacao = 'ativo';

export function paraProfessor(u: Usuario) {
  return { id: u.id, nome: u.nome, email: u.email, situacao: 'ativo' as Situacao, cadastradoEm: u.criadoEm };
}

@Injectable()
export class ProfessoresService {
  constructor(
    @InjectRepository(Usuario) private readonly repo: Repository<Usuario>,
    private readonly usuarios: UsuariosService,
    private readonly config: ConfigService,
  ) {}

  async listar() {
    const lista = await this.repo.find({
      where: { papel: 'professor', ativo: true },
      order: { nome: 'ASC' },
    });
    return lista.map(paraProfessor);
  }

  async cadastrar(dto: CriarProfessorDto) {
    const emailAdmin = (this.config.get<string>('ADMIN_EMAIL') ?? 'admin@gmail.com')
      .trim()
      .toLowerCase();
    if (dto.email === emailAdmin) {
      throw new BadRequestException(
        'Este e-mail é da coordenação e não pode ser cadastrado como professor(a).',
      );
    }

    let usuario = await this.usuarios.buscarPorEmail(dto.email);
    const senhaPadraoHash = await bcrypt.hash('senha123', 12);

    if (usuario) {
      if (usuario.papel === 'admin') {
        throw new BadRequestException(
          'Este e-mail é da coordenação e não pode ser cadastrado como professor(a).',
        );
      }
      if (usuario.papel === 'professor' && usuario.ativo) {
        throw new ConflictException('Este e-mail já está cadastrado como professor(a).');
      }

      // Atualiza para professor e define a senha padrão 'senha123' imediatamente
      const novaVersao = usuario.sessaoVersao + 1;
      await this.repo.update(usuario.id, {
        nome: dto.nome,
        papel: 'professor',
        curso: null,
        senhaHash: senhaPadraoHash,
        ativadoEm: new Date(),
        ativo: true,
        tokenHash: null,
        tokenExpira: null,
        sessaoVersao: novaVersao,
      });
      Object.assign(usuario, {
        nome: dto.nome,
        papel: 'professor',
        curso: null,
        ativadoEm: new Date(),
        ativo: true,
        tokenExpira: null,
        sessaoVersao: novaVersao,
      });
    } else {
      try {
        usuario = await this.repo.save(
          this.repo.create({
            nome: dto.nome,
            email: dto.email,
            papel: 'professor',
            curso: null,
            senhaHash: senhaPadraoHash,
            ativo: true,
            ativadoEm: new Date(),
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

    return {
      professor: paraProfessor(usuario),
      mensagem: 'Professor(a) cadastrado(a) com sucesso. A senha padrão de acesso é: senha123',
    };
  }

  async reenviarConvite(id: string) {
    const usuario = await this.repo.findOne({ where: { id, papel: 'professor', ativo: true } });
    if (!usuario) throw new NotFoundException('Professor(a) não encontrado(a).');
    
    return {
      mensagem: 'O(A) professor(a) já possui acesso direto com a senha padrão (senha123).',
    };
  }

  async remover(id: string) {
    const usuario = await this.repo.findOne({ where: { id, papel: 'professor', ativo: true } });
    if (!usuario) throw new NotFoundException('Professor(a) não encontrado(a).');

    await this.repo.update(id, {
      ativo: false,
      tokenHash: null,
      tokenExpira: null,
      sessaoVersao: usuario.sessaoVersao + 1,
    });
    return { nome: usuario.nome, email: usuario.email };
  }
}