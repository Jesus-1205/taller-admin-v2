from sqlalchemy.orm import Session
from sqlalchemy import func, or_
from app import models, schemas
from typing import Optional
from fastapi import HTTPException, status



def get_all_with_count(db: Session, skip: int = 0, limit: int = 100, search: str | None = None):
    # Soft Delete: solo mostramos clientes activos en la interfaz.
    query = (
        db.query(
            models.Cliente,
            func.count(models.Vehiculo.placa).label("num_vehiculos")
        )
        .outerjoin(models.Vehiculo, models.Vehiculo.id_cliente == models.Cliente.id_cliente)
        .filter(models.Cliente.activo == True)
        .group_by(models.Cliente.id_cliente)
    )

    if search:
        s = f"%{search}%"
        query = query.filter(or_(
            models.Cliente.razon_social.ilike(s),
            models.Cliente.rif_cedula.ilike(s),
            models.Cliente.telefono.ilike(s),
        ))

    return query.offset(skip).limit(limit).all()


def get_one(db: Session, id_cliente: int) -> Optional[models.Cliente]:
    return db.query(models.Cliente).filter(
        models.Cliente.id_cliente == id_cliente,
        models.Cliente.activo == True,
    ).first()


def get_by_rif(db: Session, rif: str) -> Optional[models.Cliente]:
    return db.query(models.Cliente).filter(
        models.Cliente.rif_cedula.ilike(rif),
        models.Cliente.activo == True,
    ).first()


def create(db: Session, data: schemas.ClienteCreate) -> models.Cliente:
        cliente_existe = db.query(models.Cliente).filter(models.Cliente.rif_cedula == data.rif_cedula).first()
        if cliente_existe:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Ya existe un cliente con el Rif/Cédula: {data.rif_cedula}")
        obj = models.Cliente(**data.model_dump())
        db.add(obj)
        db.commit()
        db.refresh(obj)
        return obj


def update(db: Session, id_cliente: int, data: schemas.ClienteUpdate) -> Optional[models.Cliente]:
    obj = get_one(db, id_cliente)
    if not obj:
        return None
    cambios = {k: v for k, v in data.model_dump(exclude_unset=True).items()
            if getattr(obj, k, None) != v}
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(obj, k, v)
    db.commit()
    db.refresh(obj)
    return obj


def delete(db: Session, id_cliente: int) -> bool:
    """
    Soft Delete: en lugar de borrar fisicamente el registro,
    se marca como inactivo (activo=False).
    Retorna True si se desactivo correctamente.
    Retorna False si el cliente no existe o ya estaba inactivo.
    """
    obj = get_one(db, id_cliente)
    if not obj:
        return False

    obj.activo = False
    db.commit()
    return True


def count(db: Session) -> int:
    # Solo cuenta clientes activos para las metricas del dashboard
    return db.query(func.count(models.Cliente.id_cliente)).filter(
        models.Cliente.activo == True
    ).scalar()
