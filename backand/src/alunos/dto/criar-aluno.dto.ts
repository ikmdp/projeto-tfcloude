import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { emailMinusculo, limparTexto } from '../../auth/dto/transformacoes.js';
import { TURNOS } from '../../envios/constantes.js';

export class CriarAlunoDto {
  @Transform(limparTexto)
  @IsString({ message: 'Informe o nome do aluno(a).' })
  @MinLength(3, { message: 'O nome precisa ter pelo menos 3 letras.' })
  @MaxLength(80, { message: 'O nome pode ter no máximo 80 caracteres.' })
  nome: string;

  // E-mail institucional: é o e-mail de acesso do aluno ao sistema.
  @Transform(emailMinusculo)
  @IsEmail({}, { message: 'Digite um e-mail institucional válido.' })
  @MaxLength(120, { message: 'O e-mail pode ter no máximo 120 caracteres.' })
  email: string;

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