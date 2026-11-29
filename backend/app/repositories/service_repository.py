from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Appointment, Service


class ServiceRepository:
    def __init__(self, db: Session):
        self.db = db

    def search(self, active: bool | None = None) -> list[Service]:
        query = select(Service).order_by(Service.name)
        if active is not None:
            query = query.where(Service.active == active)
        return list(self.db.scalars(query).all())

    def get(self, service_id: int) -> Service | None:
        return self.db.get(Service, service_id)

    def get_by_name(self, name: str) -> Service | None:
        query = select(Service).where(func.lower(Service.name) == name.lower())
        return self.db.scalars(query).first()

    def count_appointments(self, service_id: int) -> int:
        query = select(func.count(Appointment.id)).where(
            Appointment.service_id == service_id
        )
        return self.db.scalar(query) or 0

    def create(self, **data) -> Service:
        service = Service(**data)
        self.db.add(service)
        self.db.commit()
        self.db.refresh(service)
        return service

    def update(self, service: Service, **changes) -> Service:
        for field, value in changes.items():
            setattr(service, field, value)
        self.db.commit()
        self.db.refresh(service)
        return service

    def delete(self, service: Service) -> None:
        self.db.delete(service)
        self.db.commit()
