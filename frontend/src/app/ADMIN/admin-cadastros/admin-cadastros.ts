import { Component, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CursosApi, CursoUso } from '../../servicos/admin-api';
import { mensagemErro } from '../../servicos/erros';

@Component({
  selector: 'app-admin-cadastros',
  imports: [FormsModule],
  templateUrl: './admin-cadastros.html',
  styleUrl: './admin-cadastros.css',
})
export class AdminCadastros implements OnInit {
  private api = inject(CursosApi);
  private ehNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  cursos = signal<CursoUso[]>([]);
  carregando = signal(true);
  enviando = signal(false);
  erro = signal('');
  aviso = signal('');
  novoCurso = '';

  async ngOnInit() {
    if (!this.ehNavegador) return;
    await this.carregar();
  }

  async carregar() {
    this.carregando.set(true);
    try {
      this.cursos.set(await this.api.uso());
    } catch (erro) {
      this.erro.set(mensagemErro(erro, 'Não foi possível carregar os cursos.'));
    } finally {
      this.carregando.set(false);
    }
  }

  async adicionar() {
    if (this.enviando()) return;

    const nome = this.novoCurso.trim().replace(/\s+/g, ' ');
    if (nome.length < 2) {
      this.erro.set('O nome do curso precisa ter pelo menos 2 letras.');
      return;
    }

    this.enviando.set(true);
    this.erro.set('');

    try {
      const curso = await this.api.adicionar(nome);
      this.aviso.set(`Curso "${curso.nome}" cadastrado.`);
      this.novoCurso = '';
      await this.carregar();
    } catch (erro) {
      this.erro.set(mensagemErro(erro));
    } finally {
      this.enviando.set(false);
    }
  }

  async remover(curso: CursoUso) {
    this.erro.set('');
    this.aviso.set('');

    try {
      await this.api.remover(curso.id);
      this.aviso.set(`Curso "${curso.nome}" removido.`);
      await this.carregar();
    } catch (erro) {
      this.erro.set(mensagemErro(erro));
    }
  }
}