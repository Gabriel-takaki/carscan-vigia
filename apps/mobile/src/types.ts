export type Mode = 'real' | 'demo'
export type Level = 'info' | 'preventive' | 'attention' | 'priority'

export interface Survey {
  oil?: 'recent' | 'sixToTwelve' | 'older' | 'unknown'
  review?: 'recent' | 'sixToTwelve' | 'older' | 'unknown'
  symptoms: string[]
  noSymptoms?: boolean
}

export interface Vehicle {
  id: string
  make: string
  model: string
  year: number
  engine: string
  fuel: string
  mileage: number
  plate?: string
  photo?: string
  createdAt: string
  survey: Survey
  onboardingStep: number
  usage: 'normal' | 'severe' | 'unknown'
}

export interface Sample {
  timestamp: string
  voltageAt?: string
  bcm?: { at: string; state: 'read' | 'refused' | 'unavailable'; count?: number; message: string }
  acceleration?: { x: number; y: number; z: number }
  rpmSource?: string
  // In a live run a single follow-up PID can arrive after the RPM sample.
  fuelRead?: { key: 'stft_pct' | 'ltft_pct' | 'coolant_c'; timestamp: string }
  rpm?: number
  coolant_c?: number
  stft_pct?: number
  ltft_pct?: number
  battery_v?: number
  speed_kmh?: number
}

export interface Finding {
  id: string
  title: string
  level: Level
  detail: string
  action: string
}

// The filename is derived from the session ID. Sandbox URLs change on iOS updates.
export interface EngineClip {
  startedMs: number
  durationMs: number
  sampleRate: number
  interrupted: boolean
}

export interface Session {
  id: string
  vehicleId: string
  mode: Mode
  name: string
  startedAt: string
  status: 'complete' | 'partial' | 'interrupted'
  regime: 'warm_idle' | 'cold_idle' | 'other'
  acOn: boolean | null
  samples: Sample[]
  dtcs: string[] | null
  findings: Finding[]
  audio?: EngineClip
  audioUnavailable?: boolean
  notes?: string
}

export interface Maintenance {
  id: string
  vehicleId: string
  type: 'oil' | 'review' | 'other'
  description: string
  date: string
  mileage?: number
}

export interface TrackingProps {
  vehicle: Vehicle
  mode: Mode
  sessions: Session[]
  services: Maintenance[]
  onReport: (session: Session) => void
  onService: (service: Maintenance) => Promise<void>
  onCheckup: () => void
}
