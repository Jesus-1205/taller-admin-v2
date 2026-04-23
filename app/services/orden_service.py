from typing import List, Optional
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func, or_, text
from app import models, schemas



def calcular_total(detalles: List[schemas.DetalleCreate]) -> float:
    return round(sum(d.cantidad * d.precio_unitario for d in detalles), 2)


# ── Secuencias de numeración ──────────────────────────────────────────────────
def get_next_numero(db: Session, tipo_documento: str) -> schemas.NextNumeroOut:
    """
    Consulta document_sequences y devuelve el próximo número sugerido.
    El usuario puede sobreescribirlo manualmente.
    """
    seq = db.query(models.DocumentSequence).filter(
        models.DocumentSequence.tipo_documento == tipo_documento
    ).first()

    if not seq:
        # Fallback: buscar el máximo actual en ordenes activas
        row = db.query(func.max(models.Orden.numero_impreso)).filter(
            models.Orden.tipo_documento == tipo_documento,
            models.Orden.activo == True,
        ).scalar()
        ultimo = 0
        if row:
            import re
            m = re.search(r"\d+", str(row).replace("-", ""))
            if m:
                ultimo = int(m.group())
        proximo = ultimo + 1
        return schemas.NextNumeroOut(
            tipo_documento=tipo_documento,
            ultimo_numero=ultimo,
            proximo_numero=proximo,
            numero_formateado=str(proximo).zfill(6),
        )

    proximo = seq.ultimo_numero + 1
    formateado = seq.prefijo + str(proximo).zfill(seq.ceros_relleno)
    return schemas.NextNumeroOut(
        tipo_documento=tipo_documento,
        ultimo_numero=seq.ultimo_numero,
        proximo_numero=proximo,
        numero_formateado=formateado,
    )


def _actualizar_secuencia(db: Session, tipo_documento: str, numero_impreso: str):
    """Actualiza la secuencia si el número usado es mayor al registrado."""
    import re
    m = re.search(r"\d+", str(numero_impreso).replace("-", "").replace(" ", ""))
    if not m:
        return
    n = int(m.group())
    seq = db.query(models.DocumentSequence).filter(
        models.DocumentSequence.tipo_documento == tipo_documento
    ).first()
    if seq and n > seq.ultimo_numero:
        seq.ultimo_numero = n
        seq.updated_at = func.now()


# ── Consultas ─────────────────────────────────────────────────────────────────
def get_all(db: Session, skip=0, limit=100, placa=None, estatus=None,
            mecanico=None, fecha_desde=None, fecha_hasta=None, search=None,
            tipo_documento=None):
    # Subquery: IDs de órdenes que tienen algún mecánico cuyo nombre coincida
    def _mecanico_subquery(texto: str):
        return (
            db.query(models.OrdenMecanico.id_orden)
            .join(models.Mecanico, models.OrdenMecanico.id_mecanico == models.Mecanico.id_mecanico)
            .filter(models.Mecanico.nombre.ilike(f"%{texto}%"))
            .subquery()
        )

    q = (
        db.query(models.Orden)
        .options(
            joinedload(models.Orden.vehiculo).joinedload(models.Vehiculo.cliente),
            joinedload(models.Orden.mecanicos).joinedload(models.OrdenMecanico.mecanico),
        )
        .outerjoin(models.Vehiculo, models.Orden.placa_vehiculo == models.Vehiculo.placa)
        .outerjoin(models.Cliente, models.Vehiculo.id_cliente == models.Cliente.id_cliente)
        .filter(models.Orden.activo == True)
    )
    if placa:          q = q.filter(models.Orden.placa_vehiculo.ilike(f"%{placa}%"))
    if estatus:        q = q.filter(models.Orden.estatus == estatus)
    if tipo_documento: q = q.filter(models.Orden.tipo_documento == tipo_documento)
    if mecanico:
        # Busca en la tabla de mecánicos (nueva) Y en mecanico_responsable (legacy)
        sq = _mecanico_subquery(mecanico)
        q = q.filter(or_(
            models.Orden.id_orden.in_(sq),
            models.Orden.mecanico_responsable.ilike(f"%{mecanico}%"),
        ))
    if fecha_desde:    q = q.filter(models.Orden.fecha >= fecha_desde)
    if fecha_hasta:    q = q.filter(models.Orden.fecha <= fecha_hasta)
    if search:
        s = f"%{search}%"
        sq_search = _mecanico_subquery(search)
        q = q.filter(or_(
            models.Orden.numero_impreso.ilike(s),
            models.Orden.numero_orden_taller.ilike(s),
            models.Orden.placa_vehiculo.ilike(s),
            models.Orden.mecanico_responsable.ilike(s),
            models.Orden.id_orden.in_(sq_search.select()),   # busca por nombre en tabla mecanicos
            models.Cliente.razon_social.ilike(s),
            models.Cliente.rif_cedula.ilike(s),
        ))
    return q.order_by(models.Orden.fecha.desc(), models.Orden.id_orden.desc()).offset(skip).limit(limit).all()


def get_one(db: Session, id: int):
    return (
        db.query(models.Orden)
        .options(
            joinedload(models.Orden.detalles),
            joinedload(models.Orden.vehiculo).joinedload(models.Vehiculo.cliente),
            joinedload(models.Orden.mecanicos).joinedload(models.OrdenMecanico.mecanico),
        )
        .filter(models.Orden.id_orden == id)
        .first()
    )


def get_sugerencias(db: Session, q: str = "", limit: int = 12):
    query = db.query(models.OrdenDetalle.descripcion).distinct()
    if q:
        query = query.filter(models.OrdenDetalle.descripcion.ilike(f"%{q}%"))
    rows = query.order_by(models.OrdenDetalle.descripcion).limit(limit).all()
    return [r[0] for r in rows]


# ── CRUD ──────────────────────────────────────────────────────────────────────
def _build_snapshot(db: Session, placa: str) -> dict:
    """Obtiene los datos actuales del vehículo y cliente para guardar en la orden."""
    snap = {k: None for k in ("cli_nombre","cli_rif","cli_telefono","cli_direccion","veh_modelo","veh_anio","veh_color")}
    if not placa:
        return snap
    veh = db.query(models.Vehiculo).filter(models.Vehiculo.placa == placa).first()
    if veh:
        snap["veh_modelo"] = veh.modelo
        snap["veh_anio"]   = str(veh.anio) if veh.anio else None
        snap["veh_color"]  = veh.color
        if veh.cliente:
            snap["cli_nombre"]    = veh.cliente.razon_social
            snap["cli_rif"]       = veh.cliente.rif_cedula
            snap["cli_telefono"]  = veh.cliente.telefono
            snap["cli_direccion"] = veh.cliente.direccion
    return snap


def create(db: Session, data: schemas.OrdenCreate):
    try:
        total = calcular_total(data.detalles)
        mecanico_ids = data.mecanico_ids or []

        # Sincronizar mecanico_responsable con el primer mecánico seleccionado
        primer_mecanico = "POR ASIGNAR"
        if mecanico_ids:
            m = db.query(models.Mecanico).filter(
                models.Mecanico.id_mecanico == mecanico_ids[0]
            ).first()
            if m:
                primer_mecanico = m.nombre

        # Si express está marcado, limpiar numero_orden_taller
        dump = data.model_dump(exclude={"detalles", "total_orden", "mecanico_ids"})
        if dump.get("express"):
            dump["numero_orden_taller"] = None
        dump.pop('mecanico_responsable',None)

        # Poblar snapshot si no viene del frontend (siempre sobreescribir desde DB)
        snap = _build_snapshot(db, data.placa_vehiculo)
        dump.update(snap)

        cab = models.Orden(
            **dump,
            mecanico_responsable=primer_mecanico,
            total_orden=total,
        )
        db.add(cab)
        db.flush()

        for d in data.detalles:
            db.add(models.OrdenDetalle(id_orden=cab.id_orden, **d.model_dump()))

        for mid in mecanico_ids:
            db.add(models.OrdenMecanico(id_orden=cab.id_orden, id_mecanico=mid))

        _actualizar_secuencia(db, data.tipo_documento, data.numero_impreso)

        db.commit()
        db.refresh(cab)
        return cab
    except Exception as exc:
        db.rollback()

        raise


# Límite de ítems por hoja según tipo de documento
ITEMS_POR_HOJA = {
    "Factura":         10,   
    "Nota de Entrega": 12,
}

def _formatear_numero(seq, n: int) -> str:
    return seq.prefijo + str(n).zfill(seq.ceros_relleno)


def create_split(db: Session, data: schemas.OrdenCreate) -> list:
    """
    Crea una o varias órdenes según cuántos ítems quepan por hoja.
    - Si los ítems caben en una hoja: comportamiento idéntico a create().
    - Si sobran: crea N órdenes con correlativos consecutivos, cada una
      con su chunk de ítems, su propio total e IVA, y los mismos datos
      de cabecera (vehículo, fecha, mecánicos, etc).
    Devuelve la lista de órdenes creadas (1..N).
    """
    import math, re

    limite = ITEMS_POR_HOJA.get(data.tipo_documento)
    detalles = data.detalles

    # Sin límite definido o ítems que caben en una hoja → crear normal
    if not limite or len(detalles) <= limite:
        return [create(db, data)]

    # ── Dividir en chunks ────────────────────────────────────────────────────
    chunks = [detalles[i:i + limite] for i in range(0, len(detalles), limite)]
    n_chunks = len(chunks)

    # ── Reservar N correlativos consecutivos en una sola operación atómica ──
    seq = db.query(models.DocumentSequence).filter(
        models.DocumentSequence.tipo_documento == data.tipo_documento
    ).with_for_update().first()

    if seq:
        # Parsear el número base del numero_impreso que mandó el usuario
        m = re.search(r'\d+', str(data.numero_impreso).replace('-', '').replace(' ', ''))
        base_num = int(m.group()) if m else seq.ultimo_numero + 1

        # Asegurarse de que base_num >= siguiente disponible
        base_num = max(base_num, seq.ultimo_numero + 1)

        numeros = [_formatear_numero(seq, base_num + i) for i in range(n_chunks)]
        seq.ultimo_numero = base_num + n_chunks - 1
    else:
        # Fallback sin secuencia
        m = re.search(r'\d+', str(data.numero_impreso).replace('-', '').replace(' ', ''))
        base_num = int(m.group()) if m else 1
        numeros = [str(base_num + i).zfill(6) for i in range(n_chunks)]

    # ── Preparar datos comunes de cabecera ───────────────────────────────────
    mecanico_ids = data.mecanico_ids or []
    primer_mecanico = "POR ASIGNAR"
    if mecanico_ids:
        m_obj = db.query(models.Mecanico).filter(
            models.Mecanico.id_mecanico == mecanico_ids[0]
        ).first()
        if m_obj:
            primer_mecanico = m_obj.nombre

    dump_base = data.model_dump(exclude={"detalles", "total_orden", "mecanico_ids", "numero_impreso"})
    if dump_base.get("express"):
        dump_base["numero_orden_taller"] = None
    dump_base.pop('mecanico_responsable', None)

    # Snapshot del dueño actual del vehículo
    snap = _build_snapshot(db, data.placa_vehiculo)
    dump_base.update(snap)

    # ── Crear cada orden ─────────────────────────────────────────────────────
    ordenes_creadas = []
    try:
        for idx, (chunk, numero) in enumerate(zip(chunks, numeros)):
            total = calcular_total(chunk)
            cab = models.Orden(
                **dump_base,
                numero_impreso=numero,
                mecanico_responsable=primer_mecanico,
                total_orden=total,
            )
            db.add(cab)
            db.flush()

            for d in chunk:
                db.add(models.OrdenDetalle(id_orden=cab.id_orden, **d.model_dump()))

            for mid in mecanico_ids:
                db.add(models.OrdenMecanico(id_orden=cab.id_orden, id_mecanico=mid))

            ordenes_creadas.append(cab)

        db.commit()
        for o in ordenes_creadas:
            db.refresh(o)
        return ordenes_creadas

    except Exception as exc:
        db.rollback()
        raise


def update(db: Session, id: int, data: schemas.OrdenUpdate):
    cab = get_one(db, id)
    if not cab:
        return None

    mecanico_ids = data.mecanico_ids or []

    primer_mecanico = cab.mecanico_responsable
    if mecanico_ids:
        m = db.query(models.Mecanico).filter(
            models.Mecanico.id_mecanico == mecanico_ids[0]
        ).first()
        if m:
            primer_mecanico = m.nombre

    dump = data.model_dump(exclude={"detalles", "mecanico_ids"})
    if dump.get("express"):
        dump["numero_orden_taller"] = None

    # Refrescar snapshot si la placa cambió o si no hay snapshot aún
    placa_nueva = dump.get("placa_vehiculo")
    placa_cambio = placa_nueva and placa_nueva != cab.placa_vehiculo
    sin_snapshot = not cab.cli_nombre
    if placa_cambio or sin_snapshot:
        snap = _build_snapshot(db, placa_nueva or cab.placa_vehiculo)
        dump.update(snap)

    for k, v in dump.items():
        setattr(cab, k, v)
    cab.mecanico_responsable = primer_mecanico

    # Reemplazar detalles
    for det in list(cab.detalles):
        db.delete(det)
    db.flush()
    for d in data.detalles:
        db.add(models.OrdenDetalle(id_orden=id, **d.model_dump()))

    # Reemplazar mecánicos
    for om in list(cab.mecanicos):
        db.delete(om)
    db.flush()
    for mid in mecanico_ids:
        db.add(models.OrdenMecanico(id_orden=id, id_mecanico=mid))

    cab.total_orden = calcular_total(data.detalles)
    _actualizar_secuencia(db, data.tipo_documento, data.numero_impreso)

    db.commit()
    db.refresh(cab)
    return cab


def delete(db: Session, id: int) -> bool:
    """Soft delete: marca la orden como inactiva. No elimina físicamente."""
    cab = db.query(models.Orden).filter(models.Orden.id_orden == id).first()
    if not cab:
        return False
    cab.activo = False
    db.commit()
    return True


# ── Helpers para dashboard ────────────────────────────────────────────────────
def count(db):
    return db.query(func.count(models.Orden.id_orden)).filter(
        models.Orden.activo == True
    ).scalar()

def sum_total(db):
    return db.query(func.sum(models.Orden.total_orden)).filter(
        models.Orden.tipo_documento.in_(["Factura", "Nota de Entrega"]),
        models.Orden.activo == True,
    ).scalar() or 0.0

def count_estatus(db, est):
    return db.query(func.count(models.Orden.id_orden)).filter(
        models.Orden.estatus == est,
        models.Orden.activo == True,
    ).scalar()
