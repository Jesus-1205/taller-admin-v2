from typing import Annotated, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_, func
from app.database import get_db
from app.services import vehiculo_service, cliente_service
from app import models, schemas



router = APIRouter(prefix="/api/vehiculos", tags=["vehiculos"])

# Alias para la base de datos inyectada
DbSession = Annotated[Session, Depends(get_db)]


"""Endpoint para búsqueda múltiple de vehículos con texto parcial
Busca en placa, modelo, color y datos del cliente
Ideal para campos de autocompletado en formularios"""
@router.get("/buscar")
def buscar_vehiculos(
    db: DbSession,
    q: str = Query(default="", description="Texto de búsqueda"),
    limit: Annotated[int, Query(ge=1, le=50)] = 10
):
    """Búsqueda rápida para autocompletado sin paginación."""
    if not q or len(q) < 1:
        return {"items": []}
    
    s = f"%{q}%"
    items = db.query(models.Vehiculo).outerjoin(
        models.Cliente, models.Vehiculo.id_cliente == models.Cliente.id_cliente
    ).filter(
        models.Vehiculo.activo == True
    ).filter(or_(
        models.Vehiculo.placa.ilike(s),
        models.Vehiculo.modelo.ilike(s),
        models.Cliente.razon_social.ilike(s),
        models.Cliente.rif_cedula.ilike(s),
    )).order_by(models.Vehiculo.placa).limit(limit).all()
    
    results = [schemas.VehiculoOut.model_validate(v) for v in items]
    return {"items": results}

"""Endpoint principal para listar vehículos con paginación
Permite búsqueda por texto y filtrado por cliente
Retorna resultados paginados para mejor rendimiento"""
@router.get("/", response_model=schemas.PaginatedResponse[schemas.VehiculoOut])
def list_vehiculos(
    db: DbSession,
    page: Annotated[int, Query(ge=1)] = 1,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
    search: str | None = None,
    id_cliente: int | None = None
):
    """Lista vehículos con paginación y búsqueda por placa, modelo, color o nombre del cliente."""
    skip = (page - 1) * limit
    
    base = db.query(models.Vehiculo).outerjoin(
        models.Cliente, models.Vehiculo.id_cliente == models.Cliente.id_cliente
    ).filter(models.Vehiculo.activo == True)
    
    if search:
        s = f"%{search}%"
        base = base.filter(or_(
            models.Vehiculo.placa.ilike(s),
            models.Vehiculo.modelo.ilike(s),
            models.Vehiculo.color.ilike(s),
            models.Cliente.razon_social.ilike(s),
        ))
    
    if id_cliente:
        base = base.filter(models.Vehiculo.id_cliente == id_cliente)
    
    total = base.count()
    items = base.order_by(models.Vehiculo.placa).offset(skip).limit(limit).all()
    
    return schemas.PaginatedResponse.create(items, total, page, limit)


"""Endpoint para buscar vehículo por placa con ID incluido
Retorna vehículo completo con ID o null si no existe
Utilizado por las aplicaciones frontend que necesitan el ID del vehículo"""
@router.get("/buscar/{placa}", response_model=schemas.VehiculoOut | None)
def buscar_placa(placa: str, db: DbSession):
    """Busca un vehículo por su placa."""
    v = db.query(models.Vehiculo).outerjoin(
        models.Cliente, models.Vehiculo.id_cliente == models.Cliente.id_cliente
    ).filter(
        models.Vehiculo.placa == placa.upper(),
        models.Vehiculo.activo == True,
    ).first()
    if not v:
        return None
    return schemas.VehiculoOut(
        placa=v.placa,
        modelo=v.modelo,
        anio=v.anio,
        color=v.color,
        activo=v.activo,
        id_cliente=v.id_cliente,
        cliente_nombre=v.cliente.razon_social if v.cliente else None,
        cliente_rif=v.cliente.rif_cedula if v.cliente else None,
    )

"""Endpoint para obtener vehículo específico por placa
Retorna todos los datos del vehículo incluyendo información del cliente
Lanza error 404 si el vehículo no existe"""
@router.get("/{placa}", response_model=schemas.VehiculoOut)
def get_vehiculo(placa: str, db: DbSession):
    v = db.query(models.Vehiculo).outerjoin(
        models.Cliente, models.Vehiculo.id_cliente == models.Cliente.id_cliente
    ).filter(
        models.Vehiculo.placa == placa,
        models.Vehiculo.activo == True,
    ).first()
    if not v:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehículo no encontrado")
    return schemas.VehiculoOut(
        placa=v.placa,
        modelo=v.modelo,
        anio=v.anio,
        color=v.color,
        activo=v.activo,
        id_cliente=v.id_cliente,
        cliente_nombre=v.cliente.razon_social if v.cliente else None,
        cliente_rif=v.cliente.rif_cedula if v.cliente else None,
    )

"""Endpoint para crear un nuevo vehículo
Valida que el cliente exista antes de crear el vehículo
Retorna el vehículo creado con su ID asignado"""
@router.post("/", response_model=schemas.VehiculoOut, status_code=status.HTTP_201_CREATED)
def create_vehiculo(data: schemas.VehiculoCreate, db: DbSession):
    if not cliente_service.get_one(db, data.id_cliente):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente no encontrado")
    return vehiculo_service.create(db, data)

"""Endpoint para cambiar el propietario de un vehículo
Actualiza únicamente el cliente propietario del vehículo
Valida que el nuevo cliente exista antes del cambio"""
@router.put("/{placa}/propietario", response_model=schemas.VehiculoOut)
def cambiar_propietario(placa: str, data: schemas.CambioPropietarioIn, db: DbSession):
    """Cambia únicamente el id_cliente (propietario) de un vehículo."""
    if not cliente_service.get_one(db, data.id_cliente):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente no encontrado")
    v = vehiculo_service.cambiar_propietario(db, placa.upper(), data.id_cliente)
    if not v:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehículo no encontrado")
    return v
 
"""Endpoint para actualizar datos de un vehículo existente
Permite modificar placa, modelo, año y color del vehículo
Retorna el vehículo actualizado o error 404 si no existe"""
@router.put("/{placa}", response_model=schemas.VehiculoOut)
def update_vehiculo(placa: str, data: schemas.VehiculoUpdate, db: DbSession):
    v = vehiculo_service.update(db, placa, data)
    if not v:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehículo no encontrado")
    return v

"""Endpoint para eliminar un vehículo (soft delete)
Desactiva el vehículo sin eliminarlo físicamente de la base
Retorna confirmación o error 404 si no existe"""
@router.delete("/{placa}")
def delete_vehiculo(placa: str, db: DbSession):
    """Soft delete: marca el vehículo como inactivo. No se elimina físicamente."""
    if not vehiculo_service.delete(db, placa):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehículo no encontrado")
    return {"ok": True}
