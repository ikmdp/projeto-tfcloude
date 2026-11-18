import { Routes } from '@angular/router';

// Acesso
import { Login } from './login/login';
import { Cadastro } from './cadastro/cadastro';
import { EsqueciSenha } from './esqueci-senha/esqueci-senha';
import { RedefinirSenha } from './redefinir-senha/redefinir-senha';

// Aluno, professor e visitante (mesmo layout)
import { AlunoLayout } from './aluno-layout/aluno-layout';
import { Trabalhos } from './trabalhos/trabalhos';
import { EnviarTfc } from './enviar-tfc/enviar-tfc';
import { Acervo } from './acervo/acervo';
import { Turmas } from './turmas/turmas';

// Coordenação
import { AdminLayout } from './ADMIN/admin-layout/admin-layout';
import { AdminPainel } from './ADMIN/admin-painel/admin-painel';
import { Avaliacao } from './avaliacao/avaliacao';
import { AdminAcervo } from './ADMIN/admin-acervo/admin-acervo';
import { AdminAlunos } from './admin-alunos/admin-alunos';
import { AdminProfessores } from './ADMIN/admin-professores/admin-professores';
import { AdminCadastros } from './ADMIN/admin-cadastros/admin-cadastros';
import { AdminRelatorios } from './ADMIN/admin-relatorios/admin-relatorios';
import { AdminAtividades } from './ADMIN/admin-atividades/admin-atividades';

import { adminGuard, alunoGuard, professorGuard, visualizadorGuard } from './servicos/guardas';

export const routes: Routes = [
  // ---------- Acesso ----------
  // A tela inicial foi removida: quem chega pela raiz cai no login
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'login', component: Login },
  { path: 'cadastro', component: Cadastro },
  { path: 'esqueci-senha', component: EsqueciSenha },
  { path: 'redefinir-senha', component: RedefinirSenha },

  // Link do convite enviado pela coordenação (primeiro acesso de alunos e professores)
  { path: 'ativar-conta', component: RedefinirSenha, data: { ativacao: true } },

  // ---------- Visitante ----------
  // Qualquer pessoa com conta aberta, só consulta o acervo
  {
    path: 'consulta',
    component: AlunoLayout,
    canActivate: [visualizadorGuard],
    children: [{ path: '', component: Acervo }],
  },

  // ---------- Aluno (cadastrado pela coordenação) ----------
  {
    path: 'aluno',
    component: AlunoLayout,
    canActivate: [alunoGuard],
    children: [
      { path: '', component: Trabalhos },
      { path: 'enviar', component: EnviarTfc },
      { path: 'corrigir/:id', component: EnviarTfc },
      { path: 'acervo', component: Acervo },
    ],
  },

  // ---------- Professor (cadastrado pela coordenação) ----------
  {
    path: '',
    component: AlunoLayout,
    canActivate: [professorGuard],
    children: [
      { path: 'painel', component: Trabalhos },
      { path: 'enviar', component: EnviarTfc },
      { path: 'corrigir/:id', component: EnviarTfc },
      { path: 'acervo', component: Acervo },
      { path: 'turmas', component: Turmas },
    ],
  },

  // ---------- Coordenação (admin) ----------
  {
    path: 'admin',
    component: AdminLayout,
    canActivate: [adminGuard],
    children: [
      { path: '', component: AdminPainel, pathMatch: 'full' },
      { path: 'avaliacao', component: Avaliacao },
      { path: 'acervo', component: Acervo },
      { path: 'gerenciar', component: AdminAcervo },
      { path: 'alunos', component: AdminAlunos },
      { path: 'professores', component: AdminProfessores },
      { path: 'relatorios', component: AdminRelatorios },
      { path: 'cadastros', component: AdminCadastros },
      { path: 'atividades', component: AdminAtividades },
    ],
  },

  { path: '**', redirectTo: 'login' },
];