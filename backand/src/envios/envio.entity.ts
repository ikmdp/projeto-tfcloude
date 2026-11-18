import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { StatusEnvio, TipoEvento } from './constantes.js';
import type { ResultadoAnaliseIA } from './analise-ia.services.js';

export interface EventoEnvio {
  tipo: TipoEvento;
  em: string; // data em formato ISO
  por: string;
  resumo?: string;
}

@Entity('envios')
export class Envio {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 150 })
  titulo: string;

  // Alunos autores: os ids dão acesso ao trabalho, os nomes são para exibir
  @Column({ type: 'simple-json' })
  alunoIds: string[];

  @Column({ type: 'simple-json' })
  alunosNomes: string[];

  // Vêm do cadastro do aluno
  @Column({ type: 'varchar', length: 30 })
  turma: string;

  @Column({ type: 'varchar', length: 20 })
  turno: string;

  @Column({ type: 'varchar', length: 60 })
  curso: string;

  @Column({ type: 'simple-json' })
  palavrasChave: string[];

  @Index()
  @Column({ type: 'varchar', length: 36 })
  orientadorId: string;

  @Column({ type: 'varchar', length: 80 })
  orientadorNome: string;

  // Quem fez o envio (aluno, professor ou coordenação)
  @Index()
  @Column({ type: 'varchar', length: 36 })
  criadoPorId: string;

  @Column({ type: 'varchar', length: 80 })
  criadoPorNome: string;

  @Column({ type: 'varchar', length: 20 })
  criadoPorPapel: string;

  @Index()
  @Column({ type: 'varchar', length: 25 })
  status: StatusEnvio;

  @Column({ type: 'integer', default: 1 })
  versao: number;

  @Column({ type: 'simple-json' })
  historico: EventoEnvio[];

  // Nome do arquivo no disco: sempre um código gerado pelo servidor
  @Column({ type: 'varchar', length: 60 })
  arquivoChave: string;

  // Nome que a pessoa deu ao arquivo (só para exibir e baixar)
  @Column({ type: 'varchar', length: 200 })
  arquivoNome: string;

  @Column({ type: 'integer' })
  arquivoTamanho: number;

  @Column({ type: 'varchar', length: 64 })
  arquivoHash: string;

  // Data do envio mais recente (o original ou o último reenvio)
  @Column({ type: 'datetime' })
  ultimoEnvioEm: Date;

  @Column({ type: 'datetime', nullable: true })
  publicadoEm: Date | null;

  // Sobe a cada alteração: impede que duas pessoas sobrescrevam uma à outra
  @Column({ type: 'integer', default: 0 })
  revisao: number;

  @Column({ type: 'text', nullable: true })
  textoExtraido: string | null;

  @Column({ type: 'simple-json', nullable: true })
  analiseIa: ResultadoAnaliseIA | null;

  @CreateDateColumn()
  enviadoEm: Date;

  @UpdateDateColumn()
  atualizadoEm: Date;
}