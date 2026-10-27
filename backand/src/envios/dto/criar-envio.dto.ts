import { Transform } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsOptional, IsUUID } from 'class-validator';
import { DadosEnvioDto } from './dados-envio.dto.js';
import { lerLista } from './listas.js';

export class CriarEnvioDto extends DadosEnvioDto {
  /**
   * Aluno: os colegas do grupo (ele mesmo entra sozinho).
   * Professor ou coordenação: todos os alunos autores (pelo menos um).
   */
  @IsOptional()
  @Transform(lerLista)
  @IsArray({ message: 'Lista de alunos inválida.' })
  @ArrayMaxSize(6, { message: 'O trabalho pode ter no máximo 6 alunos.' })
  @IsUUID(undefined, { each: true, message: 'Aluno inválido.' })
  alunoIds?: string[];
}