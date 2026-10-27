import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Auth } from '../servicos/auth';
import { Sessao, rotaInicial } from '../servicos/sessao';
import { Logo } from '../logo/logo';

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

  nome = this.sessao.primeiroNome;
  ehAluno = this.sessao.usuario?.papel === 'aluno';
  rotulo = this.ehAluno ? 'Aluno' : 'Visitante';
  inicio = rotaInicial(this.sessao.usuario?.papel ?? 'visualizador');

  sair() {
    this.auth.sair();
    void this.router.navigate(['/login']);
  }
}