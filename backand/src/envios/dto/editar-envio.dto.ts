import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { limparTexto } from '../../auth/dto/transformacoes.js';
import { TURNOS } from '../constantes.js';
import { DadosEnvioDto } from './dados-envio.dto.js';
import { lerLista } from './listas.js';

/** Edição de um trabalho já publicado, feita pela coordenação. */
export class EditarEnvioDto extends DadosEnvioDto {
  @Transform(lerLista)
  @IsArray({ message: 'Informe os alunos autores do trabalho.' })
  @ArrayMinSize(1, { message: 'Informe pelo menos um aluno.' })
  @ArrayMaxSize(6, { message: 'O trabalho pode ter no máximo 6 alunos.' })
  @IsUUID(undefined, { each: true, message: 'Aluno inválido.' })
  alunoIds: string[];

  @Transform(limparTexto)
  @IsString({ message: 'Informe o curso.' })
  @MinLength(2, { message: 'Informe o curso.' })
  @MaxLength(60, { message: 'O curso pode ter no máximo 60 caracteres.' })
  curso: string;

  @Transform(limparTexto)
  @IsString({ message: 'Informe a turma (ex: 3º A).' })
  @MinLength(2, { message: 'Informe a turma (ex: 3º A).' })
  @MaxLength(30, { message: 'A turma pode ter no máximo 30 caracteres.' })
  turma: string;

  @IsIn(TURNOS, { message: 'Turno inválido.' })
  turno: string;
}