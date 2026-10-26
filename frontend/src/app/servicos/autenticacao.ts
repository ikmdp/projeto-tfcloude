import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { API_URL } from '../config';
import { Sessao } from './sessao';

export const autenticacao: HttpInterceptorFn = (requisicao, proximo) => {
  // Só mexe nos pedidos para o nosso servidor
  if (!requisicao.url.startsWith(API_URL)) return proximo(requisicao);

  const sessao = inject(Sessao);
  const router = inject(Router);
  const token = sessao.token;

  const enviada = token
    ? requisicao.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : requisicao;

  return proximo(enviada).pipe(
    catchError((erro: unknown) => {
      const conferindoLogin = requisicao.url.endsWith('/auth/eu');

      if (erro instanceof HttpErrorResponse && erro.status === 401 && token && !conferindoLogin) {
        sessao.limpar();
        void router.navigate(['/login']);
      }
      return throwError(() => erro);
    }),
  );
};