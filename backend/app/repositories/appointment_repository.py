from datetime import date, datetime, time, timedelta

from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.models import Appointment, AppointmentStatus

# Chave arbitrária (fixa) do advisory lock que protege a agenda.
SCHEDULE_LOCK_KEY = 216_001


class AppointmentRepository:
    def __init__(self, db: Session):
        self.db = db

    def search(
        self,
        *,
        day: date | None = None,
        status: str | None = None,
        service_id: int | None = None,
        client: str | None = None,
    ) -> list[Appointment]:
        query = select(Appointment).order_by(Appointment.starts_at)
        if day is not None:
            start = datetime.combine(day, time.min)
            query = query.where(
                Appointment.starts_at >= start,
                Appointment.starts_at < start + timedelta(days=1),
            )
        if status is not None:
            query = query.where(Appointment.status == status)
        if service_id is not None:
            query = query.where(Appointment.service_id == service_id)
        if client:
            query = query.where(
                # autoescape: "%" e "_" digitados na busca são texto, não curinga.
                func.lower(Appointment.client_name).contains(
                    client.lower(), autoescape=True
                )
            )
        return list(self.db.scalars(query).unique().all())

    def get(self, appointment_id: int) -> Appointment | None:
        return self.db.get(Appointment, appointment_id)

    def lock_schedule(self) -> None:
        """Serializa as gravações na agenda até o fim da transação.

        Sem isso, duas requisições simultâneas podem passar pela verificação de
        conflito ao mesmo tempo e gravar horários sobrepostos. No PostgreSQL usa
        um advisory lock de transação, liberado no commit/rollback. O SQLite
        (usado nos testes) já serializa as escritas, então não precisa de lock.
        """
        if self.db.get_bind().dialect.name == "postgresql":
            self.db.execute(
                text("SELECT pg_advisory_xact_lock(:key)"), {"key": SCHEDULE_LOCK_KEY}
            )

    def find_overlapping(
        self, starts_at: datetime, ends_at: datetime, ignore_id: int | None = None
    ) -> list[Appointment]:
        """Agendamentos ativos cujo intervalo cruza [starts_at, ends_at)."""
        query = select(Appointment).where(
            Appointment.status == AppointmentStatus.SCHEDULED.value,
            Appointment.starts_at < ends_at,
            Appointment.ends_at > starts_at,
        )
        if ignore_id is not None:
            query = query.where(Appointment.id != ignore_id)
        return list(self.db.scalars(query).unique().all())

    def count_by_status(self) -> dict[str, int]:
        query = select(Appointment.status, func.count(Appointment.id)).group_by(
            Appointment.status
        )
        return {status: total for status, total in self.db.execute(query).all()}

    def revenue(self) -> float | None:
        query = select(func.sum(Appointment.price)).where(
            Appointment.status == AppointmentStatus.COMPLETED.value
        )
        return self.db.scalar(query)

    def create(self, **data) -> Appointment:
        appointment = Appointment(**data)
        self.db.add(appointment)
        self.db.commit()
        self.db.refresh(appointment)
        return appointment

    def update(self, appointment: Appointment, **changes) -> Appointment:
        for field, value in changes.items():
            setattr(appointment, field, value)
        self.db.commit()
        self.db.refresh(appointment)
        return appointment

    def delete(self, appointment: Appointment) -> None:
        self.db.delete(appointment)
        self.db.commit()
