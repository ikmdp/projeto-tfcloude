import { Transform } from 'class-transformer';
import { IsIn, IsString, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { DECISOES, type Decisao } from '../constantes.js';
import { textoLivre } from './texto.js';

export class DecisaoDto {
  @IsIn(DECISOES, { message: 'Decisão inválida.' })
  decisao: Decisao;

  // Obrigatório ao pedir correção ou reprovar. Nas outras decisões é opcional.
  @ValidateIf(
    (dto: DecisaoDto) =>
      dto.decisao === 'correcao' || dto.decisao === 'reprovar' || dto.comentario !== undefined,
  )
  @Transform(textoLivre)
  @IsString({ message: 'Escreva o comentário (mínimo de 10 caracteres).' })
  @MinLength(10, { message: 'Escreva o comentário (mínimo de 10 caracteres).' })
  @MaxLength(1000, { message: 'O comentário pode ter no máximo 1000 caracteres.' })
  comentario?: string;
}