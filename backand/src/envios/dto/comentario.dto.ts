import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { textoLivre } from './texto.js';

export class ComentarioDto {
  @Transform(textoLivre)
  @IsString({ message: 'Escreva o comentário.' })
  @MinLength(2, { message: 'O comentário é curto demais.' })
  @MaxLength(1000, { message: 'O comentário pode ter no máximo 1000 caracteres.' })
  texto: string;
}