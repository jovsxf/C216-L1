"""Regras de negócio dos agendamentos.

Regras implementadas:
- o serviço precisa existir e estar ativo para receber novos agendamentos;
- o horário deve estar no futuro;
- não há atendimento aos domingos;
- o atendimento precisa começar e terminar dentro do expediente;
- dois agendamentos ativos não podem se sobrepor (há um único profissional),
  inclusive sob requisições simultâneas (ver AppointmentRepository.lock_schedule);
- apenas agendamentos "agendado" podem ser editados, concluídos ou cancelados;
- só é possível concluir um atendimento que já começou.
"""

from datetime import date, datetime, time, timedelta
from decimal import Decimal

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import BusinessRuleError, ConflictError, NotFoundError
from app.models import Appointment, AppointmentStatus, Service
from app.repositories.appointment_repository import AppointmentRepository
from app.repositories.service_repository import ServiceRepository
from app.schemas.appointment import (
    AppointmentCreate,
    AppointmentSummary,
    AppointmentUpdate,
)

SLOT_STEP_MINUTES = 30
SUNDAY = 6

APPOINTMENT_NOT_FOUND = "Agendamento não encontrado"
SERVICE_NOT_FOUND = "Serviço não encontrado"
SERVICE_INACTIVE = "Serviço inativo não aceita novos agendamentos"
PAST_DATE = "O agendamento deve ser feito para uma data e hora futuras"
SUNDAY_CLOSED = "Não há atendimento aos domingos"
OUTSIDE_HOURS = "O atendimento deve ocorrer entre {open:02d}:00 e {close:02d}:00"
TIME_CONFLICT = "Horário indisponível: conflita com outro agendamento"
NOT_EDITABLE = "Somente agendamentos com status 'agendado' podem ser alterados"
NOT_STARTED = "Não é possível concluir um atendimento que ainda não começou"


def _business_hours(day: date) -> tuple[datetime, datetime]:
    return (
        datetime.combine(day, time(settings.open_hour)),
        datetime.combine(day, time(settings.close_hour)),
    )


def _get_bookable_service(
    db: Session, service_id: int, current: Appointment | None = None
) -> Service:
    service = ServiceRepository(db).get(service_id)
    if service is None:
        raise NotFoundError(SERVICE_NOT_FOUND)
    # Ao editar, manter o mesmo serviço é permitido mesmo se ele foi desativado.
    keeping_same = current is not None and current.service_id == service_id
    if not service.active and not keeping_same:
        raise BusinessRuleError(SERVICE_INACTIVE)
    return service


def validate_schedule(starts_at: datetime, ends_at: datetime, now: datetime) -> None:
    """Valida data futura, dia útil e expediente (sem acessar o banco)."""
    if starts_at <= now:
        raise BusinessRuleError(PAST_DATE)
    if starts_at.weekday() == SUNDAY:
        raise BusinessRuleError(SUNDAY_CLOSED)
    opening, closing = _business_hours(starts_at.date())
    if starts_at < opening or ends_at > closing:
        raise BusinessRuleError(
            OUTSIDE_HOURS.format(open=settings.open_hour, close=settings.close_hour)
        )


def _ensure_free(
    repository: AppointmentRepository,
    starts_at: datetime,
    ends_at: datetime,
    ignore_id: int | None = None,
) -> None:
    if repository.find_overlapping(starts_at, ends_at, ignore_id=ignore_id):
        raise ConflictError(TIME_CONFLICT)


def list_appointments(db: Session, **filters) -> list[Appointment]:
    return AppointmentRepository(db).search(**filters)


def get_appointment(db: Session, appointment_id: int) -> Appointment:
    appointment = AppointmentRepository(db).get(appointment_id)
    if appointment is None:
        raise NotFoundError(APPOINTMENT_NOT_FOUND)
    return appointment


def create_appointment(
    db: Session, data: AppointmentCreate, now: datetime
) -> Appointment:
    repository = AppointmentRepository(db)
    service = _get_bookable_service(db, data.service_id)
    ends_at = data.starts_at + timedelta(minutes=service.duration_minutes)
    validate_schedule(data.starts_at, ends_at, now)
    repository.lock_schedule()
    _ensure_free(repository, data.starts_at, ends_at)
    return repository.create(
        **data.model_dump(),
        ends_at=ends_at,
        price=service.price,
        status=AppointmentStatus.SCHEDULED.value,
    )


def update_appointment(
    db: Session, appointment_id: int, data: AppointmentUpdate, now: datetime
) -> Appointment:
    repository = AppointmentRepository(db)
    appointment = get_appointment(db, appointment_id)
    if appointment.status != AppointmentStatus.SCHEDULED:
        raise ConflictError(NOT_EDITABLE)
    service = _get_bookable_service(db, data.service_id, current=appointment)
    ends_at = data.starts_at + timedelta(minutes=service.duration_minutes)
    validate_schedule(data.starts_at, ends_at, now)
    repository.lock_schedule()
    _ensure_free(repository, data.starts_at, ends_at, ignore_id=appointment_id)
    changes = data.model_dump()
    changes["ends_at"] = ends_at
    if service.id != appointment.service_id:
        changes["price"] = service.price
    return repository.update(appointment, **changes)


def change_status(
    db: Session, appointment_id: int, new_status: str, now: datetime
) -> Appointment:
    repository = AppointmentRepository(db)
    appointment = get_appointment(db, appointment_id)
    if appointment.status != AppointmentStatus.SCHEDULED:
        raise ConflictError(NOT_EDITABLE)
    if new_status == AppointmentStatus.COMPLETED and appointment.starts_at > now:
        raise BusinessRuleError(NOT_STARTED)
    return repository.update(appointment, status=new_status)


def delete_appointment(db: Session, appointment_id: int) -> None:
    repository = AppointmentRepository(db)
    repository.delete(get_appointment(db, appointment_id))


def available_slots(
    db: Session, service_id: int, day: date, now: datetime
) -> list[str]:
    """Horários livres (HH:MM) para o serviço no dia, em passos de 30 min."""
    service = _get_bookable_service(db, service_id)
    if day.weekday() == SUNDAY:
        return []
    duration = timedelta(minutes=service.duration_minutes)
    opening, closing = _business_hours(day)
    busy = [
        (item.starts_at, item.ends_at)
        for item in AppointmentRepository(db).search(
            day=day, status=AppointmentStatus.SCHEDULED.value
        )
    ]
    slots = []
    start = opening
    while start + duration <= closing:
        end = start + duration
        overlaps = any(b_start < end and b_end > start for b_start, b_end in busy)
        if start > now and not overlaps:
            slots.append(start.strftime("%H:%M"))
        start += timedelta(minutes=SLOT_STEP_MINUTES)
    return slots


def summary(db: Session) -> AppointmentSummary:
    repository = AppointmentRepository(db)
    counts = repository.count_by_status()
    revenue = repository.revenue()
    return AppointmentSummary(
        total=sum(counts.values()),
        scheduled=counts.get(AppointmentStatus.SCHEDULED.value, 0),
        completed=counts.get(AppointmentStatus.COMPLETED.value, 0),
        canceled=counts.get(AppointmentStatus.CANCELED.value, 0),
        revenue=Decimal(str(revenue or 0)).quantize(Decimal("0.01")),
    )
