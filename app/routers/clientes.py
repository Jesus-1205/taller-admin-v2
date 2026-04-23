from typing import Annotated, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from sqlalchemy import or_, func
from app.database import get_db
from app.services import cliente_service
from app import models, schemas



router = APIRouter(prefix="/api/clientes", tags=["clientes"])

# Alias para el tipado como session y la dependencia de get_db
DbSession = Annotated[Session, Depends(get_db)]

"""Buscar clientes (para autocompletado) - NO tiene paginación
Endpoint para búsqueda rápida de clientes mediante texto parcial
Busca en razón social, RIF/Cédula y teléfono
Ideal para campos de autocompletado en formularios"""
@router.get("/buscar")
def buscar_clientes(
    db: DbSession,
    q: str = Query(default="", description="Texto de búsqueda"),
    limit: Annotated[int, Query(ge=1, le=50)] = 10
):
    """Búsqueda rápida para autocompletado sin paginación."""
    if not q or len(q) < 1:
        return {"items": []}
    
    s = f"%{q}%"
    items = db.query(models.Cliente).filter(
        models.Cliente.activo == True
    ).filter(or_(
        models.Cliente.razon_social.ilike(s),
        models.Cliente.rif_cedula.ilike(s),
        models.Cliente.telefono.ilike(s),
    )).order_by(models.Cliente.razon_social).limit(limit).all()
    
    results = []
    for c in items:
        out = schemas.ClienteOut.model_validate(c)
        out.num_vehiculos = len(c.vehiculos) if hasattr(c, 'vehiculos') else 0
        results.append(out)
    
    return {"items": results}

"""Endpoint principal para listar clientes con paginación
Permite búsqueda por texto y muestra el conteo de vehículos por cliente
Retorna resultados paginados para mejor rendimiento"""
@router.get("/", response_model=schemas.PaginatedResponse[schemas.ClienteOut])
def list_clientes(
    db: DbSession,
    page: Annotated[int, Query(ge=1)] = 1,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
    search: str | None = None
):
    """Lista clientes con paginación y conteo de vehículos."""
    skip = (page - 1) * limit
    
    if search:
        s = f"%{search}%"
        base_query = db.query(models.Cliente).filter(
            models.Cliente.activo == True
        ).filter(or_(
            models.Cliente.razon_social.ilike(s),
            models.Cliente.rif_cedula.ilike(s),
            models.Cliente.telefono.ilike(s),
        ))
        total = base_query.count()
        items_data = base_query.order_by(
            models.Cliente.razon_social
        ).offset(skip).limit(limit).all()
    else:
        total = db.query(func.count(models.Cliente.id_cliente)).filter(
            models.Cliente.activo == True
        ).scalar() or 0
        items_data = cliente_service.get_all_with_count(db, skip=skip, limit=limit, search=None)
    
    items = []
    if search:
        for c in items_data:
            out = schemas.ClienteOut.model_validate(c)
            out.num_vehiculos = len(c.vehiculos) if hasattr(c, 'vehiculos') else 0
            items.append(out)
    else:
        for c, num in items_data:
            out = schemas.ClienteOut.model_validate(c)
            out.num_vehiculos = num
            items.append(out)
    
    return schemas.PaginatedResponse.create(items, total, page, limit)

"""Endpoint para búsqueda exacta por RIF/Cédula
Utilizado para validación de duplicados o búsqueda específica
Retorna un único cliente o null si no existe"""
@router.get("/lookup", response_model=schemas.ClienteOut | None)
def buscar_por_rif(rif: str, db: DbSession):
    """Búsqueda exacta por RIF/Cédula."""
    c = cliente_service.get_by_rif(db, rif)
    if not c: return None
    out = schemas.ClienteOut.model_validate(c)
    out.num_vehiculos = len(c.vehiculos)
    return out

"""Endpoint para obtener un cliente específico por su ID
Retorna todos los datos del cliente incluyendo conteo de vehículos
Lanza error 404 si el cliente no existe"""
@router.get("/{id_cliente}", response_model=schemas.ClienteOut)
def get_cliente(id_cliente: int, db: DbSession):
    c = cliente_service.get_one(db, id_cliente)
    if not c: 
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente no encontrado")
    out = schemas.ClienteOut.model_validate(c)
    out.num_vehiculos = len(c.vehiculos)
    return out

"""Endpoint para obtener todos los vehículos de un cliente específico
Recibe el ID del cliente y retorna su lista de vehículos
Útil para mostrar el inventario de vehículos por cliente"""
@router.get("/{id_cliente}/vehiculos", response_model=List[schemas.VehiculoOut])
def vehiculos_cliente(id_cliente: int, db: DbSession):
    c = cliente_service.get_one(db, id_cliente)
    if not c: 
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente no encontrado")
    
    # El esquema VehiculoOut extraerá el nombre/rif del cliente automáticamente
    return c.vehiculos

"""Endpoint para crear un nuevo cliente
Recibe los datos del cliente y lo registra en el sistema
Retorna el cliente creado con su ID asignado"""
@router.post("/", response_model=schemas.ClienteOut, status_code=status.HTTP_201_CREATED)
def create_cliente(data: schemas.ClienteCreate, db: DbSession):
    return cliente_service.create(db, data)

"""Endpoint para actualizar datos de un cliente existente
Recibe el ID del cliente y los nuevos datos a actualizar
Retorna el cliente actualizado o error 404 si no existe"""
@router.put("/{id_cliente}", response_model=schemas.ClienteOut)
def update_cliente(id_cliente: int, data: schemas.ClienteUpdate, db: DbSession):
    obj = cliente_service.update(db, id_cliente, data)
    if not obj: 
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente no encontrado")
    return obj

"""Endpoint para eliminar un cliente (Soft delete)
Elimina un cliente solo si no tiene vehículos asociados
Retorna confirmación o error 409 si tiene vehículos relacionados"""
@router.delete("/{id_cliente}")
def delete_cliente(id_cliente: int, db: DbSession):
    try:
        if not cliente_service.delete(db, id_cliente):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente no encontrado")
        return {"ok": True}
    except IntegrityError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No se puede eliminar el cliente porque tiene vehículos asociados. "
                "Elimine primero los vehículos del cliente.",
        )
