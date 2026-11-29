from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator

NAME_MIN = 2
NAME_MAX = 100
DESCRIPTION_MAX = 500
DURATION_MIN = 5
DURATION_MAX = 480


def _clean_text(value: str | None) -> str | None:
    if value is None:
        return None
    value = value.strip()
    return value or None


class ServiceBase(BaseModel):
    name: str = Field(min_length=NAME_MIN, max_length=NAME_MAX)
    description: str | None = Field(default=None, max_length=DESCRIPTION_MAX)
    duration_minutes: int = Field(ge=DURATION_MIN, le=DURATION_MAX)
    price: Decimal = Field(ge=0, le=100000, max_digits=10, decimal_places=2)

    @field_validator("name", mode="before")
    @classmethod
    def strip_name(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator("description")
    @classmethod
    def clean_description(cls, value):
        return _clean_text(value)

    @field_validator("duration_minutes")
    @classmethod
    def multiple_of_five(cls, value: int) -> int:
        if value % 5 != 0:
            raise ValueError("a duração deve ser múltipla de 5 minutos")
        return value


class ServiceCreate(ServiceBase):
    active: bool = True


class ServiceUpdate(BaseModel):
    """Atualização parcial (PATCH): só os campos enviados são alterados."""

    name: str | None = Field(default=None, min_length=NAME_MIN, max_length=NAME_MAX)
    description: str | None = Field(default=None, max_length=DESCRIPTION_MAX)
    duration_minutes: int | None = Field(default=None, ge=DURATION_MIN, le=DURATION_MAX)
    price: Decimal | None = Field(
        default=None, ge=0, le=100000, max_digits=10, decimal_places=2
    )
    active: bool | None = None

    @field_validator("name", mode="before")
    @classmethod
    def strip_name(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator("description")
    @classmethod
    def clean_description(cls, value):
        return _clean_text(value)

    @field_validator("duration_minutes")
    @classmethod
    def multiple_of_five(cls, value: int | None) -> int | None:
        if value is not None and value % 5 != 0:
            raise ValueError("a duração deve ser múltipla de 5 minutos")
        return value


class ServiceRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str | None
    duration_minutes: int
    price: Decimal
    active: bool


class ServiceSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    duration_minutes: int
