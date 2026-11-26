import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError

from app.api.routes.appointments import router as appointments_router
from app.api.routes.health import router as health_router
from app.api.routes.services import router as services_router
from app.core.config import settings
from app.core.exceptions import DomainError

logger = logging.getLogger("agenda")

app = FastAPI(
    title="Agenda Fácil API",
    description="API de agendamento de serviços — Projeto Final C216",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Content-Type"],
)


@app.exception_handler(DomainError)
def handle_domain_error(_: Request, error: DomainError) -> JSONResponse:
    """Converte erros de regra de negócio em respostas HTTP padronizadas."""
    return JSONResponse(
        status_code=error.status_code, content={"detail": error.message}
    )


@app.exception_handler(IntegrityError)
def handle_integrity_error(_: Request, error: IntegrityError) -> JSONResponse:
    """Última linha de defesa: uma restrição do banco foi violada.

    As regras de unicidade são checadas no service, mas duas requisições
    simultâneas podem passar pela checagem ao mesmo tempo; nesse caso a
    restrição do banco barra a segunda, e respondemos 409 em vez de 500.
    A sessão é descartada (rollback) pelo get_db ao fim da requisição.
    """
    logger.warning("Violação de integridade: %s", error.orig)
    return JSONResponse(
        status_code=409,
        content={"detail": "Conflito com dados já existentes; tente novamente"},
    )


app.include_router(health_router)
app.include_router(services_router)
app.include_router(appointments_router)
