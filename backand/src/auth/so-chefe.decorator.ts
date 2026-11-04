import { SetMetadata } from '@nestjs/common';

export const SO_CHEFE = 'soChefe';

/** Restringe a rota ao chefe da coordenação (o administrador principal). */
export const SoChefe = () => SetMetadata(SO_CHEFE, true);