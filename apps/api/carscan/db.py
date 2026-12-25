"""Database setup. Local SQLite default; DATABASE_URL supports PostgreSQL."""
import os
from pathlib import Path
from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker

DB_URL = os.getenv('DATABASE_URL', 'sqlite:///./carscan.db')
if DB_URL.startswith('sqlite:///'):
    path = DB_URL.removeprefix('sqlite:///')
    if path != ':memory:':
        Path(path).parent.mkdir(parents=True, exist_ok=True)
engine = create_engine(DB_URL, connect_args={'check_same_thread': False} if DB_URL.startswith('sqlite:') else {}, pool_pre_ping=True)
if DB_URL.startswith('sqlite:'):
    @event.listens_for(engine, 'connect')
    def _sqlite_settings(conn, _):
        cursor = conn.cursor()
        cursor.execute('PRAGMA foreign_keys=ON')
        cursor.execute('PRAGMA busy_timeout=5000')
        cursor.execute('PRAGMA journal_mode=WAL')
        cursor.close()
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

class Base(DeclarativeBase):
    pass

def get_db():
    with SessionLocal() as db:
        yield db
