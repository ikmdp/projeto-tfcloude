import { Module } from '@nestjs/common';
import { AtividadesModule } from '../atividades/atividades.module.js';
import { CursosModule } from '../cursos/cursos.module.js';
import { EmailModule } from '../email/email.module.js';
import { UsuariosModule } from '../usuarios/usuarios.module.js';
import { AlunosController } from './alunos.controller.js';
import { AlunosService } from './alunos.service.js';

@Module({
  imports: [UsuariosModule, EmailModule, AtividadesModule, CursosModule],
  controllers: [AlunosController],
  providers: [AlunosService],
})
export class AlunosModule {}