from pydantic_settings import BaseSettings, SettingsConfigDict
from functools import lru_cache


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # ── Aplicación ────────────────────────────────────────────────────────
    database_url: str
    app_title:    str
    debug:        bool = False

    # ── Datos de la empresa (aparecen en documentos de presupuestos) ─────────
    empresa_nombre:    str = ""
    empresa_rif:       str = ""
    empresa_dir1:      str = ""   # primera línea dirección
    empresa_dir2:      str = ""   # segunda línea dirección
    empresa_tel1:      str = ""
    empresa_tel2:      str = ""
    empresa_email:     str = ""


@lru_cache()
def get_settings():
    return Settings()


settings = get_settings()