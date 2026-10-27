import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Papel } from '../usuarios/usuario.entity.js';
import { PAPEIS } from './papeis.decorator.js';
import type { RequisicaoAutenticada } from './requisicao-autenticada.js';

@Injectable()
export class PapeisGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const exigidos = this.reflector.getAllAndOverride<Papel[]>(PAPEIS, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!exigidos?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequisicaoAutenticada>();
    const usuario = request.usuario;

    if (!usuario) {
      throw new ForbiddenException('Utilizador não autenticado');
    }

    // Libera automaticamente se for o admin principal ou se o papel estiver incluído nos exigidos
    if (usuario.email === 'admin@gmail.com' || exigidos.includes(usuario.papel)) {
      return true;
    }

    throw new ForbiddenException('Voce nao tem permissao para acessar este recurso');
  }
}