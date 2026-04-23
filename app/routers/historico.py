"""
Router de consulta al histórico reconstruido desde Excel.
Solo lectura — datos tal cual estaban en los Excel originales.
Soporta: búsqueda por texto, filtro por tipo, paginación (page/limit).

Usa SQLAlchemy ORM para portabilidad entre SQLite y PostgreSQL.
"""
from typing import Annotated
from fastapi import APIRouter, Query, Depends
from sqlalchemy.orm import Session
from sqlalchemy import or_
from app.database import get_db
from app import models

router = APIRouter(prefix="/api/historico", tags=["historico"])


def _formatear_fila(record: models.HistoricoReconstruido) -> dict:
    import json
    raw = json.loads(record.datos_crudos or "{}")

    items = []
    suffixes = [""] + [f".{i}" for i in range(1, 25)]
    for sfx in suffixes:
        cant_key = f"Cant.{sfx}" if sfx else "Cant."
        desc_key = precio_key = None
        for k in raw:
            if k == (f"Descripcion{sfx}" if sfx else "Descripcion"):
                desc_key = k
            if k == (f"Concepto o Descripción{sfx}" if sfx else "Concepto o Descripción"):
                desc_key = k
            if k == (f"Precio Unitario{sfx}" if sfx else "Precio Unitario"):
                precio_key = k
            if k == (f"Uni{sfx}" if sfx else "Uni"):
                precio_key = k

        desc_val = raw.get(desc_key) if desc_key else None
        precio_val = raw.get(precio_key) if precio_key else None
        cant_val = raw.get(cant_key)

        if desc_val and str(desc_val).strip() not in ("", "nan", "None"):
            items.append({
                "cant": cant_val,
                "descripcion": str(desc_val).strip(),
                "precio": precio_val,
            })

    def get_any(keys):
        for k in keys:
            v = raw.get(k)
            if v is not None and str(v).strip() not in ("", "nan", "None"):
                return v
        return None

    return {
        "id": record.id,
        "tipo_documento": record.tipo_documento,
        "identificador_origen": record.identificador_origen,
        "busqueda_indexada": record.busqueda_indexada,
        "datos_crudos": raw,
        "items": items,
        "resumen": {
            "numero": get_any(["N° Factura", "Codigo", "N° Presupuesto"]),
            "fecha": get_any(["Fecha", "FECHA"]),
            "cliente": get_any(["RAZON SOCIAL", "Razon Social"]),
            "cedula_rif": get_any(["Rif"]),
            "telefono": get_any(["Telefono"]),
            "domicilio": get_any(["Domicilio"]),
            "modelo": get_any(["MODELO", "Modelo"]),
            "color": get_any(["COLOR", "Color"]),
            "anio": get_any(["AÑO"]),
            "placa": get_any(["PLACA"]),
            "km": get_any(["Kilometraje"]),
            "orden": get_any(["ORDEN", "Orden"]),
        },
    }


"""Endpoint principal para búsqueda en el histórico reconstruido
Permite búsqueda por texto, filtro por tipo de documento y paginación
Busca en campos indexados, identificador de origen y datos crudos
Retorna resultados paginados con formato estructurado"""
@router.get("/buscar")
def buscar_historico(
    db: Annotated[Session, Depends(get_db)],
    q: str = Query(default=""),
    tipo: str = Query(default=""),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=200),
):
    query = db.query(models.HistoricoReconstruido)

    if q and q.strip():
        term = f"%{q.strip()}%"
        query = query.filter(
            or_(
                models.HistoricoReconstruido.busqueda_indexada.ilike(term),
                models.HistoricoReconstruido.identificador_origen.ilike(term),
                models.HistoricoReconstruido.datos_crudos.ilike(term),
            )
        )

    if tipo and tipo.strip():
        query = query.filter(models.HistoricoReconstruido.tipo_documento == tipo.strip())

    total = query.count()

    offset = (page - 1) * limit
    rows = query.order_by(models.HistoricoReconstruido.id.desc()).offset(offset).limit(limit).all()

    return {
        "total": total,
        "page": page,
        "limit": limit,
        "total_pages": max(1, -(-total // limit)),
        "items": [_formatear_fila(r) for r in rows],
    }


"""Endpoint para obtener un registro específico del histórico por su ID
Retorna el registro completo con todos sus datos formateados
Incluye resumen con información clave e ítems desglosados
Retorna error si el registro no existe"""
@router.get("/{registro_id}")
def get_registro(
    db: Annotated[Session, Depends(get_db)],
    registro_id: int,
):
    record = db.get(models.HistoricoReconstruido, registro_id)
    if not record:
        return {"error": "Registro no encontrado"}
    return _formatear_fila(record)