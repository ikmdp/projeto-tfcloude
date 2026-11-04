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
import { SoChefe } from '../auth/so-chefe.decorator.js';
import { UsuarioAtual } from '../auth/usuario-atual.decorator.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { AdminsService } from './admins.service.js';
import { CriarAdminDto } from './dto/criar-admin.dto.js';

// Só o chefe gerencia os outros administradores
@Papeis('admin')
@SoChefe()
@Controller('admins')
export class AdminsController {
  constructor(
    private readonly admins: AdminsService,
    private readonly atividades: AtividadesService,
  ) {}

  @Get()
  listar() {
    return this.admins.listar();
  }

  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Post()
  async cadastrar(@UsuarioAtual() chefe: Usuario, @Body() dto: CriarAdminDto) {
    const resultado = await this.admins.cadastrar(dto);
    await this.atividades.registrar(
      chefe.nome,
      'Administrador cadastrado',
      `${resultado.admin.nome} · ${resultado.admin.email}`,
    );
    return resultado;
  }

  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @HttpCode(200)
  @Post(':id/reenviar-convite')
  async reenviarConvite(@UsuarioAtual() chefe: Usuario, @Param('id', ParseUUIDPipe) id: string) {
    const resultado = await this.admins.reenviarConvite(id);
    await this.atividades.registrar(
      chefe.nome,
      'Convite reenviado',
      `${resultado.admin.nome} · ${resultado.admin.email}`,
    );
    return resultado;
  }

  @HttpCode(204)
  @Delete(':id')
  async remover(@UsuarioAtual() chefe: Usuario, @Param('id', ParseUUIDPipe) id: string) {
    const removido = await this.admins.remover(id);
    await this.atividades.registrar(
      chefe.nome,
      'Administrador removido',
      `${removido.nome} · ${removido.email}`,
    );
  }
}