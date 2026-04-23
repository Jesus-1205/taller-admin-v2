from sqlalchemy.orm import Session
from sqlalchemy import func, or_
from sqlalchemy.exc import IntegrityError
from app import models, schemas


def get_all(db, skip=0, limit=100, search=None, id_cliente=None):
    q = (
        db.query(models.Vehiculo)
        .outerjoin(models.Cliente, models.Vehiculo.id_cliente == models.Cliente.id_cliente)
        .filter(models.Vehiculo.activo == True)
    )
    if id_cliente:
        q = q.filter(models.Vehiculo.id_cliente == id_cliente)
    if search:
        s = f"%{search}%"
        q = q.filter(or_(
            models.Vehiculo.placa.ilike(s),
            models.Vehiculo.modelo.ilike(s),
            models.Cliente.razon_social.ilike(s),
            models.Cliente.rif_cedula.ilike(s),
        ))
    return q.offset(skip).limit(limit).all()


def get_one(db, placa):
    return db.query(models.Vehiculo).filter(
        models.Vehiculo.placa == placa,
        models.Vehiculo.activo == True,
    ).first()


def create(db, data: schemas.VehiculoCreate):
    obj = models.Vehiculo(**data.model_dump())
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj


def update(db, placa, data: schemas.VehiculoUpdate):
    obj = get_one(db, placa)
    if not obj:
        return None
    cambios = {k: v for k, v in data.model_dump().items()
            if getattr(obj, k, None) != v and k != "id_cliente"}
    for k, v in data.model_dump().items():
        setattr(obj, k, v)
    db.commit()
    db.refresh(obj)
    return obj


def cambiar_propietario(db: Session, placa: str, id_cliente: int):
    """Actualiza únicamente el id_cliente de un vehículo (cambio de propietario)."""
    obj = get_one(db, placa)
    if not obj:
        return None
    cliente_anterior = obj.id_cliente
    obj.id_cliente = id_cliente
    db.commit()
    db.refresh(obj)
    # Obtener nombre del nuevo propietario para el log
    nuevo_cliente = db.query(models.Cliente).filter(
        models.Cliente.id_cliente == id_cliente
    ).first()
    return obj


def delete(db, placa) -> bool:
    """Soft delete: marca el vehículo como inactivo. No elimina físicamente."""
    obj = get_one(db, placa)
    if not obj:
        return False
    obj.activo = False
    db.commit()
    return True


def count(db):
    return db.query(func.count(models.Vehiculo.placa)).filter(
        models.Vehiculo.activo == True
    ).scalar()
