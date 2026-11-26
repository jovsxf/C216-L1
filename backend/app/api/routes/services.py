from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.service import ServiceCreate, ServiceRead, ServiceUpdate
from app.services import catalog_service

router = APIRouter(prefix="/services", tags=["services"])


@router.get("", response_model=list[ServiceRead])
def list_services(active: bool | None = None, db: Session = Depends(get_db)):
    return catalog_service.list_services(db, active=active)


@router.get("/{service_id}", response_model=ServiceRead)
def get_service(service_id: int, db: Session = Depends(get_db)):
    return catalog_service.get_service(db, service_id)


@router.post("", response_model=ServiceRead, status_code=201)
def create_service(data: ServiceCreate, db: Session = Depends(get_db)):
    return catalog_service.create_service(db, data)


@router.patch("/{service_id}", response_model=ServiceRead)
def update_service(service_id: int, data: ServiceUpdate, db: Session = Depends(get_db)):
    return catalog_service.update_service(db, service_id, data)


@router.delete("/{service_id}", status_code=204)
def delete_service(service_id: int, db: Session = Depends(get_db)):
    catalog_service.delete_service(db, service_id)
    return Response(status_code=204)
