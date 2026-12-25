"""Normalized assets, capture sessions, telemetry and audit trail."""
from datetime import datetime, timezone
from uuid import uuid4
from sqlalchemy import String, Integer, Float, ForeignKey, DateTime, JSON, UniqueConstraint, Index, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .db import Base

def utcnow():
    return datetime.now(timezone.utc)

def new_id():
    return str(uuid4())

class Vehicle(Base):
    __tablename__ = 'vehicles'
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    label: Mapped[str] = mapped_column(String(100))
    make: Mapped[str] = mapped_column(String(60))
    model: Mapped[str] = mapped_column(String(60))
    year: Mapped[int] = mapped_column(Integer)
    engine: Mapped[str | None] = mapped_column(String(100), nullable=True)
    vin: Mapped[str | None] = mapped_column(String(17), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

class CaptureSession(Base):
    __tablename__ = 'capture_sessions'
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    vehicle_id: Mapped[str] = mapped_column(ForeignKey('vehicles.id', ondelete='CASCADE'), index=True)
    name: Mapped[str] = mapped_column(String(100))
    source: Mapped[str] = mapped_column(String(20)) # synthetic/csv/elm/manual
    regime: Mapped[str] = mapped_column(String(25)) # warm_idle/cold_idle/other
    ac_on: Mapped[bool | None] = mapped_column(nullable=True)
    notes: Mapped[str | None] = mapped_column(Text(), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    samples: Mapped[list['TelemetrySample']] = relationship(cascade='all,delete-orphan', passive_deletes=True)

class TelemetrySample(Base):
    __tablename__ = 'samples'
    __table_args__ = (UniqueConstraint('session_id', 'timestamp', name='uq_sample_timestamp'), Index('ix_samples_session_time','session_id','timestamp'))
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[str] = mapped_column(ForeignKey('capture_sessions.id', ondelete='CASCADE'))
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    rpm: Mapped[float | None] = mapped_column(Float, nullable=True)
    coolant_c: Mapped[float | None] = mapped_column(Float, nullable=True)
    stft_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    ltft_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    battery_v: Mapped[float | None] = mapped_column(Float, nullable=True)
    speed_kmh: Mapped[float | None] = mapped_column(Float, nullable=True)
    provenance: Mapped[str] = mapped_column(String(30), default='imported')

class FaultCode(Base):
    __tablename__ = 'fault_codes'
    __table_args__ = (UniqueConstraint('session_id','code',name='uq_session_code'),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[str] = mapped_column(ForeignKey('capture_sessions.id', ondelete='CASCADE'), index=True)
    code: Mapped[str] = mapped_column(String(5))
    state: Mapped[str] = mapped_column(String(20), default='stored')

class Evidence(Base):
    __tablename__ = 'evidence'
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    session_id: Mapped[str] = mapped_column(ForeignKey('capture_sessions.id', ondelete='CASCADE'), index=True)
    rule_id: Mapped[str] = mapped_column(String(60))
    severity: Mapped[str] = mapped_column(String(20))
    title: Mapped[str] = mapped_column(String(200))
    details: Mapped[dict] = mapped_column(JSON)
    evaluated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

class Intervention(Base):
    __tablename__ = 'interventions'
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    vehicle_id: Mapped[str] = mapped_column(ForeignKey('vehicles.id', ondelete='CASCADE'), index=True)
    session_id: Mapped[str | None] = mapped_column(ForeignKey('capture_sessions.id', ondelete='SET NULL'), nullable=True)
    description: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default='planned')
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

class CaptureArtifact(Base):
    __tablename__ = 'capture_artifacts'
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    session_id: Mapped[str] = mapped_column(ForeignKey('capture_sessions.id', ondelete='CASCADE'), index=True)
    kind: Mapped[str] = mapped_column(String(20)) # audio/vibration
    sha256: Mapped[str] = mapped_column(String(64))
    description: Mapped[str] = mapped_column(String(200))
    duration_seconds: Mapped[float | None] = mapped_column(Float, nullable=True)
    # metadata only: do not upload raw recordings in this MVP

class AuditEvent(Base):
    __tablename__ = 'audit_events'
    seq: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    action: Mapped[str] = mapped_column(String(50))
    object_id: Mapped[str] = mapped_column(String(36))
    payload_hash: Mapped[str] = mapped_column(String(64))
    previous_hash: Mapped[str] = mapped_column(String(64))
    entry_hash: Mapped[str] = mapped_column(String(64))
