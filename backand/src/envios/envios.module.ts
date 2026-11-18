import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AtividadesModule } from '../atividades/atividades.module.js';
import { CursosModule } from '../cursos/cursos.module.js';
import { UsuariosModule } from '../usuarios/usuarios.module.js';
import { AcervoController } from './acervo.controller.js';
import { AnaliseIaService } from './analise-ia.services.js';
import { ArmazenamentoService } from './armazenamento.service.js';
import { Comentario } from './comentario.entity.js';
import { Envio } from './envio.entity.js';
import { EnviosController } from './envios.controller.js';
import { EnviosService } from './envios.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Envio, Comentario]),
    UsuariosModule,
    CursosModule,
    AtividadesModule,
  ],
  controllers: [EnviosController, AcervoController],
  providers: [EnviosService, ArmazenamentoService, AnaliseIaService],
})
export class EnviosModule {}