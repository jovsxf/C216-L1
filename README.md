# Agenda Fácil

Sistema full-stack de **agendamento de atendimentos** para um pequeno estabelecimento com um único profissional (salão, consultório, estúdio). Projeto final da disciplina **C216 – Sistemas Distribuídos**.

> 🎥 **Vídeo de apresentação:** https://www.youtube.com/watch?v=DPY1_IGEHY8

## Objetivo

Permitir que o estabelecimento cadastre os serviços que oferece e gerencie a agenda: marcar, remarcar, concluir e cancelar atendimentos. O sistema impede conflitos de horário e agendamentos fora do expediente, e mostra um resumo com o faturamento dos atendimentos concluídos.

## Funcionalidades

**Serviços (catálogo)**
- CRUD completo: cadastrar, listar (com filtro de ativos), editar e excluir.
- Nome único, sem diferenciar maiúsculas de minúsculas.
- Duração entre 5 e 480 minutos, sempre em múltiplos de 5.
- Um serviço pode ser desativado: ele continua no histórico, mas não aceita novos agendamentos.
- Um serviço que possui agendamentos não pode ser excluído (retorna 409).

**Agendamentos**
- CRUD completo, com filtros por data, status, serviço e nome do cliente.
- **Horários disponíveis**: para um serviço e um dia, a API calcula os horários livres em passos de 30 minutos.
- **Resumo**: total de agendamentos por status e faturamento dos atendimentos concluídos.
- Mudança de status: `agendado` → `concluido` ou `cancelado`.

**Regras de negócio** (validadas no backend; o frontend valida os campos dos formulários e só oferece horários retornados como livres pela API)
- O horário deve estar no futuro.
- Não há atendimento aos domingos.
- O atendimento precisa começar e terminar dentro do expediente (08:00–18:00, configurável).
- Não pode haver sobreposição com outro agendamento ativo, mesmo com requisições simultâneas: no PostgreSQL, a gravação na agenda é serializada por um *advisory lock* de transação.
- Somente agendamentos com status `agendado` podem ser editados ou mudar de status.
- Um atendimento só pode ser concluído depois de ter começado.
- O preço é "congelado" no agendamento: mudar o preço do serviço depois não altera os atendimentos já marcados.

**Interface**
- Abas **Agenda** e **Serviços**.
- Formulários com validação, listas e filtros.
- Estados de carregamento, sucesso e erro, exibindo as mensagens vindas da API.

## Tecnologias

| Camada    | Tecnologias |
|-----------|-------------|
| Backend   | Python 3.11, FastAPI, SQLAlchemy 2, Alembic, Pydantic 2, Poetry |
| Banco     | PostgreSQL 16 (SQLite nos testes do backend) |
| Frontend  | React 19, Vite 7 |
| Testes    | Pytest + HTTPX, Vitest + Testing Library, Playwright (E2E) |
| Qualidade | Ruff (backend), Biome (frontend) |
| Infra     | Docker (multi-stage, frontend servido pelo Nginx), Docker Compose, Makefile, GitHub Actions |

## Arquitetura e estrutura

```
.
├── backend/
│   ├── app/
│   │   ├── api/routes/      # Rotas HTTP (health, services, appointments)
│   │   ├── services/        # Regras de negócio
│   │   ├── repositories/    # Acesso a dados (consultas SQLAlchemy)
│   │   ├── schemas/         # Validação e serialização (Pydantic)
│   │   ├── models/          # Tabelas (SQLAlchemy)
│   │   ├── database/        # Engine, sessão e Base
│   │   ├── core/            # Configuração, relógio e exceções de domínio
│   │   └── main.py          # App FastAPI, CORS e tratamento de erros
│   ├── alembic/versions/    # Migrações
│   ├── tests/               # unit/ e integration/ (Pytest)
│   ├── Dockerfile
│   └── pyproject.toml
├── frontend/
│   ├── src/
│   │   ├── api/             # Cliente HTTP e chamadas à API
│   │   ├── components/      # Formulários, listas, filtros, alertas
│   │   ├── pages/           # AgendaPage e ServicesPage
│   │   └── utils/           # Formatação e validação
│   ├── tests/               # unit/, integration/ (Vitest) e e2e/ (Playwright)
│   ├── Dockerfile
│   └── package.json
├── .github/workflows/       # CI de backend, frontend e E2E
├── compose.yml
├── Makefile
└── .env.example
```

O backend segue o fluxo **rota → service → repository → model**. As rotas só tratam HTTP. As regras ficam nos services, que lançam exceções de domínio, e um handler central converte essas exceções em respostas HTTP:

| Exceção               | Status HTTP |
|-----------------------|-------------|
| `NotFoundError`       | 404 |
| `ConflictError`       | 409 |
| `BusinessRuleError`   | 422 |
| `IntegrityError` (restrição do banco violada numa corrida) | 409 |

Datas enviadas com fuso horário (ex.: `2026-12-08T13:00:00Z`) são convertidas para o fuso do estabelecimento (`APP_TIMEZONE`) antes de serem gravadas.

## Pré-requisitos

- **Docker** e **Docker Compose** (Docker Desktop no Windows/macOS).
- **GNU Make** (no Windows: GnuWin32, Chocolatey `choco install make` ou Git Bash).
- Para rodar os testes fora do Docker:
  - **Python 3.11** com **Poetry 2**;
  - **Node.js 22** com npm.

## Variáveis de ambiente

Copie o `.env.example` para `.env` com `make env`. O arquivo `.env` não é versionado. Os valores padrão servem para desenvolvimento local e não incluem segredos reais.

| Variável | Padrão | Uso |
|----------|--------|-----|
| `POSTGRES_DB` | `agenda_db` | Nome do banco |
| `POSTGRES_USER` | `postgres` | Usuário do banco |
| `POSTGRES_PASSWORD` | `postgres` | Senha do banco (apenas desenvolvimento) |
| `DB_PORT` | `5433` | Porta do PostgreSQL no host |
| `API_PORT` | `8000` | Porta da API no host |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Origens liberadas no CORS |
| `APP_TIMEZONE` | `America/Sao_Paulo` | Fuso usado para validar datas futuras |
| `OPEN_HOUR` / `CLOSE_HOUR` | `8` / `18` | Horário de expediente |
| `FRONTEND_PORT` | `5173` | Porta do frontend no host |
| `VITE_API_URL` | `http://localhost:8000` | URL da API usada pelo navegador (embutida no build do frontend) |

O `DATABASE_URL` da API é montado pelo `compose.yml` e aponta para o serviço `db`. Para rodar a API fora do Docker, use o `backend/.env.example` como referência. Sem `DATABASE_URL` definida, a API usa SQLite (`agenda.db`).

## Como executar

```bash
make env     # cria o .env a partir do .env.example
make up      # constrói as imagens e sobe db + api + frontend
```

O `make up` só termina quando os três containers estão saudáveis:

1. O `db` responde ao `pg_isready`.
2. A API aplica as migrações (`alembic upgrade head`) ao iniciar e só fica "healthy" quando `/health/db` consegue falar com o banco.
3. O `frontend` sobe depois da API. A imagem dele é construída em duas etapas: o Node gera o build de produção do React e o Nginx serve só os arquivos estáticos. Como o Vite embute a `VITE_API_URL` no build, mudar essa variável exige reconstruir a imagem com `make restart`.

A imagem da API roda com um usuário sem privilégios (não root).

| Recurso | Endereço |
|---------|----------|
| Frontend | http://localhost:5173 |
| API | http://localhost:8000 |
| Documentação da API (Swagger) | http://localhost:8000/docs |
| Health check | http://localhost:8000/health e http://localhost:8000/health/db |
| PostgreSQL | `localhost:5433` (usuário/senha do `.env`) |

Outros comandos da stack:

```bash
make ps        # estado dos containers
make logs      # logs em tempo real
make restart   # reconstrói e reinicia
make down      # para os containers (mantém os dados)
make clean     # para e remove também o volume do banco
```

`make help` lista todos os comandos.

## Migrações

As migrações ficam em `backend/alembic/versions`. Os comandos abaixo rodam dentro do container da API, então a stack precisa estar no ar:

```bash
make db-upgrade                       # aplica migrações pendentes
make db-downgrade                     # desfaz a última migração
make db-current                       # revisão atual
make db-history                       # histórico de revisões
make db-migration msg="descricao"     # gera nova migração a partir dos models
make db-shell                         # abre o psql no banco
```

Sem Docker, `make db-upgrade-local` aplica as migrações no banco definido em `DATABASE_URL`.

## Testes e qualidade

```bash
# Backend (Pytest + Ruff), local com Poetry
make install
make test
make lint
make format          # aplica a formatação do Ruff

# Frontend (Vitest + Testing Library + Biome), local com npm
make frontend-install
make frontend-test
make frontend-check  # lint e formatação
make frontend-build

# E2E (Playwright) contra a stack real: frontend + API + PostgreSQL
make e2e-install     # baixa o Chromium (uma vez)
make e2e

# Tudo de uma vez (exige Docker)
make check-all
```

- **Backend:** testes unitários das regras de negócio e testes de integração da API com `TestClient`. Rodam em SQLite em memória, com o relógio fixado para que as regras de data sejam determinísticas.
- **Frontend:** testes de componentes (formulários, listas, validação, cliente HTTP) e de fluxos das páginas, com a API mockada. Os testes de fluxo também cobrem a busca por cliente com *debounce* e o descarte de respostas que chegam fora de ordem.
- **E2E:** o `make e2e` sobe uma stack isolada (`agenda-e2e`, portas 5174/8001/5434), roda o Playwright e derruba tudo com o volume, mesmo se algum teste falhar. Os testes passam pelo navegador, pela API e pelo PostgreSQL:
  - cadastrar um serviço;
  - agendar num horário livre;
  - conferir a persistência após recarregar a página;
  - cancelar e excluir o agendamento;
  - editar um serviço;
  - bloquear a exclusão de um serviço que tem agendamentos.

  Para rodar contra a stack de desenvolvimento já no ar, use `make e2e-local`.

## Integração contínua

Os workflows em `.github/workflows` rodam em push para `main`/`projeto-final` e em pull requests:

| Workflow | O que verifica |
|----------|----------------|
| `ci-backend.yml` | Ruff (lint e formatação) e Pytest; também aplica, confere (`alembic check`), reverte e reaplica as migrações num PostgreSQL real |
| `ci-frontend.yml` | Biome (lint e formatação), Vitest e build de produção |
| `ci-e2e.yml` | Sobe a stack com Docker Compose e roda o Playwright (`make e2e`) |

## API — principais endpoints

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/health`, `/health/db` | Saúde da API e conexão com o banco |
| GET | `/services?active=` | Lista serviços |
| GET | `/services/{id}` | Detalha um serviço |
| POST | `/services` | Cria um serviço |
| PATCH | `/services/{id}` | Atualiza um serviço (parcial) |
| DELETE | `/services/{id}` | Exclui (409 se houver agendamentos) |
| GET | `/appointments?date=&status=&service_id=&client=` | Lista agendamentos com filtros |
| GET | `/appointments/available-slots?service_id=&date=` | Horários livres no dia |
| GET | `/appointments/summary` | Contagem por status e faturamento |
| GET | `/appointments/{id}` | Detalha um agendamento |
| POST | `/appointments` | Cria um agendamento |
| PUT | `/appointments/{id}` | Remarca/edita (somente `agendado`) |
| PATCH | `/appointments/{id}/status` | Conclui ou cancela |
| DELETE | `/appointments/{id}` | Exclui |

A documentação interativa completa fica em `/docs`.
