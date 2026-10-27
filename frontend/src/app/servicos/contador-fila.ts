import { Injectable, inject, signal } from '@angular/core';
import { EnviosApi } from './envios-api';

@Injectable({ providedIn: 'root' })
export class ContadorFila {
  private api = inject(EnviosApi);

  /** Quantos trabalhos esperam a coordenação publicar. */
  readonly total = signal(0);

  async atualizar(): Promise<void> {
    try {
      const fila = await this.api.fila();
      this.total.set(fila.length);
    } catch {
      // Se falhar, o número só fica desatualizado.
    }
  }
}