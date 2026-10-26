import { HttpErrorResponse } from '@angular/common/http';

/** Transforma o erro do servidor em uma frase para mostrar à pessoa. */
export function mensagemErro(
  erro: unknown,
  padrao = 'Não foi possível concluir. Tente novamente.',
): string {
  if (erro instanceof HttpErrorResponse) {
    if (erro.status === 0) {
      return 'Não foi possível falar com o servidor. Confira se ele está ligado.';
    }
    if (erro.status === 429) {
      return 'Muitas tentativas em pouco tempo. Aguarde um minuto e tente de novo.';
    }

    const corpo = erro.error as { message?: string | string[] } | null;
    const mensagem = corpo?.message;
    if (Array.isArray(mensagem) && mensagem.length > 0) return mensagem[0];
    if (typeof mensagem === 'string' && mensagem) return mensagem;
  }
  return padrao;
}