from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.responses import RedirectResponse
from app.routers import clientes, vehiculos, ordenes, mecanicos, historico
from app.config import settings


app = FastAPI(
    title=settings.app_title,
    debug=settings.debug,
)

# Configuración de recursos
app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")

# Función de renderizado centralizada
def render(request: Request, template_name: str, context_data: dict = None):
    full_context = {"request": request}
    if context_data:
        full_context.update(context_data)
    return templates.TemplateResponse(
        request=request,
        name=template_name,
        context=full_context
    )




# Registro de routers de API
for r in [clientes, vehiculos, ordenes, mecanicos, historico]:
    app.include_router(r.router)

# --- RUTAS DE PÁGINAS ---

@app.get("/", include_in_schema=False)
async def root():
    return RedirectResponse(url="/ordenes")


@app.get("/clientes", include_in_schema=False)
async def pg_clientes(request: Request):
    return render(request, "clientes.html")

@app.get("/vehiculos", include_in_schema=False)
async def pg_vehiculos(request: Request):
    return render(request, "vehiculos.html")

@app.get("/ordenes", include_in_schema=False)
async def pg_ordenes(request: Request):
    return render(request, "ordenes.html")

@app.get("/ordenes/nueva", include_in_schema=False)
async def pg_nueva_orden(request: Request):
    return render(request, "nueva_orden.html")

@app.get("/mecanicos", include_in_schema=False)
async def pg_mecanicos(request: Request):
    return render(request, "mecanicos.html")

@app.get("/historico", include_in_schema=False)
async def pg_historico(request: Request):
    return render(request, "historico.html")

@app.get("/ordenes/{id}", include_in_schema=False)
async def pg_orden_detalle(request: Request, id: int):
    return render(request, "ordenes.html", {"detalle_id": id})