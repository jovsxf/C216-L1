# Agenda Fácil — comandos de inicialização, testes e manutenção.
# Use "make help" para ver a lista.

BACKEND_DIR = backend
FRONTEND_DIR = frontend
COMPOSE = docker compose

# No Windows o Poetry é chamado pelo launcher do Python 3.11.
ifeq ($(OS),Windows_NT)
POETRY ?= py -3.11 -m poetry
else
POETRY ?= poetry
endif

# Stack isolada para os testes E2E: nome de projeto, portas e volume próprios,
# para nunca tocar no banco de desenvolvimento.
E2E_COMPOSE = $(COMPOSE) -p agenda-e2e
E2E_FRONTEND_PORT = 5174
E2E_API_PORT = 8001
E2E_DB_PORT = 5434

.PHONY: help env up down restart ps logs clean db-upgrade db-downgrade db-current \
	db-history db-migration db-shell install run test lint format format-check \
	db-upgrade-local frontend-install frontend-dev frontend-lint frontend-format \
	frontend-check frontend-test frontend-build e2e-install e2e e2e-local check-all

help:
	@echo "Docker Compose (db + api + frontend)"
	@echo "  make env              - Cria .env a partir de .env.example"
	@echo "  make up               - Constroi e sobe a stack completa"
	@echo "  make down             - Para os containers (mantem os dados)"
	@echo "  make restart          - Reconstroi e reinicia a stack"
	@echo "  make ps | logs        - Estado e logs dos containers"
	@echo "  make clean            - Remove containers E o volume do banco"
	@echo "Migracoes (Alembic, no container da API)"
	@echo "  make db-upgrade       - Aplica as migracoes pendentes"
	@echo "  make db-downgrade     - Desfaz a ultima migracao"
	@echo "  make db-current       - Mostra a revisao atual"
	@echo "  make db-history       - Lista as revisoes"
	@echo "  make db-migration msg=\"descricao\" - Gera nova migracao"
	@echo "  make db-shell         - Abre o psql no banco"
	@echo "Backend (local, com Poetry)"
	@echo "  make install | run    - Instala dependencias | roda a API"
	@echo "  make test             - Testes Pytest"
	@echo "  make lint | format    - Ruff check | Ruff format"
	@echo "Frontend (local, com npm)"
	@echo "  make frontend-install | frontend-dev | frontend-build"
	@echo "  make frontend-check   - Lint e formatacao (Biome)"
	@echo "  make frontend-test    - Testes Vitest"
	@echo "E2E (Playwright)"
	@echo "  make e2e              - Sobe stack isolada, roda Playwright e derruba"
	@echo "  make e2e-local        - Roda Playwright contra a stack ja no ar"
	@echo "  make check-all        - Todas as verificacoes (exige Docker)"

# --- Docker Compose ---

env:
	@test -f .env && echo ".env ja existe" || (cp .env.example .env && echo ".env criado")

up:
	$(COMPOSE) up -d --build --wait

down:
	$(COMPOSE) down

restart: down up

ps:
	$(COMPOSE) ps

logs:
	$(COMPOSE) logs -f

clean:
	$(COMPOSE) down -v

# --- Migrações ---

db-upgrade:
	$(COMPOSE) exec -T api alembic upgrade head

db-downgrade:
	$(COMPOSE) exec -T api alembic downgrade -1

db-current:
	$(COMPOSE) exec -T api alembic current

db-history:
	$(COMPOSE) exec -T api alembic history

db-migration:
	$(COMPOSE) exec -T api alembic revision --autogenerate -m "$(msg)"

db-shell:
	$(COMPOSE) exec db sh -c 'psql -U "$$POSTGRES_USER" -d "$$POSTGRES_DB"'

# --- Backend local ---

install:
	cd $(BACKEND_DIR) && $(POETRY) install --no-root

run:
	cd $(BACKEND_DIR) && $(POETRY) run uvicorn app.main:app --reload

db-upgrade-local:
	cd $(BACKEND_DIR) && $(POETRY) run alembic upgrade head

test:
	cd $(BACKEND_DIR) && $(POETRY) run pytest

lint:
	cd $(BACKEND_DIR) && $(POETRY) run ruff check .

format:
	cd $(BACKEND_DIR) && $(POETRY) run ruff format .

format-check:
	cd $(BACKEND_DIR) && $(POETRY) run ruff format --check .

# --- Frontend local ---

frontend-install:
	npm --prefix $(FRONTEND_DIR) ci

frontend-dev:
	npm --prefix $(FRONTEND_DIR) run dev

frontend-lint:
	npm --prefix $(FRONTEND_DIR) run lint

frontend-format:
	npm --prefix $(FRONTEND_DIR) run format

frontend-check:
	npm --prefix $(FRONTEND_DIR) run lint
	npm --prefix $(FRONTEND_DIR) run format:check

frontend-test:
	npm --prefix $(FRONTEND_DIR) run test

frontend-build:
	npm --prefix $(FRONTEND_DIR) run build

# --- E2E ---

e2e-install:
	cd $(FRONTEND_DIR) && npx playwright install chromium

# Sobe a stack "agenda-e2e" (a API aplica as migrações ao iniciar), roda o
# Playwright e sempre derruba tudo com "down -v", mesmo se os testes falharem.
e2e: export FRONTEND_PORT = $(E2E_FRONTEND_PORT)
e2e: export API_PORT = $(E2E_API_PORT)
e2e: export DB_PORT = $(E2E_DB_PORT)
e2e: export CORS_ORIGINS = http://localhost:$(E2E_FRONTEND_PORT),http://127.0.0.1:$(E2E_FRONTEND_PORT)
e2e: export VITE_API_URL = http://localhost:$(E2E_API_PORT)
e2e: export E2E_BASE_URL = http://localhost:$(E2E_FRONTEND_PORT)
e2e: export E2E_API_URL = http://localhost:$(E2E_API_PORT)
e2e:
	$(E2E_COMPOSE) up -d --build --wait && \
	npm --prefix $(FRONTEND_DIR) run test:e2e; \
	status=$$?; \
	$(E2E_COMPOSE) down -v; \
	exit $$status

e2e-local:
	npm --prefix $(FRONTEND_DIR) run test:e2e

check-all: lint format-check test frontend-check frontend-test frontend-build e2e
