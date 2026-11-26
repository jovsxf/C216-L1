from datetime import datetime
from zoneinfo import ZoneInfo

from app.core.config import settings


def get_now() -> datetime:
    """Data/hora local (sem fuso) do estabelecimento.

    Exposta como dependência do FastAPI para que os testes possam
    "congelar" o relógio com app.dependency_overrides.
    """
    return datetime.now(ZoneInfo(settings.timezone)).replace(tzinfo=None, microsecond=0)
