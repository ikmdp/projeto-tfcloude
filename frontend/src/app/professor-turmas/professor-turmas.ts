import { Component, computed, signal } from '@angular/core';

type StatusTcc = 'Pendente' | 'Em andamento' | 'Em correção' | 'Enviado' | 'Concluído';

interface AlunoLinha {
  nome: string;
  matricula: string;
  curso: string;
  turma: string;
  status: StatusTcc;
}

@Component({
  selector: 'app-professor-turmas',
  template: `
    <p class="eyebrow">GESTÃO ACADÊMICA</p>
    <h1>Turmas &amp; Alunos</h1>
    <p class="sub">Gerencie as turmas ativas e visualize a lista de estudantes cadastrados.</p>

    <div class="seg">
      <button type="button" [class.on]="aba() === 'turmas'" (click)="aba.set('turmas')">Turmas</button>
      <button type="button" [class.on]="aba() === 'alunos'" (click)="aba.set('alunos')">Alunos</button>
    </div>

    @if (aba() === 'alunos') {
      <div class="barra">
        <input type="search" placeholder="Buscar aluno por nome..."
               (input)="busca.set($any($event.target).value)" />
        <select (change)="filtro.set($any($event.target).value)">
          <option value="">Todas as Turmas</option>
          @for (t of opcoesTurma(); track t) {
            <option [value]="t">{{ t }}</option>
          }
        </select>
        <button type="button" class="add">+ Add Aluno</button>
      </div>

      <div class="tabela">
        <div class="linha cab">
          <span>ALUNO</span><span>MATRÍCULA</span><span>CURSO / TURMA</span>
          <span>STATUS TCC</span><span class="dir">AÇÕES</span>
        </div>
        @for (a of visiveis(); track a.matricula) {
          <div class="linha">
            <span class="aluno">
              <i class="ini">{{ a.nome.charAt(0) }}</i>
              <span><b>{{ a.nome }}</b><small>Ativo</small></span>
            </span>
            <span class="mono">{{ a.matricula }}</span>
            <span>{{ a.curso }} <em class="tag">{{ a.turma }}</em></span>
            <span><em class="st" [attr.data-s]="a.status">{{ a.status }}</em></span>
            <span class="dir"><a href="javascript:void(0)">Detalhes</a></span>
          </div>
        } @empty {
          <p class="vazio">Nenhum aluno encontrado.</p>
        }
      </div>
    } @else {
      <div class="cards">
        @for (t of turmas(); track t.nome) {
          <div class="card">
            <b>{{ t.nome }}</b>
            <span>{{ t.qtd }} {{ t.qtd === 1 ? 'aluno' : 'alunos' }}</span>
          </div>
        }
      </div>
    }
  `,
  styles: [`
    .eyebrow { margin: 0; font-size: 11px; font-weight: 700; letter-spacing: .05em; color: #4338ca; }
    h1 { margin: 4px 0; font-size: 28px; }
    .sub { margin: 0 0 20px; color: #64748b; font-size: 14px; }

    .seg { display: inline-flex; gap: 4px; padding: 4px; background: #eef0f6; border-radius: 12px; margin-bottom: 20px; }
    .seg button { border: 0; background: transparent; padding: 8px 16px; border-radius: 9px;
      font: inherit; font-size: 13px; font-weight: 600; color: #475569; cursor: pointer; }
    .seg button.on { background: #312e81; color: #fff; }

    .barra { display: flex; gap: 12px; margin-bottom: 16px; }
    .barra input { flex: 1; padding: 10px 14px; border: 1px solid #e2e8f0; border-radius: 12px;
      font: inherit; font-size: 14px; background: #fff; }
    .barra select { padding: 10px 12px; border: 1px solid #e2e8f0; border-radius: 12px;
      font: inherit; font-size: 14px; background: #fff; }
    .add { border: 0; background: #312e81; color: #fff; padding: 10px 16px; border-radius: 12px;
      font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; }

    .tabela { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; overflow-x: auto; }
    .linha { display: grid; grid-template-columns: 2fr 1.2fr 1.6fr 1.2fr .8fr; gap: 12px;
      align-items: center; padding: 16px 20px; border-top: 1px solid #f1f5f9; font-size: 13px; min-width: 640px; }
    .linha.cab { border-top: 0; font-size: 11px; font-weight: 700; letter-spacing: .05em; color: #94a3b8; }
    .dir { text-align: right; }
    .aluno { display: flex; gap: 12px; align-items: center; }
    .aluno b { display: block; font-size: 14px; }
    .aluno small { color: #94a3b8; font-size: 11px; }
    .ini { width: 32px; height: 32px; border-radius: 50%; background: #eef2ff; color: #4338ca;
      display: grid; place-items: center; font-style: normal; font-weight: 700; font-size: 13px; }
    .mono { font-family: ui-monospace, Menlo, Consolas, monospace; color: #64748b; font-size: 12px; }
    .tag { font-style: normal; font-size: 11px; font-weight: 700; background: #eef2ff; color: #4338ca;
      padding: 2px 6px; border-radius: 6px; margin-left: 4px; }
    .st { font-style: normal; font-size: 11px; font-weight: 600; padding: 4px 10px; border-radius: 999px;
      background: #f1f5f9; color: #475569; }
    .st[data-s='Enviado'] { background: #eef2ff; color: #4338ca; }
    .st[data-s='Em correção'] { background: #fef3c7; color: #b45309; }
    .st[data-s='Concluído'] { background: #dcfce7; color: #15803d; }
    .dir a { color: #4338ca; font-weight: 600; text-decoration: none; }
    .vazio { padding: 24px; text-align: center; color: #94a3b8; margin: 0; }

    .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 18px;
      display: flex; flex-direction: column; gap: 4px; }
    .card span { color: #64748b; font-size: 13px; }
  `],
})
export class ProfessorTurmas {
  aba = signal<'turmas' | 'alunos'>('alunos');
  busca = signal('');
  filtro = signal('');

  // TODO: trocar por dados da API (lista de alunos do professor)
  alunos = signal<AlunoLinha[]>([
    { nome: 'Gabriel Santos', matricula: '202401528', curso: 'Eletrotécnica', turma: '2A', status: 'Em andamento' },
    { nome: 'Kamilly Souza', matricula: '202401882', curso: 'Eletrotécnica', turma: '2A', status: 'Enviado' },
    { nome: 'Maria Eduarda Silva', matricula: '202302112', curso: 'Informática', turma: '3B', status: 'Em correção' },
    { nome: 'Lucas Lima', matricula: '202501004', curso: 'Edificações', turma: '1A', status: 'Pendente' },
    { nome: 'Ana Clara Rocha', matricula: '202308771', curso: 'Informática', turma: '3B', status: 'Concluído' },
  ]);

  opcoesTurma = computed(() => [...new Set(this.alunos().map((a) => `${a.curso} ${a.turma}`))]);

  visiveis = computed(() => {
    const termo = this.busca().trim().toLowerCase();
    const turma = this.filtro();
    return this.alunos().filter(
      (a) =>
        (!termo || a.nome.toLowerCase().includes(termo)) &&
        (!turma || `${a.curso} ${a.turma}` === turma),
    );
  });

  turmas = computed(() => {
    const mapa = new Map<string, number>();
    for (const a of this.alunos()) {
      const chave = `${a.curso} ${a.turma}`;
      mapa.set(chave, (mapa.get(chave) ?? 0) + 1);
    }
    return [...mapa].map(([nome, qtd]) => ({ nome, qtd }));
  });
}