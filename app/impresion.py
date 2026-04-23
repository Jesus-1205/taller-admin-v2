"""
Módulo de impresión - Helper functions para formatear datos de órdenes.
Separa la lógica de formateo/del router de la presentación.
"""
import json
from typing import List, Any
from dataclasses import dataclass


def generar_items_json(detalles: List[Any], limite: int = 10) -> str:
    """Serializa los detalles para uso JavaScript."""
    items = []
    for d in detalles[:limite]:
        items.append({
            "desc": d.descripcion,
            "cant": d.cantidad,
            "precio": d.precio_unitario,
        })
    return json.dumps(items, ensure_ascii=False)


def formatear_telefono(tel: str | None = None) -> str:
    """Formatea teléfono para displaying."""
    if not tel:
        return ""
    t = tel.replace("-", "").replace(" ", "")
    if len(t) >= 5 and t.isdigit():
        return t[:4] + "-" + t[4:]
    return tel


def formatear_rif(rif: str | None = None) -> str:
    """Formatea RIF con guiones."""
    if not rif or len(rif) < 2:
        return rif or ""
    if rif[0].isalpha() and rif[1] != "-":
        return rif[0] + "-" + rif[1:]
    return rif


@dataclass
class DatosImpresion:
    """Contenedor de datos para impresión."""
    
    orden: Any
    cli_nombre: str
    cli_rif: str
    cli_tel: str
    cli_dir: str
    veh_modelo: str
    veh_color: str
    veh_anio: str
    veh_placa: str
    kilometraje: str
    num_orden_taller: str
    mecanicos_lista: List[str]
    
    @property
    def num(self) -> str:
        return self.orden.numero_impreso
    
    @property
    def fecha_str(self) -> str:
        return self.orden.fecha.strftime("%d/%m/%Y")
    
    @property
    def tipo(self) -> str:
        return self.orden.tipo_documento
    
    @property
    def total(self) -> float:
        return self.orden.total_orden
    
    @property
    def detalles(self) -> List[Any]:
        return self.orden.detalles
    
    @property
    def mecanico_responsable(self) -> str:
        if self.mecanicos_lista:
            return ", ".join(self.mecanicos_lista)
        return self.orden.mecanico_responsable or "POR ASIGNAR"


def preparar_datos_orden(orden) -> DatosImpresion:
    """Prepara los datos de una orden para impresión.
    
    Usa snapshot guardado en la orden para preservar al dueño original
    si el vehículo fue vendido.
    """
    vehiculo = orden.vehiculo
    Cliente = getattr(vehiculo, 'cliente', None) if vehiculo else None
    cli_nombre = orden.cli_nombre or (Cliente.razon_social if Cliente else "")
    cli_rif_raw = orden.cli_rif or (Cliente.rif_cedula if Cliente else "")
    cli_rif = formatear_rif(cli_rif_raw)
    cli_tel = formatear_telefono(orden.cli_telefono or (Cliente.telefono if Cliente else ""))
    cli_dir = orden.cli_direccion or (Cliente.direccion if Cliente else "")
    
    veh_modelo = orden.veh_modelo or (vehiculo.modelo if vehiculo else "")
    veh_color = orden.veh_color or (vehiculo.color if vehiculo else "")
    if veh_color and veh_color.strip().upper() == "POR DEFINIR":
        veh_color = ""
    veh_anio = orden.veh_anio or (str(vehiculo.anio) if vehiculo and vehiculo.anio else "")
    veh_placa = (vehiculo.placa if vehiculo else "") or orden.placa_vehiculo or ""
    
    kilometraje = orden.kilometraje or ""
    num_orden_taller = orden.numero_orden_taller or ""
    
    mecanicos_lista = []
    if hasattr(orden, 'mecanicos') and orden.mecanicos:
        mecanicos_lista = [om.mecanico.nombre for om in orden.mecanicos if om.mecanico]
    
    return DatosImpresion(
        orden=orden,
        cli_nombre=cli_nombre or "",
        cli_rif=cli_rif or "",
        cli_tel=cli_tel or "",
        cli_dir=cli_dir or "",
        veh_modelo=veh_modelo or "",
        veh_color=veh_color or "",
        veh_anio=veh_anio or "",
        veh_placa=veh_placa or "",
        kilometraje=kilometraje,
        num_orden_taller=num_orden_taller,
        mecanicos_lista=mecanicos_lista,
    )