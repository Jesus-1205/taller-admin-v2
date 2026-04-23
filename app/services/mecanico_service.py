from sqlalchemy.orm import Session
from sqlalchemy import func
from app import models, schemas


def get_all(db: Session, solo_activos: bool = True):
    q = db.query(models.Mecanico)
    if solo_activos:
        q = q.filter(models.Mecanico.activo == True)
    return q.order_by(models.Mecanico.nombre).all()


def get_one(db: Session, id_mecanico: int):
    return db.query(models.Mecanico).filter(
        models.Mecanico.id_mecanico == id_mecanico
    ).first()


def create(db: Session, data: schemas.MecanicoCreate) -> models.Mecanico:
    obj = models.Mecanico(**data.model_dump())
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj


def update(db: Session, id_mecanico: int, data: schemas.MecanicoUpdate):
    obj = get_one(db, id_mecanico)
    if not obj:
        return None
    cambios = {k: v for k, v in data.model_dump(exclude_unset=True).items()
               if getattr(obj, k, None) != v}
    for k, v in cambios.items():
        setattr(obj, k, v)
    db.commit()
    db.refresh(obj)
    return obj


def delete(db: Session, id_mecanico: int) -> bool:
    """Soft delete: marca el mecánico como inactivo."""
    obj = get_one(db, id_mecanico)
    if not obj:
        return False
    obj.activo = False
    db.commit()
    return True
