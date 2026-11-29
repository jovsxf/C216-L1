from datetime import date, datetime, timedelta
from decimal import Decimal

import pytest

from app.core.exceptions import BusinessRuleError, ConflictError, NotFoundError
from app.schemas.appointment import AppointmentCreate, AppointmentUpdate
from app.schemas.service import ServiceCreate, ServiceUpdate
from app.services import appointment_service as svc
from app.services import catalog_service
from tests.conftest import NOW

TUESDAY_10H = datetime(2026, 12, 8, 10, 0)


@pytest.fixture
def haircut(db):
    return catalog_service.create_service(
        db, ServiceCreate(name="Corte", duration_minutes=60, price=Decimal("50.00"))
    )


def booking(service_id, starts_at=TUESDAY_10H, **extra):
    data = {
        "client_name": "Ana Souza",
        "client_phone": "(35) 99999-0000",
        "service_id": service_id,
        "starts_at": starts_at,
    }
    data.update(extra)
    return AppointmentCreate(**data)


# --- validate_schedule (regra pura, sem banco) ---


def test_schedule_in_the_past_is_rejected():
    start = NOW - timedelta(hours=1)
    with pytest.raises(BusinessRuleError, match="futuras"):
        svc.validate_schedule(start, start + timedelta(hours=1), NOW)


def test_schedule_on_sunday_is_rejected():
    sunday = datetime(2026, 12, 13, 10, 0)
    with pytest.raises(BusinessRuleError, match="domingos"):
        svc.validate_schedule(sunday, sunday + timedelta(hours=1), NOW)


@pytest.mark.parametrize(
    "start,minutes",
    [
        (datetime(2026, 12, 8, 7, 30), 60),  # começa antes de abrir
        (datetime(2026, 12, 8, 17, 30), 60),  # termina depois de fechar
    ],
)
def test_schedule_outside_business_hours_is_rejected(start, minutes):
    with pytest.raises(BusinessRuleError, match="entre 08:00 e 18:00"):
        svc.validate_schedule(start, start + timedelta(minutes=minutes), NOW)


def test_schedule_ending_exactly_at_closing_is_allowed():
    start = datetime(2026, 12, 8, 17, 0)
    svc.validate_schedule(start, start + timedelta(hours=1), NOW)


# --- criação ---


def test_create_appointment_computes_end_and_freezes_price(db, haircut):
    appointment = svc.create_appointment(db, booking(haircut.id), NOW)

    assert appointment.ends_at == TUESDAY_10H + timedelta(minutes=60)
    assert appointment.status == "agendado"
    assert appointment.price == Decimal("50.00")

    catalog_service.update_service(db, haircut.id, ServiceUpdate(price=80))
    assert svc.get_appointment(db, appointment.id).price == Decimal("50.00")


def test_create_with_unknown_service_raises_not_found(db):
    with pytest.raises(NotFoundError):
        svc.create_appointment(db, booking(999), NOW)


def test_create_with_inactive_service_is_rejected(db, haircut):
    catalog_service.update_service(db, haircut.id, ServiceUpdate(active=False))
    with pytest.raises(BusinessRuleError, match="inativo"):
        svc.create_appointment(db, booking(haircut.id), NOW)


@pytest.mark.parametrize(
    "start",
    [
        TUESDAY_10H,  # mesmo horário
        TUESDAY_10H + timedelta(minutes=30),  # começa no meio
        TUESDAY_10H - timedelta(minutes=30),  # termina no meio
    ],
)
def test_overlapping_appointment_is_rejected(db, haircut, start):
    svc.create_appointment(db, booking(haircut.id), NOW)
    with pytest.raises(ConflictError, match="indisponível"):
        svc.create_appointment(db, booking(haircut.id, starts_at=start), NOW)


def test_back_to_back_appointments_are_allowed(db, haircut):
    svc.create_appointment(db, booking(haircut.id), NOW)
    second = svc.create_appointment(
        db, booking(haircut.id, starts_at=TUESDAY_10H + timedelta(hours=1)), NOW
    )
    assert second.id is not None


def test_canceled_appointment_frees_the_slot(db, haircut):
    first = svc.create_appointment(db, booking(haircut.id), NOW)
    svc.change_status(db, first.id, "cancelado", NOW)

    again = svc.create_appointment(db, booking(haircut.id), NOW)
    assert again.starts_at == TUESDAY_10H


# --- edição e status ---


def test_update_can_keep_its_own_slot(db, haircut):
    appointment = svc.create_appointment(db, booking(haircut.id), NOW)
    data = AppointmentUpdate(**booking(haircut.id).model_dump() | {"notes": "VIP"})

    updated = svc.update_appointment(db, appointment.id, data, NOW)

    assert updated.notes == "VIP"


def test_cannot_edit_canceled_appointment(db, haircut):
    appointment = svc.create_appointment(db, booking(haircut.id), NOW)
    svc.change_status(db, appointment.id, "cancelado", NOW)

    with pytest.raises(ConflictError):
        svc.update_appointment(
            db,
            appointment.id,
            AppointmentUpdate(**booking(haircut.id).model_dump()),
            NOW,
        )
    with pytest.raises(ConflictError):
        svc.change_status(db, appointment.id, "concluido", NOW)


def test_cannot_complete_future_appointment(db, haircut):
    appointment = svc.create_appointment(db, booking(haircut.id), NOW)
    with pytest.raises(BusinessRuleError, match="ainda não começou"):
        svc.change_status(db, appointment.id, "concluido", NOW)


def test_complete_after_start_counts_revenue(db, haircut):
    appointment = svc.create_appointment(db, booking(haircut.id), NOW)
    later = TUESDAY_10H + timedelta(minutes=5)

    svc.change_status(db, appointment.id, "concluido", later)

    summary = svc.summary(db)
    assert summary.completed == 1
    assert summary.revenue == Decimal("50.00")


# --- horários disponíveis ---


def test_available_slots_skip_busy_and_past_times(db, haircut):
    svc.create_appointment(db, booking(haircut.id), NOW)  # 10:00-11:00 ocupado

    slots = svc.available_slots(db, haircut.id, date(2026, 12, 8), NOW)

    assert slots[0] == "08:00"
    assert "09:30" not in slots  # 09:30-10:30 cruza o agendamento
    assert "10:00" not in slots and "10:30" not in slots
    assert "11:00" in slots
    assert slots[-1] == "17:00"  # último início que termina até 18:00


def test_available_slots_today_only_future(db, haircut):
    slots = svc.available_slots(db, haircut.id, NOW.date(), NOW)
    assert slots[0] == "09:30"


def test_no_slots_on_sunday(db, haircut):
    assert svc.available_slots(db, haircut.id, date(2026, 12, 13), NOW) == []


@pytest.mark.parametrize("open_hour,close_hour", [(18, 8), (8, 8), (8, 24), (-1, 18)])
def test_settings_reject_invalid_business_hours(open_hour, close_hour):
    from app.core.config import Settings

    with pytest.raises(ValueError, match="Expediente inválido"):
        Settings(open_hour=open_hour, close_hour=close_hour)
