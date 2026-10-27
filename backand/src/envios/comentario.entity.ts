import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import type { TipoComentario } from './constantes.js';

@Entity('comentarios')
export class Comentario {
  // Número crescente: dá a ordem exata da conversa
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ type: 'varchar', length: 36 })
  envioId: string;

  @Column({ type: 'varchar', length: 36 })
  autorId: string;

  @Column({ type: 'varchar', length: 80 })
  autorNome: string;

  @Column({ type: 'varchar', length: 20 })
  autorPapel: string;

  @Column({ type: 'varchar', length: 20 })
  tipo: TipoComentario;

  @Column({ type: 'varchar', length: 1000 })
  texto: string;

  @CreateDateColumn()
  criadoEm: Date;
}