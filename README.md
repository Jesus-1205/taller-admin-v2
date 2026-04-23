# Sistema de Gestión Automotriz

Aplicación web completa para la gestión de un taller automotriz: clientes, vehículos, órdenes de trabajo, mecánicos e histórico documental. Desarrollada con **FastAPI**, SQLAlchemy ORM y plantillas Jinja2, ofrece una interfaz moderna y funcional para la administración eficiente de operaciones de taller.

## 📸 Vista Previa de la Interfaz

### Gestión de Órdenes (Dashboard Principal)
![Gestión de Órdenes](test/img/ordenes_grid.png)
*Panel central para el seguimiento de vehículos y estatus de reparación.*

| Nueva Orden de Trabajo | Detalle y Edición |
| :---: | :---: |
| ![Registro](test/img/nueva_orden.png) | ![Modal](test/img/orden_modal.png) |
| *Formulario intuitivo de ingreso* | *Vista detallada de repuestos y servicios* |

### Estadísticas de Rendimiento
![Estadísticas](test/img/mecanicos_stats.png)
*Análisis de productividad por mecánico y flujo de trabajo semanal.*

![Python](https://img.shields.io/badge/Python-3.10%2B-blue)
![FastAPI](https://img.shields.io/badge/FastAPI-0.136.0-green)
![SQLAlchemy](https://img.shields.io/badge/SQLAlchemy-2.0.49-red)
![SQLite](https://img.shields.io/badge/SQLite-3.x-lightgrey)

# Sistema de Gestión Automotriz - v2.0

> **Nota de Versión:** Esta entrega representa la versión 2.0 (Refactorizada). 
> El repositorio previo (v1) y los activos con datos reales de la empresa han sido desincorporados y 
> resguardados en una ubicación privada por razones de seguridad de la información y protección de datos 
> de **Auto Servicios Villalobos, C.A.**

## 📋 Tabla de Contenidos

- [Características Principales](#características-principales)
- [Requisitos del Sistema](#requisitos-del-sistema)
- [Instalación y Configuración](#instalación-y-configuración)
- [Estructura del Proyecto](#estructura-del-proyecto)
- [Documentación de la API](#documentación-de-la-api)
- [Configuración de Variables de Entorno](#configuración-de-variables-de-entorno)
- [Uso y Operación](#uso-y-operación)
- [Desarrollo y Contribución](#desarrollo-y-contribución)
- [Problemas Comunes y Soluciones](#problemas-comunes-y-soluciones)
- [Licencia y Créditos](#licencia-y-créditos)

## ✨ Características Principales

### 🏢 Gestión Completa del Negocio

- **Clientes**: Registro completo con validación de RIF/Cédula venezolana
- **Vehículos**: Control de flota por cliente con cambio de propietario
- **Mecánicos**: Gestión de personal con estadísticas de rendimiento
- **Órdenes de Trabajo**: Facturas, Presupuestos y Notas de Entrega

### 📊 Sistema de Documentos

- **Facturas**: Documentos fiscales con numeración correlativa
- **Presupuestos**: Cotizaciones con logo y datos de empresa
- **Notas de Entrega**: Comprobantes de servicio realizado
- **Impresión**: Generación HTML/PDF de documentos

### 📈 Análisis y Reportes

- **Panel de Estadísticas**: Rendimiento por mecánico con tendencias mensuales
- **Histórico**: Datos migrados desde Excel (solo lectura)
- **Tasas BCV**: Integración en tiempo real con tasas oficiales USD/EUR

### 🔧 Características Técnicas

- **API REST**: Endpoints completos con documentación automática.
- **Escalabilidad**: Arquitectura agnóstica preparada para migrar a **PostgreSQL**.
- **Paginación**: Sistema genérico para listas grandes.
- **Soft Deletes**: Borrado lógico para mantener integridad.
- **Validaciones**: Pydantic con reglas específicas para Venezuela.
- **Autocompletado**: Búsqueda rápida en formularios.

## 🗄️ Infraestructura de Datos

El sistema está diseñado bajo el principio de **independencia del motor de base de datos**:

- **Motor Actual**: SQLite 3.x (seleccionado por su alta portabilidad y nulo costo de mantenimiento en servidor local).
- **Escalabilidad Empresarial**: Gracias al uso de SQLAlchemy 2.0, el proyecto es **100% compatible con PostgreSQL**.
- **Migración Transparente**: La transición a una base de datos de mayor concurrencia solo requiere actualizar la variable `DATABASE_URL` en el archivo `.env`, sin necesidad de modificar la lógica de negocio ni los modelos del sistema.

## 💻 Requisitos del Sistema

### Requisitos Mínimos

- **Python**: 3.10 o superior
- **Sistema Operativo**: Windows, macOS, Linux
- **Navegador**: Chrome 90+, Firefox 88+, Safari 14+

### Dependencias Principales

```
fastapi==0.136.0
sqlalchemy==2.0.49
pydantic==2.13.2
uvicorn==0.44.0
jinja2==3.1.6
python-multipart==0.0.26
python-dotenv==1.2.2
```

## 🚀 Instalación y Configuración

### 1. Clonar el Repositorio

```bash
git clone <repository-url>
cd Taller_admin_v1
```

### 2. Configurar Entorno Virtual

```bash
# Crear entorno virtual
python -m venv venv

# Activar entorno virtual
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate
```

### 3. Instalar Dependencias

```bash
pip install -r requirements.txt
```

### 4. Configurar Variables de Entorno

Copiar el archivo de ejemplo y configurar el archivo `.env`:

```bash
cp .env.example .env
```

Editar el archivo `.env` con sus datos específicos. Ver el archivo `.env.example` para el formato completo.

### 5. Iniciar la Aplicación

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 6. Acceder a la Aplicación

- **Interfaz Web**: http://localhost:8000
- **Documentación API**: http://localhost:8000/docs
- **Documentación ReDoc**: http://localhost:8000/redoc

## 📁 Estructura del Proyecto

```
Taller_admin_v1/
├── app/
│   ├── __init__.py
│   ├── main.py              # Aplicación FastAPI principal
│   ├── config.py            # Configuración y settings
│   ├── database.py          # Configuración SQLAlchemy
│   ├── models.py            # Modelos de base de datos
│   ├── schemas.py           # Esquemas Pydantic
│   ├── routers/            # Endpoints API
│   │   ├── __init__.py
│   │   ├── clientes.py     # Gestión de clientes
│   │   ├── vehiculos.py    # Gestión de vehículos
│   │   ├── mecanicos.py    # Gestión de mecánicos
│   │   ├── ordenes.py      # Gestión de órdenes
│   │   └── historico.py    # Histórico de datos
│   └── services/            # Lógica de negocio
│       ├── __init__.py
│       ├── cliente_service.py
│       ├── vehiculo_service.py
│       ├── mecanico_service.py
│       └── orden_service.py
├── templates/               # Plantillas Jinja2
│   ├── base.html
│   ├── clientes.html
│   ├── vehiculos.html
│   ├── mecanicos.html
│   ├── ordenes.html
│   ├── nueva_orden.html
│   ├── historico.html
│   └── impresion/          # Templates de impresión
│       ├── factura.html
│       ├── presupuesto.html
│       └── nota_entrega.html
├── static/                  # Archivos estáticos
│   ├── css/                # Hojas de estilo
│   ├── js/                 # Scripts JavaScript
│   └── img/                # Imágenes
├── test/                   # Entorno de pruebas
│   ├── Taller_DB_TEST_2026.db # Base de datos de prueba
│   └── img/                # Capturas de pantalla de la interfaz
│       ├── ordenes_grid.png
│       ├── nueva_orden.png
│       ├── orden_modal.png
│       └── mecanicos_stats.png
├── sql/                    # Consultas SQL útiles
│   └── CONSULTAS_UTILES.sql # Consultas para análisis y reportes
├── .env                     # Variables de entorno
├── .gitignore              # Ignorar archivos Git
├── requirements.txt        # Dependencias Python
└── Taller_DB_MIGRADA_2026.db # Base de datos de producción en SQLite
```

## 🔌 Documentación de la API

### Clientes (`/api/clientes`)

- `GET /` - Listar clientes con paginación
- `GET /buscar` - Búsqueda rápida para autocompletado
- `GET /lookup` - Búsqueda exacta por RIF/Cédula
- `GET /{id_cliente}` - Obtener cliente específico
- `GET /{id_cliente}/vehiculos` - Listar vehículos del cliente
- `POST /` - Crear nuevo cliente
- `PUT /{id_cliente}` - Actualizar cliente
- `DELETE /{id_cliente}` - Eliminar cliente (soft delete)

### Vehículos (`/api/vehiculos`)

- `GET /` - Listar vehículos con paginación y filtros
- `GET /buscar` - Búsqueda múltiple con texto parcial
- `GET /buscar/{placa}` - Buscar por placa con ID
- `GET /{placa}` - Obtener vehículo específico
- `POST /` - Crear nuevo vehículo
- `PUT /{placa}` - Actualizar vehículo
- `PUT /{placa}/propietario` - Cambiar propietario
- `DELETE /{placa}` - Eliminar vehículo (soft delete)

### Mecánicos (`/api/mecanicos`)

- `GET /` - Listar mecánicos (activos/inactivos)
- `GET /{id_mecanico}` - Obtener mecánico específico
- `GET /stats/resumen` - Estadísticas detalladas de rendimiento
- `POST /` - Crear nuevo mecánico
- `PUT /{id_mecanico}` - Actualizar mecánico
- `DELETE /{id_mecanico}` - Eliminar mecánico (soft delete)

### Órdenes (`/api/ordenes`)

- `GET /` - Listar órdenes con paginación y filtros
- `GET /{id}` - Obtener orden específica
- `GET /{id}/imprimir` - Generar documento impreso
- `GET /next-numero` - Obtener próximo número correlativo
- `GET /tasa-bcv` - Consultar tasas BCV
- `GET /sugerencias` - Obtener sugerencias de búsqueda
- `POST /` - Crear orden (soporta split por exceso)
- `PUT /{id}` - Actualizar orden
- `DELETE /{id}` - Eliminar orden (soft delete)

### Histórico (`/api/historico`)

- `GET /` - Consultar histórico reconstruido desde Excel
- Soporta búsqueda por texto, filtro por tipo y paginación
- Solo lectura (no permite modificaciones)
- Manejo de más de 7.000 registros de manera eficiente

## ⚙️ Configuración de Variables de Entorno

### Variables de Aplicación

- `DATABASE_URL`: URL de conexión a la base de datos
- `APP_TITLE`: Título de la aplicación web
- `DEBUG`: Modo depuración (True/False)

### Variables de Empresa

- `EMPRESA_NOMBRE`: Nombre completo de la empresa
- `EMPRESA_RIF`: RIF de la empresa (ej: "J-12345678-9")
- `EMPRESA_DIR1`: Primera línea de dirección
- `EMPRESA_DIR2`: Segunda línea de dirección
- `EMPRESA_TEL1`: Teléfono principal
- `EMPRESA_TEL2`: Teléfono secundario
- `EMPRESA_EMAIL`: Correo electrónico

## 🖥️ Uso y Operación

### Iniciar el Servidor

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Acceso a la Interfaz

1. Abrir navegador en http://localhost:8000
2. Redirección automática a /ordenes (página principal)
3. Navegación por el menú principal

### Flujo de Trabajo Típico

#### 1. Registrar Cliente

1. Ir a `/clientes`
2. Hacer clic en "Nuevo Cliente"
3. Ingresar datos (RIF/Cédula validado automáticamente)
4. Guardar

#### 2. Registrar Vehículo

1. Ir a `/vehiculos`
2. Hacer clic en "Nuevo Vehículo"
3. Seleccionar cliente (autocompletado)
4. Ingresar datos del vehículo
5. Guardar

#### 3. Crear Orden de Trabajo

1. Ir a `/ordenes/nueva`
2. Seleccionar tipo de documento
3. Buscar vehículo por placa
4. Agregar detalles (descripción, cantidad, precio)
5. Asignar mecánicos
6. Guardar

#### 4. Imprimir Documentos

1. Desde la lista de órdenes, hacer clic en "Imprimir"
2. Se genera documento según tipo:
   - Factura: Documento fiscal
   - Presupuesto: Cotización con logo
   - Nota de Entrega: Comprobante de servicio

#### 5. Consultar Estadísticas

1. Ir a `/mecanicos`
2. Ver estadísticas de rendimiento
3. Analizar tendencias mensuales

## 🛠️ Desarrollo y Contribución

### Estructura del Código

- **Models**: Definición SQLAlchemy de tablas y relaciones
- **Schemas**: Validación Pydantic para API
- **Services**: Lógica de negocio separada de endpoints
- **Routers**: Endpoints API organizados por módulo

### Patrones de Diseño

- **Repository Pattern**: Services como capa de abstracción
- **Dependency Injection**: FastAPI para base de datos y configuración
- **Soft Deletes**: Mantener integridad de datos históricos
- **Paginación Genérica**: Reutilizable en todos los listados

### Añadir Nueva Funcionalidad

1. Crear modelo en `models.py`
2. Definir schemas en `schemas.py`
3. Implementar service en `services/`
4. Crear router en `routers/`
5. Registrar router en `main.py`

## 🧪 Entorno de Pruebas
# Base de Datos de Prueba - Taller_DB_TEST_2026.db

## 📋 Descripción

Esta es una base de datos de prueba completa y funcional para un sistema de gestión de taller de mantenimiento automotriz. Contiene estructura idéntica a la producción pero con datos de ejemplo realistas para permitir pruebas completas de la aplicación.

## 📊 Contenido de Datos

### Clientes
- **Total**: 16 clientes ficticios
- **Información**: RIF/Cédula, nombre, teléfono, dirección
- **Ciudades**: Caracas, Maracaibo, Valencia, Barquisimeto, Mérida, Puerto Ordaz

### Vehículos
- **Total**: 48 vehículos
- **Distribución**: 2-4 vehículos por cliente
- **Marcas incluidas**: Toyota, Honda, Nissan, Ford, Chevrolet, Hyundai, Kia, Mazda
- **Años**: 2010-2024
- **Colores**: Diversos (Rojo, Azul, Negro, Blanco, Plata, etc.)

### Mecánicos
- **Total**: 8 mecánicos
- **Datos**: Nombre, cédula, teléfono, descripción, dirección

### Órdenes de Trabajo
- **Total**: 83 órdenes
  - **30 órdenes recientes**: Últimas 2 semanas (para pruebas de vista actual)
  - **53 órdenes históricas**: Últimos 6 meses (para pruebas de reportes y búsquedas)
  
### Detalles de Órdenes
- **Total**: 74 líneas de detalle
- **Ítems por orden**: 2-5 servicios/repuestos

### Datos Adicionales
- **Historico**: 30 registros de histórico de caja/facturas/notas crédito
- **Secuencias**: Configuradas para tipos de documento
- **Relaciones**: Órdenes-Mecánicos con asignaciones variadas

## 🔍 Características de las Órdenes

Cada orden incluye:
- ✅ Número de orden del taller único
- ✅ Tipo de documento (Nota de Entrega, Factura, Presupuesto)
- ✅ Datos completos del cliente (nombre, RIF, teléfono, dirección)
- ✅ Datos del vehículo (modelo, año, color, placa)
- ✅ Mecánico responsable asignado
- ✅ Estado de orden (Completado, En proceso, Pendiente, Cancelado)
- ✅ Total calculado
- ✅ Modo express (Si/No)
- ✅ Kilometraje del vehículo
- ✅ Observaciones
- ✅ Múltiples mecánicos asignados por orden

## 📈 Distribución de Estados

Las órdenes tienen distribuidos los siguientes estados:
- **Procesado**: Órdenes finalizadas (para pruebas de historial)
- **En proceso**: Órdenes activas en el taller
- **Pendiente**: Órdenes esperando aprobación
- **Cancelado**: Órdenes canceladas (casos de prueba negativos)

## 🚀 Cómo Usar

1. **Descargar** el archivo `Taller_DB_TEST_2026.db`
2. **Copiarlo** a la carpeta de tu aplicación (reemplaza el nombre según tu estructura)
3. **Ejecutar** tu aplicación con esta base de datos
4. **Probar** todas las funcionalidades:
   - Búsqueda de órdenes (recientes e históricas)
   - Filtrado por cliente, vehículo, estado
   - Cálculos de totales
   - Reportes
   - Asignación de mecánicos
   - Creación de nuevas órdenes

## 💡 Notas Importantes

- ✅ **Estructura idéntica**: Mismo esquema de la base de datos producción
- ✅ **Datos realistas**: Números, patrones y valores cercanos a casos reales
- ✅ **Variación**: Diferentes longitudes de órdenes, precios variables
- ✅ **Índices**: Todos los índices de optimización están incluidos
- ✅ **Relaciones**: Clientes → Vehículos → Órdenes mantenidas correctamente
- ⚠️ **Datos de prueba**: No usar en producción
- ⚠️ **SQLite**: Base de datos en formato SQLite, ideal para desarrollo

---


### Testing (Recomendado)

```bash
# Instalar dependencias de testing
pip install pytest pytest-asyncio httpx

# Ejecutar tests
pytest tests/
```

## 🔧 Problemas Comunes y Soluciones

### Issues Frecuentes

#### Base de Datos No Encontrada

**Problema**: Error "no such table"
**Solución**: Verificar que `Taller_database.db` exista en el directorio raíz

#### Variables de Entorno No Cargan

**Problema**: Error de configuración
**Solución**: Verificar archivo `.env` y reiniciar servidor

#### Tasas BCV No Disponibles

**Problema**: Error de conexión con BCV
**Solución**: Verificar conexión a internet, el servicio tiene timeout de 10 segundos

#### Validación de RIF Falla

**Problema**: RIF/Cédula no aceptado
**Solución**: Formato debe ser: V/E/J/G/C/P seguido de 6-10 dígitos

### Troubleshooting Básico

#### Verificar Instalación

```bash
python --version
pip list | grep fastapi
```

#### Verificar Base de Datos

```bash
# Verificar archivo de base de datos
ls -la Taller_database.db
```

#### Logs de Depuración

```bash
# Iniciar con logs detallados
uvicorn app.main:app --reload --log-level debug
```

## 📄 Licencia y Créditos

Este software es un producto Propietario y de Uso Privado. Todos los derechos de propiedad intelectual, código fuente y documentación pertenecen exclusivamente a: AUTO SERVICIOS VILLALOBOS, C.A.

### Créditos de Desarrollo

- **Arquitectura y Desarrollo**: Sistema de gestión completo
- **Tecnologías**: FastAPI, SQLAlchemy, Pydantic, Jinja2
- **Base de Datos**: SQLite con migración desde Excel

---

**Versión**: 1.0.0  
**Última Actualización**: 2026  
**Framework**: FastAPI 0.136.0  
**Python**: 3.10+
