import { Component, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Logo } from '../logo/logo';
import { Auth } from '../servicos/auth';
import { EnviosApi } from '../servicos/envios-api';
import { Sessao } from '../servicos/sessao';

interface ItemMenu {
  rotulo: string;
  rota: string;
  exato: boolean;
  contador: boolean;
}

@Component({
  selector: 'app-aluno-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, Logo],
  templateUrl: './aluno-layout.html',
  styleUrl: './aluno-layout.css',
})
export class AlunoLayout {
  private router = inject(Router);
  private auth = inject(Auth);
  private sessao = inject(Sessao);
  private api = inject(EnviosApi);
  private ehNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  readonly usuario = this.sessao.usuario;
  readonly papel = this.usuario?.papel ?? 'visualizador';
  readonly nome = this.usuario?.nome ?? '';

  readonly rotulo =
    this.papel === 'professor' ? 'Professor' : this.papel === 'aluno' ? 'Aluno' : 'Visitante';

  readonly itens: ItemMenu[] =
    this.papel === 'aluno'
      ? [
          { rotulo: 'Meus trabalhos', rota: '/aluno', exato: true, contador: true },
          { rotulo: 'Enviar trabalho', rota: '/aluno/enviar', exato: false, contador: false },
          { rotulo: 'Consultar acervo', rota: '/aluno/acervo', exato: false, contador: false },
        ]
      : this.papel === 'professor'
        ? [
            { rotulo: 'Trabalhos', rota: '/painel', exato: true, contador: true },
            { rotulo: 'Enviar trabalho', rota: '/enviar', exato: false, contador: false },
            { rotulo: 'Consultar acervo', rota: '/acervo', exato: false, contador: false },
          ]
        : [{ rotulo: 'Consultar acervo', rota: '/consulta', exato: true, contador: false }];

  /** Professor: trabalhos para avaliar. Aluno: correções pedidas. */
  pendencias = signal(0);

  constructor() {
    if (!this.ehNavegador || (this.papel !== 'aluno' && this.papel !== 'professor')) return;

    void this.atualizar();

    // A cada troca de tela, confere de novo o que espera uma ação
    this.router.events
      .pipe(
        filter((evento) => evento instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => void this.atualizar());
  }

  sair() {
    this.auth.sair();
    void this.router.navigate(['/login']);
  }

  private async atualizar() {
    try {
      const lista = await this.api.meus();
      const eu = this.usuario?.id;

      this.pendencias.set(
        lista.filter((t) =>
          this.papel === 'professor'
            ? t.status === 'Com o professor' && t.orientadorId === eu
            : t.status === 'Correção solicitada',
        ).length,
      );
    } catch {
      // Se falhar, o número só fica desatualizado.
    }
  }
}