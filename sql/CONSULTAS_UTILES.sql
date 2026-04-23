-- ==========================================
-- 1. CONSULTAS DE RESUMEN GENERAL
-- ==========================================

-- Resumen general de datos
SELECT 
    (SELECT COUNT(*) FROM clientes) as total_clientes,
    (SELECT COUNT(*) FROM vehiculos) as total_vehiculos,
    (SELECT COUNT(*) FROM mecanicos) as total_mecanicos,
    (SELECT COUNT(*) FROM ordenes) as total_ordenes,
    (SELECT COUNT(*) FROM ordenes_detalle) as total_items,
    (SELECT SUM(total_orden) FROM ordenes) as ingresos_totales;

-- ==========================================
-- 2. ÓRDENES RECIENTES (ÚLTIMOS 7 DÍAS)
-- ==========================================

SELECT 
    o.id_orden,
    o.numero_orden_taller,
    o.fecha,
    o.cli_nombre,
    o.veh_modelo,
    o.estatus,
    o.total_orden,
    o.mecanico_responsable
FROM ordenes o
WHERE DATE(o.fecha) >= DATE('now', '-7 days')
ORDER BY o.fecha DESC;

-- ==========================================
-- 3. ÓRDENES POR ESTADO
-- ==========================================

SELECT 
    estatus,
    COUNT(*) as cantidad,
    SUM(total_orden) as total,
    ROUND(AVG(total_orden), 2) as promedio
FROM ordenes
GROUP BY estatus
ORDER BY cantidad DESC;

-- ==========================================
-- 4. CLIENTES CON MÁS ÓRDENES
-- ==========================================

SELECT 
    c.id_cliente,
    c.razon_social,
    c.telefono,
    COUNT(o.id_orden) as total_ordenes,
    ROUND(SUM(o.total_orden), 2) as monto_total,
    ROUND(AVG(o.total_orden), 2) as promedio_orden
FROM clientes c
LEFT JOIN ordenes o ON c.id_cliente = o.placa_vehiculo  -- Ajustar según relación
GROUP BY c.id_cliente
ORDER BY total_ordenes DESC;

-- ==========================================
-- 5. DESEMPEÑO DE MECÁNICOS
-- ==========================================

SELECT 
    m.nombre,
    COUNT(DISTINCT om.id_orden) as ordenes_asignadas,
    COUNT(DISTINCT o.id_orden) as ordenes_completadas,
    ROUND(SUM(o.total_orden), 2) as monto_procesado
FROM mecanicos m
LEFT JOIN orden_mecanicos om ON m.id_mecanico = om.id_mecanico
LEFT JOIN ordenes o ON om.id_orden = o.id_orden AND o.estatus = 'Completado'
WHERE m.activo = 1
GROUP BY m.id_mecanico
ORDER BY ordenes_asignadas DESC;

-- ==========================================
-- 6. SERVICIOS MÁS SOLICITADOS
-- ==========================================

SELECT 
    descripcion,
    COUNT(*) as veces_solicitado,
    ROUND(SUM(cantidad * precio_unitario), 2) as ingresos_totales,
    ROUND(AVG(precio_unitario), 2) as precio_promedio,
    ROUND(AVG(cantidad), 2) as cantidad_promedio
FROM ordenes_detalle
WHERE activo = 1
GROUP BY descripcion
ORDER BY veces_solicitado DESC
LIMIT 15;

-- ==========================================
-- 7. DETALLE DE UNA ORDEN (EJEMPLO)
-- ==========================================

SELECT 
    o.id_orden,
    o.numero_orden_taller,
    o.fecha,
    o.cli_nombre,
    o.cli_rif,
    o.cli_telefono,
    o.veh_modelo,
    o.veh_anio,
    o.veh_color,
    o.estatus,
    o.mecanico_responsable,
    o.express,
    o.kilometraje,
    o.total_orden,
    o.observaciones,
    GROUP_CONCAT(m.nombre, ', ') as mecanicos_asignados
FROM ordenes o
LEFT JOIN orden_mecanicos om ON o.id_orden = om.id_orden
LEFT JOIN mecanicos m ON om.id_mecanico = m.id_mecanico
WHERE o.id_orden = 1  -- Cambiar a id_orden que desees
GROUP BY o.id_orden;

-- ==========================================
-- 8. DESGLOSE DE ITEMS DE UNA ORDEN
-- ==========================================

SELECT 
    od.id_detalle,
    od.descripcion,
    od.cantidad,
    od.precio_unitario,
    ROUND(od.cantidad * od.precio_unitario, 2) as subtotal,
    od.suministrado_por,
    od.tipo_item
FROM ordenes_detalle od
WHERE od.id_orden = 1  -- Cambiar id_orden
ORDER BY od.id_detalle;

-- ==========================================
-- 9. ÓRDENES PENDIENTES DE PAGO
-- ==========================================

SELECT 
    o.id_orden,
    o.numero_orden_taller,
    o.fecha,
    o.cli_nombre,
    o.total_orden,
    JULIANDAY('now') - JULIANDAY(o.fecha) as dias_pendiente
FROM ordenes o
WHERE o.estatus IN ('Completado', 'Pendiente')
  AND o.activo = 1
ORDER BY o.fecha ASC;

-- ==========================================
-- 10. INGRESOS POR MES (HISTÓRICO)
-- ==========================================

SELECT 
    strftime('%Y-%m', o.fecha) as mes,
    COUNT(*) as ordenes,
    ROUND(SUM(o.total_orden), 2) as ingresos,
    ROUND(AVG(o.total_orden), 2) as promedio
FROM ordenes o
WHERE o.activo = 1
GROUP BY strftime('%Y-%m', o.fecha)
ORDER BY mes DESC;

-- ==========================================
-- 11. VEHÍCULOS CON MÁS MANTENIMIENTO
-- ==========================================

SELECT 
    v.placa,
    v.modelo,
    v.anio,
    c.razon_social as propietario,
    COUNT(o.id_orden) as ordenes,
    ROUND(SUM(o.total_orden), 2) as monto_total
FROM vehiculos v
LEFT JOIN clientes c ON v.id_cliente = c.id_cliente
LEFT JOIN ordenes o ON v.placa = o.placa_vehiculo
GROUP BY v.placa
ORDER BY ordenes DESC;

-- ==========================================
-- 12. BÚSQUEDA DE CLIENTE ESPECÍFICO
-- ==========================================

SELECT 
    c.id_cliente,
    c.razon_social,
    c.rif_cedula,
    c.telefono,
    c.direccion,
    COUNT(DISTINCT v.placa) as vehiculos,
    COUNT(DISTINCT o.id_orden) as ordenes_totales
FROM clientes c
LEFT JOIN vehiculos v ON c.id_cliente = v.id_cliente
LEFT JOIN ordenes o ON v.placa = o.placa_vehiculo
WHERE LOWER(c.razon_social) LIKE '%martinez%'  -- Buscar por nombre
GROUP BY c.id_cliente;

-- ==========================================
-- 13. HISTÓRICO DE UN CLIENTE
-- ==========================================

SELECT 
    o.id_orden,
    o.numero_orden_taller,
    o.fecha,
    o.veh_modelo,
    o.placa_vehiculo,
    o.estatus,
    o.total_orden
FROM ordenes o
WHERE o.cli_nombre = 'Carlos Martínez'  -- Cambiar nombre
ORDER BY o.fecha DESC;

-- ==========================================
-- 14. ESTADO DE DOCUMENTOS SECUENCIALES
-- ==========================================

SELECT 
    tipo_documento,
    ultimo_numero,
    prefijo,
    ceros_relleno,
    updated_at
FROM document_sequences;

-- ==========================================
-- 15. ÓRDENES EXPRESS REALIZADAS
-- ==========================================

SELECT 
    o.id_orden,
    o.numero_orden_taller,
    o.fecha,
    o.cli_nombre,
    o.total_orden,
    JULIANDAY('now') - JULIANDAY(o.fecha) as dias_atras
FROM ordenes o
WHERE o.express = 1
  AND o.estatus = 'Completado'
ORDER BY o.fecha DESC
LIMIT 20;

-- ==========================================
-- 16. ANÁLISIS DE MÁRGENES (PROVEEDOR vs TALLER)
-- ==========================================

SELECT 
    od.suministrado_por,
    COUNT(*) as items,
    ROUND(SUM(od.cantidad * od.precio_unitario), 2) as monto_total,
    ROUND(AVG(od.precio_unitario), 2) as precio_promedio
FROM ordenes_detalle od
WHERE od.activo = 1
GROUP BY od.suministrado_por
ORDER BY monto_total DESC;

-- ==========================================
-- 17. VALIDACIÓN DE INTEGRIDAD
-- ==========================================

-- Órdenes sin cliente asignado
SELECT COUNT(*) as ordenes_sin_cliente_info
FROM ordenes
WHERE cli_nombre IS NULL OR cli_nombre = '';

-- Órdenes sin vehículo
SELECT COUNT(*) as ordenes_sin_vehiculo
FROM ordenes
WHERE placa_vehiculo IS NULL OR placa_vehiculo = '';

-- Órdenes con total = 0
SELECT COUNT(*) as ordenes_sin_items
FROM ordenes
WHERE total_orden = 0;

-- Items de órdenes eliminadas
SELECT COUNT(*) as items_huerfanos
FROM ordenes_detalle od
WHERE NOT EXISTS (SELECT 1 FROM ordenes o WHERE o.id_orden = od.id_orden);

-- ==========================================
-- 18. EJEMPLO: NUEVA BÚSQUEDA AVANZADA
-- ==========================================

SELECT 
    o.id_orden,
    o.numero_orden_taller,
    o.fecha,
    o.cli_nombre,
    o.veh_modelo,
    o.estatus,
    o.total_orden,
    COUNT(od.id_detalle) as cantidad_items,
    SUM(od.cantidad) as items_procesados
FROM ordenes o
LEFT JOIN ordenes_detalle od ON o.id_orden = od.id_orden
WHERE 1=1
    AND DATE(o.fecha) >= DATE('now', '-30 days')
    AND o.estatus IN ('Completado', 'En proceso')
    AND o.total_orden > 100
    AND o.activo = 1
GROUP BY o.id_orden
ORDER BY o.fecha DESC;

