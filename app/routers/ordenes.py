from typing import Annotated, List
import json, base64, os
from fastapi import APIRouter, Depends, HTTPException, Request, Query, status
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.templating import Jinja2Templates
from sqlalchemy.orm import Session
from sqlalchemy import or_, func
from app.database import get_db
from app.services import orden_service
from app import models, schemas
from app.config import settings


router = APIRouter(prefix="/api/ordenes", tags=["ordenes"])

# Alias para la base de datos inyectada
DbSession = Annotated[Session, Depends(get_db)]

# ── Templates de impresión (instancia local, apunta al mismo directorio) ────
_templates = Jinja2Templates(directory="templates")


@router.get("/next-numero", response_model=schemas.NextNumeroOut)
def get_next_numero(tipo_documento: str, db: DbSession):
    """Devuelve el próximo número correlativo sugerido para el tipo de documento dado."""
    return orden_service.get_next_numero(db, tipo_documento)

@router.get("/tasa-bcv")
def get_tasa_bcv():
    """Consulta las tasas oficiales USD y EUR del BCV en tiempo real."""
    import urllib.request, urllib.error, re, ssl

    def _extract(html, div_id):
        """Extrae el valor numérico del div id dado (dolar / euro)."""
        pattern = r'id=["\']' + div_id + r'["\'][^>]*>.*?<strong>\s*([\d.,]+)\s*</strong>'
        m = re.search(pattern, html, re.DOTALL)
        if not m:
            return None, None
        raw = m.group(1).strip()
        try:
            return round(float(raw.replace(",", ".")), 3), raw
        except ValueError:
            return None, raw

    try:
        ctx = ssl.create_default_context()
        ctx.check_hostname = False
        ctx.verify_mode = ssl.CERT_NONE
        req = urllib.request.Request(
            "https://www.bcv.org.ve/",
            headers={
                "User-Agent": (
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                    "AppleWebKit/537.36 (KHTML, like Gecko) "
                    "Chrome/122.0 Safari/537.36"
                )
            }
        )
        with urllib.request.urlopen(req, timeout=10, context=ctx) as resp:
            html = resp.read().decode("utf-8", errors="replace")

    except urllib.error.URLError as e:
        return JSONResponse({"error": f"Sin conexion al BCV: {e.reason}"}, status_code=503)
    except Exception as e:
        return JSONResponse({"error": f"Error de red: {str(e)}"}, status_code=503)

    usd, usd_raw = _extract(html, "dolar")
    eur, eur_raw = _extract(html, "euro")

    if usd is None and eur is None:
        return JSONResponse(
            {"error": "No se encontraron tasas en el BCV. Puede que hayan cambiado la estructura del sitio."},
            status_code=502
        )

    result = {}
    if usd is not None:
        result["tasa"]    = usd   # compatibilidad con impresion de facturas
        result["usd"]     = usd
        result["usd_raw"] = usd_raw
    else:
        result["usd_error"] = "No disponible"

    if eur is not None:
        result["eur"]     = eur
        result["eur_raw"] = eur_raw
    else:
        result["eur_error"] = "No disponible"

    return result

@router.get("/sugerencias", response_model=List[str])
def get_sugerencias(db: DbSession, q: str = "", limit: int = 6):
    return orden_service.get_sugerencias(db, q, limit)


# ══════════════════════════════════════════════════════════════════════════════
#  IMPRESIÓN — delega a templates Jinja2 separados por tipo de documento
# ══════════════════════════════════════════════════════════════════════════════
@router.get("/{id}/imprimir", response_class=HTMLResponse)
def imprimir_orden(request: Request, id: int, db: DbSession):
    o = orden_service.get_one(db, id)
    if not o:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Orden no encontrada")

    # ── Datos comunes ─────────────────────────────────────────────────────────
    # Preferir snapshot guardado en la orden (preserva al dueño original si
    # el vehículo fue vendido y tiene un nuevo dueño registrado)
    vehiculo    = o.vehiculo
    cliente     = vehiculo.cliente if vehiculo else None
    cli_nombre  = o.cli_nombre    or (cliente.razon_social if cliente else "") or ""
    cli_rif_raw = o.cli_rif       or (cliente.rif_cedula   if cliente else "") or ""
    cli_rif     = (cli_rif_raw[0] + "-" + cli_rif_raw[1:]
                   if cli_rif_raw and len(cli_rif_raw) >= 2
                      and cli_rif_raw[0].isalpha() and cli_rif_raw[1] != "-"
                   else cli_rif_raw)
    _tel        = o.cli_telefono  or (cliente.telefono     if cliente else "") or ""
    _td         = _tel.replace("-", "").replace(" ", "")
    cli_tel     = (_td[:4] + "-" + _td[4:]) if (len(_td) >= 5 and _td.isdigit()) else _tel
    cli_dir     = o.cli_direccion or (cliente.direccion    if cliente else "") or ""
    veh_modelo  = o.veh_modelo    or (vehiculo.modelo      if vehiculo else "") or ""
    veh_color   = o.veh_color     or (vehiculo.color       if vehiculo else "") or ""
    if veh_color.strip().upper() == "POR DEFINIR":
        veh_color = ""
    veh_anio    = o.veh_anio      or (str(vehiculo.anio) if vehiculo and vehiculo.anio else "") or ""
    veh_placa   = (vehiculo.placa or "") if vehiculo else (o.placa_vehiculo or "")
    fecha_str        = o.fecha.strftime("%d/%m/%Y")
    num              = o.numero_impreso
    tipo             = o.tipo_documento
    num_orden_taller = o.numero_orden_taller or ""
    es_express       = bool(o.express)
    kilometraje      = o.kilometraje or ""
    mecanicos_lista  = [om.mecanico.nombre for om in o.mecanicos if om.mecanico] if o.mecanicos else []
    mecanico_str     = (", ".join(mecanicos_lista)
                        if mecanicos_lista
                        else (o.mecanico_responsable or "POR ASIGNAR"))

    # ── FACTURA ───────────────────────────────────────────────────────────────
    if tipo == "Factura":
        items_js = [
            {"desc": d.descripcion, "cant": d.cantidad, "precio": d.precio_unitario}
            for d in o.detalles[:10]
        ]
        return _templates.TemplateResponse(
            request=request,
            name="impresion/factura.html",
            context={
                "num":         num,
                "fecha_str":   fecha_str,
                "cli_nombre":  cli_nombre,
                "cli_rif":     cli_rif,
                "cli_dir":     cli_dir,
                "cli_tel":     cli_tel,
                "veh_modelo":  veh_modelo,
                "veh_color":   veh_color,
                "veh_anio":    veh_anio,
                "veh_placa":   veh_placa,
                "kilometraje": kilometraje,
                "items_json":  json.dumps(items_js, ensure_ascii=False),
            },
        )

    # ── PRESUPUESTO ───────────────────────────────────────────────────────────
    if tipo == "Presupuesto":
        _logo_path = "static/img/logo.webp"
        try:
            with open(_logo_path, "rb") as _lf:
                logo_b64 = base64.b64encode(_lf.read()).decode()
        except Exception:
            logo_b64 = ""

        items_js = [
            {"desc": d.descripcion, "cant": d.cantidad, "precio": d.precio_unitario}
            for d in o.detalles[:28]
        ]
        return _templates.TemplateResponse(
            request=request,
            name="impresion/presupuesto.html",
            context={
                "num":              num,
                "fecha_str":        fecha_str,
                "es_express":       es_express,
                "num_orden_taller": num_orden_taller,
                "cli_nombre":       cli_nombre,
                "cli_rif":          cli_rif,
                "cli_dir":          cli_dir,
                "cli_tel":          cli_tel,
                "veh_modelo":       veh_modelo,
                "veh_color":        veh_color,
                "veh_anio":         veh_anio,
                "veh_placa":        veh_placa,
                "mecanicos_lista":  mecanicos_lista,
                "logo_b64":         logo_b64,
                "items_json":       json.dumps(items_js, ensure_ascii=False),
                # Datos de la empresa — vienen de .env vía settings
                "empresa_nombre": settings.empresa_nombre,
                "empresa_rif":    settings.empresa_rif,
                "empresa_dir1":   settings.empresa_dir1,
                "empresa_dir2":   settings.empresa_dir2,
                "empresa_tel1":   settings.empresa_tel1,
                "empresa_tel2":   settings.empresa_tel2,
                "empresa_email":  settings.empresa_email,
            },
        )

    # ── NOTA DE ENTREGA (y cualquier otro tipo futuro) ────────────────────────
    items_js = [
        {"desc": d.descripcion, "cant": d.cantidad, "precio": d.precio_unitario}
        for d in o.detalles[:12]
    ]
    return _templates.TemplateResponse(
        request=request,
        name="impresion/nota_entrega.html",
        context={
            "num":              num,
            "tipo":             tipo,
            "fecha_str":        fecha_str,
            "num_orden_taller": num_orden_taller,
            "es_express":       es_express,
            "kilometraje":      kilometraje,
            "cli_nombre":       cli_nombre,
            "cli_rif":          cli_rif,
            "cli_dir":          cli_dir,
            "cli_tel":          cli_tel,
            "veh_modelo":       veh_modelo,
            "veh_color":        veh_color,
            "veh_anio":         veh_anio,
            "veh_placa":        veh_placa,
            "mecanico_str":     mecanico_str,
            "items_json":       json.dumps(items_js, ensure_ascii=False),
        },
    )


# ══════════════════════════════════════════════════════════════════════════════
#  RESTO DE ENDPOINTS — sin cambios
# ══════════════════════════════════════════════════════════════════════════════

@router.get("/", response_model=schemas.PaginatedResponse[schemas.OrdenCard])
def list_ordenes(
    db: DbSession,
    page: Annotated[int, Query(ge=1)] = 1,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
    placa: str | None = None, estatus: str | None = None,
    mecanico: str | None = None, fecha_desde: str | None = None,
    fecha_hasta: str | None = None, search: str | None = None,
    tipo_documento: str | None = None,
):
    """Lista órdenes con paginación."""
    skip = (page - 1) * limit

    base = db.query(models.Orden).filter(models.Orden.activo == True)

    if placa:
        base = base.filter(models.Orden.placa_vehiculo.ilike(f"%{placa}%"))
    if estatus:
        base = base.filter(models.Orden.estatus == estatus)
    if mecanico:
        base = base.filter(models.Orden.mecanico_responsable.ilike(f"%{mecanico}%"))
    if fecha_desde:
        base = base.filter(models.Orden.fecha >= fecha_desde)
    if fecha_hasta:
        base = base.filter(models.Orden.fecha <= fecha_hasta)
    if search:
        base = base.filter(or_(
            models.Orden.placa_vehiculo.ilike(f"%{search}%"),
            models.Orden.mecanico_responsable.ilike(f"%{search}%"),
            models.Orden.numero_impreso.ilike(f"%{search}%"),
            models.Orden.numero_orden_taller.ilike(f"%{search}%"),
            models.Orden.cli_nombre.ilike(f"%{search}%"),
            models.Orden.cli_rif.ilike(f"%{search}%"),
        ))
    if tipo_documento:
        base = base.filter(models.Orden.tipo_documento == tipo_documento)

    total = base.distinct().count()
    items = base.distinct().order_by(
        models.Orden.fecha.desc(), models.Orden.id_orden.desc()
    ).offset(skip).limit(limit).all()

    return schemas.PaginatedResponse.create(items, total, page, limit)


@router.get("/{id}", response_model=schemas.OrdenOut)
def get_orden(id: int, db: DbSession):
    o = orden_service.get_one(db, id)
    if not o:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Orden no encontrada")
    return o


@router.post("/", status_code=status.HTTP_201_CREATED)
def create_orden(data: schemas.OrdenCreate, db: DbSession):
    """Crea una o varias órdenes (soporta split por exceso de ítems)."""
    ordenes = orden_service.create_split(db, data)
    return {"ordenes": ordenes}


@router.put("/{id}", response_model=schemas.OrdenOut)
def update_orden(id: int, data: schemas.OrdenUpdate, db: DbSession):
    o = orden_service.update(db, id, data)
    if not o:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Orden no encontrada")
    return o


@router.delete("/{id}")
def delete_orden(id: int, db: DbSession):
    """Soft delete: marca la orden como inactiva."""
    if not orden_service.delete(db, id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Orden no encontrada")
    return {"ok": True}