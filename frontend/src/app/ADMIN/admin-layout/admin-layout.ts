import { Component, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Auth } from '../../servicos/auth';
import { ContadorFila } from '../../servicos/contador-fila';

@Component({
  selector: 'app-admin-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.css',
})
export class AdminLayout {
  private router = inject(Router);
  private auth = inject(Auth);
  private contador = inject(ContadorFila);
  private ehNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  naFila = this.contador.total;
  urlAtual = signal(this.router.url);

  nomeUsuario = signal('Administrador');
  inicialUsuario = computed(() => this.nomeUsuario().charAt(0).toUpperCase() || 'A');

  emAcervo = computed(() => {
    const url = this.urlAtual();
    return url.startsWith('/admin/acervo') || url.startsWith('/admin/gerenciar');
  });

  emCadastros = computed(() => {
    const url = this.urlAtual();
    return (
      url.startsWith('/admin/alunos') ||
      url.startsWith('/admin/professores') ||
      url.startsWith('/admin/cadastros')
    );
  });

  constructor() {
    if (!this.ehNavegador) return;

    void this.contador.atualizar();

    this.router.events
      .pipe(
        filter((evento): evento is NavigationEnd => evento instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((evento) => {
        this.urlAtual.set(evento.urlAfterRedirects);
        void this.contador.atualizar();
      });
  }

  /** Encerra a sessão e volta para a tela inicial. */
  sair() {
    this.auth.sair();
    void this.router.navigate(['/']);
  }
}