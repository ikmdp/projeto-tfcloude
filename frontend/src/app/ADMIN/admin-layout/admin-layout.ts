import { Component, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Logo } from '../../logo/logo';
import { Auth } from '../../servicos/auth';
import { ContadorFila } from '../../servicos/contador-fila';

@Component({
  selector: 'app-admin-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, Logo],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.css',
})
export class AdminLayout {
  private router = inject(Router);
  private auth = inject(Auth);
  private contador = inject(ContadorFila);
  private ehNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  naFila = this.contador.total;

  constructor() {
    if (!this.ehNavegador) return;

    void this.contador.atualizar();

    // A cada troca de tela, confere de novo quantos trabalhos esperam publicação
    this.router.events
      .pipe(
        filter((evento) => evento instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => void this.contador.atualizar());
  }

  /** Encerra a sessão e volta para a tela inicial. */
  sair() {
    this.auth.sair();
    void this.router.navigate(['/']);
  }
}