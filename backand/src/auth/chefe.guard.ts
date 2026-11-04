import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RequisicaoAutenticada } from './requisicao-autenticada.js';
import { SO_CHEFE } from './so-chefe.decorator.js';

/** Só deixa passar o chefe nas rotas marcadas com @SoChefe(). */
@Injectable()
export class ChefeGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(contexto: ExecutionContext): boolean {
    const exigido = this.reflector.getAllAndOverride<boolean>(SO_CHEFE, [
      contexto.getHandler(),
      contexto.getClass(),
    ]);
    if (!exigido) return true;

    const { usuario } = contexto.switchToHttp().getRequest<RequisicaoAutenticada>();
    if (!usuario?.chefe) {
      throw new ForbiddenException('Só o chefe da coordenação pode fazer isto.');
    }
    return true;
  }
}