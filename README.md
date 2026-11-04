# TFCloud: acervo digital de Trabalhos Finais de Curso

Sistema web para **enviar, avaliar, publicar e consultar** os Trabalhos Finais de Curso (TFC) de uma escola técnica. Substitui o arquivo físico em armários por um acervo digital seguro e fácil de pesquisar.

## Como o sistema funciona

Existem quatro perfis de acesso:

| Perfil | Como a conta é criada | Como entra | O que faz |
|---|---|---|---|
| **Visualizador** | A própria pessoa se cadastra, com qualquer e-mail | Com o e-mail que cadastrou | Consulta o acervo e baixa os PDFs publicados |
| **Aluno** | A coordenação cadastra. O sistema gera o **e-mail institucional** (`nome-sobrenome@tfcloude.com`) | **Só** com o e-mail institucional | Envia o TFC ao professor orientador, acompanha o andamento, comenta e corrige quando o trabalho é devolvido |
| **Professor** | A coordenação cadastra o e-mail dele | Com esse e-mail | Avalia os trabalhos dos orientandos (aprova, pede correção ou reprova), comenta e também envia trabalhos em nome dos alunos |
| **Coordenação** | Existe um chefe (criado na instalação). O chefe cadastra outros administradores no formato `nome.admin@gmail.com`, que aparecem como `Adm - Nome` | Com o e-mail de administrador | Faz tudo o que o professor faz, **publica os trabalhos no acervo** (publicar significa que o aluno foi aprovado) e administra cursos, alunos, professores, relatórios e o registro de atividades |

O convite do aluno chega no **e-mail pessoal**, mas ele só consegue entrar no sistema com o **e-mail institucional**.

### O caminho de um trabalho

```
Aluno envia ──► Com o professor ─┬─ Aprova ───────► Aguardando publicação ─┬─ Coordenação publica ──► Publicado (aluno aprovado)
                                 ├─ Pede correção ► Correção solicitada     ├─ Coordenação devolve ──► Correção solicitada
                                 └─ Reprova ──────► Reprovado               └─ Coordenação reprova ──► Reprovado

Aluno corrige e reenvia ──► volta para "Com o professor"
```

Trabalhos enviados por professor ou pela coordenação (em nome dos alunos) já entram em **Aguardando publicação**.

## Tecnologias

| Parte | Tecnologia |
|---|---|
| Interface (`frontend`) | Angular |
| Servidor (`backend`) | NestJS (Node.js + TypeScript) |
| Banco de dados | SQLite (um arquivo) com TypeORM |
| Login | Token JWT, senhas guardadas com bcrypt |
| E-mails | Nodemailer (o Mailtrap serve para testes) |

## Estrutura das pastas

```
projeto-tfcloud/
├── frontend/      Interface (Angular), roda em http://localhost:4200
├── backend/       Servidor (NestJS), roda em http://localhost:3000
└── README.md
```

> A pasta do servidor pode aparecer como **`backend`** ou **`backand`**, dependendo do computador. Use o nome que existir na sua cópia do projeto.

---

## 1. O que instalar antes

| Programa | Versão | Para quê |
|---|---|---|
| **Node.js** | 20.19 ou mais recente (recomendado a versão LTS) | Roda o servidor e a interface |
| **npm** | Já vem com o Node.js | Instala as bibliotecas |
| **Git** | Qualquer versão recente | Baixa o projeto |
| **VS Code** (opcional) | Qualquer | Editar arquivos e ver os terminais |

Para conferir, abra o terminal e rode:

```
node -v
npm -v
git --version
```

Os três devem mostrar um número de versão. Se algum disser que o comando não foi encontrado, instale o programa e **abra o terminal de novo**.

## 2. Baixar o projeto

```
git clone https://github.com/ikmdp/projeto-tfcloude.git
cd projeto-tfcloude
```

Ajuste o endereço se o repositório do seu grupo for outro. Se você já tem o projeto, atualize com `git pull`.

## 3. Preparar e ligar o servidor (backend)

Abra um terminal na pasta do servidor.

### 3.1 Instalar as bibliotecas

```
cd backend
npm install
```

Avisos amarelos (`npm warn`) podem ser ignorados. Só erros em vermelho com `ERR!` importam.

### 3.2 Criar o arquivo de configuração `.env`

O arquivo `.env` guarda senhas e segredos e **não vai para o Git**, então cada computador precisa criar o seu.

Windows (Prompt de Comando):

```
copy .env.example .env
```

Mac ou Linux:

```
cp .env.example .env
```

Gere um segredo para os tokens de login:

```
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copie o texto que aparecer (64 caracteres), abra o `.env` no VS Code e preencha:

| Variável | O que colocar | Exemplo |
|---|---|---|
| `PORT` | Porta do servidor | `3000` |
| `FRONTEND_URL` | Endereço da interface (precisa ser exatamente este) | `http://localhost:4200` |
| `DATABASE_FILE` | Nome do arquivo do banco | `tfcloud.sqlite` |
| `UPLOADS_DIR` | Pasta onde ficam os PDFs | `uploads` |
| `ADMIN_EMAIL` | E-mail do **chefe** da coordenação | `admin@gmail.com` |
| `ADMIN_NOME` | Nome do chefe (aparece como `Adm - Nome`) | `Chefe` |
| `ADMIN_SENHA` | **Senha do chefe**: escolha uma forte, com no mínimo 8 caracteres, e anote | |
| `JWT_SECRET` | O texto de 64 caracteres gerado acima | |
| `DOMINIO_INSTITUCIONAL` | Domínio dos e-mails dos alunos, sem o `@` | `tfcloude.com` |
| `EMAIL_REMETENTE` | Nome e endereço que aparecem nos e-mails | `TFCloud <nao-responda@tfcloud.local>` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Dados do servidor de e-mail. **Podem ficar vazios** para começar (veja a seção 6) | |

### 3.3 Ligar o servidor

```
npm run start:dev
```

Espere aparecerem estas duas linhas no terminal:

```
Conta do chefe da coordenação criada: admin@gmail.com (Adm - Chefe)
Nest application successfully started
```

A primeira linha só aparece na **primeira vez**. O banco (`tfcloud.sqlite`) e a pasta `uploads` são criados sozinhos.

Para conferir, abra no navegador **http://localhost:3000/api**. Deve aparecer `Hello World!`.

**Deixe este terminal aberto.** Ele precisa ficar ligado enquanto o sistema é usado.

## 4. Ligar a interface (frontend)

Abra um **segundo terminal** (no VS Code, o botão `+` do painel do terminal) na pasta da interface:

```
cd frontend
npm install
npm start
```

Se o seu projeto usar o Angular CLI instalado, `ng serve` faz o mesmo que `npm start`.

Espere aparecer `Application bundle generation complete` e abra **http://localhost:4200**. A tela de login deve aparecer.

> O endereço do servidor que a interface usa está em `frontend/src/app/config.ts` (`API_URL`). Se você mudar a porta do servidor, mude lá também.

---

## 5. Primeiro acesso: passo a passo

### 5.1 Entrar como coordenação

Na tela de login, use o e-mail de `ADMIN_EMAIL` e a senha de `ADMIN_SENHA` do seu `.env`. Você entra na área da coordenação.

### 5.2 Conferir os cursos

Abra **Cadastros → Cursos**. O sistema já vem com Eletrotécnica, Informática, Logística e Mecânica. Adicione os que faltarem.

### 5.3 Cadastrar um professor

1. Abra **Cadastros → Professores** e informe o **nome** e o **e-mail** do professor.
2. O sistema envia um convite por e-mail. O professor abre o link, **cria a própria senha** e já entra no sistema.

### 5.4 Cadastrar um aluno

1. Abra **Cadastros → Alunos** e informe **nome**, **e-mail pessoal**, **curso**, **turma** e **turno**.
2. O sistema gera o **e-mail institucional** (por exemplo, `ana-lima@tfcloude.com`). Se já existir um igual, vira `ana-lima-2@tfcloude.com`.
3. O convite chega no **e-mail pessoal**, dizendo qual é o e-mail institucional. O aluno cria a senha e, daí em diante, entra **somente** com o e-mail institucional.

### 5.5 Quando o e-mail não está configurado

Sem servidor de e-mail (`SMTP_HOST` vazio), nada é enviado de verdade. O sistema avisa que o convite não foi enviado, e o **link aparece no terminal do servidor**, numa linha assim:

```
[DESENVOLVIMENTO] E-mail para ana.pessoal@gmail.com ("Ative sua conta no TFCloud"). Link: http://localhost:4200/ativar-conta?token=3f2a...
```

Copie o link inteiro, cole no navegador e crie a senha. O link vale por 48 horas e só funciona uma vez. Para gerar outro, use **Reenviar convite** na lista.

### 5.6 Testar o fluxo completo

Use três janelas ou abas do navegador (sem marcar "Lembrar neste dispositivo", para as sessões não se misturarem):

1. **Aluno**: abra **Enviar trabalho**, escolha o professor orientador (e os colegas do grupo, se houver), anexe um PDF e envie.
2. **Professor**: o trabalho aparece em **Para avaliar**. Leia o PDF, comente e escolha **Aprovar**, **Pedir correção** ou **Reprovar** (os dois últimos exigem comentário).
3. **Aluno**: se foi pedida correção, o trabalho aparece em **Em correção**. Use **Corrigir e reenviar**.
4. **Coordenação**: depois que o professor aprova, o trabalho aparece na **Fila de avaliação**. Clique em **Publicar**.
5. **Visualizador**: na tela de login, use **Criar conta de visitante**, entre e pesquise o trabalho no acervo. O PDF pode ser baixado.

---

## 6. Enviar e-mails de verdade (opcional)

O **Mailtrap** é uma caixa de entrada de teste na internet: os e-mails chegam lá e nenhum é entregue a pessoas reais.

1. Crie uma conta gratuita em [mailtrap.io](https://mailtrap.io) e abra a caixa de testes (*Email Testing*).
2. Copie os dados de **SMTP** (host, porta, usuário e senha) para o `.env`:

```
SMTP_HOST=sandbox.smtp.mailtrap.io
SMTP_PORT=2525
SMTP_USER=seu-usuario
SMTP_PASS=sua-senha
```

3. Pare o servidor (`Ctrl + C`) e ligue de novo (`npm run start:dev`).

Para uso real, troque pelos dados do servidor de e-mail da escola.

## 7. Uso no dia a dia

Para ligar o sistema, são sempre **dois terminais abertos**:

| Terminal | Pasta | Comando |
|---|---|---|
| 1 | `backend` | `npm run start:dev` |
| 2 | `frontend` | `npm start` |

Para desligar, clique no terminal e aperte `Ctrl + C`. Se o Windows perguntar `Deseja finalizar o arquivo em lotes (S/N)?`, digite `S`.

Antes de começar a trabalhar, rode `git pull`. Ao terminar, faça `git commit` e `git push`.

## 8. Onde ficam os dados

| O quê | Onde | Vai para o Git? |
|---|---|---|
| Usuários, trabalhos, comentários e atividades | `backend/tfcloud.sqlite` | Não |
| PDFs dos trabalhos | `backend/uploads/` | Não |
| Senhas e segredos | `backend/.env` | Não |

**Cada computador tem o seu próprio banco.** Os dados de um computador não aparecem em outro.

**Backup:** copie juntos o arquivo `tfcloud.sqlite` e a pasta `uploads/`, com o servidor desligado.

**Zerar os dados** (volta ao estado de instalação). Com o servidor desligado, na pasta do servidor:

```
del tfcloud.sqlite
rmdir /s /q uploads
```

Ao ligar de novo, o banco e a conta do chefe são recriados com a senha do `.env`.

---

## 9. Problemas comuns

| O que aparece | O que fazer |
|---|---|
| `Port 4200 is already in use` | A interface já está rodando em outro terminal. Use-o, ou encerre o antigo: `netstat -ano \| findstr :4200` e depois `taskkill /PID NUMERO /F` |
| `EADDRINUSE` na porta 3000 | O servidor já está rodando. Mesma solução, com `:3000` |
| A tela diz "Não foi possível falar com o servidor" | O servidor está desligado ou `API_URL` (em `frontend/src/app/config.ts`) aponta para outra porta |
| Login da coordenação dá "E-mail ou senha incorretos" | A senha do `.env` não é a que foi usada na criação da conta. Desligue o servidor, apague `tfcloud.sqlite` (seção 8) e ligue de novo |
| `JWT_SECRET ausente ou com menos de 32 caracteres` | Gere o segredo (seção 3.2) e cole no `.env` |
| `ADMIN_SENHA ausente ou com menos de 8 caracteres` | Preencha `ADMIN_SENHA` no `.env` |
| `Cannot find module ...` logo depois de atualizar o código | Apague o cache: `rmdir /s /q dist` e `del tsconfig.build.tsbuildinfo` na pasta do servidor, e ligue de novo |
| `Namespace 'global.Express' has no exported member 'Multer'` | Rode `npm install -D @types/multer` na pasta do servidor |
| O aluno não consegue entrar com o e-mail pessoal | É o esperado. Ele deve usar o **e-mail institucional** informado no convite |
| O link do convite não aparece no terminal | Confira se `SMTP_HOST` está vazio. Se estiver preenchido, o e-mail foi para o Mailtrap |
| "Este link é inválido ou expirou" | O link vale por 48 horas (convite) ou 1 hora (recuperação de senha) e só funciona uma vez. Gere outro |
| O navegador mostra uma versão antiga da tela | Aperte `Ctrl + F5` |
| Erros de instalação do `better-sqlite3` | Use uma versão LTS do Node.js (22 ou 24) e rode `npm install` de novo |

---

## 10. Segurança e uso em produção

O que já está protegido:

- As senhas são guardadas com hash (bcrypt), nunca em texto.
- Os links de convite e de recuperação valem uma vez só, expiram, e o banco guarda apenas o hash deles.
- O perfil de cada pessoa é conferido no servidor a cada pedido. Quem é removido perde o acesso na hora.
- Há limite de tentativas em login, cadastro e recuperação de senha.
- Os PDFs só são aceitos se o conteúdo for realmente um PDF (até 25 MB) e são guardados com nomes gerados pelo servidor.
- Só trabalhos publicados são visíveis para visualizadores; os demais só aparecem para quem participa deles e para a coordenação.
- O domínio dos alunos (`@tfcloude.com`) é reservado: ninguém cria conta de visitante com ele.

Antes de usar para valer na escola:

- Defina `NODE_ENV=production`, uma senha forte em `ADMIN_SENHA` e um `JWT_SECRET` novo e secreto.
- Configure o e-mail real da escola (`SMTP_*`) e coloque o sistema atrás de **HTTPS**.
- Em desenvolvimento, as tabelas do banco são criadas e ajustadas sozinhas. Em produção essa criação automática é desligada, então é preciso trocá-la por **migrações** antes da publicação.
- Faça **backup** periódico do `tfcloud.sqlite` e da pasta `uploads/`.
- Confirme com a escola a exibição dos nomes dos alunos no acervo (LGPD), principalmente se houver menores de idade.

## 11. Situação atual do projeto

- **Servidor:** completo para os quatro perfis (login, convites por e-mail, e-mail institucional dos alunos, cadastro de administradores pelo chefe, envio e avaliação de trabalhos em duas etapas, comentários, acervo, relatórios, registro de atividades).
- **Interface:** as telas de visualizador, aluno, professor e coordenação funcionam com o servidor. **Pendentes:**
  - a tela de **administradores** (cadastrar, listar e remover, só para o chefe);
  - o cadastro de **alunos** na interface precisa trocar o campo "E-mail" por **"E-mail pessoal"** (o servidor já espera `emailPessoal` e gera o e-mail institucional);
  - textos de ajuda no login e em "Esqueci minha senha" explicando que alunos usam o e-mail institucional.
- Enquanto esses itens não são feitos, o cadastro de alunos e de administradores pode ser testado direto pela API (veja a seção 12).

## 12. Testar o servidor sem a interface

O servidor tem arquivos de teste (`teste-acessos.http` e outros) que funcionam com a extensão **REST Client** do VS Code:

1. Instale a extensão **REST Client** (autor: Huachao Mao).
2. Abra o arquivo `.http`, e clique em **Send Request** acima de cada bloco `###`, de cima para baixo.
3. Cada bloco informa qual resposta é esperada (por exemplo, `200` ou `401`).

Os testes leem a senha da coordenação diretamente do `.env`, então ela não precisa ser escrita nos arquivos.