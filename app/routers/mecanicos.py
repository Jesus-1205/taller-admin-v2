from typing import Annotated, List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, case, text, select, extract
from sqlalchemy.orm import Session
from app.database import get_db
from app.services import mecanico_service
from app import schemas, models
from datetime import date, timedelta

from collections import defaultdict



router = APIRouter(prefix="/api/mecanicos", tags=["mecanicos"])

# Alias para la base de datos inyectada
DbSession = Annotated[Session, Depends(get_db)]


# Endpoint para listar todos los mecánicos
# Permite filtrar por estado (activos/inactivos)
# Retorna lista completa de mecánicos con sus datos básicos
@router.get("/", response_model=List[schemas.MecanicoOut])
def list_mecanicos(db: DbSession, solo_activos: bool = True):
    return mecanico_service.get_all(db, solo_activos=solo_activos)


# Endpoint para obtener un mecánico específico por su ID
# Retorna todos los datos del mecánico solicitado
# Lanza error 404 si el mecánico no existe
@router.get("/{id_mecanico}", response_model=schemas.MecanicoOut)
def get_mecanico(id_mecanico: int, db: DbSession):
    m = mecanico_service.get_one(db, id_mecanico)
    if not m:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Mecánico no encontrado"
        )
    return m


# Endpoint para crear un nuevo mecánico
# Recibe los datos del mecánico y lo registra en el sistema
# Retorna el mecánico creado con su ID asignado
@router.post("/", response_model=schemas.MecanicoOut, status_code=status.HTTP_201_CREATED)
def create_mecanico(data: schemas.MecanicoCreate, db: DbSession):
    return mecanico_service.create(db, data)


# Endpoint para actualizar datos de un mecánico existente
# Recibe el ID del mecánico y los nuevos datos a actualizar
# Retorna el mecánico actualizado o error 404 si no existe
@router.put("/{id_mecanico}", response_model=schemas.MecanicoOut)
def update_mecanico(id_mecanico: int, data: schemas.MecanicoUpdate, db: DbSession):
    m = mecanico_service.update(db, id_mecanico, data)
    if not m:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Mecánico no encontrado"
        )
    return m


# Endpoint para eliminar un mecánico (borrado lógico)
# Desactiva un mecánico del sistema
# Retorna confirmación o error 404 si no existe
@router.delete("/{id_mecanico}", response_model=dict)
def delete_mecanico(id_mecanico: int, db: DbSession):
    if not mecanico_service.delete(db, id_mecanico):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="Mecánico no encontrado"
        )
    return {"ok": True}


# Endpoint para obtener estadísticas detalladas de rendimiento por mecánico
# Calcula métricas de órdenes, montos y estados por mecánico
# Incluye tendencia mensual de los últimos 5 meses
# Solo considera Facturas y Notas de Entrega (excluye presupuestos)
@router.get("/stats/resumen")
def get_stats(db: DbSession):
    REALES = ("Factura", "Nota de Entrega")

    # Consulta principal usando SQLAlchemy 2.0 select()
    stmt = (
        select(
            models.Mecanico.id_mecanico,
            models.Mecanico.nombre,
            models.Mecanico.cedula,
            models.Mecanico.telefono,
            models.Mecanico.descripcion,
            func.sum(case((models.Orden.tipo_documento.in_(REALES), 1), else_=0)).label("total"),
            func.coalesce(func.sum(case(
                (models.Orden.tipo_documento.in_(REALES) &
                 (models.OrdenDetalle.tipo_item == "mano_de_obra"),
                 models.OrdenDetalle.cantidad * models.OrdenDetalle.precio_unitario), else_=0
            )), 0).label("monto_total"),
            func.coalesce(func.avg(case(
                (models.Orden.tipo_documento.in_(REALES) &
                 (models.OrdenDetalle.tipo_item == "mano_de_obra"),
                 models.OrdenDetalle.cantidad * models.OrdenDetalle.precio_unitario), else_=None
            )), 0).label("monto_prom"),
            func.sum(case(
                (models.Orden.tipo_documento.in_(REALES) &
                 models.Orden.estatus.in_(["En proceso", "Aprobado"]), 1), else_=0
            )).label("en_proceso"),
            func.sum(case(
                (models.Orden.tipo_documento.in_(REALES) &
                 models.Orden.estatus.in_(["Procesado", "Completado"]), 1), else_=0
            )).label("completadas"),
            func.sum(case(
                (models.Orden.tipo_documento.in_(REALES) &
                 models.Orden.estatus.in_(["Cancelado", "Anulada"]), 1), else_=0
            )).label("canceladas"),
            func.sum(case((models.Orden.tipo_documento == "Factura",         1), else_=0)).label("facturas"),
            func.sum(case((models.Orden.tipo_documento == "Nota de Entrega", 1), else_=0)).label("notas"),
        )
        .outerjoin(models.OrdenMecanico,
                   models.Mecanico.id_mecanico == models.OrdenMecanico.id_mecanico)
        .outerjoin(models.Orden,
                   (models.OrdenMecanico.id_orden == models.Orden.id_orden) &
                   (models.Orden.activo == True))
        .outerjoin(models.OrdenDetalle,
                   models.OrdenDetalle.id_orden == models.Orden.id_orden)
        .filter(models.Mecanico.activo == True)
        .group_by(models.Mecanico.id_mecanico)
        .order_by(func.sum(case((models.Orden.tipo_documento.in_(REALES), 1), else_=0)).desc())
    )

    rows = db.execute(stmt).all()

    cinco_meses_atras = date.today().replace(day=1) - timedelta(days=1)
    cinco_meses_atras = cinco_meses_atras.replace(day=1)



    def _get_mes(year, month):
        return f"{year:04d}-{month:02d}"


    trend_stmt = (
        select(
            models.Mecanico.id_mecanico,
            extract('year', models.Orden.fecha).label('anio'),
            extract('month', models.Orden.fecha).label('mes'),
            models.Orden.id_orden,
            models.OrdenDetalle.cantidad,
            models.OrdenDetalle.precio_unitario,
            models.OrdenDetalle.tipo_item,
        )
        .select_from(models.Orden)
        .outerjoin(models.OrdenMecanico, models.OrdenMecanico.id_orden == models.Orden.id_orden)
        .outerjoin(models.Mecanico, models.Mecanico.id_mecanico == models.OrdenMecanico.id_mecanico)
        .outerjoin(models.OrdenDetalle, models.OrdenDetalle.id_orden == models.Orden.id_orden)
        .filter(
            models.Orden.activo == True,
            models.Mecanico.activo == True,
            models.Orden.tipo_documento.in_(REALES),
            models.Orden.fecha >= cinco_meses_atras,
        )
    )
    trend_raw = db.execute(trend_stmt).all()

    meses_map = defaultdict(lambda: {"ordenes": set(), "monto": 0.0})
    by_mec_map = defaultdict(lambda: defaultdict(lambda: {"ordenes": set(), "monto": 0.0}))

    for r in trend_raw:
        if r.id_orden:
            meses_map[_get_mes(r.anio, r.mes)]["ordenes"].add(r.id_orden)
            if r.tipo_item == 'mano_de_obra':
                meses_map[_get_mes(r.anio, r.mes)]["monto"] += (r.cantidad or 0) * (r.precio_unitario or 0)

    for r in trend_raw:
        if r.id_orden:
            by_mec_map[r.id_mecanico][_get_mes(r.anio, r.mes)]["ordenes"].add(r.id_orden)
            if r.tipo_item == 'mano_de_obra':
                by_mec_map[r.id_mecanico][_get_mes(r.anio, r.mes)]["monto"] += (r.cantidad or 0) * (r.precio_unitario or 0)

    tendencia_global = [
        {"mes": k, "ordenes": len(v["ordenes"]), "monto": round(v["monto"], 2)}
        for k, v in sorted(meses_map.items())
    ]

    mec_trend = defaultdict(list)
    for mec_id, meses in by_mec_map.items():
        for mes, datos in meses.items():
            mec_trend[mec_id].append({"mes": mes, "ordenes": len(datos["ordenes"]), "monto": round(datos["monto"], 2)})

    return {
        "mecanicos": [
            {
                "id_mecanico": r.id_mecanico,
                "nombre":      r.nombre,
                "cedula":      r.cedula,
                "telefono":    r.telefono,
                "descripcion": r.descripcion,
                "total":       int(r.total       or 0),
                "monto_total": round(float(r.monto_total or 0), 2),
                "monto_prom":  round(float(r.monto_prom  or 0), 2),
                "en_proceso":  int(r.en_proceso  or 0),
                "completadas": int(r.completadas or 0),
                "canceladas":  int(r.canceladas  or 0),
                "facturas":    int(r.facturas    or 0),
                "notas":       int(r.notas       or 0),
                "tendencia":   mec_trend.get(r.id_mecanico, []),
            }
            for r in rows
        ],
        "tendencia_global": tendencia_global,
    }
