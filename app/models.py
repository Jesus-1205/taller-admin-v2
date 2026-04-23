from __future__ import annotations
from typing import List
from datetime import date
from sqlalchemy import Integer, Text, Float, ForeignKey, Index, Date, Boolean
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


class Cliente(Base):
    __tablename__ = "clientes"

    id_cliente: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    rif_cedula: Mapped[str] = mapped_column(Text, nullable=False)
    razon_social: Mapped[str] = mapped_column(Text, nullable=False)
    telefono: Mapped[str | None] = mapped_column(Text)
    direccion: Mapped[str | None] = mapped_column(Text)
    activo: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    vehiculos: Mapped[List["Vehiculo"]] = relationship("Vehiculo", back_populates="cliente")

    @property
    def num_vehiculos(self) -> int:
        return len(self.vehiculos)

    __table_args__ = (
        Index("ix_clientes_rif", "rif_cedula"),
        Index("ix_clientes_razon", "razon_social"),
    )


class Vehiculo(Base):
    __tablename__ = "vehiculos"

    placa: Mapped[str] = mapped_column(Text, primary_key=True)
    id_cliente: Mapped[int] = mapped_column(Integer, ForeignKey("clientes.id_cliente"), nullable=False)
    modelo: Mapped[str] = mapped_column(Text, nullable=False)
    anio: Mapped[int | None] = mapped_column(Integer)
    color: Mapped[str] = mapped_column(Text, default="POR DEFINIR")
    activo: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    cliente: Mapped["Cliente"] = relationship("Cliente", back_populates="vehiculos")
    ordenes: Mapped[List["Orden"]] = relationship("Orden", back_populates="vehiculo")

    @property
    def cliente_nombre(self) -> str | None:
        return self.cliente.razon_social if self.cliente else None

    @property
    def cliente_rif(self) -> str | None:
        return self.cliente.rif_cedula if self.cliente else None

    __table_args__ = (
        Index("ix_vehiculos_activo", "activo"),
    )


class Mecanico(Base):
    """Mecánico registrado en el sistema (entidad independiente)."""
    __tablename__ = "mecanicos"

    id_mecanico: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    nombre: Mapped[str] = mapped_column(Text, nullable=False)
    telefono: Mapped[str | None] = mapped_column(Text)
    cedula: Mapped[str | None] = mapped_column(Text)
    descripcion: Mapped[str | None] = mapped_column(Text)
    direccion: Mapped[str | None] = mapped_column(Text)
    activo: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    ordenes: Mapped[List["OrdenMecanico"]] = relationship("OrdenMecanico", back_populates="mecanico")

    __table_args__ = (
        Index("ix_mecanicos_activo", "activo"),
    )


class OrdenMecanico(Base):
    """Relación many-to-many entre Orden y Mecanico."""
    __tablename__ = "orden_mecanicos"

    id_orden: Mapped[int] = mapped_column(Integer, ForeignKey("ordenes.id_orden"), primary_key=True)
    id_mecanico: Mapped[int] = mapped_column(Integer, ForeignKey("mecanicos.id_mecanico"), primary_key=True)

    orden: Mapped["Orden"] = relationship("Orden", back_populates="mecanicos")
    mecanico: Mapped["Mecanico"] = relationship("Mecanico", back_populates="ordenes")

    __table_args__ = (
        Index("ix_orden_mecanicos_orden", "id_orden"),
        Index("ix_orden_mecanicos_mec", "id_mecanico"),
    )


class Orden(Base):
    __tablename__ = "ordenes"

    id_orden: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    tipo_documento: Mapped[str] = mapped_column(Text, nullable=False)

    # ── Dos numeraciones independientes ─────────────────────────────────────
    numero_impreso: Mapped[str] = mapped_column(Text, nullable=False)   # correlativo del documento
    numero_orden_taller: Mapped[str | None] = mapped_column(Text, nullable=True)    # hoja física del taller (puede ser NULL)

    fecha: Mapped[date] = mapped_column(Date, nullable=False)
    placa_vehiculo: Mapped[str | None] = mapped_column(Text, ForeignKey("vehiculos.placa"))
    estatus: Mapped[str | None] = mapped_column(Text)
    total_orden: Mapped[float] = mapped_column(Float, default=0.0)
    mecanico_responsable: Mapped[str] = mapped_column(Text, default="POR ASIGNAR")

    # ── Campos nuevos ────────────────────────────────────────────────────────
    express: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    kilometraje: Mapped[str | None] = mapped_column(Text, nullable=True)
    observaciones: Mapped[str | None] = mapped_column(Text, nullable=True)
    activo: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    # ── Snapshot del cliente/vehículo al momento de crear la orden ──────────
    # Permite que si el vehículo cambia de dueño, las órdenes antiguas
    # conserven los datos del dueño original.
    cli_nombre: Mapped[str | None] = mapped_column(Text, nullable=True)
    cli_rif: Mapped[str | None] = mapped_column(Text, nullable=True)
    cli_telefono: Mapped[str | None] = mapped_column(Text, nullable=True)
    cli_direccion: Mapped[str | None] = mapped_column(Text, nullable=True)
    veh_modelo: Mapped[str | None] = mapped_column(Text, nullable=True)
    veh_anio: Mapped[str | None] = mapped_column(Text, nullable=True)
    veh_color: Mapped[str | None] = mapped_column(Text, nullable=True)

    vehiculo: Mapped["Vehiculo"] = relationship("Vehiculo", back_populates="ordenes")
    detalles: Mapped[List["OrdenDetalle"]] = relationship("OrdenDetalle", back_populates="orden", cascade="all, delete-orphan")
    mecanicos: Mapped[List["OrdenMecanico"]] = relationship("OrdenMecanico", back_populates="orden", cascade="all, delete-orphan")

    @property
    def cliente_nombre(self) -> str | None:
        # Prioridad: Snapshot guardado en la orden
        if self.cli_nombre:
            return self.cli_nombre
        # Respaldo: Datos vivos del cliente actual del vehículo
        if self.vehiculo and self.vehiculo.cliente:
            return self.vehiculo.cliente.razon_social
        return None

    @property
    def cliente_rif(self) -> str | None:
        if self.cli_rif:
            return self.cli_rif
        if self.vehiculo and self.vehiculo.cliente:
            return self.vehiculo.cliente.rif_cedula
        return None

    @property
    def mecanicos_nombres(self) -> List[str]:
        return [om.mecanico.nombre for om in self.mecanicos if om.mecanico]

    @property
    def mecanico_ids(self) -> List[int]:
        return [om.id_mecanico for om in self.mecanicos]

    __table_args__ = (
        Index("ix_ordenes_estatus", "estatus"),
        Index("ix_ordenes_fecha", "fecha"),
        Index("ix_ordenes_tipo", "tipo_documento"),
        Index("ix_ordenes_placa", "placa_vehiculo"),
        Index("ix_ordenes_activo", "activo"),
        Index("ix_ordenes_num_taller", "numero_orden_taller"),
    )


class OrdenDetalle(Base):
    __tablename__ = "ordenes_detalle"

    id_detalle: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    id_orden: Mapped[int] = mapped_column(Integer, ForeignKey("ordenes.id_orden"), nullable=False)
    descripcion: Mapped[str] = mapped_column(Text, nullable=False)
    cantidad: Mapped[float] = mapped_column(Float, nullable=False)
    precio_unitario: Mapped[float] = mapped_column(Float, nullable=False)
    suministrado_por: Mapped[str] = mapped_column(Text, nullable=False, default="taller")
    # Valores esperados: 'mano_de_obra', 'repuesto', 'terceros', o NULL (registros anteriores a la migración)
    tipo_item: Mapped[str | None] = mapped_column(Text, nullable=True, default=None)
    activo: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    orden: Mapped["Orden"] = relationship("Orden", back_populates="detalles")

    __table_args__ = (
        Index("ix_detalle_desc", "descripcion"),
        Index("ix_detalle_activo", "activo"),
    )


class DocumentSequence(Base):
    """Secuencia correlativa por tipo de documento para sugerir el próximo número."""
    __tablename__ = "document_sequences"

    tipo_documento: Mapped[str] = mapped_column(Text, primary_key=True)
    ultimo_numero: Mapped[int] = mapped_column(Integer, nullable=False)
    prefijo: Mapped[str] = mapped_column(Text, nullable=False, default="")
    ceros_relleno: Mapped[int] = mapped_column(Integer, nullable=False, default=6)
    updated_at: Mapped[str | None] = mapped_column(Text)


class HistoricoReconstruido(Base):
    """Histórico importado desde Excel - solo lectura."""
    __tablename__ = "historico_reconstruido"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    tipo_documento: Mapped[str] = mapped_column(Text, nullable=False)
    identificador_origen: Mapped[str] = mapped_column(Text, nullable=False)
    busqueda_indexada: Mapped[str | None] = mapped_column(Text)
    datos_crudos: Mapped[str | None] = mapped_column(Text)
    fecha_migracion: Mapped[str | None] = mapped_column(Text)
