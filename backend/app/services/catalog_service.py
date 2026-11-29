"""Regras de negócio do catálogo de serviços."""

from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, NotFoundError
from app.models import Service
from app.repositories.service_repository import ServiceRepository
from app.schemas.service import ServiceCreate, ServiceUpdate

SERVICE_NOT_FOUND = "Serviço não encontrado"
DUPLICATE_NAME = "Já existe um serviço com esse nome"
SERVICE_IN_USE = (
    "O serviço possui agendamentos e não pode ser excluído; desative-o em vez disso"
)


def _ensure_unique_name(
    repository: ServiceRepository, name: str, ignore_id: int | None = None
) -> None:
    existing = repository.get_by_name(name)
    if existing is not None and existing.id != ignore_id:
        raise ConflictError(DUPLICATE_NAME)


def list_services(db: Session, active: bool | None = None) -> list[Service]:
    return ServiceRepository(db).search(active=active)


def get_service(db: Session, service_id: int) -> Service:
    service = ServiceRepository(db).get(service_id)
    if service is None:
        raise NotFoundError(SERVICE_NOT_FOUND)
    return service


def create_service(db: Session, data: ServiceCreate) -> Service:
    repository = ServiceRepository(db)
    _ensure_unique_name(repository, data.name)
    return repository.create(**data.model_dump())


def update_service(db: Session, service_id: int, data: ServiceUpdate) -> Service:
    repository = ServiceRepository(db)
    service = get_service(db, service_id)
    changes = data.model_dump(exclude_unset=True)
    # Campos obrigatórios não podem ser "apagados" com null no PATCH.
    changes = {
        field: value
        for field, value in changes.items()
        if value is not None or field == "description"
    }
    if "name" in changes:
        _ensure_unique_name(repository, changes["name"], ignore_id=service_id)
    return repository.update(service, **changes) if changes else service


def delete_service(db: Session, service_id: int) -> None:
    repository = ServiceRepository(db)
    service = get_service(db, service_id)
    if repository.count_appointments(service_id) > 0:
        raise ConflictError(SERVICE_IN_USE)
    repository.delete(service)
