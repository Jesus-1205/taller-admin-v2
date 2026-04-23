from __future__ import annotations
import re
from typing import List, Generic, TypeVar
from pydantic import BaseModel, field_validator, ConfigDict
from datetime import date


# ── Configuración Base para todos los esquemas ──────────────────────────────
class BaseSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ── Paginación Genérica ───────────────────────────────────────────────
T = TypeVar('T')

class PaginatedResponse(BaseModel, Generic[T]):
    items: List[T]
    total: int
    page: int
    limit: int
    total_pages: int
    has_next: bool
    has_prev: bool
    
    @classmethod
    def create(cls, items: List[T], total: int, page: int, limit: int):
        total_pages = (total + limit - 1) // limit  
        return cls(
            items=items,
            total=total,
            page=page,
            limit=limit,
            total_pages=total_pages,
            has_next=page < total_pages,
            has_prev=page > 1
        )


# ── Clientes ─────────────────────────────────────────────────────────────────
class ClienteBase(BaseSchema):
    rif_cedula:   str
    razon_social: str
    telefono:     str | None = None
    direccion:    str | None = None

    @field_validator("rif_cedula")
    @classmethod
    def normalizar_rif(cls, v: str) -> str:
        v = re.sub(r"[\s\-\.]", "", v).upper()
        if not re.match(r"^[VEJGCP]\d{6,10}$", v):
            raise ValueError(
                "Formato de RIF/Cédula inválido. "
                "Debe iniciar con V, E, J, G, C o P seguido de 6 a 10 dígitos."
            )
        return v

    @field_validator("telefono")
    @classmethod
    def normalizar_telefono(cls, v: str | None) -> str | None:
        if v is None:
            return v
        return re.sub(r"[\s\-]", "", v)


class ClienteCreate(ClienteBase): pass
class ClienteUpdate(ClienteBase): pass

class ClienteOut(ClienteBase):
    id_cliente:    int
    num_vehiculos: int = 0


# ── Vehículos ─────────────────────────────────────────────────────────────────
class VehiculoBase(BaseSchema):
    placa:      str
    id_cliente: int
    modelo:     str
    anio:       int | None = None
    color:      str | None = "POR DEFINIR"

    @field_validator("placa")
    @classmethod
    def normalizar_placa(cls, v: str) -> str:
        return v.strip().upper()

class VehiculoCreate(VehiculoBase): pass

class VehiculoUpdate(BaseSchema):
    id_cliente: int
    modelo:     str
    anio:       int | None = None
    color:      str | None = "POR DEFINIR"

class VehiculoOut(VehiculoBase):
    cliente_nombre: str | None = None
    cliente_rif:    str | None = None

class CambioPropietarioIn(BaseSchema):
    id_cliente: int


# ── Mecánicos ─────────────────────────────────────────────────────────────────
class MecanicoBase(BaseSchema):
    nombre:      str
    cedula:      str | None = None
    telefono:    str | None = None
    descripcion: str | None = None
    direccion:   str | None = None

class MecanicoCreate(MecanicoBase): pass
class MecanicoUpdate(MecanicoBase): pass

class MecanicoOut(MecanicoBase):
    id_mecanico: int
    activo:      bool = True


# ── Órdenes ───────────────────────────────────────────────────────────────────
class DetalleCreate(BaseSchema):
    descripcion:      str
    cantidad:         float
    precio_unitario:  float
    suministrado_por: str | None = "taller"
    tipo_item:        str | None = None

class DetalleOut(DetalleCreate):
    id_detalle: int
    id_orden:   int


class OrdenBase(BaseSchema):
    tipo_documento:      str
    numero_impreso:      str
    numero_orden_taller: str | None = None
    fecha:               date
    placa_vehiculo:      str | None = None
    estatus:             str | None = "Pendiente"
    mecanico_responsable: str | None = "POR ASIGNAR"
    express:             int | None = 0
    kilometraje:         str | None = None
    observaciones:       str | None = None
    
    # Snapshot fields
    cli_nombre:    str | None = None
    cli_rif:       str | None = None
    cli_telefono:  str | None = None
    cli_direccion: str | None = None
    veh_modelo:    str | None = None
    veh_anio:      str | None = None
    veh_color:     str | None = None


class OrdenCreate(OrdenBase):
    detalles:     List[DetalleCreate] = []
    mecanico_ids: List[int] = []


class OrdenUpdate(OrdenBase):
    detalles:     List[DetalleCreate] = []
    mecanico_ids: List[int] = []


class OrdenOut(OrdenBase):
    id_orden:    int
    total_orden: float
    detalles:    List[DetalleOut] = []
    
    cliente_nombre:    str | None = None
    cliente_rif:       str | None = None
    mecanico_ids:      List[int]  = []
    mecanicos_nombres: List[str]  = []


class OrdenCard(OrdenBase):
    id_orden:          int
    total_orden:       float
    cliente_nombre:    str | None = None
    mecanicos_nombres: List[str]  = []


# ── Utilidades ────────────────────────────────────────────────────────────────
class NextNumeroOut(BaseSchema):
    tipo_documento:    str
    ultimo_numero:     int
    proximo_numero:    int
    numero_formateado: str


