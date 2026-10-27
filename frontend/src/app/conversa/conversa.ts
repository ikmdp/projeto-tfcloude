import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  formatarDataHora,
  rotuloComentario,
  rotuloEvento,
  rotuloPapel,
} from '../servicos/apresentacao';
import { EnviosApi, TrabalhoDetalhe } from '../servicos/envios-api';
import { mensagemErro } from '../servicos/erros';

@Component({
  selector: 'app-conversa',
  imports: [FormsModule],
  templateUrl: './conversa.html',
  styleUrl: './conversa.css',
})
export class Conversa implements OnInit {
  @Input({ required: true }) id = '';
  @Input() podeComentar = true;

  private api = inject(EnviosApi);

  detalhe = signal<TrabalhoDetalhe | null>(null);
  erro = signal('');
  erroTexto = signal('');
  enviando = signal(false);
  texto = '';

  papel = rotuloPapel;
  evento = rotuloEvento;
  tipoComentario = rotuloComentario;
  data = formatarDataHora;

  ngOnInit() {
    void this.carregar();
  }

  async carregar() {
    this.erro.set('');
    try {
      this.detalhe.set(await this.api.detalhe(this.id));
    } catch (erro) {
      this.erro.set(mensagemErro(erro, 'Não foi possível carregar a conversa.'));
    }
  }

  async enviar() {
    const texto = this.texto.trim();
    if (texto.length < 2) {
      this.erroTexto.set('Escreva o comentário.');
      return;
    }
    if (this.enviando()) return;

    this.enviando.set(true);
    this.erroTexto.set('');

    try {
      const novo = await this.api.comentar(this.id, texto);
      const atual = this.detalhe();
      if (atual) this.detalhe.set({ ...atual, comentarios: [...atual.comentarios, novo] });
      this.texto = '';
    } catch (erro) {
      this.erroTexto.set(mensagemErro(erro));
    } finally {
      this.enviando.set(false);
    }
  }
}