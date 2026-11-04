import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export type Papel = 'visualizador' | 'aluno' | 'professor' | 'admin';

@Entity('usuarios')
export class Usuario {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Administradores aparecem como "Adm - Seu nome"
  @Column({ type: 'varchar', length: 80 })
  nome: string;

  // E-mail de ENTRADA no sistema. Para alunos, é o e-mail institucional.
  @Column({ type: 'varchar', length: 120, unique: true })
  email: string;

  // Só alunos: e-mail pessoal, onde chegam o convite e a recuperação de senha
  @Index()
  @Column({ type: 'varchar', length: 120, nullable: true })
  emailPessoal: string | null;

  @Column({ type: 'varchar', length: 20 })
  papel: Papel;

  // Só o administrador principal (o da configuração do servidor)
  @Column({ type: 'boolean', default: false })
  chefe: boolean;

  // Dados do aluno, preenchidos pela coordenação no cadastro
  @Column({ type: 'varchar', length: 60, nullable: true })
  curso: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  turma: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  turno: string | null;

  // select: false => a senha nunca vem junto nas consultas comuns
  @Column({ type: 'varchar', nullable: true, select: false })
  senhaHash: string | null;

  @Column({ type: 'boolean', default: true })
  ativo: boolean;

  // Quando a pessoa criou a própria senha. Vazio = convite ainda não usado.
  @Column({ type: 'datetime', nullable: true })
  ativadoEm: Date | null;

  // Guarda só o hash do link enviado por e-mail, nunca o link em si
  @Column({ type: 'varchar', length: 64, nullable: true, select: false })
  tokenHash: string | null;

  @Column({ type: 'datetime', nullable: true })
  tokenExpira: Date | null;

  // Muda quando o perfil ou a senha mudam: derruba as sessões antigas
  @Column({ type: 'integer', default: 0 })
  sessaoVersao: number;

  @CreateDateColumn()
  criadoEm: Date;
}