import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AtividadesService } from '../atividades/atividades.service.js';
import { Papeis } from '../auth/papeis.decorator.js';
import { UsuarioAtual } from '../auth/usuario-atual.decorator.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { AlunosService } from './alunos.service.js';
import { CriarAlunoDto } from './dto/criar-aluno.dto.js';

// Quase tudo aqui é só para a coordenação
@Papeis('admin')
@Controller('alunos')
export class AlunosController {
  constructor(
    private readonly alunos: AlunosService,
    private readonly atividades: AtividadesService,
  ) {}

  // Lista enxuta para escolher os autores de um trabalho
  @Papeis('aluno', 'professor', 'admin')
  @Get('opcoes')
  opcoes() {
    return this.alunos.opcoes();
  }

  @Get()
  listar() {
    return this.alunos.listar();
  }

  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @Post()
  async cadastrar(@UsuarioAtual() admin: Usuario, @Body() dto: CriarAlunoDto) {
    const resultado = await this.alunos.cadastrar(dto);
    await this.atividades.registrar(
      admin.nome,
      'Aluno cadastrado',
      `${resultado.aluno.nome} · ${resultado.aluno.email}`,
    );
    return resultado;
  }

  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @HttpCode(200)
  @Post(':id/reenviar-convite')
  async reenviarConvite(@UsuarioAtual() admin: Usuario, @Param('id', ParseUUIDPipe) id: string) {
    const resultado = await this.alunos.reenviarConvite(id);
    await this.atividades.registrar(
      admin.nome,
      'Convite reenviado',
      `${resultado.aluno.nome} · ${resultado.aluno.email}`,
    );
    return resultado;
  }

  @HttpCode(204)
  @Delete(':id')
  async remover(@UsuarioAtual() admin: Usuario, @Param('id', ParseUUIDPipe) id: string) {
    const removido = await this.alunos.remover(id);
    await this.atividades.registrar(admin.nome, 'Aluno removido', `${removido.nome} · ${removido.email}`);
  }
}