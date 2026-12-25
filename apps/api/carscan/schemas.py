"""External contracts; immutable observations and bounded payloads."""
from datetime import datetime, timezone
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

class StrictModel(BaseModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)

class VehicleIn(StrictModel):
    label: str = Field(min_length=1, max_length=100)
    make: str = Field(min_length=1, max_length=60)
    model: str = Field(min_length=1, max_length=60)
    year: int = Field(ge=1990, le=2100)
    engine: str | None = Field(None, max_length=100)
    vin: str | None = Field(None, pattern=r'^[A-HJ-NPR-Z0-9]{17}$')

class SessionIn(StrictModel):
    name: str = Field(min_length=1, max_length=100)
    source: Literal['synthetic','csv','elm','manual']
    regime: Literal['warm_idle','cold_idle','other']
    ac_on: bool | None = None
    notes: str | None = Field(None, max_length=1000)

class SampleIn(StrictModel):
    timestamp: datetime
    rpm: float | None = Field(None, ge=0, le=18000, allow_inf_nan=False)
    coolant_c: float | None = Field(None, ge=-40, le=220, allow_inf_nan=False)
    stft_pct: float | None = Field(None, ge=-100, le=100, allow_inf_nan=False)
    ltft_pct: float | None = Field(None, ge=-100, le=100, allow_inf_nan=False)
    battery_v: float | None = Field(None, ge=0, le=35, allow_inf_nan=False)
    speed_kmh: float | None = Field(None, ge=0, le=400, allow_inf_nan=False)
    @field_validator('timestamp')
    @classmethod
    def timezone_required(cls, value):
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError('timestamp must have timezone')
        return value.astimezone(timezone.utc)
    @model_validator(mode='after')
    def any_signal(self):
        if all(getattr(self, x) is None for x in ('rpm','coolant_c','stft_pct','ltft_pct','battery_v','speed_kmh')):
            raise ValueError('at least one signal is required')
        return self

class SampleBatch(StrictModel):
    samples: list[SampleIn] = Field(min_length=1, max_length=500)

class FaultIn(StrictModel):
    code: str = Field(pattern=r'^[PBCU][0-3][0-9A-F]{3}$')
    state: Literal['stored','pending','permanent'] = 'stored'

class ArtifactIn(StrictModel):
    kind: Literal['audio', 'vibration']
    sha256: str = Field(pattern=r'^[a-f0-9]{64}$')
    description: str = Field(min_length=1, max_length=200)
    duration_seconds: float | None = Field(None, ge=0, le=14400, allow_inf_nan=False)

class InterventionIn(StrictModel):
    vehicle_id: str
    session_id: str | None = None
    description: str = Field(min_length=3, max_length=1000)

class InterventionStatus(StrictModel):
    status: Literal['planned','completed','cancelled','verified']

class DecodeIn(StrictModel):
    command: Literal['0104','0105','0106','0107','010B','010C','010D','010F','0111','0142','03']
    response: str = Field(min_length=1, max_length=5000)
