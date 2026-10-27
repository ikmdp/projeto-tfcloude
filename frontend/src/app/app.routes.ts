import { Routes } from '@angular/router';
import { Home } from './home/home';
import { Login } from './login/login';
import { Cadastro } from './cadastro/cadastro';
import { EsqueciSenha } from './esqueci-senha/esqueci-senha';
import { RedefinirSenha } from './redefinir-senha/redefinir-senha';
import { Layout } from './layout/layout';
import { Painel } from './painel/painel';
import { EnviarTfc } from './enviar-tfc/enviar-tfc';
import { Acervo } from './acervo/acervo';
import { Avaliacao } from './avaliacao/avaliacao';
import { AlunoLayout } from './aluno-layout/aluno-layout';
import { MeusTrabalhos } from './meus-trabalhos/meus-trabalhos';
import { Trabalho } from './trabalho/trabalho';
import { AdminLayout } from './ADMIN/admin-layout/admin-layout';
import { AdminPainel } from './ADMIN/admin-painel/admin-painel';
import { AdminCadastros } from './ADMIN/admin-cadastros/admin-cadastros';
import { AdminAcervo } from './ADMIN/admin-acervo/admin-acervo';
import { AdminAtividades } from './ADMIN/admin-atividades/admin-atividades';
import { AdminRelatorios } from './ADMIN/admin-relatorios/admin-relatorios';
import { AdminProfessores } from './ADMIN/admin-professores/admin-professores';
import { adminGuard, alunoGuard, professorGuard, visualizadorGuard } from './servicos/guardas';
import { AdminAlunos } from './admin-alunos/admin-alunos';


export const routes: Routes = [
  { path: '', component: Home, pathMatch: 'full' },
  { path: 'login', component: Login },
  { path: 'cadastro', component: Cadastro },
  { path: 'esqueci-senha', component: EsqueciSenha },
  { path: 'redefinir-senha', component: RedefinirSenha },

  // Link do convite enviado pela coordenação (primeiro acesso de alunos e professores)
  { path: 'ativar-conta', component: RedefinirSenha, data: { ativacao: true } },

  // Visualizador: qualquer pessoa com conta aberta, só consulta o acervo
  {
    path: 'consulta',
    component: AlunoLayout,
    canActivate: [visualizadorGuard],
    children: [{ path: '', component: Acervo }],
  },

  // Aluno (cadastrado pela coordenação): envia, acompanha, comenta e corrige
  {
    path: 'aluno',
    component: AlunoLayout,
    canActivate: [alunoGuard],
    children: [
      { path: '', component: MeusTrabalhos, pathMatch: 'full' },
      { path: 'enviar', component: EnviarTfc },
      { path: 'corrigir/:id', component: EnviarTfc },
      { path: 'trabalho/:id', component: Trabalho },
      { path: 'acervo', component: Acervo },
    ],
  },

  // Professor (cadastrado pela coordenação)
  {
    path: '',
    component: Layout,
    canActivate: [professorGuard],
    children: [
      { path: 'painel', component: Painel },
      { path: 'enviar', component: EnviarTfc },
      { path: 'corrigir/:id', component: EnviarTfc },
      { path: 'trabalho/:id', component: Trabalho },
      { path: 'acervo', component: Acervo },
    ],
  },

  // Coordenação (admin)
  {
    path: 'admin',
    component: AdminLayout,
    canActivate: [adminGuard],
    children: [
      { path: '', component: AdminPainel, pathMatch: 'full' },
      { path: 'avaliacao', component: Avaliacao },
      { path: 'acervo', component: Acervo },
      { path: 'gerenciar', component: AdminAcervo },
      {path: 'alunos', component: AdminAlunos},
      { path: 'professores', component: AdminProfessores },
      { path: 'relatorios', component: AdminRelatorios },
      { path: 'cadastros', component: AdminCadastros },
      { path: 'atividades', component: AdminAtividades },
    ],
  },
];