from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from zoneinfo import ZoneInfo

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.core.config import settings
from app.schemas.service import ServiceSummary

PHONE_PATTERN = r"^[0-9()+\-\s]{8,20}$"


class AppointmentBase(BaseModel):
    client_name: str = Field(min_length=2, max_length=120)
    client_phone: str = Field(pattern=PHONE_PATTERN)
    service_id: int = Field(gt=0)
    starts_at: datetime
    notes: str | None = Field(default=None, max_length=500)

    @field_validator("client_name", "client_phone", mode="before")
    @classmethod
    def strip(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator("notes")
    @classmethod
    def clean_notes(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return value.strip() or None

    @field_validator("starts_at")
    @classmethod
    def normalize_start(cls, value: datetime) -> datetime:
        # Os horários são gravados no horário local do estabelecimento (sem
        # fuso). Se o cliente mandar um fuso (ex.: "...Z"), convertemos antes
        # de descartá-lo, para não deslocar o atendimento em algumas horas.
        if value.tzinfo is not None:
            value = value.astimezone(ZoneInfo(settings.timezone))
        value = value.replace(tzinfo=None, second=0, microsecond=0)
        if value.minute % 5 != 0:
            raise ValueError("o horário deve estar em intervalos de 5 minutos")
        return value


class AppointmentCreate(AppointmentBase):
    pass


class AppointmentUpdate(AppointmentBase):
    """Edição completa (PUT) de um agendamento ainda ativo."""


class AppointmentStatusUpdate(BaseModel):
    status: Literal["concluido", "cancelado"]


class AppointmentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    client_name: str
    client_phone: str
    service_id: int
    service: ServiceSummary
    starts_at: datetime
    ends_at: datetime
    price: Decimal
    status: str
    notes: str | None


class AvailableSlots(BaseModel):
    service_id: int
    date: date
    slots: list[str]


class AppointmentSummary(BaseModel):
    total: int
    scheduled: int
    completed: int
    canceled: int
    revenue: Decimal
