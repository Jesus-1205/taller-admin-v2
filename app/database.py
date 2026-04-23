from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker, DeclarativeBase
from app.config import settings

_is_sqlite = "sqlite" in settings.database_url

engine = create_engine(
    settings.database_url,
    connect_args={"check_same_thread": False} if _is_sqlite else {}
)

# Desactiva WAL mode en SQLite para evitar los archivos .db-shm y .db-wal
if _is_sqlite:
    @event.listens_for(engine, "connect")
    def set_journal_mode(dbapi_conn, connection_record):
        dbapi_conn.execute("PRAGMA journal_mode=DELETE")

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

class Base(DeclarativeBase):
    pass

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
