from datetime import date, datetime
from typing import Literal

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.core.clock import get_now
from app.database.session import get_db
from app.schemas.appointment import (
    AppointmentCreate,
    AppointmentRead,
    AppointmentStatusUpdate,
    AppointmentSummary,
    AppointmentUpdate,
    AvailableSlots,
)
from app.services import appointment_service

router = APIRouter(prefix="/appointments", tags=["appointments"])

StatusFilter = Literal["agendado", "concluido", "cancelado"]


@router.get("", response_model=list[AppointmentRead])
def list_appointments(
    date: date | None = None,
    status: StatusFilter | None = None,
    service_id: int | None = None,
    client: str | None = Query(default=None, max_length=120),
    db: Session = Depends(get_db),
):
    return appointment_service.list_appointments(
        db, day=date, status=status, service_id=service_id, client=client
    )


# Rotas fixas antes de "/{appointment_id}" para não conflitarem.
@router.get("/summary", response_model=AppointmentSummary)
def get_summary(db: Session = Depends(get_db)):
    return appointment_service.summary(db)


@router.get("/available-slots", response_model=AvailableSlots)
def get_available_slots(
    service_id: int,
    date: date,
    db: Session = Depends(get_db),
    now: datetime = Depends(get_now),
):
    slots = appointment_service.available_slots(db, service_id, date, now)
    return AvailableSlots(service_id=service_id, date=date, slots=slots)


@router.get("/{appointment_id}", response_model=AppointmentRead)
def get_appointment(appointment_id: int, db: Session = Depends(get_db)):
    return appointment_service.get_appointment(db, appointment_id)


@router.post("", response_model=AppointmentRead, status_code=201)
def create_appointment(
    data: AppointmentCreate,
    db: Session = Depends(get_db),
    now: datetime = Depends(get_now),
):
    return appointment_service.create_appointment(db, data, now)


@router.put("/{appointment_id}", response_model=AppointmentRead)
def update_appointment(
    appointment_id: int,
    data: AppointmentUpdate,
    db: Session = Depends(get_db),
    now: datetime = Depends(get_now),
):
    return appointment_service.update_appointment(db, appointment_id, data, now)


@router.patch("/{appointment_id}/status", response_model=AppointmentRead)
def change_status(
    appointment_id: int,
    data: AppointmentStatusUpdate,
    db: Session = Depends(get_db),
    now: datetime = Depends(get_now),
):
    return appointment_service.change_status(db, appointment_id, data.status, now)


@router.delete("/{appointment_id}", status_code=204)
def delete_appointment(appointment_id: int, db: Session = Depends(get_db)):
    appointment_service.delete_appointment(db, appointment_id)
    return Response(status_code=204)
