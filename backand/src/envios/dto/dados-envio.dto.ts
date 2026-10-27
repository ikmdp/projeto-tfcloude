import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { limparTexto } from '../../auth/dto/transformacoes.js';
import { lerLista } from './listas.js';

/** Dados que o autor informa ao enviar ou reenviar um trabalho. */
export class DadosEnvioDto {
  @Transform(limparTexto)
  @IsString({ message: 'Informe o título do trabalho.' })
  @MinLength(5, { message: 'O título precisa ter pelo menos 5 caracteres.' })
  @MaxLength(150, { message: 'O título pode ter no máximo 150 caracteres.' })
  titulo: string;

  @IsUUID(undefined, { message: 'Selecione o professor orientador(a).' })
  orientadorId: string;

  @Transform(lerLista)
  @IsArray({ message: 'Informe as palavras-chave.' })
  @ArrayMinSize(1, { message: 'Adicione pelo menos uma palavra-chave.' })
  @ArrayMaxSize(8, { message: 'Use no máximo 8 palavras-chave.' })
  @IsString({ each: true, message: 'Palavra-chave inválida.' })
  @MaxLength(40, { each: true, message: 'Cada palavra-chave pode ter no máximo 40 caracteres.' })
  palavrasChave: string[];
}