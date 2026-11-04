import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { emailMinusculo, limparTexto } from '../../auth/dto/transformacoes.js';

export class CriarAdminDto {
  // Pode vir como "Maria Souza" ou "Adm - Maria Souza": o servidor padroniza
  @Transform(limparTexto)
  @IsString({ message: 'Informe o nome do administrador(a).' })
  @MinLength(3, { message: 'O nome precisa ter pelo menos 3 letras.' })
  @MaxLength(70, { message: 'O nome pode ter no máximo 70 caracteres.' })
  nome: string;

  @Transform(emailMinusculo)
  @IsEmail({}, { message: 'Digite um e-mail válido.' })
  @MaxLength(120, { message: 'O e-mail pode ter no máximo 120 caracteres.' })
  email: string;
}