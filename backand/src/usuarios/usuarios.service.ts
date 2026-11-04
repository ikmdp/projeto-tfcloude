import { ConflictException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcryptjs from 'bcryptjs';
import { Repository } from 'typeorm';
import { nomeAdmin, slugNome } from './emails.js';
import { gerarToken, hashToken } from './tokens.js';
import { Usuario } from './usuario.entity.js';

// Funciona tanto em módulo ES quanto em CommonJS
const bcrypt: typeof bcryptjs = (bcryptjs as any).default ?? bcryptjs;

@Injectable()
export class UsuariosService implements OnModuleInit {
  private readonly log = new Logger(UsuariosService.name);

  constructor(
    @InjectRepository(Usuario) private readonly repo: Repository<Usuario>,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit() {
    await this.completarContasAntigas();
    await this.garantirAdmin();
  }

  /** Domínio dos e-mails institucionais dos alunos (sem o "@"). */
  get dominio(): string {
    return (this.config.get<string>('DOMINIO_INSTITUCIONAL') ?? 'tfcloude.com')
      .trim()
      .toLowerCase()
      .replace(/^@/, '');
  }

  /** E-mail do administrador principal (o chefe), vindo da configuração do servidor. */
  get emailChefe(): string {
    return (this.config.get<string>('ADMIN_EMAIL') ?? 'admin@gmail.com').trim().toLowerCase();
  }

  buscarPorEmail(email: string): Promise<Usuario | null> {
    return this.repo.findOne({ where: { email: email.trim().toLowerCase() } });
  }

  /** Cria um e-mail institucional livre: ana-lima@..., ana-lima-2@..., ana-lima-3@... */
  async gerarEmailInstitucional(nome: string): Promise<string> {
    const base = slugNome(nome);

    for (let i = 1; i <= 999; i++) {
      const local = i === 1 ? base : `${base}-${i}`;
      const email = `${local}@${this.dominio}`;
      if ((await this.repo.count({ where: { email } })) === 0) return email;
    }
    throw new ConflictException('Não foi possível gerar o e-mail institucional. Tente de novo.');
  }

  /**
   * Cria um link de uso único para a pessoa definir a senha.
   * Devolve o token (para ir no e-mail). No banco fica só o hash.
   */
  async emitirToken(usuario: Usuario, horas: number): Promise<{ token: string; expira: Date }> {
    const token = gerarToken();
    const expira = new Date(Date.now() + horas * 60 * 60 * 1000);

    await this.repo.update(usuario.id, { tokenHash: hashToken(token), tokenExpira: expira });
    return { token, expira };
  }

  /** Contas criadas antes desta etapa já têm senha, então contam como ativadas. */
  private async completarContasAntigas() {
    await this.repo.query(
      `UPDATE "usuarios" SET "ativadoEm" = "criadoEm" WHERE "ativadoEm" IS NULL AND "senhaHash" IS NOT NULL`,
    );
  }

  /** Garante a conta do chefe da coordenação. Ela nunca perde o acesso por engano. */
  private async garantirAdmin() {
    const email = this.emailChefe;
    const nome = nomeAdmin(this.config.get<string>('ADMIN_NOME') ?? 'Chefe');
    const existente = await this.buscarPorEmail(email);

    if (existente) {
      await this.repo.update(existente.id, { papel: 'admin', chefe: true, ativo: true, nome });
      return;
    }

    const senha = this.config.get<string>('ADMIN_SENHA');
    if (!senha || senha.length < 8) {
      this.log.warn(
        'ADMIN_SENHA ausente ou com menos de 8 caracteres no .env: a conta da coordenação não foi criada.',
      );
      return;
    }

    await this.repo.save(
      this.repo.create({
        nome,
        email,
        emailPessoal: null,
        papel: 'admin',
        chefe: true,
        curso: null,
        turma: null,
        turno: null,
        senhaHash: await bcrypt.hash(senha, 12),
        ativo: true,
        ativadoEm: new Date(),
      }),
    );
    this.log.log(`Conta do chefe da coordenação criada: ${email} (${nome})`);
  }
}