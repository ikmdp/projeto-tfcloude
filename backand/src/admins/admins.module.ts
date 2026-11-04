import { Module } from '@nestjs/common';
import { AtividadesModule } from '../atividades/atividades.module.js';
import { EmailModule } from '../email/email.module.js';
import { UsuariosModule } from '../usuarios/usuarios.module.js';
import { AdminsController } from './admins.controller.js';
import { AdminsService } from './admins.service.js';

@Module({
  imports: [UsuariosModule, EmailModule, AtividadesModule],
  controllers: [AdminsController],
  providers: [AdminsService],
})
export class AdminsModule {}