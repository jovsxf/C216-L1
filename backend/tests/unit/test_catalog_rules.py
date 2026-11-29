from datetime import datetime
from decimal import Decimal

import pytest
from pydantic import ValidationError

from app.core.exceptions import ConflictError, NotFoundError
from app.schemas.appointment import AppointmentCreate
from app.schemas.service import ServiceCreate, ServiceUpdate
from app.services import appointment_service, catalog_service
from tests.conftest import NOW


def make_service(db, name="Manicure", **extra):
    data = {"name": name, "duration_minutes": 45, "price": Decimal("35.00")}
    data.update(extra)
    return catalog_service.create_service(db, ServiceCreate(**data))


def test_create_service_strips_and_defaults_active(db):
    service = make_service(db, name="  Escova  ", description="   ")
    assert service.name == "Escova"
    assert service.description is None
    assert service.active is True


def test_duplicate_name_is_case_insensitive(db):
    make_service(db, name="Barba")
    with pytest.raises(ConflictError):
        make_service(db, name="BARBA")


def test_rename_to_existing_name_is_rejected(db):
    make_service(db, name="Barba")
    other = make_service(db, name="Corte")
    with pytest.raises(ConflictError):
        catalog_service.update_service(db, other.id, ServiceUpdate(name="barba"))


def test_patch_ignores_null_for_required_fields(db):
    service = make_service(db)
    updated = catalog_service.update_service(
        db, service.id, ServiceUpdate(name=None, price=Decimal("40"))
    )
    assert updated.name == "Manicure"
    assert updated.price == Decimal("40")


@pytest.mark.parametrize(
    "field,value",
    [("duration_minutes", 7), ("duration_minutes", 0), ("price", -1), ("name", "x")],
)
def test_invalid_service_data_is_rejected_by_schema(field, value):
    data = {"name": "Corte", "duration_minutes": 30, "price": 10, field: value}
    with pytest.raises(ValidationError):
        ServiceCreate(**data)


def test_delete_service_without_appointments(db):
    service = make_service(db)
    catalog_service.delete_service(db, service.id)
    with pytest.raises(NotFoundError):
        catalog_service.get_service(db, service.id)


def test_cannot_delete_service_with_appointments(db):
    service = make_service(db)
    appointment_service.create_appointment(
        db,
        AppointmentCreate(
            client_name="Bia",
            client_phone="35999990000",
            service_id=service.id,
            starts_at=datetime(2026, 12, 8, 14, 0),
        ),
        NOW,
    )
    with pytest.raises(ConflictError, match="desative"):
        catalog_service.delete_service(db, service.id)
