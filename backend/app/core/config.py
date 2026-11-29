import os
from dataclasses import dataclass, field

DEFAULT_DATABASE_URL = "sqlite:///./agenda.db"
DEFAULT_CORS_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173"


def parse_origins(value: str) -> list[str]:
    return [origin.strip() for origin in value.split(",") if origin.strip()]


@dataclass(frozen=True)
class Settings:
    database_url: str = field(
        default_factory=lambda: os.getenv("DATABASE_URL", DEFAULT_DATABASE_URL)
    )
    cors_origins: list[str] = field(
        default_factory=lambda: parse_origins(
            os.getenv("CORS_ORIGINS", DEFAULT_CORS_ORIGINS)
        )
    )
    # Fuso usado para decidir o que é "passado" e "futuro" nos agendamentos.
    timezone: str = field(
        default_factory=lambda: os.getenv("APP_TIMEZONE", "America/Sao_Paulo")
    )
    # Expediente: atendimentos começam a partir de OPEN e terminam até CLOSE.
    open_hour: int = field(default_factory=lambda: int(os.getenv("OPEN_HOUR", "8")))
    close_hour: int = field(default_factory=lambda: int(os.getenv("CLOSE_HOUR", "18")))

    def __post_init__(self) -> None:
        # Falha logo na inicialização em vez de gerar horários absurdos depois.
        if not 0 <= self.open_hour < self.close_hour <= 23:
            raise ValueError(
                "Expediente inválido: exige 0 <= OPEN_HOUR < CLOSE_HOUR <= 23"
            )


settings = Settings()
